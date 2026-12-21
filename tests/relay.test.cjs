"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { game, lights, act, solved, documentText, sounds } = require("../relay.js");

function matchWave(s) {
  act(s, "調頻 " + s.target.frequency + " " + s.target.amplitude);
  assert.equal(act(s, "同步").kind, "advance");
}

function matchLights(s) {
  for (const index of [...s.board.presses].reverse()) act(s, "點亮 " + (index + 1));
  assert.equal(act(s, "同步").kind, "advance");
}

function permutations(values) {
  if (values.length === 0) return [[]];
  return values.flatMap(n => permutations(values.filter(x => x !== n)).map(other => [n, ...other]));
}

test("every mission variant has three playable puzzles and an unlocked ending", () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const s = game(i);
    seen.add(JSON.stringify(s.target));
    assert.equal(solved(s), false);
    assert.equal(act(s, "檔案 1").kind, "file");
    assert.equal(act(s, "檔案 2").kind, "error");
    matchWave(s);
    assert.equal(solved(s), false);
    assert.equal(act(s, "檔案 2").kind, "file");
    matchLights(s);
    assert.equal(act(s, "檔案 3").kind, "file");
    assert.equal(act(s, "檔案 4").kind, "error");
    for (const clip of s.target.sequence) act(s, "片段 " + clip);
    assert.equal(act(s, "同步").kind, "advance");
    assert.equal(s.stage, 3);
    assert.equal(s.integrity, 100);
    assert.equal(act(s, "檔案 4").kind, "file");
    assert.equal(act(s, "同步").kind, "error");
  }
  assert.equal(seen.size, 40);
});

test("each recording index uniquely identifies the order of the four sounds", () => {
  const orders = permutations([1, 2, 3, 4]);
  for (let i = 0; i < 8; i++) {
    const s = game(i);
    const [a, , c, d] = s.target.sequence;
    const candidates = orders.filter(order => {
      const at = x => order.indexOf(x);
      return Math.abs(at(c) - at(a)) === 2 && at(a) < at(d) && at(c) + 1 === at(d);
    });
    assert.deepEqual(candidates, [s.target.sequence]);
    assert.ok(documentText(s, 2).includes(sounds[c-1] + "之後緊接著" + sounds[d-1]));
  }
});

test("the three clues reveal progressively more without spending integrity", () => {
  const s = game();
  const hints = Array.from({ length: 4 }, () => act(s, "提示"));
  assert.notDeepEqual(hints[0], hints[1]);
  assert.match(hints[2].message, /調頻 5 3/);
  assert.deepEqual(hints[2], hints[3]);
  assert.equal(s.hints, 4);
  matchWave(s);
  assert.equal(s.tip, 0);
  act(s, "點亮 3");
  for (let i = 0; i < 3; i++) act(s, "提示");
  assert.ok(act(s, "提示").message.includes("3"));
  assert.equal(s.integrity, 100);
});

test("invalid commands and out-of-range values are inert", () => {
  const s = game();
  const before = structuredClone(s);
  for (const input of ["", null, {}, [], 12, "<b>anything</b>", "調頻 8 1", "調頻 1 0", "調頻 1 1.2",
    "調頻 1 2 extra", "檔案 5", "檔案 0", "復原", "修復", "點亮 5", "片段 1", "重玩 重玩"]) {
    assert.equal(act(s, input).kind, "error");
  }
  assert.deepEqual(s, before);
  assert.equal(act(s, "  調頻   6  2   ").kind, "move");
});

test("a corner switch affects precisely itself and its two neighbors", () => {
  const s = game();
  matchWave(s);
  const before = lights(s);
  act(s, "點亮 1");
  const after = lights(s);
  assert.deepEqual(before.flatMap((x, i) => x !== after[i] ? [i] : []), [0, 1, 3]);
  act(s, "點亮 1");
  assert.deepEqual(lights(s), before);
  act(s, "復原");
  assert.deepEqual(lights(s), after);
});

test("incorrect submissions drain integrity and a repair keeps completed stages", () => {
  const s = game();
  matchWave(s);
  act(s, "點亮 7");
  for (let i = 3; i >= 0; i--) {
    assert.equal(act(s, "同步").kind, "miss");
    assert.equal(s.integrity, 25 * i);
  }
  assert.equal(act(s, "點亮 1").kind, "error");
  assert.equal(act(s, "同步").kind, "error");
  assert.equal(act(s, "復原").kind, "error");
  assert.equal(act(s, "修復").kind, "repair");
  assert.equal(s.stage, 1);
  assert.equal(s.integrity, 100);
  assert.equal(s.mistakes, 4);
  assert.equal(s.repairs, 1);
  assert.deepEqual(s.board.presses, s.initial.presses);
  assert.equal(s.history.length, 0);
  matchLights(s);
});

test("undo cannot recover integrity or cross a stage boundary", () => {
  const s = game();
  act(s, "調頻 2 2");
  act(s, "同步");
  act(s, "復原");
  assert.equal(s.integrity, 75);
  assert.deepEqual(s.board, s.initial);
  matchWave(s);
  assert.equal(act(s, "復原").kind, "error");
  for (let i = 0; i < 180; i++) act(s, "點亮 2");
  assert.equal(s.history.length, 100);
});

test("the recorder allows deselection and incomplete sequences are free", () => {
  const s = game();
  matchWave(s);
  matchLights(s);
  act(s, "片段 2");
  act(s, "片段 2");
  assert.deepEqual(s.board.clips, []);
  assert.equal(act(s, "同步").kind, "error");
  assert.equal(s.integrity, 100);
  for (const clip of [1, 2, 3, 4]) act(s, "片段 " + clip);
  assert.equal(act(s, "同步").kind, "miss");
  act(s, "復原");
  assert.deepEqual(s.board.clips, [1, 2, 3]);
  assert.equal(s.integrity, 75);
});

test("all page resources are local and the document blocks connections", () => {
  const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const html = read("index.html");
  assert.match(html, /connect-src 'none'/);
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (match[1].startsWith("#")) continue;
    assert.match(match[1], /^[a-z]+\.(js|css)$/);
    assert.ok(read(match[1]).length);
  }
  for (const file of ["relay.js", "pixels.js", "console.js", "style.css", "index.html"]) {
    assert.doesNotMatch(read(file), /https?:|\b(?:fetch|WebSocket|XMLHttpRequest|eval|Function|innerHTML|localStorage)\b/);
  }
});

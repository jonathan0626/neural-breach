"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {game, replay, act, score, matrixRoute} = require("../relay.js");

test("a challenge ID reproduces the level and board without restoring the score", () => {
  for (let difficulty = 0; difficulty < 3; difficulty++) {
    for (const seed of [0, 626, 9999]) {
      const original = game(seed, difficulty);
      const same = replay(original.id.toLowerCase());
      assert.deepEqual(same, original);
      reachMatrix(original);
      assert.deepEqual(replay(original.id), same);
      assert.notEqual(original.stage, same.stage);
    }
  }
  for (const bad of ["", "Z9999", "B626", "A12345", "C0000 x", null]) {
    assert.equal(replay(bad), null);
  }
});

function reachMatrix(s) {
  assert.equal(act(s, "  ScAn ").kind, "advance");
  const rotated = s.key.map((_, i) => s.key[(i + s.shift) % s.key.length]);
  const options = s.signals.filter(x => x.symbols.join("") === rotated.join(""));
  assert.equal(options.length, 1);
  assert.equal(act(s, "ANALYZE  " + options[0].tag).kind, "advance");
}

function reachMemory(s) {
  reachMatrix(s);
  assert.ok(s.cells.some(Boolean));
  assert.equal(s.cells.length, s.level.size ** 2);
  for (const i of s.turns) act(s, "crack " + (i + 1));
  assert.ok(s.cells.every(v => !v));
  assert.equal(s.stage, 3);
  assert.equal(act(s, "ls").kind, "advance");
  const files = s.files.filter(x => x.tag === s.target);
  assert.equal(files.length, 1);
  assert.equal(act(s, "read " + files[0].name).kind, "advance");
}

for (const difficulty of [0,1,2]) {
  test("difficulty " + difficulty + " can finish every generated board", () => {
    for (let seed = 0; seed < 300; seed++) {
      const s = game(seed, difficulty);
      reachMemory(s);
      assert.equal(act(s, "play").kind, "play");
      assert.equal(act(s, "tap " + s.memory[0]).kind, "error");
      s.watching = false;
      const sequence = difficulty === 2 ? [...s.memory].reverse() : s.memory;
      for (const n of sequence) act(s, "tap " + n);
      assert.equal(s.stage, 5);
      const code = s.order.map(i => s.map[i]).join("");
      assert.equal(act(s, "override " + code).kind, "won");
      assert.equal(s.integrity, 100);
      assert.equal(s.stage, 6);
      assert.equal(score(s), 1000 + difficulty * 250);
      assert.equal(act(s, "override " + code).kind, "error");
    }
  });
}

test("boundary tiles affect only orthogonal neighbors and can be undone or reset", () => {
  const s = game(45, 1);
  reachMatrix(s);
  const original = [...s.cells];
  act(s, "crack 4");
  assert.deepEqual(s.cells.map((v,i) => v === original[i] ? null : i)
    .filter(i => i !== null), [2,3,7]);
  act(s, "undo");
  assert.deepEqual(s.cells,original);
  act(s, "crack 1");
  act(s, "crack 8");
  act(s, "reset");
  assert.deepEqual(s.cells,original);
  assert.deepEqual(s.moves,[]);
});

test("a one-move finish gets a one-move hint, including after undo and reset", () => {
  for (const [id, a, b, last] of [["B0000", 2, 6, 16], ["C1822", 1, 8, 23]]) {
    const s = replay(id);
    reachMatrix(s);
    assert.equal(act(s,"hint").tile, undefined);
    act(s,"crack 1");
    act(s,"reset");
    assert.match(act(s,"hint").text, /還需 3 步/);
    act(s,"crack " + a);
    act(s,"crack " + b);
    act(s,"crack 3");
    act(s,"undo");
    const before = score(s);
    const hint = act(s,"hint");
    assert.equal(score(s), before - 65);
    assert.equal(hint.tile, last);
    assert.match(hint.text, /還需 1 步/);
    assert.equal(act(s,"crack " + hint.tile).kind, "advance");
  }
});

test("matrix routes match shortest distances measured outward from all lights off", () => {
  for (const size of [3, 4, 5]) {
    // Use a separate representation and breadth-first search for a reference.
    // Exhaust 3x3 and 4x4, and check all positions within three presses on 5x5.
    const cells = Array.from({length:size ** 2}, (_, i) => i);
    const masks = cells.map(i => cells.reduce((bits,j) => {
      const dx = Math.abs(i % size - j % size);
      const dy = Math.abs(Math.floor(i / size) - Math.floor(j / size));
      return dx + dy <= 1 ? bits | (1 << j) : bits;
    }, 0));
    const distances = new Map([[0,0]]);
    for (const [board, distance] of distances) {
      const lights = cells.map(i => Boolean(board & (1 << i)));
      const route = matrixRoute(Object.freeze(lights), size);
      assert.equal(route.length, distance);
      assert.equal(route.reduce((bits,i) => bits ^ masks[i], board), 0);
      if (size === 5 && distance === 3) continue;
      for (const mask of masks) {
        if (!distances.has(board ^ mask)) distances.set(board ^ mask, distance + 1);
      }
    }
    assert.equal(distances.size, {3:512, 4:4096, 5:2626}[size]);
  }
});

test("following hints recovers a modified board including duplicate moves", () => {
  for (let seed=0; seed<100; seed++) {
    const s = game(seed,seed%3);
    reachMatrix(s);
    assert.match(act(s,"hint").text,/再按提示/);
    for (const n of [1,1,2,5,3]) {
      if (s.stage === 2) act(s, "crack " + n);
    }
    let steps = 0;
    while (s.stage === 2 && steps++ < s.cells.length) {
      const {tile} = act(s, "hint");
      act(s, "crack " + tile);
    }
    assert.equal(s.stage,3);
  }
});

test("a clue comes before the answer, including each half of the recording puzzle", () => {
  const s = game(10, 2);
  act(s,"scan");
  const clue = act(s,"hint").text;
  assert.ok(!clue.includes(s.target));
  assert.ok(act(s,"hint").text.includes(s.target));
  act(s,"analyze " + s.target);
  for (const i of s.turns) act(s,"crack " + (i+1));
  act(s,"ls");
  const file = s.files.find(f => f.tag === s.target);
  assert.ok(!act(s,"hint").text.includes(file.name));
  assert.ok(act(s,"hint").text.includes(file.name));
  act(s,"read " + file.name);
  assert.match(act(s,"hint").text,/再按提示/);
});

test("unknown commands, invalid names, and skipped stages never alter integrity", () => {
  const s = game(123);
  const original = structuredClone(s);
  for (const command of ["scan extra","ls","read records","crack 1","override 123","<tag>","", "analyze B2"]) {
    assert.equal(act(s, command).kind,"error");
  }
  assert.deepEqual(s,original);
  reachMatrix(s);
  const cells = [...s.cells];
  for (const command of ["crack -1","crack 0","crack 17","crack 1.5","ls","undo"]) {
    assert.equal(act(s, command).kind,"error");
  }
  assert.deepEqual(s.cells,cells);
  assert.equal(s.integrity,100);
});

test("mistakes end the run at zero integrity, a new game is independent", () => {
  const s = game(3,2);
  act(s,"scan");
  const wrong = "analyze " + s.signals.find(x => x.tag !== s.target).tag;
  assert.equal(act(s,wrong).kind,"miss");
  assert.equal(act(s,wrong).kind,"miss");
  assert.equal(act(s,wrong).kind,"lost");
  assert.equal(s.integrity,0);
  assert.equal(act(s, "analyze " + s.target).kind,"error");
  assert.equal(game(3,2).integrity,100);
});

test("reverse memory requires playback and a miss resets progress", () => {
  const s = game(8,2);
  reachMemory(s);
  const first = s.memory.at(-1);
  assert.equal(act(s,"tap " + first).kind,"error");
  act(s,"play");
  s.watching = false;
  act(s,"tap " + first);
  assert.equal(s.progress,1);
  const before = score(s);
  assert.equal(act(s,"tap " + first).kind,"miss");
  assert.equal(s.progress,0);
  act(s,"play");
  assert.ok(score(s) < before);
  assert.equal(s.plays,2);
});

function memoryConsole() {
  // Run the actual console handlers with a tiny board and a manual clock.
  const s = game(626, 1);
  reachMemory(s);
  class Element extends EventTarget {
    classList = {add:()=>{this.lit=true;},remove:()=>{this.lit=false;},toggle:()=>{}};
    children = [];
    append() {}
    replaceChildren() {}
    contains() { return false; }
    setAttribute() {}
    showModal() { this.open = true; }
    close() { this.open = false; this.dispatchEvent(new Event("close")); }
  }
  const pads = Array.from({length:6}, () => new Element());
  const nodes = {};
  const $ = id => nodes[id] ??= new Element();
  $("board").querySelectorAll = () => pads;
  const document = Object.assign(new EventTarget(), {
    getElementById:$, createElement:()=>new Element(), createTextNode:text=>text,
  });
  const matchMedia = () => ({matches:false});
  let now = 0;
  const timers = new Set();
  async function elapse(ms) {
    const end = now + ms;
    while (timers.size) {
      const timer = [...timers].sort((a,b)=>a.time-b.time)[0];
      if (timer.time > end) break;
      now = timer.time;
      timers.delete(timer);
      timer.fn();
      await new Promise(resolve=>setImmediate(resolve));
    }
    now = end;
  }
  const sessions = [s, game(123, 1)];
  require("node:vm").runInNewContext(fs.readFileSync(path.join(__dirname,"../console.js"),"utf8"), {
    Breach:{...require("../relay.js"),game:()=>sessions.shift()}, Pixels:{wave(){}},
    document, matchMedia, window:{matchMedia},
    performance:{now:()=>now}, clearTimeout:timer=>timers.delete(timer),
    setTimeout(fn,ms) { const timer={fn,time:now+ms}; timers.add(timer); return timer; },
  });
  const send = text => { $("cmd").value = text; $("send").onclick(); };
  const hide = value => {
    document.hidden = value;
    document.dispatchEvent(new Event("visibilitychange"));
  };
  send("play");
  return {s, $, elapse, send, hide, timers, pads};
}

test("history returns to the unsent command and respects native editing and IME keys", async () => {
  const {s, $, elapse, send} = memoryConsole();
  await elapse(6000);
  const input = $("cmd");
  const key = (key, extra = {}) => input.dispatchEvent(Object.assign(
    new Event("keydown", {cancelable:true}), {key, ...extra}));
  send("clear");
  input.value = "  tap ";
  for (const extra of [{shiftKey:true}, {ctrlKey:true}, {isComposing:true}, {keyCode:229}]) {
    assert.equal(key("ArrowUp", extra), true);
    assert.equal(input.value, "  tap ");
  }
  key("Enter", {isComposing:true});
  assert.equal(input.value, "  tap ");
  assert.equal(key("ArrowDown"), true);
  assert.equal(key("ArrowUp"), false);
  assert.equal(input.value, "clear");
  key("ArrowUp");
  assert.equal(input.value, "play");
  key("ArrowDown");
  key("ArrowDown");
  assert.equal(input.value, "  tap ");
  assert.equal(s.plays, 1);
  key("ArrowUp");
  key("Enter");
  key("ArrowUp");
  key("ArrowDown");
  assert.equal(input.value, "");
  $("restart").onclick();
  $("confirm").onclick();
  input.value = "new draft";
  key("ArrowUp");
  assert.equal(input.value, "new draft");
});

test("the last beat uses visible time even when Help and a hidden tab overlap", async () => {
  const {s, $, elapse, send, hide, pads} = memoryConsole();
  const before = score(s);
  await elapse(300 + 4 * 740 + 100);
  assert.match($("beat").textContent,/第 5 拍/);
  send("help");
  await elapse(2000);
  assert.ok(s.watching, "Help must not consume the final beat");
  hide(true);
  $("cancel").onclick();
  await elapse(2000);
  assert.ok(s.watching);
  assert.ok(pads[s.memory.at(-1)-1].lit);
  hide(false);
  await elapse(639);
  assert.ok(s.watching);
  await elapse(1);
  assert.equal(s.watching,false);
  assert.equal(score(s),before);
  assert.equal(s.plays,1);
  assert.ok(pads.every(pad=>!pad.disabled));
  for (const n of s.memory) send("tap " + n);
  assert.equal(s.stage,5);
});

test("hiding a tab pauses a flash and restarting discards the old playback", async () => {
  const {s, $, elapse, hide, timers, pads} = memoryConsole();
  await elapse(400);
  hide(true);
  await elapse(5000);
  assert.ok(pads[s.memory[0]-1].lit);
  assert.equal(timers.size,0);
  hide(false);
  await elapse(640);
  assert.ok(pads[s.memory[1]-1].lit);
  $("restart").onclick();
  $("confirm").onclick();
  assert.equal(timers.size,0);
  assert.equal($("id").textContent,"B0123");
  assert.equal($("hint").disabled,false);
});

test("play stays offline and does not store input or execute terminal strings", () => {
  const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const html = read("index.html");
  assert.match(html,/connect-src 'none'/);
  assert.match(html,/form-action 'none'/);
  assert.doesNotMatch(html,/https?:|type="file"|<form/i);
  for (const name of ["relay.js","console.js","pixels.js","style.css"]) {
    assert.doesNotMatch(read(name), /fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|eval\s*\(|new Function|document\.cookie|localStorage|sessionStorage|indexedDB|location\.|https?:/i);
  }
});

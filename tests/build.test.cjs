"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist");
const build = (directory = root) => execFileSync(process.execPath, [path.join(directory, "tools", "build-demo.cjs")], {
  cwd: __dirname, windowsHide: true, stdio: "pipe",
});

test("a build from any directory publishes only the unchanged game files", () => {
  build();
  const files = fs.readdirSync(output).sort();
  assert.deepEqual(files, ["console.js", "ghost.webp", "index.html", "pixels.js", "relay.js", "style.css"]);
  for (const name of files) {
    assert.deepEqual(fs.readFileSync(path.join(output, name)), fs.readFileSync(path.join(root, name)));
  }
});

test("the demo resolves every local asset beneath its Pages project path", () => {
  build();
  const html = fs.readFileSync(path.join(output, "index.html"), "utf8");
  const base = new URL("https://example.invalid/neural-breach/");
  const files = new Set();
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (ref.startsWith("#")) continue;
    const target = new URL(ref, base);
    assert.equal(target.href, base.href + ref);
    assert.ok(fs.statSync(path.join(output, ref)).isFile());
    files.add(ref);
  }
  assert.deepEqual([...files].sort(), ["console.js", "ghost.webp", "pixels.js", "relay.js", "style.css"]);
});

test("a stray file blocks publication and is left intact", t => {
  const temp = fs.mkdtempSync(path.join(__dirname, "demo-check-"));
  const assets = path.join(temp, "dist");
  const tools = path.join(temp, "tools");
  const tool = path.join(tools, "build-demo.cjs");
  const stray = path.join(assets, "unrelated.txt");
  fs.mkdirSync(assets);
  fs.mkdirSync(tools);
  fs.copyFileSync(path.join(root, "tools", "build-demo.cjs"), tool);
  fs.writeFileSync(stray, "keep");
  t.after(() => {
    fs.unlinkSync(stray);
    fs.unlinkSync(tool);
    fs.rmdirSync(assets);
    fs.rmdirSync(tools);
    fs.rmdirSync(temp);
  });
  assert.throws(() => build(temp), /Unexpected output/);
  assert.equal(fs.readFileSync(stray, "utf8"), "keep");
});

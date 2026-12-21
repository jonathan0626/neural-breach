"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist");
const assets = ["index.html", "style.css", "relay.js", "pixels.js", "console.js", "ghost.webp"];

// A rebuild may replace our files. Never publish or delete unexpected entries.
fs.mkdirSync(output, { recursive: true });
if (!fs.lstatSync(output).isDirectory()) throw new Error("Expected a local dist directory");
for (const name of fs.readdirSync(output)) {
  const file = fs.lstatSync(path.join(output, name));
  if (!assets.includes(name) || !file.isFile() || file.nlink !== 1) {
    throw new Error("Unexpected output in dist. Move it aside before rebuilding.");
  }
}

for (const name of assets) {
  const source = path.join(root, name);
  if (!fs.lstatSync(source).isFile()) throw new Error("Expected a regular file for " + name);
  fs.copyFileSync(source, path.join(output, name));
}
console.log("Built " + assets.length + " static files in dist/");

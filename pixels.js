// Original pixel landscape. Render at one pixel for every two CSS pixels.
"use strict";

const Pixels = (() => {
  function surface(canvas) {
    const w = canvas.width = Math.max(1, Math.round(canvas.clientWidth / 2));
    const h = canvas.height = Math.max(1, Math.round(canvas.clientHeight / 2));
    return { ctx: canvas.getContext("2d"), w, h };
  }

  function landscape(canvas) {
    const { ctx, w, h } = surface(canvas);
    let seed = 42;
    function random() {
      seed = seed * 16807 % 2147483647;
      return seed / 2147483647;
    }
    function rect(x, y, width, height, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x), Math.floor(y), width, height);
    }
    function line(x, y, endX, endY, color) {
      const n = Math.ceil(Math.hypot(endX - x, endY - y));
      for (let i = 0; i <= n; i++) rect(x + (endX - x) * i / n, y + (endY - y) * i / n, 1, 1, color);
    }

    const compact = w < 300;
    const x = Math.floor(w * (compact ? .815 : .78));
    const y = Math.floor(h * .52);
    const radius = Math.min(Math.floor(h * .42), Math.floor(w * .15));
    const sky = ctx.createLinearGradient(0, 0, 0, h * .86);
    sky.addColorStop(0, "#081526");
    sky.addColorStop(.52, "#153667");
    sky.addColorStop(1, "#6089bf");
    rect(0, 0, w, h, sky);
    for (let i = 0; i < w * .65; i++) {
      const u = random() * w, v = random() * h * .8;
      rect(u, v, 1, 1, random() > .8 ? "#ffffff" : "#6089b5");
      if (random() < .04) {
        rect(u - 1, v, 3, 1, "#7798be");
        rect(u, v - 1, 1, 3, "#7798be");
        rect(u, v, 1, 1, "#f2ffd3");
      }
    }
    // Light and shade on a pitted moon, quantized into a small palette.
    const pits = [];
    for (let i = 0; i < 44; i++) pits.push([random() * 2 - 1, random() * 2 - 1, .02 + random() * .15]);
    const palette = ["#416765", "#6b965e", "#97be56", "#badf57", "#d6f96a", "#edff9c"];
    for (let j = -radius; j <= radius; j++) {
      for (let i = -radius; i <= radius; i++) {
        const u = i / radius, v = j / radius, d = u * u + v * v;
        if (d > 1) continue;
        let value = 2.8 - u * 2.0 - v * 1.8 + Math.sqrt(1 - d) * 1.9;
        for (const [a, b, r] of pits) {
          const p = (u - a) ** 2 + (v - b) ** 2;
          if (p < r * r) value -= p < r * r * .8 ? .9 : -.6;
        }
        value += ((i + j) & 1) * .42 + random() * .45;
        rect(x + i, y + j, 1, 1, palette[Math.max(0, Math.min(5, Math.floor(value)))]);
      }
    }
    for (let i = 0; i < 46; i++) {
      const u = random() * w, v = h * (.41 + random() * .45);
      rect(u, v, Math.floor(random() * radius * 1.6), 1, "#7493b260");
    }
    for (let i = 0; i < 3; i++) {
      const color = ["#274779", "#142c51", "#091828"][i];
      const shade = ["#44689a", "#22436b", "#112744"][i];
      let trend = 0;
      for (let j = 0; j < w; j++) {
        trend = .82 * trend + (random() - .5) * 2.5;
        const level = h * (.71 + i * .10) + trend +
          Math.sin(j * .037 - 1.1 * i) * h * .061 + Math.sin(j * .107 + 3 * i) * h * .022;
        rect(j, level, 1, h, color);
        if (random() > .34) rect(j, level, 1, Math.floor(random() * 3), shade);
      }
    }

    // Two transmitting dishes on a rocky foreground ridge.
    const ink = "#050d18";
    function dish(cx, cy, size) {
      const dx = n => cx + n * size, dy = n => cy + n * size;
      for (let j = -6; j <= 6; j++) {
        const brim = j * .57;
        const depth = (36 - j * j) * .105;
        rect(dx(j), dy(brim), Math.ceil(size), Math.floor(depth * size) + 1, ink);
        rect(dx(j), dy(brim), Math.ceil(size), 1, "#6d9fba");
      }
      line(dx(-6), dy(-3.4), dx(3), dy(-6), ink);
      line(dx(5.8), dy(3.4), dx(3), dy(-6), ink);
      rect(dx(3) - 1, dy(-6) - 1, 3, 2, "#e4ff6d");
      line(dx(-.5), dy(3), dx(-3), dy(11), ink);
      line(dx(-.5), dy(3), dx(2), dy(11), ink);
      line(dx(-2), dy(7), dx(1.5), dy(7), ink);
      rect(dx(-4), dy(10), Math.ceil(7 * size), h, ink);
    }
    const tower = Math.floor(x - radius * 1.02);
    for (let j = 0; j < w; j++) {
      const ridge = h * (.96 - .13 * Math.exp(-Math.pow((j - tower) / (radius * 1.16), 2)));
      rect(j, ridge + random() * 2, 1, h, ink);
    }
    const scale = Math.max(1.15, h * .032);
    const foot = Math.floor(h * .85);
    dish(tower, foot - 10 * scale, scale);
    if (!compact) dish(tower - 42, foot - 5 * scale, scale * .58);
    for (const n of [14, 21, 28]) {
      const high = (n * scale / 3) + 8;
      rect(tower + n, foot - high, 1, high + 6, ink);
      rect(tower + n, foot - high, 1, 1, "#f39971");
      rect(tower + n - 3, foot - high * .35, 7, high * .5, ink);
    }
    // Leave the title end quiet and readable.
    const fade = ctx.createLinearGradient(0, 0, w * (compact ? .76 : .61), 0);
    fade.addColorStop(0, "#0c1726");
    fade.addColorStop(.45, "#0c1726f0");
    fade.addColorStop(.8, "#0c172672");
    fade.addColorStop(1, "#0c172600");
    rect(0, 0, w, h, fade);
  }

  function wave(canvas, state) {
    const { ctx, w, h } = surface(canvas);
    const center = Math.round(h * .56), unit = Math.floor(h / 11);
    for (let i = 0; i <= w; i += 10) {
      for (let j = -4; j <= 4; j++) {
        ctx.fillStyle = j ? "#2c4053" : "#52708d";
        ctx.fillRect(i, center + unit * j, j ? 1 : 5, 1);
      }
    }
    function plot(values, color, solid) {
      let prev = center;
      for (let x = 0; x < w; x++) {
        const y = center - Math.round(Math.sin(x * values.frequency * 2 * Math.PI / (w - 1)) * unit * values.amplitude);
        ctx.fillStyle = color;
        ctx.fillRect(x, Math.min(y, prev), 1, Math.abs(y - prev) + 1);
        if (solid) {
          ctx.fillStyle = "#d2ff6020";
          ctx.fillRect(x, y, 1, center - y);
        }
        prev = y;
      }
    }
    plot(state.target, "#76b6ff", false);
    plot(state.board, "#ccff57", true);
  }

  function letter(canvas, restored) {
    const { ctx, w, h } = surface(canvas);
    const stamp = restored
      ? ["11111111111111","11000000000011","10100000000101","10010000001001","10001000010001","10000100100001","10000011000001","10000000000001","11111111111111"]
      : ["0001111000","0011111100","0111001110","0111001110","0111001110","0000011100","0000111000","0000000000","0000110000"];
    const n = Math.floor(h / 12);
    ctx.fillStyle = restored ? "#c9fb56" : "#ffbd76";
    stamp.forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell === "1") ctx.fillRect(Math.floor((w - n * row.length) / 2) + x * n, y * n + n, n, n);
    }));
  }

  return { landscape, wave, letter };
})();

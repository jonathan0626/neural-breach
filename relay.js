"use strict";

// A closed, deterministic puzzle model. The names below are pieces on the board.
const Breach = (() => {
  const levels = [
    {name:"入門", size:3, turns:3, width:3, memory:4, damage:15},
    {name:"標準", size:4, turns:5, width:4, memory:5, damage:20},
    {name:"極限", size:5, turns:9, width:6, memory:7, damage:34},
  ];
  const glyphs = ["▲","◆","●","✚","■","✦"];
  const verbs = ["scan", "analyze", "crack", "ls", "read", "override"];

  function toggle(cells, size, index) {
    for (const delta of [0, -size, size, -1, 1]) {
      const next = index + delta;
      if (next < 0 || next >= cells.length) continue;
      const distance = Math.abs(index % size - next % size) +
        Math.abs(Math.floor(index / size) - Math.floor(next / size));
      if (distance <= 1) cells[next] = !cells[next];
    }
  }

  // A tile never needs pressing twice. Once the top row has been chosen,
  // each remaining light can only be cleared by the tile directly below it.
  // Even the expert board has just 32 first rows to try.
  function matrixRoute(cells, size) {
    let best = null;
    for (let mask = 0; mask < 2 ** size; mask++) {
      const board = [...cells];
      const moves = [];
      for (let i = 0; i < board.length; i++) {
        const press = i < size ? Boolean(mask & (1 << i)) : board[i - size];
        if (!press) continue;
        toggle(board, size, i);
        moves.push(i);
      }
      if (!board.some(Boolean) && (!best || moves.length < best.length)) best = moves;
    }
    return best;
  }

  // A short code reproduces the puzzle and level, never the player's progress.
  function replay(code) {
    if (typeof code !== "string" || !/^[ABC][0-9]{4}$/i.test(code)) return null;
    return game(Number(code.slice(1)), "ABC".indexOf(code[0].toUpperCase()));
  }

  function game(seed, difficulty = 1) {
    const number = (seed >>> 0) % 10000;
    // Mix adjacent board numbers before drawing the first glyph.
    let state = Math.imul(number + 1, 2654435761) >>> 0;
    const rand = n => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return Math.floor(n * state / 4294967296);
    };
    const range = n => Array.from({length:n}, (_, i) => i);
    function mix(values) {
      const result = [...values];
      for (let i = result.length - 1; i > 0; i--) {
        const j = rand(i + 1);
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    }

    const level = levels[difficulty];
    const id = "ABC"[difficulty] + String(number).padStart(4,"0");
    const key = mix(glyphs).slice(0, level.width);
    const shift = 1 + rand(level.width - 1);
    const codes = mix(["A1","B2","C3","D4","E5","F6"]);
    const signals = mix(range(key.length).map(i => ({
      tag: codes[i], symbols: key.slice(i).concat(key.slice(0, i)),
    })));
    const target = codes[shift];
    const cells = Array(level.size ** 2).fill(false);
    const turns = mix(range(cells.length)).slice(0, level.turns);
    for (const i of turns) toggle(cells, level.size, i);
    if (!cells.some(Boolean)) toggle(cells, level.size, turns.pop());
    const files = mix(["echo.log","pulse.log","ghost.log"]).map((name, i) =>
      ({name, tag: codes[(shift + i) % codes.length]}));
    const memory = [];
    while (memory.length < level.memory) {
      const pad = rand(6) + 1;
      if (pad !== memory.at(-1)) memory.push(pad);
    }
    const reverse = difficulty === 2;
    const map = mix(range(9)).slice(0, key.length).map(i => i + 1);
    const order = mix(range(key.length));
    if (order.every((n, i) => i === n)) order.push(order.shift());
    return {
      id, difficulty, level, key, shift, signals, target, cells, turns,
      files:mix(files), memory, reverse, map, order,
      stage:0, integrity:100, moves:[], hints:0, guidance:"", retries:0, plays:0,
      watching:false, fileOpen:false, progress:0, digits:"", presses:0,
    };
  }

  const nextPad = s => s.memory[s.reverse ? s.memory.length - 1 - s.progress : s.progress];
  const answer = s => s.order.map(i => s.map[i]).join("");
  const report = (kind, text) => ({kind, text});
  const error = text => report("error", text);
  const clue = text => report("hint", text);

  function hint(s) {
    if (s.stage === 0) return clue("點選「開始掃描」或輸入 scan。");
    if (s.stage === 3) return clue("點選「列出檔案」或輸入 ls。");
    const key = s.stage + ":" + s.fileOpen;
    if (s.guidance !== key) {
      s.guidance = key;
      const advice = [
        "",
        "輪移後，第一個符號應是原本從左數第 " + (s.shift + 1) + " 個。",
        "逐排按亮格正下方。底排仍亮時，換一種第一排的按法。",
        "",
        s.fileOpen ? (s.reverse ? "從最後一拍往回按，先記住尾端三拍。" : "把數字分成兩組記憶，可重新播放。")
          : "檔案前方的標記，必須和剛才鎖定的頻道相同。",
        "先找出最左側符號在下排的位置，再取按鍵上的數字。",
      ];
      return clue(advice[s.stage] + " 再按提示可查看解法。");
    }
    if (s.stage === 1) return clue("將最左邊的符號逐個移到最右邊，選 " + s.target + "。");
    if (s.stage === 2) {
      const route = matrixRoute(s.cells, s.level.size);
      const tile = route[0] + 1;
      return {...clue("建議按第 " + tile + " 格 · 最短還需 " + route.length + " 步"), tile};
    }
    if (s.stage === 4 && !s.fileOpen) return clue("選擇 " + s.files.find(f => f.tag === s.target).name + "。");
    if (s.stage === 4) return clue(s.plays ? "下一個按鍵是 " + nextPad(s) + "。" : "先播放一次，記住數字順序。");
    return clue("依序查找上方符號對應的數字，答案為 " + answer(s) + "。");
  }

  function act(s, input) {
    const [cmd, arg, extra] = input.trim().toLowerCase().split(/\s+/);
    if (extra || !cmd) return error("Use one command at a time.");
    if (cmd === "help" && !arg) return report("help", "Command reference");
    if (s.integrity === 0 || s.stage === 6) return error("Session closed.");
    if (s.watching) return error("Watch the sequence first.");
    const lose = message => {
      s.integrity = Math.max(0, s.integrity - s.level.damage);
      return report(s.integrity ? "miss" : "lost", message + "  −" + s.level.damage + "%");
    };
    const advance = message => {
      s.stage++;
      return report(s.stage === 6 ? "won" : "advance", message);
    };
    if (cmd === "hint") {
      if (![0,3].includes(s.stage)) s.hints++;
      return hint(s);
    }
    if (cmd === "jonathan") return report("info", "Hello, creator. // 0626");
    if (cmd === "clear") return report("clear", "");
    if (s.stage === 0 && cmd === "scan" && !arg) return advance("Signal array mapped.");
    if (s.stage === 1 && cmd === "analyze" && s.signals.some(x => x.tag.toLowerCase() === arg)) {
      if (arg !== s.target.toLowerCase()) return lose("Signal mismatch.");
      return advance(s.target + " locked. Matrix online.");
    }
    if (s.stage === 2) {
      let idx;
      if (cmd === "reset" && !arg) {
        for (const i of s.moves) toggle(s.cells, s.level.size, i);
        s.moves = [];
        s.retries++;
        return report("info", "Matrix restored.");
      }
      if (cmd === "undo" && !arg && s.moves.length) idx = s.moves.pop();
      else if (cmd === "crack" && /^\d{1,2}$/.test(arg) && +arg > 0 && +arg <= s.cells.length) {
        idx = +arg - 1;
        s.moves.push(idx);
        s.presses++;
      } else return error("Use crack + tile number, undo or reset.");
      toggle(s.cells, s.level.size, idx);
      if (!s.cells.some(Boolean)) return advance("All lights out. Archive unlocked.");
      return report("move", "Tile " + (idx + 1) + " toggled.");
    }
    if (s.stage === 3 && cmd === "ls" && !arg) return advance("Three recordings located.");
    if (s.stage === 4 && !s.fileOpen && ["read","cat"].includes(cmd)) {
      const file = s.files.find(x => x.name === arg);
      if (!file) return error("Choose a listed recording.");
      if (file.tag !== s.target) return lose("Wrong recording.");
      s.fileOpen = true;
      return report("advance", "Memory pads ready.");
    }
    if (s.stage === 4 && s.fileOpen) {
      if (cmd === "play" && !arg) {
        s.progress = 0;
        s.watching = true;
        s.plays++;
        return report("play", "Playing recording.");
      }
      if (cmd === "tap" && /^[1-6]$/.test(arg) && s.plays) {
        if (+arg !== nextPad(s)) {
          s.progress = 0;
          return lose("Sequence reset.");
        }
        if (++s.progress === s.memory.length) return advance("Memory restored.");
        return report("move", "Beat " + s.progress + " synced.");
      }
      return error("Use play, then tap + pad number.");
    }
    if (s.stage === 5 && cmd === "override") {
      if (!/^\d+$/.test(arg) || arg.length !== s.order.length) return error("Check the digit count.");
      s.digits = "";
      if (arg !== answer(s)) return lose("Code mismatch.");
      return advance("ACCESS GRANTED");
    }
    return error("Expected: " + verbs[s.stage] + " · help");
  }

  function score(s) {
    const penalty = s.hints * 65 + s.retries * 20 + Math.max(0, s.plays - 1) * 20 +
      Math.max(0, s.presses - s.level.turns) * 5;
    return Math.max(0, s.stage * 150 + s.integrity + s.difficulty * 250 - penalty);
  }

  return {game, replay, act, levels, verbs, score, matrixRoute};
})();

if (typeof module !== "undefined") module.exports = Breach;

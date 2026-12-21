// This game understands only its own short vocabulary. It has no command runner.
"use strict";

const Relay = (() => {
  const sounds = ["潮聲", "雨滴", "風鈴", "蟬鳴"];
  const titles = ["觀測日誌", "維修便箋", "錄音索引", "給未來的你"];
  const patterns = [[0, 4, 8], [1, 3, 8], [2, 3, 7], [0, 2, 5], [3, 4, 7]];
  const stations = [5, 4, 6, 7, 3];

  // A puzzle is made by disturbing a solved grid. Pressing the same switches
  // again in any order restores the lights. Keep a set of outstanding presses.
  function game(round = 0) {
    const scenario = round % 5;
    const sequence = [3, 1, 4, 2];
    for (let i = 0; i < round % 4; i++) sequence.unshift(sequence.pop());
    if (round % 8 >= 4) sequence.reverse();
    const initial = {
      frequency: stations[scenario] === 3 ? 5 : 3, amplitude: 2,
      presses: [...patterns[scenario]], clips: [],
    };
    return {
      round, initial, target: { frequency: stations[scenario], amplitude: 3 + (round % 2), sequence },
      board: copy(initial), stage: 0, integrity: 100, hints: 0, mistakes: 0, repairs: 0,
      history: [], tip: 0,
    };
  }

  function copy(board) {
    return { ...board, presses: [...board.presses], clips: [...board.clips] };
  }

  function lights(state) {
    return Array.from({ length: 9 }, (_, i) => {
      let on = true;
      for (const p of state.board.presses) {
        const distance = Math.abs(i % 3 - p % 3) + Math.abs(Math.floor(i / 3) - Math.floor(p / 3));
        if (distance <= 1) on = !on;
      }
      return on;
    });
  }

  function documentText(state, index) {
    const [a, , c, d] = state.target.sequence.map(n => sounds[n - 1]);
    return [
      "離開地球的第 742 天。\n\n方舟號收到一段來自故鄉的錄音。中繼站故障，接收器只剩一道藍色波形。\n\n一座波峰代表一個週期。從中央基準線量到波峰，經過幾格，振幅就是幾。",
      "燈號有個小脾氣。每按一次，自己和上下左右都會反轉，但不會繞到另一側。\n\n同一個鍵按兩次就會抵銷。原始盤面只需要按三個不同的鍵，順序不限。",
      "有人在磁帶盒背面留下三行鉛筆字。\n\n① " + c + "和" + a + "之間正好隔一段。\n② " + a + "比" + d + "早。\n③ " + c + "之後緊接著" + d + "。",
      "致方舟號上第一個在星海中出生的孩子。\n\n你問我，地球聽起來像什麼？\n\n這是我們離開前，在外婆家窗邊錄下的夏天。那時我嫌窗外太吵，現在只怕有一天會忘記。\n\n請替我把窗戶打開。\n\n第七站值班員　禾",
    ][index];
  }

  function hint(state) {
    const { board, stage, target } = state;
    const nextClip = target.sequence.findIndex((n, i) => board.clips[i] !== n);
    const hints = [
      ["數一數藍線有幾個波峰。中央線到波峰的格數就是振幅。",
       "先把頻率調到 " + target.frequency + "，再對齊波峰高度。",
       "輸入「調頻 " + target.frequency + " " + target.amplitude + "」，再按同步。"],
      ["每格最多只需按一次，同一格按兩次會抵銷。",
       board.presses.length ? "試試第 " + (board.presses[0] + 1) + " 格。" : "九格已全亮，可以同步。",
       board.presses.length ? "再按 " + board.presses.map(n => n + 1).join("、") + "，就能全亮。" : "九格已全亮，可以同步。"],
      ["打開「錄音索引」，先找出必須相鄰的兩段。",
       nextClip < 0 ? "順序正確，可以同步。" : "第 " + (nextClip + 1) + " 段應該是" + sounds[target.sequence[nextClip] - 1] + "。",
       "順序是 " + target.sequence.map(n => sounds[n - 1]).join("、") + "。"],
    ];
    state.hints++;
    return hints[stage][Math.min(2, state.tip++)];
  }

  function solved(state) {
    const { board: b, target: t, stage } = state;
    if (stage === 0) return b.frequency === t.frequency && b.amplitude === t.amplitude;
    if (stage === 1) return lights(state).every(Boolean);
    if (stage === 2) return t.sequence.every((n, i) => b.clips[i] === n);
    return true;
  }

  function change(state, next, message) {
    if (state.history.length === 100) state.history.shift();
    state.history.push(state.board);
    state.board = next;
    return { kind: "move", message };
  }

  const error = message => ({ kind: "error", message });
  function act(state, raw) {
    const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
    if (text === "指令") return { kind: "guide" };
    if (text === "重玩") return { kind: "restart" };
    if (/^檔案 [1-4]$/.test(text)) {
      const index = Number(text.at(-1)) - 1;
      return index <= state.stage ? { kind: "file", index } : error("完成上一關才能讀取這份檔案。");
    }
    if (state.stage === 3) return error("錄音已復原。打開檔案 4，或開始新一輪。");
    if (state.integrity === 0) {
      if (text !== "修復") return error("完整度歸零。先修復中繼站。");
      state.board = copy(state.initial);
      state.integrity = 100;
      state.history = [];
      state.repairs++;
      return { kind: "repair", message: "中繼站已修復。從這一關重新開始。" };
    }
    if (text === "提示") return { kind: "hint", message: hint(state) };
    if (text === "復原") {
      if (!state.history.length) return error("目前沒有可以復原的操作。");
      state.board = state.history.pop();
      return { kind: "undo", message: "已復原上一步。" };
    }
    const { stage } = state;
    const b = copy(state.board);
    if (text === "同步") {
      if (stage === 2 && b.clips.length < 4) return error("先選好四段聲音再同步。");
      if (!solved(state)) {
        state.integrity -= 25;
        state.mistakes++;
        return { kind: "miss", message: ["波形尚未重合。", "還有燈沒亮。", "錄音順序不符。"][stage] + "完整度 −25%。" };
      }
      state.stage++;
      state.tip = 0;
      state.history = [];
      return { kind: "advance", message: ["訊號已鎖定。維修便箋已解鎖。", "矩陣已通電。打開錄音索引尋找線索。", "四段聲音已接回。收到一封新留言。"][stage] };
    }
    if (stage === 0 && /^調頻 [1-7] [1-4]$/.test(text)) {
      const [, frequency, amplitude] = text.split(" ");
      if (b.frequency === Number(frequency) && b.amplitude === Number(amplitude)) return error("目前已是這組設定。");
      b.frequency = Number(frequency);
      b.amplitude = Number(amplitude);
      return change(state, b, "頻率 " + frequency + " · 振幅 " + amplitude);
    }
    if (stage === 1 && /^點亮 [1-9]$/.test(text)) {
      const n = Number(text.at(-1)) - 1;
      if (b.presses.includes(n)) b.presses.splice(b.presses.indexOf(n), 1);
      else b.presses.push(n);
      return change(state, b, "已切換第 " + (n + 1) + " 格和相鄰燈號。");
    }
    if (stage === 2 && /^片段 [1-4]$/.test(text)) {
      const n = Number(text.at(-1));
      const remove = b.clips.includes(n);
      if (remove) b.clips.splice(b.clips.indexOf(n), 1);
      else b.clips.push(n);
      return change(state, b, (remove ? "已移除" : "已加入") + sounds[n - 1] + "。");
    }
    return error("這一關無法使用這個指令。輸入「指令」查看玩法。");
  }

  return { game, act, lights, documentText, solved, sounds, titles };
})();

if (typeof module !== "undefined") module.exports = Relay;

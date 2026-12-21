"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const dialog = document.querySelector("dialog");
  let state = Relay.game();
  let audio, sound = false;

  function play(notes) {
    if (!sound) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") audio.resume();
      notes.forEach((frequency, i) => {
        const at = audio.currentTime + i * .085;
        const oscillator = audio.createOscillator(), gain = audio.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(.1, at + .013);
        gain.gain.exponentialRampToValueAtTime(.0001, at + .2);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(at);
        oscillator.stop(at + .21);
      });
    } catch {
      sound = false;
      log("此瀏覽器無法播放音效。", "error");
    }
  }

  function log(message, kind = "") {
    const line = document.createElement("p");
    line.textContent = message;
    line.className = kind;
    const area = $("log");
    area.append(line);
    if (area.children.length > 25) area.firstChild.remove();
    area.scrollTop = area.scrollHeight;
  }

  function modal(title, content, label = "返回任務", confirm) {
    $("label").textContent = title;
    if (typeof content === "string") $("copy").textContent = content;
    else $("copy").replaceChildren(content);
    $("confirm").textContent = label;
    $("confirm").onclick = () => {
      dialog.close();
      if (confirm) confirm();
    };
    if (!dialog.open) dialog.showModal();
    $("confirm").focus();
  }

  function files() {
    const list = document.createElement("div");
    Relay.titles.forEach((title, index) => {
      const button = document.createElement("button");
      button.className = "file";
      button.disabled = index > state.stage;
      button.dataset.act = "檔案 " + (index + 1);
      const icon = document.querySelector("#folder svg").cloneNode(true);
      if (button.disabled) icon.firstElementChild.setAttribute("href", "#lock");
      const suffix = document.createElement("small");
      suffix.textContent = "0" + (index + 1);
      button.append(icon, title, suffix);
      list.append(button);
    });
    return list;
  }

  function draw() {
    if (!$("outcome").hidden) Pixels.letter($("message-art"), state.stage === 3);
    else if (state.stage === 0) Pixels.wave($("signal"), state);
  }

  const tasks = ["校準接收器", "接通燈號矩陣", "重組錄音片段"];
  const instructions = [
    "調整頻率和振幅，讓綠色波形貼齊藍線。",
    "每次切換一格和上下左右四個鄰格。點亮全部九格。",
    "依線索選出四段聲音的順序。再選一次即可移除。",
  ];
  function render() {
    const { board, stage, integrity, history } = state;
    const finished = stage === 3;
    const offline = integrity === 0;
    const live = !offline && !finished;
    $("meter").setAttribute("aria-valuenow", integrity);
    $("status").textContent = integrity + "%";
    $("status").closest(".health").classList.toggle("low", integrity <= 25);
    [...$("meter").children].forEach((bar, i) => bar.classList.toggle("lit", i * 5 < integrity));
    [...$("stages").children].forEach((item, i) => {
      if (i === stage) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
      item.classList.toggle("done", i < stage);
      item.firstElementChild.textContent = i < stage ? "✓" : "0" + (i + 1);
    });
    $("folder").lastElementChild.textContent = (stage + 1) + "/4";
    $("available").textContent = "0" + (stage + 1) + " / 04";
    $("files").replaceChildren(files());
    $("task").textContent = finished ? "錄音已復原" : offline ? "訊號中斷" : tasks[stage];
    $("instructions").hidden = !live;
    $("instructions").textContent = instructions[stage] || "";
    $("hint").disabled = !live;
    $("undo").disabled = !live || !history.length;
    $("tuner").hidden = !live || stage !== 0;
    $("switches").hidden = !live || stage !== 1;
    $("recorder").hidden = !live || stage !== 2;
    $("outcome").hidden = live;
    $("submit").dataset.act = finished ? "檔案 4" : offline ? "修復" : "同步";
    $("submit").firstElementChild.textContent = finished ? "讀取最後的留言" : offline ? "修復並重試" : "同步訊號";
    if (!live) {
      $("outcome").querySelector("h4").textContent = finished ? "收到一封給你的信" : "中繼站暫停運作";
      $("outcome").querySelector("p").textContent = finished
        ? "錯誤 " + state.mistakes + " 次　提示 " + state.hints + " 次　修復 " + state.repairs + " 次"
        : "修復後會重置這一關，保留已完成的任務。";
    } else if (stage === 0) {
      $("freq").textContent = board.frequency;
      $("amp").textContent = board.amplitude;
      $("signal").setAttribute("aria-label", "目標有 " + state.target.frequency + " 個波峰，振幅 " +
        state.target.amplitude + " 格。現在有 " + board.frequency + " 個波峰，振幅 " + board.amplitude + " 格。");
      for (const button of document.querySelectorAll("[data-dial]")) {
        const { dial, by } = button.dataset;
        const value = board[dial] + Number(by);
        button.disabled = value < 1 || value > (dial === "frequency" ? 7 : 4);
      }
    } else if (stage === 1) {
      const lights = Relay.lights(state);
      lights.forEach((on, i) => $("lights").children[i].setAttribute("aria-pressed", on));
      $("lit").textContent = "已點亮 " + lights.filter(Boolean).length + " / 9";
    } else {
      for (let i = 0; i < 4; i++) {
        $("order").children[i].textContent = Relay.sounds[board.clips[i] - 1] || "0" + (i + 1);
        $("clips").children[i].setAttribute("aria-pressed", board.clips.includes(i + 1));
      }
    }
    draw();
  }

  function start() {
    $("log").replaceChildren();
    log("中繼站 07 已上線。");
    log("觀測日誌已解鎖。", "advance");
    log("調好波形再同步。同步錯誤會扣 25% 完整度。");
    render();
  }

  function run(text) {
    const event = Relay.act(state, text);
    if (event.kind === "guide") {
      return modal("遊戲指令", [
        "使用畫面按鈕，或在終端機輸入以下遊戲指令。數字為範例。",
        "調頻 2 1　設定頻率與振幅\n點亮 5　　切換燈號與鄰格\n片段 2　　選取或移除聲音\n同步　　　確認這一關的答案",
        "檔案 1　　閱讀站內檔案\n提示　　　逐步顯示線索\n復原　　　回到上一步\n修復　　　完整度歸零後重試\n重玩　　　更換謎題",
        "鍵盤快捷鍵\n← → 調整頻率，↑ ↓ 調整振幅。數字鍵可選擇燈號和片段。按 Esc 關閉這裡。",
      ].join("\n\n"));
    }
    if (event.kind === "restart") {
      return modal("開始新一輪？", "本輪進度會清除，波形、燈號和錄音順序都會改變。", "換一組謎題", () => {
        state = Relay.game(state.round + 1);
        start();
        $("task").focus();
      });
    }
    if (event.kind === "file") {
      return modal("0" + (event.index + 1) + "　" + Relay.titles[event.index], Relay.documentText(state, event.index),
        event.index === 3 ? "再玩一輪" : "返回任務",
        event.index === 3 ? () => run("重玩") : null);
    }
    log(event.message, event.kind);
    if (event.kind === "error" || event.kind === "miss") play([164, 131]);
    else if (event.kind === "advance") play([440, 554, 659, 880]);
    else if (event.kind === "move" && state.stage === 2) {
      const tones = [330, 494, 660, 784];
      play([tones[Number(text.at(-1)) - 1]]);
    }
    else play([523]);
    render();
    if (event.kind === "advance" || event.kind === "repair" || state.integrity === 0) $("task").focus();
  }

  function dial(key, by) {
    const next = { ...state.board };
    next[key] += by;
    run("調頻 " + next.frequency + " " + next.amplitude);
  }
  document.addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.dataset.act) run(button.dataset.act);
    if (button.dataset.dial) dial(button.dataset.dial, Number(button.dataset.by));
  });
  $("command").onsubmit = event => {
    event.preventDefault();
    const command = $("input").value.trim();
    $("input").value = "";
    if (command) run(command);
  };
  $("close").onclick = () => dialog.close();
  $("folder").onclick = () => modal("站內檔案", files());
  $("sound").onclick = () => {
    sound = !sound;
    if (sound) play([440, 660]);
    $("sound").setAttribute("aria-pressed", sound);
    $("sound").querySelector("use").setAttribute("href", sound ? "#volume" : "#muted");
  };
  document.addEventListener("keydown", e => {
    if (dialog.open || e.target === $("input") || e.ctrlKey || e.metaKey || e.altKey ||
        e.isComposing || !state.integrity || state.stage === 3) return;
    if (state.stage === 0 && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      dial(["ArrowLeft", "ArrowRight"].includes(e.key) ? "frequency" : "amplitude",
        ["ArrowLeft", "ArrowDown"].includes(e.key) ? -1 : 1);
    } else if (!e.repeat && state.stage === 1 && /^[1-9]$/.test(e.key)) run("點亮 " + e.key);
    else if (!e.repeat && state.stage === 2 && /^[1-4]$/.test(e.key)) run("片段 " + e.key);
  });

  for (let i = 0; i < 20; i++) $("meter").append(document.createElement("i"));
  for (let i = 1; i <= 9; i++) {
    const button = document.createElement("button");
    button.textContent = i;
    button.dataset.act = "點亮 " + i;
    $("lights").append(button);
  }
  Relay.sounds.forEach((word, i) => {
    const button = document.createElement("button");
    const number = document.createElement("small");
    number.textContent = "0" + (i + 1);
    button.dataset.act = "片段 " + (i + 1);
    button.append(number, word);
    $("clips").append(button);
    $("order").append(document.createElement("span"));
  });

  function resize() {
    Pixels.landscape($("moon"));
    draw();
  }
  window.addEventListener("resize", resize);
  start();
  resize();
})();

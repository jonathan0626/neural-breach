"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const {game, act, verbs, score} = Breach;
  const tasks = ["掃描訊號","辨識頻道","熄滅矩陣","列出檔案","還原記憶","覆寫核心"];
  const modal = $("modal");
  const input = $("cmd");
  const board = $("board");
  const two = n => String(n).padStart(2,"0");
  const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
  let s, history, cursor, draft, nextLevel, frozen, sound = false, context, playback;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function tone(note = 600, duration = .09) {
    if (!sound || !window.AudioContext) return;
    context ??= new AudioContext();
    if (context.state === "suspended") context.resume();
    const osc = context.createOscillator();
    const volume = context.createGain();
    const time = context.currentTime;
    osc.frequency.value = note;
    volume.gain.setValueAtTime(.065,time);
    volume.gain.exponentialRampToValueAtTime(.001,time + duration);
    osc.connect(volume).connect(context.destination);
    osc.start();
    osc.stop(time + duration);
  }

  function log(tag, text, style = "") {
    const line = document.createElement("div");
    const prefix = document.createElement("span");
    prefix.textContent = tag;
    line.append(prefix, document.createTextNode(text));
    line.className = style;
    const output = $("output");
    output.append(line);
    if (output.children.length > 80) output.firstChild.remove();
    output.scrollTop = output.scrollHeight;
  }

  function start(level, challenge) {
    playback?.pause();
    playback = undefined;
    s = challenge || game(Math.floor(Math.random() * 10000), level);
    history = [];
    cursor = 0;
    draft = "";
    frozen = false;
    input.value = "";
    input.disabled = false;
    $("send").disabled = false;
    $("hint").disabled = false;
    $("level").value = String(level);
    $("output").replaceChildren();
    $("feedback").textContent = "";
    $("id").textContent = s.id;
    log("[ BOOT ]", "Neural interface initialized.");
    log("[ LINK ]", "GHOST_06  //  Session " + s.id, "success");
    log("[ WARN ]", "Memory core sealed. Six locks active.", "warn");
    log("[ SYS  ]", "Type help for commands or scan to begin.");
    render();
    if (matchMedia("(pointer:fine)").matches) input.focus({preventScroll:true});
  }

  function show(label, title, html, action = "", level = s.difficulty, cancel = "返回") {
    nextLevel = level;
    $("label").textContent = label;
    $("title").textContent = title;
    $("message").innerHTML = html;
    $("confirm").hidden = !action;
    $("confirm").textContent = action;
    $("cancel").textContent = cancel;
    modal.showModal();
    syncPlayback();
  }

  function guide() {
    show("REFERENCE", "終端指令", `
      <p>找回 GHOST_06 的記憶。點選畫面或在終端輸入指令。按 ↑ 翻閱紀錄，按 ↓ 回到最後一筆之後可接著輸入未送出的指令。</p>
      <dl>
        <dt>scan</dt><dd>展開訊號</dd>
        <dt>replay B0626</dt><dd>掃描前輸入任務 ID，和朋友挑戰同一局</dd>
        <dt>analyze A1</dt><dd>選擇頻道</dd>
        <dt>crack 3</dt><dd>切換第 3 格及相鄰格。也可用方向鍵移動，空白鍵切換。</dd>
        <dt>undo / reset</dt><dd>復原一步或重置矩陣</dd>
        <dt>ls</dt><dd>列出遊戲檔案</dd>
        <dt>read echo.log</dt><dd>讀取指定紀錄</dd>
        <dt>play / tap 2</dt><dd>播放或按下第 2 鍵</dd>
        <dt>override 數字</dt><dd>送出最終序列</dd>
        <dt>hint / clear</dt><dd>提示或清空終端</dd>
      </dl>
      <p>答錯扣 ${s.level.damage}% 完整度，歸零即結束。矩陣提示先給線索，再標出最短解法的下一格。每次解題提示扣 65 分，重播、重置和多餘步數也會降低得分。所有指令只控制遊戲。</p>`);
  }

  function restart(level) {
    if (!s.stage || frozen) return start(level);
    show("RESET", "開始新任務？", "<p>目前進度將清除，新任務會重新排列所有謎題。</p>", "重新開始", level);
  }

  function hud() {
    $("status").textContent = s.integrity + "%";
    $("meter").setAttribute("aria-valuenow", s.integrity);
    $("meter").classList.toggle("low", s.integrity <= 40);
    $("meter").innerHTML = Array.from({length:20}, (_,i) =>
      '<i class="' + (i * 5 < s.integrity ? "full" : "") + '"></i>').join("");
    $("count").textContent = two(s.stage) + " / 06";
    $("stages").innerHTML = tasks.map((name,i) => `
      <li ${i < s.stage ? 'class="done"' : i === s.stage ? 'aria-current="step"' : ""}>
        <b>${i < s.stage ? "✓" : two(i + 1)}</b> ${name}<small>${verbs[i]}</small>
      </li>`).join("");
  }

  // Only constants and generated board values become markup. All player text
  // is rendered as text nodes in the terminal.
  const button = (cmd, text, css = "") =>
    `<button data-cmd="${cmd}" class="${css}">${text}</button>`;
  const glyphs = list => '<span class="glyphs">' + list.join(" ") + "</span>";
  const row = items => '<div class="row">' + items.join("") + "</div>";
  const action = (cmd, name) => button(cmd, name + " <small>/ " + cmd + "</small>" + icon("arrow"),"primary");
  function scene() {
    const {key, level} = s;
    switch (s.stage) {
      case 0: return [
        "GHOST_06 的記憶遭到封鎖。找出隱藏訊號，解除六道鎖。",
        '<canvas id="wave" width="1280" height="240" aria-hidden="true"></canvas>' +
        action("scan","開始掃描"), "scan",
      ];
      case 1: return [
        "把下方序列向左輪移 " + s.shift + " 格，移出的符號接到右邊。選出結果。",
        '<div class="clue">' + glyphs(key) + "</div>" +
        '<div class="signals">' + s.signals.map(x => button("analyze " + x.tag,
          "<b>" + x.tag + "</b>" + glyphs(x.symbols))).join("") + "</div>", "analyze 頻道",
      ];
      case 2: return [
        "按一下會切換該格和上下左右。讓所有亮格熄滅。",
        '<div role="group" aria-label="燈格，方向鍵移動，空白鍵切換" class="matrix m' + level.size + '">' + s.cells.map((on, i) =>
          `<button tabindex="${i ? -1 : 0}" aria-label="第 ${i + 1} 格" aria-pressed="${on}" data-cmd="crack ${i+1}">${i+1}</button>`
        ).join("") + "</div>" + row([button("undo","復原"),s.moves.length + " 步",button("reset","重置")]), "crack 格號",
      ];
      case 3: return [
        "矩陣已解除。列出記憶庫中的紀錄，尋找頻道 " + s.target + " 的檔案。",
        '<div class="clue">ARCHIVE &nbsp; / &nbsp; ' + s.target + '</div>' + action("ls","列出檔案"), "ls",
      ];
      case 4: {
        if (!s.fileOpen) return [
          "選擇帶有 " + s.target + " 標記的檔案，開啟記憶片段。",
          '<div class="files">' + s.files.map(x => button("read " + x.name, "<b>" + x.tag + "</b>" + x.name + icon("arrow"))).join("") + "</div>", "read 檔名",
        ];
        const way = s.reverse ? "倒序" : "依序";
        return [
          "記住 " + s.memory.length + " 個亮起的數字，播放結束後「" + way + "」按下。",
          '<div class="pads">' + [1,2,3,4,5,6].map(n => button("tap " + n, n)).join("") + "</div>" +
          row([button("play",s.plays ? "重新播放" : "播放序列","primary"),
            '<span id="beat" aria-live="polite">' + way + " " + s.progress + " / " + s.memory.length + "</span>"]),
          s.plays ? "tap 數字" : "play",
        ];
      }
      case 5: return [
        "對照下方按鍵，依序輸入每個符號代表的數字。",
        '<div class="clue">' + glyphs(s.order.map(i => key[i])) + '</div><div class="keys">' +
        key.map((g,i) => button("digit " + s.map[i], glyphs([g]) + s.map[i])).join("") +
        "</div>" + row([button("erase","退格"),'<strong id="digits">' +
          s.digits.padEnd(key.length,"·") + "</strong>",button("submit","送出","primary")]), "override 數字",
      ];
    }
  }

  function render() {
    hud();
    $("step").textContent = two(Math.min(s.stage + 1, 6)) + " / 06";
    $("hint").hidden = [0,3].includes(s.stage);
    if (frozen) {
      const won = s.stage === 6;
      $("task").textContent = won ? "ACCESS GRANTED" : "SIGNAL LOST";
      $("instructions").textContent = won ? "記憶已復原。GHOST_06 再度上線。" : "完整度歸零。重新連接以開始下一局。";
      $("hint").hidden = true;
      board.innerHTML = '<div class="clue">SCORE &nbsp; ' + score(s) + "</div>" +
        row([button("retry","同題再戰"), button("new","新任務","primary")]);
      input.disabled = true;
      $("send").disabled = true;
      return;
    }
    $("task").textContent = tasks[s.stage];
    const [instructions, markup, prompt] = scene();
    $("instructions").textContent = instructions;
    input.placeholder = prompt;
    const previous = board.contains(document.activeElement) ? document.activeElement.dataset.cmd : null;
    board.innerHTML = markup;
    if (previous) {
      const focus = [...board.querySelectorAll("button")].find(el => el.dataset.cmd === previous);
      (focus || $("task")).focus({preventScroll:true});
    }
    if (!s.stage) Pixels.wave($("wave"));
  }

  // Keep a single tab stop so Undo is one Tab away, even on a 5 × 5 board.
  function selectTile(tile) {
    for (const cell of tile.parentElement.children) cell.tabIndex = cell === tile ? 0 : -1;
  }
  board.addEventListener("focusin", event => {
    if (event.target.matches(".matrix button")) selectTile(event.target);
  });
  board.addEventListener("keydown", event => {
    const tile = event.target;
    if (!tile.matches(".matrix button") || event.altKey || event.ctrlKey || event.metaKey) return;
    const cells = tile.parentElement.children;
    const size = s.level.size;
    const index = [...cells].indexOf(tile);
    let next = index;
    switch (event.key) {
      case "ArrowLeft": if (index % size) next--; break;
      case "ArrowRight": if (index % size !== size-1) next++; break;
      case "ArrowUp": next -= size; break;
      case "ArrowDown": next += size; break;
      default: return;
    }
    event.preventDefault();
    cells[next]?.focus();
  });

  function markHint(number) {
    const old = board.querySelector(".suggested");
    old?.classList.remove("suggested");
    old?.removeAttribute("aria-describedby");
    if (!number) return;
    const tile = board.querySelector('[data-cmd="crack ' + number + '"]');
    tile.classList.add("suggested");
    tile.setAttribute("aria-describedby","feedback");
    selectTile(tile);
    if (document.activeElement !== input) {
      $("feedback").scrollIntoView({block:"nearest"});
      tile.scrollIntoView({block:"nearest"});
    }
  }

  function syncPlayback() {
    if (document.hidden || modal.open) playback?.pause();
    else playback?.resume();
  }
  document.addEventListener("visibilitychange", syncPlayback);
  modal.addEventListener("close", syncPlayback);

  function play(current) {
    const interval = [900,740,580][current.difficulty] + (motion.matches ? 250 : 0);
    const pads = [...board.querySelectorAll(".pads button")];
    const beat = $("beat");
    const lock = value => {
      for (const btn of board.querySelectorAll("button")) btn.disabled = value;
      $("hint").disabled = value;
    };
    // Only time spent looking at the board counts, including the final flash.
    let timer, due, remaining = 300, index = 0, lit;
    function pause() {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      remaining = Math.max(0, due - performance.now());
    }
    function resume() {
      if (timer !== undefined) return;
      due = performance.now() + remaining;
      timer = setTimeout(step, remaining);
    }
    function step() {
      timer = undefined;
      if (s !== current) return;
      if (lit) {
        lit.classList.remove("flash");
        lit = undefined;
        remaining = interval * .26;
      } else if (index < current.memory.length) {
        const n = current.memory[index++];
        lit = pads[n-1];
        lit.classList.add("flash");
        beat.textContent = "第 " + index + " 拍 · " + n;
        tone(300 + n * 90,.22);
        remaining = interval * .74;
      } else {
        playback = undefined;
        current.watching = false;
        lock(false);
        beat.textContent = (s.reverse ? "倒序" : "依序") + " 0 / " + s.memory.length;
        $("feedback").className = "success";
        $("feedback").textContent = "播放結束，換你了。";
        return;
      }
      syncPlayback();
    }
    lock(true);
    playback = {pause, resume};
    syncPlayback();
  }

  function run(raw) {
    if (!raw.trim()) return;
    if (raw === "new" && frozen) return start(s.difficulty);
    if (raw === "retry" && frozen) return start(s.difficulty, Breach.replay(s.id));
    if (!s.stage && /^replay\b/i.test(raw)) {
      const challenge = Breach.replay(raw.trim().split(/\s+/).slice(1).join(" "));
      if (challenge) return start(challenge.difficulty, challenge);
      $("feedback").className = "bad";
      $("feedback").textContent = "請輸入任務 ID，例如 replay B0626。";
      return;
    }
    if (s.stage === 5 && !frozen) {
      if (/^digit [1-9]$/.test(raw) || raw === "erase") {
        s.digits = raw === "erase" ? s.digits.slice(0,-1) : (s.digits + raw.at(-1)).slice(0,s.key.length);
        $("digits").textContent = s.digits.padEnd(s.key.length,"·");
        tone(470);
        return;
      }
      if (raw === "submit") raw = "override " + s.digits;
    }
    const {kind, text, tile} = act(s, raw);
    if (kind === "help") return guide();
    if (kind === "clear") return $("output").replaceChildren();
    const bad = ["error","miss","lost"].includes(kind);
    log("~$", raw, "cmd");
    log(bad ? "[ ! ]" : "[ + ]", text, bad ? "bad" : "success");
    $("feedback").className = bad ? "bad" : tile ? "suggestion" : "success";
    $("feedback").textContent = ["error","hint","miss"].includes(kind) ? text : "";
    if (s.stage === 2) markHint(tile);
    tone(bad ? 145 : kind === "advance" ? 895 : 490, bad ? .26 : .11);
    if (kind === "error" || kind === "hint" ||
        (kind === "info" && raw.trim().toLowerCase() !== "reset")) return;
    frozen = ["won","lost"].includes(kind);
    render();
    if (kind === "play") play(s);
    if (frozen) {
      show("SESSION " + s.id, $("task").textContent,
        "<p>" + $("instructions").textContent + '</p><div class="clue">SCORE &nbsp; ' + score(s) +
        "</div><p>" + s.level.name + " · 完整度 " + s.integrity + "% · 提示 " + s.hints + " 次</p>",
        "新任務", s.difficulty, "查看紀錄");
      const code = document.createElement("p");
      code.className = "challenge";
      code.textContent = "replay " + s.id;
      $("message").append("把這行指令分享給朋友，一起挑戰。", code);
      $("message").insertAdjacentHTML("beforeend", button("retry","同題再戰","retry"));
    }
  }

  function send() {
    const raw = input.value.trim();
    if (!raw) return;
    history.push(raw);
    if (history.length > 40) history.shift();
    cursor = history.length;
    draft = "";
    input.value = "";
    run(raw);
  }
  input.addEventListener("keydown", e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter") send();
    if (["ArrowUp","ArrowDown"].includes(e.key)) {
      if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
      const next = Math.min(history.length, Math.max(0, cursor + (e.key === "ArrowUp" ? -1 : 1)));
      if (next === cursor) return;
      e.preventDefault();
      if (cursor === history.length) draft = input.value;
      cursor = next;
      input.value = history[cursor] ?? draft;
    }
  });
  document.addEventListener("click", event => {
    const btn = event.target.closest("[data-cmd]");
    if (btn?.dataset.cmd === "retry" && modal.open) modal.close();
    if (btn) run(btn.dataset.cmd);
  });
  $("send").onclick = send;
  $("sound").onclick = () => {
    sound = !sound;
    $("sound").setAttribute("aria-pressed", String(sound));
    $("sound").innerHTML = icon(sound ? "volume" : "muted");
    tone();
  };
  $("level").onchange = e => {
    const level = Number(e.target.value);
    e.target.value = String(s.difficulty);
    restart(level);
  };
  $("restart").onclick = () => restart(s.difficulty);
  $("cancel").onclick = () => modal.close();
  $("confirm").onclick = () => { modal.close(); start(nextLevel); };
  start(1);
})();

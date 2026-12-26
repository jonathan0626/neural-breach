<picture>
  <source media="(max-width: 640px)" srcset="./docs/images/cover-mobile.webp">
  <img src="./docs/images/cover.webp" width="100%" alt="Neural Breach · GHOST_06 terminal puzzle">
</picture>

<p align="center">
  <a href="https://jonathan0626.github.io/neural-breach/"><img src="./docs/images/demo.svg" width="232" alt="Play Neural Breach in your browser"></a>
  <br>
  <sub>Play with touch or the keyboard. Sound is optional.</sub>
</p>

Six locks stand between **GHOST_06** and its memories. Trace a signal, switch off a grid of lights and play back the missing sequence in a fictional hacker terminal.

<p align="center">
  <a href="#play-a-round">How to play</a> &nbsp;·&nbsp;
  <a href="#play-offline">Play offline</a> &nbsp;·&nbsp;
  <a href="./docs/desktop.webp">Desktop</a> &nbsp;·&nbsp;
  <a href="./docs/mobile.webp">Mobile</a> &nbsp;·&nbsp;
  <a href="https://github.com/jonathan0626/neural-breach/archive/refs/heads/main.zip">Download ZIP</a>
</p>

<picture>
  <source media="(max-width: 520px)" srcset="./docs/mobile.webp">
  <img src="./docs/desktop.webp" width="100%" alt="Neural Breach terminal with a cyan GHOST_06 display, integrity meter and interactive mission controls">
</picture>

## Play a round

Tap **開始掃描** or type `scan`. The interface pairs Traditional Chinese instructions with English game commands. Type `help` for controls. Press ↑ to recall a command and ↓ past the newest entry to resume your unfinished line.

| Stage | What to do |
| --- | --- |
| Signal | Rotate the symbols mentally and choose the matching channel. |
| Matrix | Switch off every light. Each press also toggles the squares directly above, below and to either side. Use `undo` or `reset` to try another route. |
| Archive | Find the recording with your channel tag and repeat its flashing pattern. |
| Core | Match the final symbols to digits before integrity runs out. |

| Difficulty | Grid | Memory | Wrong answer |
| --- | --- | --- | --- |
| 入門 · Easy | 3 × 3 | 4 beats | −15% |
| 標準 · Standard | 4 × 4 | 5 beats | −20% |
| 極限 · Expert | 5 × 5 | 7 beats, reversed | −34% |

**Challenge a friend.** Before the first scan, enter `replay B0626` for a shared standard board or `replay C0626` for expert. Every result includes a replay code. Try **同題再戰** to improve your score or **新任務** to draw a new board.

**Stuck on the matrix?** The first hint gives a clue. Ask again to mark the next tile in amber and see the fewest moves left from your current position. Each new hint takes your moves, undos and resets into account. From the hint button, press Tab to focus the suggested tile. Use the arrow keys to move, Space or Enter to toggle, and Tab again to reach Undo.

Each puzzle hint costs 65 points. Extra moves, resets and repeated playback also cost points. Switching tabs or opening Help pauses the recording mid-beat. It resumes when the board is visible again, with no replay penalty. Wrong answers reduce integrity. At zero, the session ends.

## Play offline

Download the ZIP, extract it and open [index.html](index.html) in a modern browser. Keep the scripts, stylesheet and ghost artwork together. Everything runs locally. The terminal accepts only game actions and never reads your files or sends commands to another system.

## Build and test

Use Node.js 22 or 24. No packages are needed.

```sh
node tools/build-demo.cjs
node --test tests/relay.test.cjs tests/build.test.cjs
```

[relay.js](relay.js) generates reproducible boards and tracks the rules and score. [console.js](console.js) connects the terminal and touch controls. [pixels.js](pixels.js) draws the waveform and scanner display.

The tests play 900 generated boards across the three difficulties, check shortest routes against an independent search and cover puzzle recovery, replay codes, failure states and the six-file Pages build in `dist/`.

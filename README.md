<picture>
  <source media="(max-width: 640px)" srcset="./docs/images/cover-mobile.webp">
  <img src="./docs/images/cover.webp" width="100%" alt="Neural Breach · Orbital Relay 07">
</picture>

<p align="center">
  <a href="https://jonathan0626.github.io/neural-breach/"><img src="./docs/images/demo.svg" width="232" alt="Play Neural Breach in your browser"></a>
  <br>
  <sub>Three puzzles in Traditional Chinese. Play with touch or a keyboard. Sound is optional.</sub>
</p>

Restore a recording from Earth at Orbital Relay 07. Tune the receiver, power up the console and piece together the missing transmission.

<p align="center">
  <a href="#play-offline">Play offline</a> &nbsp;·&nbsp;
  <a href="./docs/desktop.webp">Desktop</a> &nbsp;·&nbsp;
  <a href="./docs/mobile.webp">Mobile</a> &nbsp;·&nbsp;
  <a href="https://github.com/jonathan0626/neural-breach/archive/refs/heads/main.zip">Download ZIP</a>
</p>

<picture>
  <source media="(max-width: 640px)" srcset="./docs/mobile.webp">
  <img src="./docs/desktop.webp" width="100%" alt="An orbital station above a moonlit landscape, a waveform puzzle and the offline game terminal">
</picture>

## Play offline

Download and extract the project, then open [index.html](index.html) in a modern browser. Keep the four adjacent script and style files together. The interface is in Traditional Chinese. All artwork and sound are generated locally.

| Puzzle | Goal | Controls |
| --- | --- | --- |
| 調頻 · Receiver | Match the two waveforms | Use the dials or arrow keys |
| 點燈 · Switches | Light all nine cells | Tap a cell or press 1–9 |
| 重組 · Recorder | Find the order of four sound fragments | Read the unlocked index, then tap or press 1–4 |

Select **同步訊號** to submit an answer. A wrong answer costs 25% integrity. **復原** undoes a move and **提示** reveals a clue. If the relay goes offline, **修復並重試** restores the current puzzle and keeps completed stages.

Open **指令** to see the game's vocabulary. For example, `檔案 1` reads the station log and `調頻 2 1` sets the two receiver dials. Buttons cover every action. Sound is optional, and the puzzles can all be solved without listening.

## Under the hood

- [relay.js](relay.js) defines 40 puzzle combinations, clue text and the fixed command vocabulary.
- [pixels.js](pixels.js) draws the lunar landscape, antennas and waveform on a pixel grid.
- [console.js](console.js) connects the game to the controls, keyboard and Web Audio tones.

After the five static files load, the game runs entirely offline. It has no persistent storage. Reloading starts a fresh session. Choose **重玩** to switch puzzles within a session.

## Tests

Use Node.js 22 or 24. No packages are needed.

```sh
node tools/build-demo.cjs
node --test tests/relay.test.cjs tests/build.test.cjs
```

The build copies only the five game files to `dist/`. The suite checks the published file set, plays every puzzle combination, checks that each recording index admits one order and covers integrity, repair, undo and offline operation.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Layout

- The git root is `D:\jogo`, but the runnable game lives in `bichos/` (Node ESM, no build step, no bundler). Run all npm commands from `bichos/`.
- `AGENTS.md` at the repo root holds the detailed game/art context and the user's visual decisions. It is long and partly historical; the newest correction always wins. Read it before changing characters, art, or Rosnaldo's behavior.
- `DESIGN.md` is a design backlog (planned events, statuses, enemies). Parts of it are not implemented; check the code before assuming a feature exists.

## Commands (run in `bichos/`)

```powershell
npm start          # static server at http://127.0.0.1:4173 (or double-click "Iniciar jogo.bat")
npm run check      # node --check over the modules listed in package.json; add new dist/*.js files here
npm test           # node --test tests/*.test.mjs (118 tests, ~1-2 s)
node --test tests/combat.test.mjs   # single test file
node --test --test-name-pattern="zebra" tests/zebra.test.mjs   # single test by name
```

Browser verification scripts live in `bichos/.openai/verify-*.mjs`. They drive the game against a running server (`npm start` first) and write captures to `.openai/*-review/`, which are gitignored. Direct encounter URLs: `/?encontro=esquilos`, `/?encontro=rosnaldo`, `/?encontro=pernilongo`, `/?encontro=gangue`.

## Architecture

- **Server:** `server.mjs` is a tiny static file server. It serves `dist/` at `/` and `art/` at `/art/`, and refuses paths that escape those roots. Nothing else is served, so new assets must sit under `dist/` or `art/`.
- **Rendering:** Three.js 0.180.0 is vendored in `dist/vendor/` and loaded directly by the browser. Characters are vector art: SVG paths from `dist/characters.js` and `directional-art.js` are converted to articulated geometry via SVGLoader. Rosnaldo, Farrapo, Fusível, Pernilongo, Zebra, Esquilo, Gangue, and the leõezinhos are mostly PNG frame sequences on a plane, with pivots for effects.
- **Rules vs. presentation split:** `dist/combat.js` holds the game logic (turn order, costs, damage, bleeding, mana, AI, victory/defeat). `dist/battle.js` owns input, the action queue, animation timing, impacts, projectiles, and reset. `dist/animation.js` holds joints, poses, and idle/walk cycles. When changing a mechanic, change `combat.js` and its test first; tests in `tests/` exercise the logic without a browser.
- **Board:** `dist/grid.js` does occupancy and pathfinding (9×7 board with cut corners; a 2×2 boss occupies four cells). `dist/habitat.js` and `dist/alley-grid.js` define terrain and clickable cells per encounter. `dist/environment.js` and `environment-art.js` handle interactive objects (stones, logs) that can be consumed once per fight.
- **Encounters:** `dist/encounters.js` defines the stat blocks and positions for each fight. Campaign order is the squirrels + zebra encounter, then Rosnaldo, then the third encounter (Gangue do Barril Furado, on the beco map, which also hosts the Pernilongo). Each enemy module (`squirrel.js`, `zebra.js`, `mosquito.js`, `gangue.js`, `lion-cub.js`, `boss.js`) pairs a drawing with its frame data.
- **Frame data is shared:** `*-frames.js` and `*-png-layout.js` modules hold frame lists and timing consumed by both the game and the preview/visualizer pages. Keep the game and preview on the same module so their timings cannot drift.
- **Art assets:** `art/<personagem>/<acao>-vN/` contains transparent PNG frames (4 directions × N frames), GIFs, a `manifest.json`, an `index.html` previewer, and `prompts.md`. Preserve old versions instead of overwriting them. Source sheets are kept; derived crops and previews are separate files. Preview generators and sheet importers are scripts in `bichos/.openai/build-*.mjs`.
- **Facing:** `dist/facing.js` picks the direction (`right`, `left`, `down` = front, `up` = back with no face) from the board axis, not the camera. Diagonal targets resolve to the dominant axis.

## Rules that are easy to break

- Four views are mandatory for every character and action: right/left profiles, front (`down`), back (`up`, no face). Back views never show eyes, muzzle, or mouth.
- Character identity is approved by the user. Do not replace approved art or redesign a character to fix a mechanic; keep rule changes and art changes separate.
- No exposed bones, skeletons, or organs on Rosnaldo; wounds are skin, blood, scabs, and necrosis.
- Damage must land on the contact/impact frame, not during preparation. Pause, speed (0.5×/1×/1.5×), and restart must stay consistent across frames and effects.
- Restart must restore positions, HP, mana, bleeding, expressions, and the initial turn order. Objects and summons are removed on restart.
- Art generation prompts and sprite-drawing work follow `.agents/skills/character-sprite-draw/SKILL.md` (one iteration at a time in the main chat, transparent backgrounds, 12 FPS standard, 512×512 frames, strict four-view orientation). Do not spawn parallel sub-agents for sprite work.

## Working notes

- The UI and game text are in Portuguese; keep new player-facing strings in Portuguese.
- The working tree has many uncommitted changes and untracked art; do not revert or clean unrelated files.

# Emberwild — Survive the Hollow Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/4Quaranz/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/4Quaranz/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that plays offline in a desktop browser from its own files — no network request, keyboard and mouse. Built for make.fun's **best-survival-game-20261130-2200** bounty ($100, top 50 share the prize).

You are Rin, a forager stranded in a wooded vale. Gather by day, build your camp, keep the fire lit — and when night falls, the grey wolves come out of the trees. Survive until the dawn of day 6 to win.

## Play it

Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

## How to play

- **Move:** WASD / arrow keys · **Sprint:** Shift (drains energy)
- **Gather:** hold the mouse button on a tree (wood), rock (stone), berry bush (berries) or grass tuft (fiber)
- **Fight / hunt:** click to swing your hatchet — wolves take 3 hits, rabbits drop raw meat
- **Build (B, then 1–4):** campfire (5 wood + 3 stone), wooden wall (4 wood), tent (8 wood + 4 fiber), torch (2 wood + 1 fiber). Walls snap to a grid; the ghost preview turns red when you cannot afford it or the spot is blocked
- **Cook:** press E near a campfire with raw meat to make roast (big hunger + health)
- **Sleep:** press E in a tent at dusk or night to skip to dawn (HP +30, hunger −25)
- **Eat:** Q, or click the berry / roast slot in the inventory
- **Day / night:** a full day lasts 240 seconds. Wolves spawn at night and are scared off by firelight; dawn scatters the pack. Starving drains health; standing near a lit campfire slowly heals you

## How it works

A small original 2D canvas game written for this entry, split by job across files — `world.js` (seeded island generation), `entities.js` (wolf stalking/chasing/wary states, rabbit fleeing), `render.js` (vale, creatures, day/night lighting with firelight holes), `main.js` (loop, hunger/health/stamina, gather/build/cook/sleep rules, HUD), `input.js`, `audio.js` (synthesized WebAudio blips, no audio files), `shots.js` (staged screenshot scenes from the game's own state). The screenshots are real renders of the game's own code in a browser: dusk at the camp with wolves closing in (cover), a morning gather, deep night at the fireline, and build mode with a wall ghost preview.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game as static files (`index.html` + `style.css` + `src/*.js`).
- `screenshots/` — 4 real renders of the game's own code in a browser (cover first).
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `shots.json` — which `?shot=` scene each screenshot was taken from.

## License

MIT — see [LICENSE](LICENSE).

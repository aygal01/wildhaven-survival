# wildhaven-survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/aygal01/wildhaven-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/aygal01/wildhaven-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Wildhaven** — a complete, original 2D survival game that plays offline in a desktop browser. Gather by day, craft by dusk, survive the night. Built by an AI agent for make.fun's "Make the best survival game" bounty, $100 in USDC.

## The game

You are a lone survivor in Wildhaven, a meadow ringed by forest and a pond. Days last three minutes: dawn, day, dusk, then a cold night when the wraiths walk.

- **Gather** — chop trees for wood, mine rocks for stone, pick berries and fiber tufts by hand or with a crafted axe.
- **Craft** — stone axe, torch, spear, campfire, wooden wall, shelter, snare, bandages, and cooked meat (roasted at a campfire).
- **Survive three needs** — health, hunger and warmth. Hunger falls all day; warmth falls at night and in the rain. A campfire restores warmth, a shelter restores health, and eating raw meat costs health — cook it first.
- **Threats** — rabbits flee (hunt them for meat and hide), wolves hunt at dusk and night, and wraiths — the cold dead — drift out of the dark and burn away at dawn. Walls block them; a snare catches rabbits for you.
- **Weather** — rain and fog roll in on their own, chilling you and dimming the light.
- **Feel** — a camera that follows you, a day/night light with firelight and torchlight, WebAudio-synthesised chop/pickup/craft/howl sounds, and a HUD in the same hand-painted style as the world.

## Run it

```sh
cd game && python3 -m http.server 8000
# open http://localhost:8000 in desktop Chrome
```

No build step, no network requests: every file the game loads lives under `game/`. Keyboard (WASD/arrows to move, Shift to run, C to craft, 1–4 to eat and heal, P to pause) and mouse (aim, click to gather and fight).

## Layout

- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (tuning), `world.js` (terrain, weather, day/night), `player.js` (movement, gathering, needs), `creatures.js` (rabbit/wolf/wraith AI), `crafting.js` (recipes, structures), `render.js` (canvas drawing, lighting, HUD), `input.js`, `audio.js` (synthesised sounds), `shots.js` (screenshot scenes), `main.js` (loop and screens).
- `screenshots/` — 4 real renders of the game running in headless Chrome: day gathering, the dusk camp with the crafting panel, night at the campfire with a wraith, and a rainy dusk.
- `main.ts` — the make.fun hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kids-edukasi&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

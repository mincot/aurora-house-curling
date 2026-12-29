# aurora-house-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/mincot/aurora-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/mincot/aurora-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Aurora House Curling Club** — a complete curling game in the browser: Ember
vs Glacier under the northern lights. Aim with the mouse, set honest weight
(guard, draw, hack, takeout, peel), choose the turn, deliver, then sweep the
stone longer and straighter while it curls late toward the button. Eight
stones each an end, hammer and blank-end rules, the free guard zone, hog and
back lines, an AI skip that reads the house and searches its shot by
simulating the real physics, two-player hot-seat, practice ice, synthesised
rink sound, and a camera that glides from the full sheet into the house.

Bounty: https://make.fun/bounty/best-curling-game-20261228-2125

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

The game is static files under `game/` and plays offline with no network
request. Tests for the physics, rules and AI:

```sh
node --test tests/curling.test.mjs
```

Hand-in (copies `game/` and `screenshots/` out and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it is built

- `game/src/config.js` — sheet geometry, teams, shot feel
- `game/src/physics.js` — sliding, curl, sweeping, collisions, shot simulation
- `game/src/rules.js` — scoring, hammer, free guard zone, delivery order
- `game/src/ai.js` — the opposing skip: reads the house, searches by simulation
- `game/src/render.js` — the rink, house, stones, sweepers and brush trail
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised granite rumble, clacks and chimes
- `game/src/main.js` — match flow and the frame loop
- `game/src/shots.js` — deterministic screenshot scenes

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>

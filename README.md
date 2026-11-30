# Embervale — Survive the Long Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Atuyman/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Atuyman/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An original 2D survival game for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200). You are Wren, keeper of Embervale — gather by day, build before dark, and survive the wolves that come with the night.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open it in desktop Chrome. No network requests, no build step.

- **Move:** WASD / arrow keys
- **Gather / attack:** E or mouse click near a tree, rock, bush, or grass tuft (or a wolf)
- **Eat:** Q — berries restore hunger and health; raw meat fills hunger at a cost
- **Build:** 1 Campfire (5 Wood + 3 Stone), 2 Lean-to (8 Wood + 4 Fiber), 3 Spike fence (4 Wood + 2 Stone)
- **Pause:** P · **Sound:** M · **Restart after game over:** R

## Survive

- A full day lasts about 120 seconds: gather wood, stone, berries, and fiber while the sun is up.
- Hunger drains constantly, faster at night. At zero hunger, health drains.
- Wolves spawn after dark and hunt you. A campfire's light keeps them at bay; a lean-to heals you through the night; a spike fence wounds wolves that touch it. A slain wolf drops raw meat — food with a price.
- Survive as many days as you can. Your score is days survived plus wolves driven off.

## Entry

- `main.ts` — the Node 22 program that hands the game in (copies `game/` and `screenshots/`, writes `dossier.json` with `vendor/makefun-game.ts`).
- `game/` — the playable game, static files only.
- `screenshots/` — four real renders of the game (day, night, building, threat).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Run it locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

## License

MIT — see [LICENSE](LICENSE).

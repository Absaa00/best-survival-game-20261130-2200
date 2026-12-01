# Emberfall — Survive the Long Night

[![make.fun](https://img.shields.io/badge/built%20for-make.fun-orange)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete original survival game, built for the [make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200). It runs in a desktop browser from static files with no network request, played with keyboard and mouse.

## The game

You wake on a seeded island at dawn with an axe, an empty pack and one
job: live through the night. Gather wood, stone, berries and fiber by day,
build a campfire and walls by dusk, and hold the firelight after dark while
wolves hunt in packs that grow with every day you survive.

- **Day / night cycle** — dawn, day, dusk and night change the light, the
  danger and the music of the island; a howl marks every nightfall.
- **Health + hunger** — hunger drains as you work; starving hurts, a full
  belly slowly heals. Eat berries, cook raw meat at a campfire.
- **Inventory** — wood, stone, berries, fiber, raw meat, cooked meat, in a
  six-slot hotbar (keys 1–6).
- **Gather + build** — chop trees, mine rocks, pick berry bushes; spend
  what you gathered on campfires (light + cooking), wooden walls (they
  block wolves, and wolves chew through them) and torches.
- **Threat on screen** — wolves spawn at the island's edge after dark,
  chase you, and shy away from campfire light. Kill one and it drops meat.
- **Sound** — every effect is synthesized in WebAudio; no audio files. M mutes.

## Controls

| Key / mouse | Action |
| --- | --- |
| WASD / arrows | Move |
| Click | Chop / mine / pick / swing at a wolf |
| E | Eat a berry (or cooked meat) |
| F | Cook raw meat at a nearby campfire |
| C / V / T | Place campfire / wood wall / torch (click a tile) |
| 1–6 | Select inventory slot |
| M | Mute |
| R | Restart after falling |

## Play it

Serve `game/` with any static server and open `game/index.html`, for example:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored make.fun library (`vendor/makefun-game.ts`, copied from the kit
unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, staged with
`?shot=start|gather|night|build` (see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).

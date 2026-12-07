# Monsoon Cup — Rain Soccer

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/aslfahim/soccer-game-aimcuk/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/aslfahim/soccer-game-aimcuk/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A rain-soaked 5v5 soccer game for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600).
The Monsoon Mariners host the Stormbreakers for three minutes in a storm:
the pitch is slippery, every touch slides long, turns are slow, and stamina
drains faster in the rain.

## Play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and visit
http://localhost:8080). You control the ringed Mariner; the AI drives the
other nine players, and both teams play themselves if you never touch a key.

- **WASD / arrows** — move (slow turns on wet grass)
- **SPACE** — shoot (shots rise off the turf)
- **X or click** — pass to a mate
- **C** — slide tackle (costs stamina, wins loose balls)
- **SHIFT** — sprint (drains stamina fast in the rain)
- **R** — play again after full time · **M** — mute

## What is in the game

- A full 3:00 match with kick-off, goals, a final whistle and a full-time screen
- Slippery-pitch physics: long slides, slow turns, a ball that rolls and rolls
- Passing, pressing, shooting, sliding tackles and a goalkeeper who parries
- Stamina that drains faster in the rain and slows tired legs
- Rain streaks, puddle reflections, a jumping crowd, confetti and a GOAL banner
- Synthesized WebAudio sounds (whistle, kicks, crowd, rain) — no audio files
- Original art, names and teams: no commercial clubs, kits or music

## Layout

- `game/index.html` — the page
- `game/src/config.js` — tuning constants and team data
- `game/src/world.js` — match state and the physics step (pure logic)
- `game/src/ai.js` — pressing, support runs, passing and shooting decisions
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — pitch, players, ball, rain, crowd and scoreboard
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — staged scenes for the screenshots (`?shot=cover|pass|goal`)
- `game/src/main.js` — the game loop
- `serve.ts` — a tiny static server for local play
- `main.ts` — hands the game in (copies `game/` and `screenshots/`, writes `dossier.json`)

## License

MIT — see `LICENSE`.

# MIDNIGHT DERBY: a soccer game

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/vivivexa/midnight-derby/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/vivivexa/midnight-derby/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A 5v5 soccer game played at night in the rain, under four floodlights. You are Red City
(red shirts); Blue Rovers (blue shirts) press, pass, and shoot back. Two 60-second halves
are shown on the match clock as 90 minutes. Score more than Blue before full time.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit the local
address it prints). Click or press Enter to kick off. After full time, press R or click
for a rematch.

| Control | Action |
| --- | --- |
| WASD / arrow keys | Move the ringed player |
| Mouse | Aim passes and shots (dashed arrow) |
| Left click | Pass to the teammate you are aiming at; tackle when defending |
| Hold Space or right mouse, release | Charge and strike a rising shot (shot meter) |
| Shift | Sprint — drains the stamina bar; empty legs run slowly |
| E / F | Tackle / press the ball carrier (a mistimed lunge stumbles) |
| Q | Switch controlled player (control also auto-switches to the nearest defender) |
| R | Restart after full time |

## Systems

- **Passing and shape.** A pass leads the receiver into his run, and receiving switches
  control to him. Off the ball, one teammate makes a support run into open grass while
  the rest slide with the ball to keep the team's shape.
- **Pressing and tackling.** The nearest defender presses the carrier; a well-timed
  tackle wins the ball, a mistimed one leaves the tackler stumbling while play runs past.
  Blue Rovers do the same to you, so dribbling into traffic loses the ball.
- **Stamina.** Sprinting drains stamina (bar under the player and in the HUD). An
  exhausted player slows to a jog until he recovers, so attacks are built in bursts.
- **Rising shots and keepers.** A charged shot lifts off the wet turf — the ball grows
  and its shadow separates — and can clear a keeper or fly over the bar. Keepers track
  the ball across the mouth and dive at shots in their zone; placement and power beat them.
- **Standing water.** Four shimmering puddles sit on the pitch. A ball rolling through
  one loses almost all friction and bends as it skids, so a pass through a puddle runs
  long and a shot can skid away from a keeper.
- **Wind gusts.** Every few seconds a gust crosses the stadium for 4–6 seconds. The HUD
  arrow and strength bars show its direction, the rain slants with it, and rising shots
  bend in the air — aim off to compensate.
- **Match flow.** Goals bring a crowd celebration with confetti and camera flashes, then
  a kickoff to the team that conceded. Balls behind a goal restart as a goal kick or a
  corner; balls at the sideline bounce softly back into play ("PLAY ON") so moves never
  stall. Half time swaps the ends; full time shows the result with shots and possession.

Sound is generated with WebAudio (whistle, kicks, tackles, goal roar, rain) and starts
after your first click or key press. The game loads no network resources.

## Structure

The game's own source is split into one-job files under `game/src/`:

- `config.js` — pitch geometry, formations, kits, puddle and wind tuning, clock format.
- `world.js` — match state, ball physics (puddle skid, wind curve, posts, goals),
  pass/shoot/tackle actions, match clock and phase transitions.
- `ai.js` — support runs, pressing and marking, Blue's ball-carrying brain, keeper
  positioning and dives, player integration and stamina.
- `input.js` — keyboard and mouse state.
- `render.js` — pitch, crowd stands, floodlight cones, players, ball, rain, HUD,
  banners, title card, and the full-time panel.
- `audio.js` — synthesized whistle, kick, tackle, crowd, and rain sounds.
- `shots.js` — deterministic screenshot staging (`?shot=cover|attack|goal|end&seed=1`).
- `main.js` — game loop, controlled-player actions, match flow, test hooks.

`main.ts`, `serve.ts`, and `vendor/makefun-game.ts` are the make.fun kit's hand-in files.
Build the dossier with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see `LICENSE`.

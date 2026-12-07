# STARSTRIKE FC

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/d333ko23/mf-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/d333ko23/mf-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Built for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

Arcade five-a-side soccer in the browser: pick one of eight fictional clubs,
then play quick matches, climb a four-rung cup ladder, settle drawn ties in
penalty shootouts, or bend free kicks over a three-man wall into glowing
corner rings. Pure Canvas 2D and WebAudio — no downloads, no network calls,
no external assets.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
http://localhost:8080).

- **Move** — WASD or arrow keys
- **Sprint** — hold Shift (fast, but easier to tackle)
- **Shoot** — hold Space or the mouse button to charge power, release to
  shoot; aim with the mouse. Well-placed, powerful or lofted shots beat the
  keeper, who dives with a per-shot reading error.
- **Pass** — X, toward your run direction
- **Switch player / tackle** — C or Tab; press it beside the ball carrier to
  win the ball back
- **Pause** — Esc or P · **Mute** — M

## Modes

- **Quick Match** — choose your club and an opponent for one 90-minute match.
- **Tournament Cup** — Quarter-final, Semi-final, Final, then a Championship
  match against the strongest rival club. Draws go to a penalty decider.
- **Penalty Shootout** — best of five, then sudden death. You take the kicks
  and keep goal, choosing where to dive.
- **Free-Kick Challenge** — ten kicks over a shifting three-man wall. Goals
  score 100; threading a corner ring adds a 150-point bonus.

## Clubs and options

Eight clubs (Northbridge Rovers, Kestrel Athletic, Harbor City, Cinderford
United, Valoria FC, Onyx Panthers, Solmere Town, Ironpeak FC) each carry
pace, shooting and defence ratings that genuinely shape the AI. Three
difficulties (Amateur, Pro, Legend) tune opponent speed, pressing and keeper
sharpness; three match lengths (Sprint, Standard, Marathon) all play out over
a displayed 90 minutes.

## Under the hood

- `game/src/world.js` — deterministic match engine (seeded RNG, ball physics,
  keeper dives, tackles, goals), importable in Node.
- `game/src/ai.js` — teammate runs, marking, pressing and AI shooting.
- `game/src/challenges.js` — shootout and free-kick rules.
- `game/src/render.js` — pitch, players, scoreboard, badges and screens.
- `test-logic.mjs` — headless checks: full-match simulation, goals equal the
  score, same-seed determinism, shootout winner, free-kick totals.

Run the tests with `node test-logic.mjs`. Screenshot scenes are staged at
`?shot=title|match|goal|cup&seed=1`.

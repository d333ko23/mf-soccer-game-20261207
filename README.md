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

Matches play out in a floodlit stadium with crowd stands, sponsor boards and
a full broadcast HUD: live possession, shots, shots on target, expected
goals (xG), pass accuracy, tackles and saves, a momentum meter, a radar
minimap, a player card with stamina, a shot lab that reads out every strike
(speed in m/s and xG), and a running commentary feed written from real match
events. Every club fields a named five-man squad — shirt numbers, positions
and surnames appear in the commentary, the goal banners and the full-time
report.

The match view uses a full-screen TV broadcast layout: the pitch spans
almost the whole canvas, players are large sprites with readable shirt
numbers and name labels on the ball carrier, shots leave a glowing trail
with a dashed trajectory arrow, a dashed pass lane points to your most
advanced teammate, and all statistics live in a scorebug-plus-bottom-strip
HUD with no side panels. The cup ladder is crowned by a golden trophy.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
http://localhost:8080).

- **Move** — WASD or arrow keys
- **Sprint** — hold Shift (fast, but easier to tackle — and sprinting drains
  stamina, so tired legs sprint slower; watch the bar over your player's head)
- **Shoot** — hold Space or the mouse button to charge power, release to
  shoot; aim with the mouse. Well-placed, powerful or lofted shots beat the
  keeper, who dives at full stretch with a per-shot reading error. Every
  strike pops up a readout of its speed and xG, and saves, blocks and
  woodwork strikes get their own callouts.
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
pace, shooting and defence ratings that genuinely shape the AI, plus a named
squad of five (goalkeeper, centre-back, two midfielders, striker) with shirt
numbers and positions. Three difficulties (Amateur, Pro, Legend) tune
opponent speed, pressing and keeper sharpness; three match lengths (Sprint,
Standard, Marathon) all play out over a displayed 90 minutes.

## The broadcast HUD

- **Scoreboard** — club badges, names, score, match clock and half.
- **Match stats** — possession split, shots, shots on target, xG, passes
  with completion percentage, tackles and saves, each with a comparison bar.
- **Momentum** — a live meter that swings with shots, saves, tackles and goals.
- **Live feed & ticker** — commentary generated from real events (shots with
  their xG, saves, blocks, tackles, goals), latest line on the bottom ticker.
- **Player card** — your controlled player's name, number, position, status
  and stamina/sprint meter.
- **Radar** — a minimap of all ten players and the ball.
- **Shot lab** — the latest strike: shooter, speed in m/s, xG bar and outcome.
- **Full time** — scorers by name and minute plus the complete statistics table.

Expected goals are computed per shot from its distance to goal and the angle
to the two posts; shot speeds convert through the pitch's 40-metre scale, so
the numbers read like a real broadcast.

## Under the hood

- `game/src/world.js` — deterministic match engine (seeded RNG, ball physics,
  keeper dives, tackles, goals) plus the broadcast layer: live statistics,
  per-shot xG, momentum, commentary generation, stamina, ball trail and
  event popups. Importable in Node.
- `game/src/ai.js` — teammate runs, marking, pressing and AI shooting.
- `game/src/teams.js` — the eight clubs, their ratings and named squads.
- `game/src/challenges.js` — shootout and free-kick rules.
- `game/src/render.js` — stadium stands and sponsor boards (pre-rendered to
  an offscreen canvas), human player sprites with animated legs and diving
  keepers, the broadcast HUD, badges and screens.
- `test-logic.mjs` — headless checks: full-match simulation, goals equal the
  score, same-seed determinism, shootout winner, free-kick totals, and
  statistics consistency (possession sums to 100, shots and on-target cover
  goals, xG in range, commentary created, scorer names recorded).

Run the tests with `node test-logic.mjs`. Screenshot scenes are staged at
`?shot=title|match|goal|cup&seed=1`.

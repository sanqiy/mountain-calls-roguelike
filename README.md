# mountain-calls-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/sanqiy/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/sanqiy/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original ASCII roguelike for the desktop browser. One adventurer (`@`) crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets a single quest: recover the Sunken Relic, break the mountain curse, or drive out the Beast of the Summit.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server — no build step, no network). A new mountain is generated every run; add `?seed=123` to replay a seed.

| Key | Action |
| --- | --- |
| Arrows / WASD / HJKL | Move (bump a foe to attack) |
| `.` / Space | Wait (resting somewhere safe slowly mends HP) |
| `E` | Use a shrine (break the curse beside it, torch in hand) |
| `F` | Throw a flare — wolves flee |
| `Q` | Drink Mountain Tea (+10 HP) |
| `R` | A new mountain (new seed) |

## The climb

- **Nine regions, one pass.** Rooms joined by corridors; the seed decides the quest, the terrain and where everything hides.
- **One true clue.** The shrine (`?`) at the Old Crossroads, Region 5, tells you exactly where the quest waits — and what the pass demands.
- **Gear gates danger.** Crampons (`C`, Region 1) open the ice pass; Rope (`R`, Region 9) opens the chasm shortcut; the Climber's Axe (`A`) hits harder; a Torch (`t`) is needed to break the curse.
- **Ordinary encounters are the game.** A wolf or bandit blocking the trail is a real choice: fight it, scare it off with a flare, or fall back to a one-tile corridor where it can't surround you. Resting somewhere safe mends you; pressing on hurt gets you killed.
- **The pass changes behind you.** Finish the quest and rockfall seals the ice pass, a storm rolls in (foes hide beyond sight), fresh wolves move in — and a goat trail opens south. You still have to walk home.
- **Death ends the run**, and the run reports its outcome: turns, foes slain, gear carried, whether the clue was found.

## Art

All art is original ASCII drawn in code — no external asset packs are used, so there is nothing to credit from itch.io. The credits line is shown in the game itself.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun game library.
- `game/` — the game as static files: `index.html` plus `src/` modules with one job each (`rng`, `config`, `quest`, `map`, `game`, `render`, `input`, `shots`, `main`).
- `screenshots/` — four real renders of the game: title, a mid-climb encounter, the changed pass on the way back, and the run's end.
- `vendor/makefun-game.ts` — make.fun's game library, unchanged.

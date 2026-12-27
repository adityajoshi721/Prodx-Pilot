# Product Odyssey

The simulation website for Product Odyssey, run by ProdX at IIM Raipur. Live at https://adityajoshi721.github.io/Prodx-Pilot/

Each team's deck becomes its own five-round simulation. All content comes from one JSON file, so a new event needs no code changes.

> **This repository is public.** Do not commit the JSON or the answer key for a real event. Both hold the answers. Load the JSON on the event laptop with **Load question pack** instead.

## Running an event

1. Open the site and click **Load question pack**. Choose, drop or paste the JSON.
2. If something is wrong, the site lists each problem and does not load the file.
3. Pick a team, go through its deck analysis and start round 1.
4. When all teams have finished, open **Leaderboard**, then **Reveal leaderboard** or **Export CSV**.

The file, progress and scores are saved in that browser only, so run every team on the same laptop and browser. A refresh keeps the answers, and the clock keeps running. To replay a team, use **Reset team**.

## Scoring

- 70 points for decisions: five rounds of 14 (choice 6, slider 5, calculation 3).
- 30 points for the Business Health Score. It starts at 40 and reaches 100 when every KPI hits its target. It can also fall below 40.
- 8 or more in a round leads to the "strong" version of the next round. Otherwise it is the "recovery" version.
- Ties go to higher health, then faster total time.

## The JSON file

`packs/vaktaa_pack.json` is the working example. It holds the Vaktaa case, the KPIs and one practice team, which is a sample and not a real submission.

| Field | What it holds |
|---|---|
| `schema` | Always `prodx-teardown/v2` |
| `id`, `title`, `event` | Scores are saved under `id`, so use a new one for each event |
| `scoring` | `decisionWeight`, `healthWeight`, `healthAtBaseline`, `rounds` |
| `grades` | Labels shown for each final score |
| `kpis` | 6 to 8 KPIs: `id`, `label`, `short`, `category`, `unit`, `decimals`, `baseline`, `target`, `weight`, `basis`. Weights add up to 100. A target below the baseline means lower is better |
| `case` | `company`, `title`, `subtitle`, `question`, `sections` |
| `teams` | `id`, `name`, `deck`, `thesis`, `northStar`, `analysis`, `start`, `rounds` |

Each round has `id`, `week`, `title`, `scenario`, `data`, `timeLimitSec`, `inputs` (one `mcq`, one `slider`, one `blank`) and `next` (`passMark`, `strong`, `recovery`, or `null` in the last round). Mark any number you assume with `"source": "assumed"` in `data`. A blank can also hold `calc`, a formula the checker uses to confirm the answer.

Slider bands run from low to high. Each covers everything above the previous band up to its own `upTo`, and the last must equal the slider's `max`.

Chart types for `analysis.charts`: `beforeAfter`, `funnel`, `grouped`, `targets`, `waterfall`, `allocation`, `timeline`.

## Checking a file

```
node tools/check-pack.js packs/vaktaa_pack.json
node tools/answer-key.js packs/vaktaa_pack.json key.html
```

The first plays every possible path, recalculates the blanks, and reports the best, average and worst score per team. It fails if a best path is not exactly 100, or if a team's average is more than 5 points from the overall average. The second writes the judges' answer key.

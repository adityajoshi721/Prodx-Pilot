# ProdX Product Teardown

A one-page web app for the ProdX (IIM Raipur) case competition's situational analysis round.

- **Case window**: shows the case brief.
- **Situation room**: pick a team's deck from the dropdown to see a chart-led analysis of their solution, then run three branching MCQ rounds. Each choice moves the KPIs, gets a verdict and decides the next question. The app gives a final score out of 100 and keeps a leaderboard.
- **Light and dark theme**, full-screen mode, and keyboard control (A–D to choose, Enter to lock in).

## Run it

Open `index.html` in a browser, or use the GitHub Pages link. There's no build step and nothing to install.

## Question packs

All content lives in one JSON "question pack": the case, plus every team's analysis, charts and questions. The app ships with the Nukkad sample (Team APEX) built in. To load another pack, click **Load question pack** and choose, drop or paste the file. The pack is remembered in that browser.

`packs/nukkad_question_pack.json` is the sample and the template. Each team has:

| Field | What it holds |
|---|---|
| `id`, `name`, `deck`, `thesis`, `northStar` | Who the team is and their one-line pitch |
| `analysis` | `summary`, `stats`, `bets`, `notDoing`, `charts`, `strengths`, `probes` |
| `kpis` (optional) | Overrides the pack's `defaultKpis` for this team |
| `start` | The id of the first question |
| `questions` | A map of question id → `{ round, week, title, scenario, event?, prompt, options[] }` |

Each option has `id`, `text`, `points`, `verdict` (`strong`, `okay`, `risky` or `poor`), `rationale`, `deltas` (KPI id → change) and `next` (the next question id, or `null` to finish). A question's `event` (`headline` and `deltas`) is applied as soon as that question opens.

Chart types: `beforeAfter`, `funnel`, `grouped`, `targets`, `waterfall`, `allocation`, `timeline`.

## Scoring

Decision quality is worth 70 points: the points a team earned divided by the best points available on the path it took. KPI outcomes are worth 30 points: for each KPI, how far it moved from baseline toward its target, with full credit for hitting the target. You can change the weights in `scoring` in the pack.

Leaderboard scores are saved in the browser's local storage, so run the event from one machine.

# Product Odyssey

The simulation website for Product Odyssey, run by ProdX at IIM Raipur. Each team signs in with its own login and plays five timed rounds built from its own deck.

> **This repository is public.** Never commit the questions, answers, decks, logins or any secret key. The simulations live only in the private database.

## How it fits together

| Part | Where | What it does |
|---|---|---|
| Website | `index.html`, `assets/` on GitHub Pages | Shows what the server sends. It holds no questions or answers |
| Game server | `server/core.js` with `assets/engine.js`, run by the Supabase function in `supabase/functions/odyssey` | Logins, questions, clocks, scoring, one attempt per team |
| Database | `supabase/migrations` | Simulations, logins (hashed), attempts. Browsers cannot read it |

`assets/config.js` holds the server's public address.

## Logins

- **Team:** opens only that team's simulation. One attempt.
- **Test:** plays any simulation, any number of times. Never appears in the results. Keep it private, because it can see every simulation.
- **Admin:** opens the organiser desk: open or close the event, watch progress, reset an attempt, issue a new password, reveal the leaderboard, export the CSV, load a new JSON file.

## Scoring

- 70 points for decisions: five rounds of 14 (choice 6, slider 5, calculation 3).
- 30 points for Business Health. It starts at 40 and reaches 100 when every KPI hits its target.
- 8 or more in a round leads to the "strong" version of the next round, otherwise to "recovery".
- Ties go to higher Business Health, then faster total time.

## Working on it

```
node tools/check-pack.js  path/to/pack.json          # format and fairness of every team
node tools/answer-key.js  path/to/pack.json key.html # judges' answer key
node tools/test-server.mjs path/to/pack.json         # rules and security tests
node tools/dev-server.mjs path/to/pack.json          # the whole event on this computer, with fresh logins
```

`supabase/live-check.ts` tests the real server and database with throwaway teams. It refuses to run unless the loaded simulations are marked `selftest`.

The server address in `assets/config.js` pins the function to Mumbai, next to the database. Removing that makes every request several seconds slower for some visitors.

To deploy the function, put `assets/engine.js` and `server/core.js` next to `index.ts` and turn JWT checking off, because the game has its own logins.

The font is Anek by Ek Type, under the SIL Open Font License (`assets/fonts/OFL.txt`).

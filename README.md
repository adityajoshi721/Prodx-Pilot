# Product Odyssey: Night shift

The website for Product Odyssey, run by ProdX at IIM Raipur. Each team signs in, takes over a company for one quarter and plays five timed rounds built from its own deck.

> **This repository is public.** Never commit questions, answers, shocks, scoring rules, decks, logins or any secret key.

## How it fits together

| Part | Where | What it does |
|---|---|---|
| Website | this repository | Draws what the server sends. Holds no case content, answers, effects or scoring |
| Game server | private, runs as the Supabase function `odyssey` | Logins, clocks, cash, Crisis Mode, shocks, scoring, one attempt per team |
| Database | private Supabase project | Simulations, hashed logins and attempts. Browsers cannot read it |

`assets/config.js` holds the server's public address. This branch points to the **preview** server, which has its own database.

## Fair play

- Every round lasts four minutes, on the server's clock.
- While the clock runs, leaving the page (another tab, another window or app, a refresh, closing it) is reported to the server. The first time in a game is a warning, if the team is back within five seconds. After that, leaving ends the round with the saved answers.
- The organiser desk shows how often a team left, signed in again during a round, or went silent, and whether an attempt was reset.
- A website cannot see a second phone or a person in the room. Someone should watch the teams as well.

## Files

- `assets/app.js`: every team screen
- `assets/admin.js`: the organiser desk
- `assets/viz.js`: the Business Health tower and the charts
- `assets/art.js`: the illustration kit. The server sends a short list of props for each scene
- `assets/style.css`: the Night shift look

## Logins

- **Team:** opens only that team's simulation. One attempt, on one device at a time: a new sign-in signs the old device out.
- **Test:** plays any simulation, any number of times. Never appears in the results. Keep it private, and make a new test password on the organiser desk just before the event.
- **Admin:** opens the organiser desk: open or close the event, watch all six teams, reset an attempt, issue a new password, show the leaderboard, download results, load a new file.

Fonts: Big Shoulders and Figtree, both under the SIL Open Font License (`assets/fonts`).

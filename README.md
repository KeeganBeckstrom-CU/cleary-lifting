# CU Lifting

Cleary Baseball's 2026-27 lifting app — the live one players use from their Home Screen.

**Live:** https://keeganbeckstrom-cu.github.io/cleary-lifting/

Every phase, lift, video and coach note, in the night-game design: focus-mode workouts, streaks, XP, weekly capsules, an optional player card, the season map, team pulse/feed/leaderboards and a Hall of Fame.

**Accounts** (`sync.js`): Cleary sign-in and the Cleary Supabase database. The coach view reads the same log summaries.

**This repo is the live app.** Make changes here. `cleary-lifting-next` was the build-out copy for the redesign; its code now matches this repo, so it's no longer needed for day-to-day changes.

Files: `data.js` program · `core.js` logic · `fx.js` sound/celebrations/share images · `map.js` season map · `app.js` screens · `coach.js` coach view · `sched.js` schedule · `sw.js` offline + push.

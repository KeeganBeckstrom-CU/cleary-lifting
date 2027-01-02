# CU Lifting

Cleary Baseball's 2026-27 lifting app — the live one players use from their Home Screen.

**Live:**
- Cleary: https://keeganbeckstrom-cu.github.io/cleary-lifting/
- Walled Lake Northern: https://keeganbeckstrom-cu.github.io/cleary-lifting/wln/

## Two teams, one codebase
The link decides the team, so players never pick. `team.js` loads first and sets `TEAM`. On the WLN link it:
- saves this phone's data under separate names (`wln:` prefix). Sign-ins are shared so a coach can switch without signing in again
- swaps Cleary words and colors for WLN's (maroon, silver, black) everywhere the app draws, including the stylesheet and share images

On the server, WLN docs are saved as `wln:<key>` in each player's folder, and roster/summary rows carry `team: "wln"`. Each app only shows its own team (rows with no team are Cleary).
WLN images are in `wln/img` and `wln/icons`. `wln/index.html` is generated: after changing `index.html` (e.g. bumping `?v=`), run `python3 tools/make-wln.py`.

**New accounts** wait for a coach's yes (coach view, "Waiting for your OK"). Until then a player can log lifts but can't see the team. The database side is in `db/`, see `db/README.md`. **Privacy page:** edit `privacy.html`, then run `python3 tools/make-wln.py` to rebuild the WLN copy.

**Main menu** (`menu.js`): only Keegan sees it (his account, or open any link with `?menu` once on a phone). Switch teams, copy/share each team's link, or save a QR image to print or text.

Every phase, lift, video and coach note, in the night-game design: focus-mode workouts, streaks, XP, weekly capsules, an optional player card, the season map, team pulse/feed/leaderboards and a Hall of Fame.

**Accounts** (`sync.js`): Cleary sign-in and the Cleary Supabase database. The coach view reads the same log summaries.

**This repo is the live app.** Make changes here. `cleary-lifting-next` was the build-out copy for the redesign; its code now matches this repo, so it's no longer needed for day-to-day changes.

Files: `team.js` which team · `menu.js` Keegan's menu · `data.js` program · `core.js` logic · `fx.js` sound/celebrations/share images · `map.js` season map · `app.js` screens · `coach.js` coach view · `sched.js` schedule · `sw.js` offline + push.

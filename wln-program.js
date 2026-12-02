/* ============ WLN LIFTING · the high school version of the program ============
   Loaded only on the WLN link, right after data.js. Same lifts as Cleary, re-timed for the high school season:
     - Power 2 · Speed-Strength runs twice: January, then again in February
     - In-Season starts Monday March 1 and runs through the first two weeks of June (In-Season 4 gets a third week)
   Everything before Power 2 keeps Cleary's dates. */
"use strict";
(function () {
  const P = window.DATA.phases, COL = ["#E0712B", "#F3A33A", "#3A78C2", "#6C7BF0", "#E8274F", "#B30838", "#2FB873", "#1FA0A0", "#9B7BFF", "#F3C34A"];
  P.forEach((Q, i) => Q.col = COL[i]);
  const i6 = P.findIndex(Q => Q.id === "p6"); if (i6 < 0) return;
  const dup = JSON.parse(JSON.stringify(P[i6]));
  Object.assign(dup, { id: "p11", name: "Power 2 · Speed-Strength (Round 2)", short: "Power 2 · Rd 2", season: "Pre-Season" });
  P.splice(i6 + 1, 0, dup);
  const p10 = P.find(Q => Q.id === "p10"); if (p10) p10.weeks.push({});           /* In-Season 4: 3 weeks, ends the week of June 7 */
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  let mon = new Date(2027, 1, 1), n = P[i6].weeks[P[i6].weeks.length - 1].n + 1;  /* Round 2 starts Mon Feb 1 */
  for (let k = i6 + 1; k < P.length; k++) { const Q = P[k]; Q.wk0 = n; Q.nweeks = Q.weeks.length; Q.dateov = {}; Q.skip = {};
    Q.weeks = Q.weeks.map(() => { const W = { n: n++, mon: iso(mon) }; mon = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 7); return W }) }
  P.forEach((Q, i) => Q.n = i + 1);
})();

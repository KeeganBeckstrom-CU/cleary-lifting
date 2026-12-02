/* ============ CU LIFTING · Team → Leaderboards → Total Activity (coaches only) ============
   Like the pitching app's Total Activity page: everyone, most recently active first, with the % of the lift
   done each day. Tap a day (or a name) to see everything he did that day, lift by lift.
   Reads the same coach summaries as the Coach tab. Read-only. */
"use strict";
const actOn = () => typeof isCoach === "function" && isCoach() && !CFG.pview;
let ACTV = null; /* open day sheet: {id, dt, o} */

const actCls = pc => pc == null ? "" : pc === -1 ? "exc" : pc >= 100 ? "g" : pc >= 50 ? "m" : pc > 0 ? "l" : "z";
const actPct = pc => pc == null ? "–" : pc === -1 ? "EX" : pc >= 100 ? "100%" : pc + "%";
const actInit = n => String(n || "?").split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const actTime = ms => { const d = new Date(+ms); let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, "0"), ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return h + ":" + m + " " + ap };
const actDay = iso => { const d = pd(iso), t = ymd(today0()), y = ymd(addD(today0(), -1)); return iso === t ? "Today" : iso === y ? "Yesterday" : DOW[d.getDay()].slice(0, 3) + " " + (d.getMonth() + 1) + "/" + d.getDate() };
function actAgo(p) { if (!p.at) return "—"; const m = Math.round((Date.now() - p.at) / 6e4);
  if (p.atTime && m < 60) return m < 2 ? "just now" : m + "m ago"; if (p.atTime && m < 1440 && ymd(new Date(p.at)) === ymd(today0())) return Math.round(m / 60) + "h ago";
  const ds = Math.round((today0() - pd(ymd(new Date(p.at)))) / 864e5); return ds <= 0 ? "today" : ds === 1 ? "yesterday" : ds + "d ago" }

/* every scheduled lift day we know about for one player (his 4-week window), oldest first */
function actDays(p) { const s = p.s || {}, out = [], seen = {}, tI = ymd(today0());
  (Array.isArray(s.dp) ? s.dp : []).forEach(W => (W.d || []).forEach(d => { if (!d[2] || seen[d[2]]) return; seen[d[2]] = 1; out.push({ lab: d[0], pc: d[1], dt: d[2], wk: W.wk }) }));
  if (!out.length) (p.days || []).forEach(d => { if (d[2] && !seen[d[2]]) { seen[d[2]] = 1; out.push({ lab: d[0], pc: d[1] === "L" ? null : d[1], lifted: d[1] === "L", dt: d[2], wk: PH[findToday().p].weeks[findToday().w].n }) } });
  (s.sess || []).forEach(x => { if (!x || !x.dt || seen[x.dt]) return; seen[x.dt] = 1; out.push({ lab: x.dl, pc: x.pc, dt: x.dt, wk: x.wk }) }); /* lifted on an off day */
  (s.sess || []).forEach(x => { const d = out.find(o => o.dt === x.dt); if (d && d.pc == null && x.pc != null) d.pc = x.pc });
  return out.filter(d => d.dt <= tI && (d.pc != null || d.lifted || (s.sess || []).some(x => x && x.dt === d.dt))).sort((a, b) => a.dt.localeCompare(b.dt)) }
/* the program day (phase, week, day) a workout or date belongs to */
function actProg(x, dt) { if (x && x.k) { const m = /^(p\d+)-w(\d+)-(d\d)$/.exec(x.k); if (m) { const p = PH.findIndex(Q => Q.id === m[1]); if (p >= 0 && PH[p].weeks[+m[2] - 1]) return { p, w: +m[2] - 1, d: m[3] } } }
  if (x && x.ph) { const p = PH.findIndex(Q => Q.n === x.ph), w = p >= 0 ? PH[p].weeks.findIndex(W => W.n === x.wk) : -1, D = p >= 0 ? PH[p].days.find(D => D.l === x.dl || D.s === x.dl) : null; if (w >= 0 && D) return { p, w, d: D.k } }
  let hit = null; PH.forEach((Q, p) => Q.weeks.forEach((_, w) => Q.days.forEach(D => { const dd = dayDate(p, w, D.k); if (!hit && dd && ymd(dd) === dt) hit = { p, w, d: D.k } }))); return hit }

function actPlayers() { const keep = CPOS; CPOS = "all"; const PL = cPlayers(); CPOS = keep;
  return PL.map(p => { const sess = (p.s && p.s.sess) || [], top = sess.find(x => x && x.t1); const t1 = top ? +top.t1 : 0;
    const sAt = Date.parse((p.s && p.s.at) || "") || 0; /* last time anything he did in the app synced: sets, warm-ups, readiness, weigh-ins */
    const at = Math.max(t1, sAt), noon = p.last ? p.last.getTime() + 12 * 3600e3 : 0;
    return Object.assign(p, { t1, at: at || noon, atTime: !!at }) }) }

function teamActHTML() {
  if (!CT.loaded) { if (!CT.busy) setTimeout(() => coachLoad().then(() => { if (view === "team" && BOARD === "act") render() }), 0);
    return `<div class="card cload">${CT.err ? `<b>Couldn't load the team</b><p class="fine">${esc(CT.err)}</p><button class="pill" data-creload>Try again</button>` : `<div class="spin"></div><b>Loading the team…</b>`}</div>` }
  const tI = ymd(today0()), T = findToday(), wkN = PH[T.p].weeks[T.w].n, PL = actPlayers().filter(p => CPOS === "all" || p.pos === CPOS);
  const list = PL.slice().sort((a, b) => b.at - a.at || a.name.localeCompare(b.name)), active = list.filter(p => p.at), quiet = list.filter(p => !p.at);
  const todayN = PL.filter(p => p.last && ymd(p.last) === tI).length, wp = PL.filter(p => p.wpct != null), avg = wp.length ? Math.round(wp.reduce((a, p) => a + p.wpct, 0) / wp.length) : null;
  const row = p => { const wk = (p.days || []).map(d => ({ lab: d[0], pc: d[1] === "L" ? null : d[1], lifted: d[1] === "L", dt: d[2] }));
    const chip = d => { const fut = d.dt && d.dt > tI, rest = d.pc == null && !d.lifted;
      if (fut || rest || !d.dt) return `<span class="tachip ${fut ? "up" : "rest"}"><small>${esc(d.lab)}</small><b>${fut ? "·" : "–"}</b></span>`;
      return `<button type="button" class="tachip ${d.lifted ? "lg" : actCls(d.pc)}" data-tad="${esc(p.id)}|${d.dt}"><small>${esc(d.lab)}</small><b>${d.lifted ? "●" : actPct(d.pc)}</b></button>` };
    if (p.off) return `<div class="tarow"><div class="tahead"><span class="taav">${esc(actInit(p.name))}</span><span class="tan"><b>${esc(p.name)}</b><small>Not on the lifting app yet</small></span><span class="taago">—</span><i></i></div></div>`;
    const sub = p.at ? "Last activity " + actDay(ymd(new Date(p.at))) + (p.atTime ? " · " + actTime(p.at) : "") : "No activity yet";
    return `<div class="tarow"><button type="button" class="tahead" data-tap="${esc(p.id)}"><span class="taav">${esc(actInit(p.name))}</span><span class="tan"><b>${esc(p.name)}</b><small>${p.pos === "Pitcher" ? "P" : p.pos ? "POS" : "—"}${p.inj ? " · 🩹" : ""} · ${esc(sub)}</small></span><span class="taago">${esc(actAgo(p))}</span><i class="cv">›</i></button>
      <div class="tachips">${wk.map(chip).join("")}<span class="tawk ${p.est || p.wpct == null ? "" : actCls(p.wpct)}"><small>Week</small><b>${p.est ? "…" : cPct(p.wpct)}</b></span></div></div>` };
  return `<div class="cs4 tasum"><div><b>${todayN}</b><small>lifted today</small></div><div><b>${active.length}<i>/${PL.length}</i></b><small>active</small></div><div><b>${avg == null ? "—" : avg + "%"}</b><small>wk ${wkN} avg</small></div></div>
   <div class="seg tapos">${[["all", "Everyone"], ["Pitcher", "Pitchers"], ["Position", "Position"]].map(([k, l]) => `<button class="${CPOS === k ? "on" : ""}" data-cpos="${k}">${l}</button>`).join("")}</div>
   <div class="talist">${active.map(row).join("") || `<p class="fine">Nobody has logged a lift yet.</p>`}</div>
   ${quiet.length ? `<details class="taquiet" ${active.length ? "" : "open"}><summary>${quiet.length} with no activity yet</summary><div class="talist">${quiet.map(row).join("")}</div></details>` : ""}
   <p class="fine">Most recently active first. % = sets done that day (warm-ups not counted). Last activity = the last time he did anything in the app (sets, warm-ups, readiness check-in). Tap a day to see everything he did, or a name for his latest lift. Only coaches see this.</p>
   <button class="pill ghost wide" data-creload>${CT.busy ? "Refreshing…" : "Refresh"}</button>` }

/* one player's day: % done, when, and every lift with the sets he logged */
function actSheet(id, dt) { const p = actPlayers().find(x => x.id === id); if (!p) return; const days = actDays(p);
  if (!dt) { const last = p.last ? ymd(p.last) : ""; dt = (days.find(d => d.dt === last) || days[days.length - 1] || { dt: ymd(today0()) }).dt }
  const s = p.s || {}, x = (s.sess || []).find(q => q && q.dt === dt) || null, dd = days.find(d => d.dt === dt) || { pc: null, lab: "", dt }, pc = dd.pc != null ? dd.pc : x && x.pc != null ? x.pc : null;
  const i = days.findIndex(d => d.dt === dt), prev = i > 0 ? days[i - 1] : i < 0 ? days.filter(d => d.dt < dt).pop() : null, next = i >= 0 ? days[i + 1] : days.find(d => d.dt > dt);
  const pr = actProg(x, dt), Q = pr ? PH[pr.p] : null, d0 = pd(dt);
  const ex = {}; ((x && x.ex) || []).forEach(e => ex[String(e[0])] = e); const hurt = new Set((x && x.hu) || []), miss = new Set((x && x.miss) || []);
  let prog = "";
  if (Q) (Q.prog[pr.d] || []).forEach((b, bi) => { const items = b.ex.map((e, ei) => { const W = Wk(e, pr.w); if (!W) return ""; const lab = LET[bi] + (ei + 1) + " " + e.name, E = ex[lab], nd = need(W);
      const got = E ? (E[5] != null ? +E[5] : nd) : 0, hu = hurt.has(lab) || (E && E[4]), full = E && got >= (E[6] || nd);
      const st = hu ? "hu" : full ? "y" : E ? "pt" : x && !miss.has(lab) && pc >= 100 ? "y" : "";
      const ic = { hu: "🩹", y: "✓", pt: "◐", "": "○" }[st];
      const what = E ? `<span class="taset">${esc(E[2])}</span>` : `<span class="taset dim">${hu ? "Skipped · hurt" : x ? (st === "y" ? "Done" : "Not done") : "Not logged"} · ${esc(nd + (nd === 1 ? " set" : " sets") + (W.sets[0] ? " · " + W.sets[0] : ""))}</span>`;
      return `<li class="${st}"><i>${ic}</i><div><b>${esc(LET[bi] + (ei + 1))} ${esc(e.name)}${E && E[1] ? ` <u>${esc(E[1])}</u>` : ""}</b>${what}${E && E[3] ? `<em>“${esc(E[3])}”</em>` : ""}</div><small>${E ? got + "/" + (E[6] || nd) : hu ? "—" : "0/" + nd}</small></li>` }).join("");
    if (!items) return; const rn = x && x.rn && x.rn[bi];
    prog += `<h4 class="tabk"><span>${LET[bi]}</span>${esc(b.title || "Block " + LET[bi])}${b.amrap ? ` <small>${b.amrap}-min clock${rn ? " · " + esc(rn) + " rounds" : ""}</small>` : ""}</h4><ul class="taex">${items}</ul>` });
  const rd = Array.isArray(s.rdy) ? s.rdy.find(r => r[0] === dt) : null;
  const strip = days.slice(-16).map(d => `<button type="button" class="tachip sm ${d.lifted ? "lg" : actCls(d.pc)} ${d.dt === dt ? "on" : ""}" data-tad="${esc(id)}|${d.dt}"><small>${esc(String(d.lab).slice(0, 3))} ${pd(d.dt).getMonth() + 1}/${pd(d.dt).getDate()}</small><b>${d.lifted ? "●" : actPct(d.pc)}</b></button>`).join("");
  const body = `<div class="tash">
    <div class="tadn"><button type="button" data-tamove="${prev ? esc(id) + "|" + prev.dt : ""}" ${prev ? "" : "disabled"} aria-label="Previous day">‹</button><div><b>${DOW[d0.getDay()]} · ${MON[d0.getMonth()]} ${d0.getDate()}</b><small>${dd.wk || (x && x.wk) ? "Week " + (dd.wk || x.wk) : ""}${Q ? " · " + esc(Q.short || Q.name) : ""}</small></div><button type="button" data-tamove="${next ? esc(id) + "|" + next.dt : ""}" ${next ? "" : "disabled"} aria-label="Next day">›</button></div>
    ${strip ? `<div class="tastrip">${strip}</div>` : ""}
    <div class="tatop"><div class="taring ${actCls(pc)}" style="--p:${pc == null || pc < 0 ? 0 : Math.min(100, pc)}"><b>${pc === -1 ? "EX" : pc == null ? (dd.lifted ? "●" : "–") : pc + "%"}</b><small>${pc === -1 ? "excused" : "of the lift"}</small></div>
      <div class="tastats">${x ? `<div><b>${x.sets}</b><small>sets</small></div><div><b>${fmt(x.lb || 0)}</b><small>lb moved</small></div>${x.t0 ? `<div><b>${actTime(x.t0)}</b><small>${x.t1 && x.t1 - x.t0 > 6e4 ? "to " + actTime(x.t1) : "logged"}</small></div>` : ""}${x.wu && x.wu[1] ? `<div><b>${x.wu[0]}/${x.wu[1]}</b><small>warm-up</small></div>` : ""}` : ""}${rd ? `<div><b>${(+rd[1]).toFixed(1)}</b><small>readiness</small></div>` : ""}</div></div>
    ${x && x.inj ? `<p class="tawarn">🩹 Marked himself hurt / rehab this day.</p>` : ""}
    ${!x && pc > 0 ? `<p class="fine">He logged this day, but the lift-by-lift details aren't in his summary yet. They fill in once he opens the updated app.</p>` : ""}
    ${!x && !pc && pc !== -1 ? `<p class="fine">Nothing logged this day. Here's what was on the plan:</p>` : ""}
    ${prog || (x && x.ex && x.ex.length ? `<ul class="taex">${x.ex.map(e => `<li class="y"><i>✓</i><div><b>${esc(e[0])}</b><span class="taset">${esc(e[2])}</span>${e[3] ? `<em>“${esc(e[3])}”</em>` : ""}</div><small></small></li>`).join("")}</ul>` : "")}
    <div class="btn2"><button class="pill ghost" data-cp="${esc(id)}">Full coach card ›</button></div></div>`;
  const title = esc(p.name);
  if (ACTV && ACTV.o && ACTV.o.parentNode && ACTV.id === id) { ACTV.o.querySelector(".sh b").innerHTML = title; const sb = ACTV.o.querySelector(".sb"); sb.innerHTML = body; sb.scrollTop = 0; ACTV.dt = dt }
  else { $$(".ov").forEach(o => closeOv(o)); ACTV = { id, dt, o: sheet(title, body, "tall") } }
  const on = ACTV.o.querySelector(".tachip.on"); if (on) on.scrollIntoView({ block: "nearest", inline: "center" }) }

document.addEventListener("click", e => { const t = e.target.closest("[data-tap],[data-tad],[data-tamove]"); if (!t || !actOn()) return; const D = t.dataset;
  if (D.tap) { actSheet(D.tap); return }
  const v = D.tad || D.tamove; if (v) { const j = v.lastIndexOf("|"); actSheet(v.slice(0, j), v.slice(j + 1)) } });

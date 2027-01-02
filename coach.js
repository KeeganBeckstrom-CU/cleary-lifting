/* ============ CU LIFTING · coach sign-in + coach dashboard ============
   Uses the SAME Cleary accounts as the current app (Supabase). The server decides who is a coach (lift_is_coach).
   Read-only: the coach view never writes player data. */
"use strict";
const SUPA_URL = "https://bxnxbyulbjnlkydcmppn.supabase.co", SUPA_KEY = "sb_publishable_8H49HwXFPXTBM4KvjLSGGg_J0J2ZhGI";
const CK = "cln-coach-auth";
let COACH = null; /* {access_token, refresh_token, expires_at, user:{id,email}} */
try { COACH = JSON.parse(localStorage.getItem(CK) || "null") } catch (e) { COACH = null }
let CT = { loaded: false, busy: false, err: "", roster: {}, roles: {}, sums: {}, at: 0 }, CSORT = "low", CPOS = "all";
const isCoach = () => !!COACH;

async function sf(path, opt, tok) { let r; try { r = await fetch(SUPA_URL + path, { method: (opt && opt.method) || "GET", headers: Object.assign({ apikey: SUPA_KEY, "Content-Type": "application/json" }, tok ? { Authorization: "Bearer " + tok } : {}), body: opt && opt.body !== undefined ? JSON.stringify(opt.body) : undefined }) }
  catch (e) { throw { msg: "Can't reach the server. Check your connection." } }
  let j = null; try { const t = await r.text(); j = t ? JSON.parse(t) : null } catch (e) { }
  if (!r.ok) throw { status: r.status, msg: (j && (j.msg || j.error_description || j.message || j.error)) || ("Error " + r.status) }; return j }
function setCoach(j) { COACH = j && j.access_token ? { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: { id: j.user.id, email: j.user.email || "" } } : null;
  try { COACH ? localStorage.setItem(CK, JSON.stringify(COACH)) : localStorage.removeItem(CK) } catch (e) { }
  if (COACH && typeof ACCT !== "undefined" && typeof shareTokens === "function" && shareTokens(COACH, ACCT)) try { localStorage.setItem("cleary-lift-auth", JSON.stringify(ACCT)) } catch (e) { } }
async function ctok() { if (!COACH) return null; if (COACH.expires_at * 1000 - Date.now() < 60000) { try { const u = COACH.user, j = await sf("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: COACH.refresh_token } }); if (!j.user) j.user = u; setCoach(j) } catch (e) { if (!e.status) throw e; setCoach(null); return null } } return COACH.access_token }
const friendly = m => /invalid login/i.test(m) ? "That password doesn't match. Try again." : /not confirmed/i.test(m) ? "Confirm your email first (check your inbox), then sign in." : /rate limit|security purposes/i.test(m) ? "Too many tries. Wait a minute and try again." : m;

/* Username sign-in: the server checks the username and password together and only then says which account it is.
   Until db/3_accounts.sql has been run the new function doesn't exist (404), so use the old lookup. */
const noFn = x => x && x.status === 404;
async function emailForSignIn(id, pw) { if (id.includes("@")) return id; const u = id.replace(/^@/, "");
  let r; try { r = await sf("/rest/v1/rpc/lift_sign_in", { method: "POST", body: { uname: u, pw } }) }
  catch (x) { if (!noFn(x)) throw x; const em = await sf("/rest/v1/rpc/lift_email_for", { method: "POST", body: { uname: u } }); if (!em) throw { msg: "No account with that username. Check the spelling or use your email." }; return em }
  if (r && r.wait) throw { msg: "Too many wrong tries. Wait 15 minutes, or sign in with your email." };
  if (!r || !r.email) throw { msg: "That username and password don't match. Try again, or use your email." }; return r.email }
async function usernameTaken(u) { try { return !!(await sf("/rest/v1/rpc/lift_username_taken", { method: "POST", body: { uname: u } })) }
  catch (x) { if (!noFn(x)) throw x; return !!(await sf("/rest/v1/rpc/lift_email_for", { method: "POST", body: { uname: u } })) } }

function coachLoginSheet() { const o = sheet("Coach sign in", `<p class="lead">Use your Cleary coach account — the same username or email and password as the current lifting app.</p>
  <form class="wform" id="cform"><label>Username or email<input name="id" autocomplete="username" autocapitalize="none" required></label><label>Password<input name="pw" type="password" autocomplete="current-password" required></label>
  <p class="cerr" id="cerr"></p><button class="pill gold wide" id="cgo">Sign in</button></form><button class="linkb sm" id="cforgot">Forgot password?</button>
  <p class="fine">Only accounts the server marks as coaches get in. The coach view can approve new accounts. It can't change any player's lifts.</p>`);
  const f = o.querySelector("#cform"), err = t => { o.querySelector("#cerr").textContent = t; const b = o.querySelector("#cgo"); b.disabled = false; b.textContent = "Sign in" };
  f.onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); let id = d.id.trim(); const pw = d.pw; const b = o.querySelector("#cgo"); b.disabled = true; b.textContent = "Signing in…"; o.querySelector("#cerr").textContent = "";
    try { id = await emailForSignIn(id, pw);
      const j = await sf("/auth/v1/token?grant_type=password", { method: "POST", body: { email: id.toLowerCase(), password: pw } });
      const ok = await sf("/rest/v1/rpc/lift_is_coach", { method: "POST", body: {} }, j.access_token).catch(() => false);
      if (!ok) { try { await sf("/auth/v1/logout", { method: "POST" }, j.access_token) } catch (x) { } return err("That account isn't set up as a coach. Ask the head coach to give you the coach role.") }
      setCoach(j); CT.loaded = false; closeOv(o); toast("Signed in as coach"); view = "coach"; render(); coachLoad() }
    catch (x) { err(friendly(x.msg || "Something went wrong")) } };
  o.querySelector("#cforgot").onclick = async () => { const id = f.querySelector("[name=id]").value.trim(); if (!/^\S+@\S+\.\S+$/.test(id)) return err("Type the email you signed up with above, then tap Forgot password.");
    try { await sf("/auth/v1/recover?redirect_to=" + encodeURIComponent((window.TEAM && TEAM.url) || "https://keeganbeckstrom-cu.github.io/cleary-lifting/"), { method: "POST", body: { email: id.toLowerCase() } }); o.querySelector("#cerr").textContent = "If that email has an account, a reset link is on its way." } catch (x) { err(friendly(x.msg)) } } }
async function coachOut() { CFG.pview = false; if (CFG.me && CFG.me.preview) CFG.me = null; saveNow(); try { await sf("/auth/v1/logout", { method: "POST" }, COACH && COACH.access_token) } catch (e) { } setCoach(null); CT = { loaded: false, roster: {}, roles: {}, sums: {} }; view = CFG.me ? "today" : "today"; render() }

async function coll(c, tok) { const rows = await sf("/rest/v1/lift_docs?select=id,data&coll=eq." + encodeURIComponent(c), null, tok); const o = {}; (rows || []).forEach(r => o[r.id] = r.data || {}); return o }
async function coachLoad(force) { if (!COACH || CT.busy) return; if (CT.loaded && !force && Date.now() - CT.at < 120000) return; CT.busy = true; CT.err = ""; if (view === "coach" || view === "team") render();
  try { const t = await ctok(); if (!t) { CT.busy = false; toast("Coach sign-in expired — sign in again"); render(); return }
    const [ro, rl, su, ac] = await Promise.all([coll("roster", t), coll("roles", t), coll("summary", t), sf("/rest/v1/rpc/list_accounts", { method: "POST", body: {} }, t).catch(() => [])]);
    const tm = R => ((R && R.team) || "cu") === ((window.TEAM && TEAM.id) || "cu");
    Object.assign(CT, { roster: Object.fromEntries(Object.entries(ro).filter(([, v]) => tm(v))), roles: Object.fromEntries(Object.entries(rl).map(([k, v]) => [k, v.role])), sums: Object.fromEntries(Object.entries(su).filter(([, v]) => tm(v))), wait: (Array.isArray(ac) ? ac : []).filter(a => a.approved === false && !a.declined_at && tm(a)), gone: (Array.isArray(ac) ? ac : []).filter(a => a.removal_asked_at && tm(a)), loaded: true, at: Date.now() }) }
  catch (e) { CT.err = e.msg || "Couldn't load the team" } CT.busy = false; if (view === "coach" || view === "team") render() }

/* ---------- new accounts wait here until a coach says yes (one yes covers the pitching app too) ---------- */
function waitHTML() { const W = CT.wait || [], rm = CT.gone || []; let h = "";
  if (W.length) h += `<div class="sec-h"><h2>Waiting for your OK</h2><small>${W.length}</small></div><p class="fine">They can't see the team until you approve them. Don't know someone? Tap No. A yes also lets them into the pitching app.</p>
   <div class="cwait">${W.map(a => `<div class="card cme"><div><b>${esc(a.full_name || "No name")}</b><small>${esc(a.email || "")}${a.created_at ? " · joined " + nice(new Date(a.created_at)) : ""}</small></div><button class="pill ghost sm" data-decline="${esc(a.id)}" aria-label="Say no to ${esc(a.full_name || a.email || "")}">No</button><button class="pill gold sm" data-approve="${esc(a.id)}" aria-label="Approve ${esc(a.full_name || a.email || "")}">Approve</button></div>`).join("")}</div>`;
  if (rm.length) h += `<div class="sec-h"><h2>Asked to be removed</h2><small>${rm.length}</small></div><p class="fine">Their lifts stay saved until the account is deleted in Supabase.</p>
   <div class="cwait">${rm.map(a => `<div class="card cme"><div><b>${esc(a.full_name || a.email || "No name")}</b><small>Asked ${nice(new Date(a.removal_asked_at))}</small></div></div>`).join("")}</div>`;
  return h }
async function approve(id, b, ok) { const was = b.textContent; b.disabled = true; b.textContent = "Saving…";
  try { await sf("/rest/v1/rpc/approve_account", { method: "POST", body: { uid: id, ok } }, await ctok()); CT.wait = CT.wait.filter(a => a.id !== id); toast(ok ? "Approved" : "Kept out. You can change this in the pitching app, under Accounts.", ok ? 0 : 4000); render() }
  catch (x) { b.disabled = false; b.textContent = was; toast(esc(x.msg || "Couldn't save that. Try again.")) } }
document.addEventListener("click", e => { const b = e.target.closest("[data-approve],[data-decline]"); if (b) approve(b.dataset.approve || b.dataset.decline, b, !!b.dataset.approve) });

/* ---------- derive one player from their summary ---------- */
const isoD = s => s ? pd(String(s).slice(0, 10)) : null;
function cPlayers() { const T = findToday(), wkN = PH[T.p].weeks[T.w].n, now = today0(), out = [];
  Object.keys(CT.roster).forEach(id => { if (CT.roles[id] === "coach" || (COACH && id === COACH.user.id) || (typeof notPlayer === "function" && notPlayer(CT.roster[id]))) return; const R = CT.roster[id] || {}, s = CT.sums[id] || {};
    const name = ((R.fn || "") + " " + (R.ln || "")).trim() || ("@" + (R.u || id.slice(0, 6))); const cur = s.wk === wkN;
    const wd = cur ? (s.wd || 0) : 0, wt = cur ? (s.wt || PH[T.p].days.length) : PH[T.p].days.length; const last = isoD(s.last), ds = last ? Math.round((now - last) / 864e5) : null;
    const bwv = parseFloat(Array.isArray(s.bwh) && s.bwh.length ? (s.bwh[s.bwh.length - 1][1] || s.bwh[s.bwh.length - 1].w || s.bw) : s.bw) || 0;
    let top = 0, topN = ""; (s.lifts || []).filter(L => L.m).forEach(L => (L.h || []).forEach(h => { if (+h[1] > top) { top = +h[1]; topN = L.n } }));
    const inj = Array.isArray(s.inj) ? s.inj.length : (s.inj ? 1 : 0);
    const rh = Array.isArray(s.rdy) ? s.rdy.slice(-3) : [], rlow = rh.length >= 2 && rh.reduce((q, x) => q + (+x[1] || 0), 0) / rh.length <= 2.5, rlast = Array.isArray(s.rdy) && s.rdy.length ? +s.rdy[s.rdy.length - 1][1] : 0;
    const wkRow = Array.isArray(s.dp) ? s.dp.find(x => x.wk === wkN) : null, tIso = ymd(now);
    /* no daily % yet (hasn't opened the new app): still show which days he logged, from his recent workouts */
    const days = wkRow ? wkRow.d : (PH[T.p].days || []).map(D => { const dd = dayDate(T.p, T.w, D.k), di = dd ? ymd(dd) : "";
      const hit = (s.sess || []).find(x => x && x.wk === wkN && (x.dl === D.l || x.dl === D.s) && +x.sets > 0) || (di && (s.sess || []).find(x => x && x.dt === di && +x.sets > 0));
      return [D.s || D.l, hit ? "L" : (di && di < tIso ? 0 : (di ? 0 : null)), di] });
    const est = !wkRow;
    const due = est ? [] : days.filter(d => d[1] != null && d[1] !== -1 && (d[2] ? d[2] <= tIso : d[1] > 0));
    const wpct = est ? undefined : due.length ? Math.round(due.reduce((a, d) => a + d[1], 0) / due.length) : null;
    const short = est ? days.some(d => d[1] === 0 && d[2] && d[2] < tIso) : due.some(d => d[1] < 100 && d[2] && d[2] < tIso);
    let att = 0; if (short) att += 1; if (wpct != null && wpct < 50 && due.length) att += 1; if (wd < wt && ds != null && ds >= 5) att += 2; if (ds == null) att += 3; if (inj) att += 1; if (cur && wd === 0) att += 1; if (rlow) att += 2;
    out.push({ id, name, pos: (R.pos || s.pos) === "Pitcher" ? "Pitcher" : (R.pos || s.pos) ? "Position" : "", wd, wt, days, wpct, short, est, ds, last, prs: s.prs || 0, prw: s.prw || 0, sessions: s.sessions || 0, bw: bwv, top, topN, inj, att, rlow, rlast, s, R }) });
  return out.filter(p => CPOS === "all" || p.pos === CPOS) }
const cCell = (d, tIso) => { const [lab, pc, dt] = d; const later = dt && dt > tIso;
  if (pc == null) return `<span class="dc rest" title="${esc(lab)}: rest">–</span>`;
  if (pc === -1) return `<span class="dc exc" title="${esc(lab)}: excused">EX</span>`;
  if (pc === "L") return `<span class="dc lg" title="${esc(lab)}: lifted · % shows once he opens the new app">●</span>`;
  if (later && !pc) return `<span class="dc up" title="${esc(lab)}: coming up">·</span>`;
  return `<span class="dc ${pc >= 100 ? "g" : pc >= 50 ? "m" : pc > 0 ? "l" : "z"}" title="${esc(lab)}: ${pc}%">${pc >= 100 ? "✓" : pc}</span>` };
const cPct = v => v == null ? "—" : v + "%";
function coachHTML() { if (!COACH) return `<div class="body pad-top">${coachGate()}</div>`;
  const T = findToday(), wkN = PH[T.p].weeks[T.w].n, PL = cPlayers(), n = PL.length, todayISO = ymd(today0());
  const head = topbar("Coach's view", "Week " + wkN + " · " + PH[T.p].short + " · " + (COACH.user.email || ""));
  if (!CT.loaded) return head + `<div class="body"><div class="card cload">${CT.err ? `<b>Couldn't load the team</b><p class="fine">${esc(CT.err)}</p><button class="pill" data-creload>Try again</button>` : `<div class="spin"></div><b>Loading the team…</b>`}</div></div>`;
  const withP = PL.filter(p => p.wpct != null), lifted = PL.filter(p => p.last && ymd(p.last) === todayISO).length, look = PL.filter(p => p.att >= 2).sort((a, b) => b.att - a.att);
  const avg = withP.length ? Math.round(withP.reduce((a, p) => a + p.wpct, 0) / withP.length) : 0, full = withP.filter(p => p.wpct >= 100).length, behind = PL.filter(p => p.short || p.wpct === undefined);
  const S = { low: ["Lowest first", (a, b) => (a.wpct ?? -1) - (b.wpct ?? -1) || a.name.localeCompare(b.name)], name: ["Name", (a, b) => a.name.localeCompare(b.name)], last: ["Last lift", (a, b) => (a.ds ?? 999) - (b.ds ?? 999)] };
  if (!S[CSORT]) CSORT = "low";
  const hdr = (PH[T.p].days || []).map(D => { const dd = dayDate(T.p, T.w, D.k); return `<span>${esc(D.s || D.l)}${dd ? `<small>${dd.getMonth() + 1}/${dd.getDate()}</small>` : ""}</span>` }).join("");
  const list = PL.slice().sort(S[CSORT][1]);
  const rel = PL.filter(p => p.bw > 60 && p.top > 0).map(p => Object.assign({ rel: p.top / p.bw }, p)).sort((a, b) => b.rel - a.rel);
  const prs = []; PL.forEach(p => (p.s.recent || []).forEach(r => prs.push({ who: p.name, n: r.n, w: r.w, p: r.p, d: r.d, iso: r.iso, check: r.p >= 45 && (r.w - r.p) / r.p > .2 }))); prs.sort((a, b) => (b.iso || "").localeCompare(a.iso || ""));
  let h = head + `<div class="body"><button class="pvcall" data-pvon>${I.me}<span><b>See the player view</b><small>Exactly what your players see — Today, the map, capsules, their card</small></span>${I.fwd}</button>${tourCard()}<div class="cs4"><div><b>${avg}%</b><small>team avg, days so far</small></div><div><b>${full}<i>/${n}</i></b><small>100% so far</small></div><button type="button" class="ctile" data-ctoday><b>${lifted}</b><small>lifted today ›</small></button><div class="${behind.length ? "warn" : ""}"><b>${behind.length}</b><small>missed sets</small></div></div>${waitHTML()}
   <div class="seg">${[["all", "Everyone"], ["Pitcher", "Pitchers"], ["Position", "Position"]].map(([k, l]) => `<button class="${CPOS === k ? "on" : ""}" data-cpos="${k}">${l}</button>`).join("")}</div>`;
  const todayL = PL.filter(p => p.last && ymd(p.last) === todayISO).sort((a, b) => a.name.localeCompare(b.name));
  h += `<div class="sec-h"><h2>Lifted today</h2><small>${todayL.length}</small></div>${todayL.length ? `<div class="ltoday">${todayL.map(p => `<button class="ltp" data-cp="${esc(p.id)}">${esc(p.name)}${(() => { const d = (p.days || []).find(x => x[2] === todayISO); return d && typeof d[1] === "number" ? ` <i>${d[1] >= 100 ? "✓" : d[1] + "%"}</i>` : "" })()}</button>`).join("")}</div>` : `<p class="fine">Nobody has logged a lift today yet.</p>`}`;
  h += `<div class="sec-h"><h2>Needs a look</h2><small>${look.length}</small></div>${look.length ? `<div class="clook">${look.slice(0, 8).map(p => `<button class="clk" data-cp="${esc(p.id)}"><b>${esc(p.name)}</b><span>${p.ds == null ? "Hasn't logged a lift" : p.ds >= 5 ? "No lift in " + p.ds + " days" : ""}${p.inj ? " · hurt/rehab" : ""}${p.rlow ? " · low readiness" : ""}${p.wpct != null && p.wpct < 100 ? " · " + p.wpct + "% this week" : ""}</span>${I.fwd}</button>`).join("")}</div>` : `<p class="fine">Nobody — everyone's on track.</p>`}`;
  h += `<div class="sec-h"><h2>This week</h2><small>% of sets done each day · warm-ups not counted</small></div><div class="csort">${Object.entries(S).map(([k, v]) => `<button class="${CSORT === k ? "on" : ""}" data-csort="${k}">${v[0]}</button>`).join("")}</div>
   <div class="cgrid"><div class="cgh"><span class="cn">Player</span><span class="cds">${hdr}</span><span class="cwk">Week</span></div>${list.map(p => `<button class="cgr" data-cp="${esc(p.id)}"><span class="cn"><b>${esc(p.name)}</b><small>${p.pos === "Pitcher" ? "P" : p.pos ? "POS" : "—"}${p.inj ? " · 🩹" : ""} · ${p.ds == null ? "no lifts yet" : p.ds === 0 ? "lifted today" : "last lift " + p.ds + "d ago"}</small></span><span class="cds">${p.days.map(d => cCell(d, todayISO)).join("")}</span><span class="cwk ${p.est || p.wpct == null ? "" : p.wpct >= 100 ? "g" : p.wpct >= 50 ? "m" : "l"}" ${p.est ? 'title="% shows once he opens the new app"' : ""}>${p.est ? "…" : cPct(p.wpct)}</span></button>`).join("") || `<p class="fine">No players have signed in to the lifting app yet.</p>`}</div>
   <p class="fine">✓ = every set done · number = % of sets done · ● = lifted, % shows once he opens the new app · · = coming up · – = rest · EX = excused. Tap a player for past weeks and what's still open.</p>`;
  h += `<div class="sec-h"><h2>Strength to bodyweight</h2><small>coach only</small></div>${rel.length ? `<div class="ctab card">${rel.slice(0, 15).map((p, i) => `<div><span>${i + 1}. ${esc(p.name)} <i>${esc(p.topN)}</i></span><em>${p.rel.toFixed(2)}× <i>${p.top}/${Math.round(p.bw)}</i></em></div>`).join("")}</div>` : `<p class="fine">Shows up once players log bodyweight and a main lift.</p>`}`;
  h += `<div class="sec-h"><h2>Recent PRs</h2><small>${prs.length}</small></div>${prs.length ? `<div class="ctab card">${prs.slice(0, 20).map(r => `<div><span>${esc(r.who)} · ${esc(r.n)} <i>${esc(r.d || "")}</i></span><em>${r.p}→${r.w}${r.check ? ` <b class="chk">check</b>` : ""}</em></div>`).join("")}</div><p class="fine">"Check" = a jump of 20%+ over their last best. Worth a look before it counts as a record.</p>` : `<p class="fine">No PRs logged yet.</p>`}`;
  h += `<div class="btn2"><button class="pill" data-creload>${CT.busy ? "Refreshing…" : "Refresh"}</button><button class="pill ghost" data-cout>Sign out</button></div>
   <p class="fine">Live numbers from players using the current lifting app. Nothing here changes a player's lifts.</p></div>`;
  return h }
/* tap "lifted today": who lifted and what they did today */
function cTodaySheet() { const tI = ymd(today0()), PL = cPlayers().filter(p => p.last && ymd(p.last) === tI).sort((a, b) => a.name.localeCompare(b.name));
  const row = p => { const d = (p.days || []).find(x => x[2] === tI), w = (p.s.sess || []).find(x => x && x.dt === tI);
    const pc = d && typeof d[1] === "number" ? d[1] : w && w.pc != null ? w.pc : null;
    return `<button class="crow2" data-cp="${esc(p.id)}"><span class="cn"><b>${esc(p.name)}</b><small>${w ? esc(w.dl || "") + " · " + w.sets + " sets · " + fmt(w.lb || 0) + " lb" : "Logged today"}${w && w.miss && w.miss.length && pc < 100 ? " · open: " + esc(w.miss.slice(0, 2).join(", ")) : ""}</small></span><span class="cwk ${pc == null ? "" : pc >= 100 ? "g" : pc >= 50 ? "m" : "l"}">${pc == null ? "●" : pc >= 100 ? "✓" : pc + "%"}</span></button>` };
  sheet("Lifted today · " + PL.length, PL.length ? `<div class="cgrid">${PL.map(row).join("")}</div><p class="fine">Tap a player for his full week and workout details. ● = lifted, % shows once he opens the new app.</p>` : `<p class="fine">Nobody has logged a lift today yet.</p>`, "tall") }
function coachGate() { return `<div class="card cgate"><div class="cgi">${I.lock}</div><b>Coach sign in</b><p class="fine">Team numbers, who needs a look, strength-to-bodyweight and PR checks.</p><button class="pill gold wide" data-clogin>Sign in as coach</button></div>` }
function cPlayerSheet(id) { const p = cPlayers().find(x => x.id === id) || (() => { const keep = CPOS; CPOS = "all"; const r = cPlayers().find(x => x.id === id); CPOS = keep; return r })(); if (!p) return; const s = p.s;
  const tI = ymd(today0()), wks = (Array.isArray(s.dp) ? s.dp : []).slice().reverse().map(W => { const due = W.d.filter(d => d[1] != null && d[1] !== -1 && (d[2] ? d[2] <= tI : d[1] > 0)), v = due.length ? Math.round(due.reduce((a, d) => a + d[1], 0) / due.length) : null;
    return `<div class="cgr st"><span class="cn"><b>Week ${W.wk}</b></span><span class="cds">${W.d.map(d => `<span class="dcw"><small>${esc(d[0])}</small>${cCell(d, tI)}</span>`).join("")}</span><span class="cwk ${v == null ? "" : v >= 100 ? "g" : v >= 50 ? "m" : "l"}">${cPct(v)}</span></div>` }).join("");
  const wk = wks ? "" : (s.wkh || []).slice(-10).map(x => { const d = Array.isArray(x) ? x[0] : 0; return `<i class="hc ${d >= 3 ? "g" : d ? "m" : "z"}" title="${d}">${d}</i>` }).join("");
  const lifts = (s.lifts || []).filter(L => L.m && (L.h || []).length).slice(0, 10).map(L => { const v = L.h.map(h => +h[1]), mx = Math.max(...v), mn = Math.min(...v);
    const pts = v.map((x, i) => `${(i / Math.max(1, v.length - 1) * 100).toFixed(1)},${(26 - (x - mn) / Math.max(1, mx - mn) * 22).toFixed(1)}`).join(" ");
    return `<div class="lift"><b>${esc(L.n)}</b><svg viewBox="0 0 100 30" preserveAspectRatio="none" fill="none"><polyline points="${pts}"/></svg><em>${mx}<i>lb</i></em></div>` }).join("");
  const sess = (s.sess || []).slice(0, 5).map(x => `<details class="csess"><summary><b>${esc(x.dl)} · Wk ${x.wk}</b><span>${esc(x.dt || "")} · ${x.sets} sets · ${fmt(x.lb || 0)} lb${x.inj ? " · hurt" : ""}${x.pc == null ? "" : x.pc >= 100 ? " · ✓ 100%" : " · " + x.pc + "%"}</span></summary>${x.miss && x.miss.length && x.pc < 100 ? `<p class="fine">Still open: ${esc(x.miss.join(", "))}</p>` : ""}${(x.ex || []).map(e => `<div class="cex"><b>${esc(e[0])}</b>${e[1] ? ` <i>${esc(e[1])}</i>` : ""}<span>${esc(e[2] || "")}</span>${e[3] ? `<em>“${esc(e[3])}”</em>` : ""}</div>`).join("")}</details>`).join("");
  sheet(esc(p.name), `<div class="cs4 sm"><div><b>${p.est ? (p.days || []).filter(d => d[1] === "L").length + " lifted" : cPct(p.wpct)}</b><small>this week</small></div><div><b>${p.ds == null ? "—" : p.ds === 0 ? "Today" : p.ds + "d"}</b><small>last lift</small></div><div><b>${p.sessions}</b><small>workouts</small></div><div><b>${p.prs}</b><small>PRs</small></div></div>
   ${p.bw ? `<p class="lead">Bodyweight <b>${Math.round(p.bw)} lb</b>${p.top ? ` · best main lift ${p.top} lb (${(p.top / p.bw).toFixed(2)}×)` : ""}</p>` : ""}
   ${Array.isArray(s.rdy) && s.rdy.length ? `<h4 class="kg">Readiness · last ${Math.min(14, s.rdy.length)} check-ins</h4><div class="heat">${s.rdy.slice(-14).map(x => `<i class="hc" style="background:${rColor(+x[1])};color:#08101f" title="${esc(x[0])}">${(+x[1]).toFixed(1)}</i>`).join("")}</div>${p.rlow ? `<p class="fine" style="color:#FF8A9B">Low the last few check-ins — worth a conversation.</p>` : ""}` : ""}
   ${wks ? `<h4 class="kg">Last 4 weeks · % of sets done each day</h4><div class="cgrid">${wks}</div>` : wk ? `<h4 class="kg">Last 10 weeks · full workouts done</h4><div class="heat">${wk}</div><p class="fine">Daily percentages show once he opens the new app.</p>` : ""}${lifts ? `<h4 class="kg">Main lifts</h4><div class="lifts">${lifts}</div>` : ""}
   ${sess ? `<h4 class="kg">Recent workouts</h4>${sess}` : `<p class="fine">No workouts logged yet.</p>`}`, "tall") }

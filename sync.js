/* ============ CU LIFTING · player accounts + sync ============
   Same Cleary accounts and the same database as the original lifting app (Supabase, table lift_docs):
   - data/users/<uid>/<log key>  one doc per workout day / nutrition month / readiness day (same keys and fields as before)
   - data/users/<uid>/cfg        {cfg: <old-app shape, so the old app still reads it>, n: <this app's settings>}
   - roster/<uid>                name + position, plus leaderboard numbers and recent PRs if the player shares them
   - summary/<uid>               what the coach view reads (coaches only)
   Uses the original app's storage names for the session, so anyone already signed in stays signed in. */
"use strict";
const AK = "cleary-lift-auth", UK = "cleary-lift-uid", PENDK = "cleary-lift-pend", OLDLS = "cleary-lift-2627-v1", MIGK = "cln-migrated";
let ACCT = null; try { ACCT = JSON.parse(localStorage.getItem(AK) || "null") } catch (e) { ACCT = null }
const SY = { ready: false, busy: false, sent: {}, t: null, mode: "in", err: "", msg: "", roster: {}, roles: {}, rosterAt: 0, lastSum: "", lastRos: "" };

async function af(path, opt, tok) { let r;
  try { r = await fetch(SUPA_URL + path, { method: (opt && opt.method) || "GET", headers: Object.assign({ apikey: SUPA_KEY, "Content-Type": "application/json" }, tok ? { Authorization: "Bearer " + tok } : {}, (opt && opt.headers) || {}), body: opt && opt.body !== undefined ? JSON.stringify(opt.body) : undefined }) }
  catch (e) { throw { code: "offline", msg: "Can't reach the server. Check your connection." } }
  let j = null; try { const t = await r.text(); j = t ? JSON.parse(t) : null } catch (e) { }
  if (!r.ok) throw { status: r.status, msg: (j && (j.msg || j.error_description || j.message || j.error)) || ("Error " + r.status) }; return j }
function shareTokens(a, b) { if (a && b && a.user && b.user && a.user.id === b.user.id) { b.access_token = a.access_token; b.refresh_token = a.refresh_token; b.expires_at = a.expires_at; return true } return false }
function setAcct(j) { ACCT = j && j.access_token ? { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: { id: j.user.id, email: j.user.email || "" } } : null;
  try { ACCT ? localStorage.setItem(AK, JSON.stringify(ACCT)) : localStorage.removeItem(AK) } catch (e) { }  if (ACCT && typeof COACH !== "undefined" && shareTokens(ACCT, COACH)) try { localStorage.setItem(CK, JSON.stringify(COACH)) } catch (e) { } }
async function atok() { if (!ACCT) return null; if (ACCT.expires_at * 1000 - Date.now() < 60000) {
    try { const u = ACCT.user, j = await af("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: ACCT.refresh_token } }); if (!j.user) j.user = u; setAcct(j) }
    catch (e) { if (e.code === "offline") throw e; setAcct(null); SY.ready = false; render(); return null } }
  return ACCT.access_token }
const signedIn = () => !!ACCT;
/* Coaches can use the player side to see what players see, but they never appear as players:
   no leaderboard row, no PR feed, no effort card, nothing published as they log. */
const NOT_PLAYERS = ["keeganbeckstrom", "keeganb"];
const amCoach = () => !!SY.coach || (typeof isCoach === "function" && isCoach()) || notPlayer(CFG.me || {});
function notPlayer(R) { const k = (((R && R.fn) || "") + ((R && R.ln) || "")).toLowerCase().replace(/[^a-z]/g, ""); return !!(R && R.coach) || NOT_PLAYERS.includes(k) || NOT_PLAYERS.includes(String((R && R.u) || "").toLowerCase()) }
const cfgJ = c => { const o = Object.assign({}, c); delete o._at; return JSON.stringify(o) };
const myColl = () => "data/users/" + ACCT.user.id;
/* teams share accounts and the server, but not data: WLN docs are saved as "wln:<key>" and team rows carry team:"wln" */
const TID = (window.TEAM && TEAM.id) || "cu", DPFX = TID === "cu" ? "" : TID + ":";
const myTeam = R => ((R && R.team) || "cu") === TID;
const teamOnly = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => myTeam(v)));
function myDocs(docs) { const o = {}; Object.keys(docs || {}).forEach(k => { if (DPFX) { if (k.startsWith(DPFX)) o[k.slice(DPFX.length)] = docs[k] } else if (!/^[a-z]+:/.test(k)) o[k] = docs[k] }); return o }
async function getColl(c) { const rows = await af("/rest/v1/lift_docs?select=id,data&coll=eq." + encodeURIComponent(c), null, await atok()); const o = {}; (rows || []).forEach(r => o[r.id] = r.data || {}); return o }
async function putDoc(c, id, data) { await af("/rest/v1/lift_docs?on_conflict=coll,id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: { coll: c, id, data } }, await atok()) }

/* ---------- settings: old shape <-> this app ---------- */
const POSN = p => /pitch/i.test(p || "") ? "Pitcher" : "Position";
function fromOld(oc) { const o = oc || {}, m = o.me || null; const me = m ? { fn: m.fn || "", ln: m.ln || "", u: m.u || nrm((m.fn || "") + (m.ln || "")), pos: POSN(m.pos), num: m.num || "", cls: m.cls || "", ht: m.ht || "", sw: m.sw || "", gw: m.gw || "", at: m.at || "" } : null;
  const bw = +o.bw > 60 ? [{ d: (m && m.at) || ymd(today0()), w: +o.bw }] : []; return { me, bw } }
function toOld() { const M = CFG.me || {}; const me = CFG.me ? { fn: M.fn, ln: M.ln, u: M.u, pos: M.pos === "Pitcher" ? "Pitcher" : (M.oldPos || "Hitter"), ht: M.ht || "", sw: M.sw || "", gw: M.gw || "", at: M.at || ymd(today0()) } : null;
  return { me, bw: latestBW() ? String(latestBW()) : "", tut: 1 } }

/* ---------- first run on this phone: bring over anything saved by the original app ---------- */
function migrateLocal() { try { if (localStorage.getItem(MIGK)) return; const old = JSON.parse(localStorage.getItem(OLDLS) || "null"); localStorage.setItem(MIGK, "1");
    LOG = {}; CFG.me = null; CFG.bw = []; CFG.exc = {}; CFG.celebrated = {}; CFG.seen = {}; saveLocal(); /* the test copy saved practice data under its own names; start clean */
    if (!old) return;
    mergeLogs(old.log || {}); if (!CFG.me && old.cfg && old.cfg.me) { const f = fromOld(old.cfg); CFG.me = f.me; if (!(CFG.bw || []).length) CFG.bw = f.bw } saveLocal() } catch (e) { } }
function mergeLogs(src) { Object.keys(src || {}).forEach(k => { const R = src[k] || {}, L = LOG[k] || {}, m = {};
  new Set(Object.keys(R).concat(Object.keys(L))).forEach(f => { const a = R[f], b = L[f];
    m[f] = (a && typeof a === "object" && !Array.isArray(a)) || (b && typeof b === "object" && !Array.isArray(b)) ? Object.assign({}, a || {}, b || {}) : (b !== undefined ? b : a) });
  LOG[k] = m }) }
const _saveNow = saveNow;
function saveLocal() { _saveNow() }
saveNow = function () { _saveNow(); if (SY.ready) queuePush() };

/* ---------- new accounts wait for a coach's yes: own lifts work, the team stays closed. The database enforces it; this is what the player sees.
   SY.wait stays false until the database has is_approved (404 before then). ---------- */
async function checkOK() { try { SY.wait = (await af("/rest/v1/rpc/is_approved", { method: "POST", body: {} }, await atok())) === false } catch (e) { if (e && e.status === 404) SY.wait = false } return !SY.wait }

/* ---------- boot: pull my data, merge with this phone, push the difference ---------- */
async function syncStart() { if (!ACCT || SY.busy) return; SY.busy = true; render();
  try { const uid = ACCT.user.id; let own = ""; try { own = localStorage.getItem(UK) || "" } catch (e) { }
    if (own && own !== uid) { LOG = {}; CFG.me = null; CFG.bw = []; CFG.exc = {}; } try { localStorage.setItem(UK, uid) } catch (e) { }
    if (!own || own === uid) migrateLocal();
    if (!(await atok())) throw { msg: "Signed out" };
    try { SY.coach = !!(await af("/rest/v1/rpc/lift_is_coach", { method: "POST", body: {} }, await atok())) } catch (e) { }
    await checkOK();
    const docs = myDocs(await getColl(myColl())); const srv = {};
    Object.keys(docs).forEach(k => { if (k !== "cfg") srv[k] = docs[k] });
    const before = JSON.parse(JSON.stringify(LOG)); LOG = Object.assign({}, srv); mergeLogs(before);
    Object.keys(LOG).forEach(k => { if (srv[k] && JSON.stringify(srv[k]) === JSON.stringify(LOG[k])) SY.sent[k] = JSON.stringify(LOG[k]) });
    const c = docs.cfg || {};
    if (c.n && typeof c.n === "object") { if (!CFG.me || CFG.me.preview || !CFG._at || (c.n._at || "") > CFG._at) { CFG.pview = false; Object.assign(CFG, c.n) } SY.sent.cfg = cfgJ(c.n) }
    else if (c.cfg) { const f = fromOld(c.cfg); if (f.me) CFG.me = Object.assign({}, f.me, CFG.me && CFG.me.u === f.me.u ? { num: CFG.me.num, cls: CFG.me.cls } : {}); if (!(CFG.bw || []).length) CFG.bw = f.bw }
    const p = (() => { try { return JSON.parse(localStorage.getItem(PENDK) || "null") } catch (e) { return null } })();
    if (!CFG.me && p && p.em === (ACCT.user.email || "").toLowerCase()) CFG.me = p.me;
    if (CFG.me) try { localStorage.removeItem(PENDK) } catch (e) { }
    saveLocal(); SY.ready = true; SY.busy = false; render(); queuePush(true); rosterLoad() }
  catch (e) { SY.busy = false; SY.err = (e && e.msg) || "Couldn't load your account"; render() } }

function queuePush(now) { clearTimeout(SY.t); SY.t = setTimeout(pushNow, now ? 50 : 1500) }
async function pushNow() { if (!ACCT || !SY.ready) return; const c = myColl();
  try { for (const k of Object.keys(LOG)) { const j = JSON.stringify(LOG[k]); if (SY.sent[k] === j) continue; await putDoc(c, DPFX + k, LOG[k]); SY.sent[k] = j }
    const cj = cfgJ(CFG);
    if (CFG.me && SY.sent.cfg !== cj) { CFG._at = new Date().toISOString(); saveLocal(); await putDoc(c, DPFX + "cfg", DPFX ? { n: CFG } : { cfg: toOld(), n: CFG }); SY.sent.cfg = cj }
    if (CFG.me && amCoach()) { const rj = JSON.stringify({ coach: 1, fn: CFG.me.fn || "", ln: CFG.me.ln || "", team: TID }); if (rj !== SY.lastRos) { await putDoc("roster", ACCT.user.id, JSON.parse(rj)); SY.lastRos = rj } }
    else if (CFG.me) { const s = mySum(), sj = JSON.stringify(Object.assign({}, s, { at: 0 })); if (sj !== SY.lastSum) { s.at = new Date().toISOString(); await putDoc("summary", ACCT.user.id, s); SY.lastSum = sj }
      const r = myRoster(), rj = JSON.stringify(r); if (!SY.wait && rj !== SY.lastRos) { await putDoc("roster", ACCT.user.id, r); SY.lastRos = rj } } }
  catch (e) { if (e && e.code === "offline") setTimeout(pushNow, 8000) } }
addEventListener("online", () => queuePush(true));
addEventListener("visibilitychange", () => { if (document.hidden) pushNow(); else if (SY.ready) { queuePush(); if (Date.now() - SY.rosterAt > 120000) rosterLoad() } });

/* ---------- what the coach view reads (same fields as the original app, plus readiness) ---------- */
function mySum() { const T = findToday(), ws = weekState(T.p, T.w), M = CFG.me || {}; let sessions = 0, last = ""; PH.forEach((_, p) => sessions += phaseSessions(p).done);
  Object.keys(LOG).forEach(k => { if (!/^p\d+-w\d+-d\d$/.test(k)) return; Object.values(LOG[k].s || {}).forEach(v => { if (v && v.d && v.t && v.t > last) last = v.t }) });
  const E = prEvents(), mon = pd(PH[T.p].weeks[T.w].mon), wkEnd = addD(mon, 7);
  const AW = allWeeks(), gi = AW.findIndex(x => x.p === T.p && x.w === T.w);
  const wkh = AW.slice(0, gi + 1).map(x => { let d = 0, sets = 0, lb = 0; PH[x.p].days.forEach(D => { const pc = dayPct(x.p, x.w, D.k); if (pc == null) return; if (pc >= .999) d++; const S = sessionStats(x.p, x.w, D.k); sets += S.sets; lb += S.lb }); return [d, Math.round(lb), sets] });
  const lifts = []; Object.keys(EXIDX).forEach(k => { const pts = []; EXIDX[k].forEach(x => PH[x.p].weeks.forEach((W, w) => { const tp = topSet(x.p, w, x.d, x.bi, x.ei); if (tp) pts.push([ord(x.p, w, x.di), W.n, tp, varAt(x.p, w, x.d, x.bi, x.ei), ymd(sessDate(x.p, w, x.d))]) }));
    if (!pts.length) return; pts.sort((a, b) => a[0] - b[0]); lifts.push({ k, n: EXIDX[k][0].e.name, m: MAIN.includes(k) ? 1 : 0, h: pts.slice(-14).map(q => [q[1], q[2], q[3], q[4]]) }) });
  lifts.sort((a, b) => b.m - a.m || b.h.length - a.h.length); lifts.splice(40);
  /* every workout in the coach's 4-week window (Total Activity), and at least the latest 8 */
  const since = AW[Math.max(0, gi - 3)].mon;
  const done = SESS.filter(S => sessionStats(S.p, S.w, S.d).sets).map(S => Object.assign({ dt: sessDate(S.p, S.w, S.d) }, S)).sort((a, b) => b.dt - a.dt).filter((S, i) => i < 8 || S.dt >= since).slice(0, 16);
  const sess = done.map(S => { const r = peek(S.p, S.w, S.d) || {}, st = sessionStats(S.p, S.w, S.d), ex = [], hu = [];
    (PH[S.p].prog[S.d] || []).forEach((b, bi) => b.ex.forEach((e, ei) => { const W = Wk(e, S.w); if (!W) return; const sets = []; let n = 0;
      rows(W).forEach((R, si) => { const v = r.s && r.s[bi + "." + ei + "." + si]; if (v && v.d) { n++; sets.push((+v.w ? v.w + "×" : "") + (v.r || R.t || "✓")) } });
      const hurt = r.x && r.x["i" + bi + "." + ei] ? 1 : 0; if (hurt) hu.push(LET[bi] + (ei + 1) + " " + e.name);
      if (sets.length) ex.push([LET[bi] + (ei + 1) + " " + e.name, varAt(S.p, S.w, S.d, bi, ei), sets.join(", "), (r.n && r.n[bi + "." + ei]) || "", hurt, Math.min(n, need(W)), need(W)]) }));
    const pc = dayPct(S.p, S.w, S.d), miss = [];
    (PH[S.p].prog[S.d] || []).forEach((b, bi) => b.ex.forEach((e, ei) => { if (!exDone(S.p, S.w, S.d, bi, ei) && !(r.x && r.x["i" + bi + "." + ei])) miss.push(LET[bi] + (ei + 1) + " " + e.name) }));
    const at = Object.values(r.s || {}).filter(v => v && v.d && +v.at).map(v => +v.at).sort((a, b) => a - b);
    const rn = {}; Object.keys(r.n || {}).forEach(k => { if (/^r\d/.test(k) && r.n[k]) rn[k.slice(1)] = r.n[k] }); /* AMRAP rounds, by block */
    return { k: K(S.p, S.w, S.d), dt: ymd(S.dt), ph: PH[S.p].n, wk: PH[S.p].weeks[S.w].n, dl: dayLabel(S.p, S.d), sets: st.sets, lb: Math.round(st.lb), inj: r.x && r.x.inj ? 1 : 0, ex, hu, rn,
      wu: [Object.keys(r.u || {}).length, (PH[S.p].warm[S.d] || []).length], t0: at[0] || 0, t1: at[at.length - 1] || 0, pc: pc == null ? null : Math.round(pc * 100), miss: miss.slice(0, 8) } });
  /* daily % for this week and the 3 before it (lifting sets only; warm-ups don't count): [label, % | null rest day | -1 excused, date] */
  const dp = AW.slice(Math.max(0, gi - 3), gi + 1).map(x => ({ wk: x.n, mon: ymd(x.mon), d: PH[x.p].days.map(D => { const pc = dayPct(x.p, x.w, D.k), dd = dayDate(x.p, x.w, D.k);
    return [D.s || D.l, pc == null ? null : isExc(x.p, x.w, D.k) && pc < .999 ? -1 : Math.round(pc * 100), dd ? ymd(dd) : ""] }) }));
  const inj = PH[T.p].days.filter(D => { const r = peek(T.p, T.w, D.k); return r && r.x && r.x.inj }).map(D => D.l);
  const bwh = (CFG.bw || []).concat(typeof nutWeighIns === "function" ? nutWeighIns() : []).sort((a, b) => a.d < b.d ? -1 : 1).slice(-14).map(b => [b.d, +b.w]);
  const rdy = typeof readyHistory === "function" ? readyHistory(14).map(h => [h.d, Math.round(h.s * 10) / 10]) : [];
  return { v: 4, team: TID, dp, pos: M.pos || "", ht: M.ht || "", sw: M.sw || "", gw: M.gw || "", bw: latestBW() || "", ph: PH[T.p].n, wk: PH[T.p].weeks[T.w].n, wd: ws.done, wt: ws.tot, sessions, prs: E.length, tiers: 0, trophies: 0, last, inj,
    prw: E.filter(x => x.dt >= mon && x.dt < wkEnd).length, recent: E.slice(-6).reverse().map(x => ({ n: x.name, w: x.w, p: x.prev, d: nice(x.dt), iso: ymd(x.dt) })), wkh, lifts, sess, bwh, rdy } }

/* ---------- roster row: name for everyone; leaderboard numbers and PRs only if the player shares them ---------- */
function myRoster() { const M = CFG.me || {}, r = myRow(); const out = { team: TID, fn: M.fn || "", ln: M.ln || "", pos: M.pos === "Pitcher" ? "Pitcher" : "Position", u: M.u || "", cls: M.cls || "", num: M.num || "", joined: M.at || ymd(today0()) };
  if (CFG.share.boards) out.b = { comp: Math.round(r.comp * 1000) / 1000, streak: r.streak, vol: Math.round(r.vol), wkDone: r.wkDone, wk: PH[findToday().p].weeks[findToday().w].n, today: r.todayDone ? ymd(today0()) : "", gain: r.gain || 0 };
  if (CFG.share.feed) out.f = prEvents().slice(-4).map(e => ({ t: "PR on " + e.name, big: e.w + " lb", up: "+" + (e.w - e.prev), at: e.dt.getTime() + 12 * 3600e3 }));
  return out }
async function rosterLoad() { if (!ACCT) return; try { if (SY.wait) { SY.rosterAt = Date.now(); if (!(await checkOK())) return; toast("You're in! Your coach approved you."); queuePush(true); render() } const [ro, rl] = await Promise.all([getColl("roster"), getColl("roles")]); SY.roster = teamOnly(ro); SY.roles = Object.fromEntries(Object.entries(rl).map(([k, v]) => [k, v.role])); SY.rosterAt = Date.now(); MEMO = {}; if (view === "team") render() } catch (e) { } }

/* real teammates instead of the sample team, once signed in */
const _sampleTeam = sampleTeam, _feedItems = feedItems;
sampleTeam = function () { if (!signedIn() || !SY.rosterAt) return signedIn() ? [] : _sampleTeam();
  return memo("team", () => { const T = findToday(), wk = PH[T.p].weeks[T.w].n, me = ACCT.user.id, out = [];
    Object.entries(SY.roster).forEach(([id, R]) => { if (id === me || SY.roles[id] === "coach" || notPlayer(R) || !R.b) return; const b = R.b;
      out.push({ id: "r" + id, name: ((R.fn || "") + " " + (R.ln || "").slice(0, 1) + ".").trim(), pos: R.pos === "Pitcher" ? "Pitcher" : "Position", comp: +b.comp || 0, streak: +b.streak || 0, vol: +b.vol || 0,
        wkDone: b.wk === wk ? (+b.wkDone || 0) : 0, todayDone: b.today === ymd(today0()), bw: 0, top: 0, gain: +b.gain || 0, cls: R.cls || "" }) });
    return out }) };
feedItems = function () { if (!signedIn()) return _feedItems();
  return memo("feed", () => { const out = [], me = ACCT.user.id;
    Object.entries(SY.roster).forEach(([id, R]) => { if (id === me || SY.roles[id] === "coach" || notPlayer(R)) return; (R.f || []).forEach((e, i) => out.push({ id: "r" + id + i, who: ((R.fn || "") + " " + (R.ln || "").slice(0, 1) + ".").trim(), kind: "pr", txt: e.t, big: e.big, up: e.up, at: +e.at })) });
    if (CFG.share.feed && !amCoach()) prEvents().slice(-4).forEach(e => out.push({ id: "me-" + e.o + "-" + e.bi + e.ei, who: myName(), me: 1, kind: "pr", txt: "PR on " + e.name, big: e.w + " lb", up: "+" + (e.w - e.prev), at: e.dt.getTime() + 12 * 3600e3 }));
    return out.sort((a, b) => b.at - a.at).slice(0, 30) }) };
const _teamHTML = teamHTML, _todayHTML = todayHTML;
const waiting = () => signedIn() && !!SY.wait && !isCoach();
todayHTML = function () { return (waiting() ? `<div class="waitbar" role="status"><b>Waiting for your coach to approve you.</b> Your lifts save like normal. The team opens up after that.</div>` : "") + _todayHTML() };
teamHTML = function () { if (waiting()) return topbar("Team", "Waiting for your coach") + `<div class="body"><div class="card cgate"><div class="cgi">${I.lock}</div><b>Waiting for your coach</b><p class="fine">A coach has to approve new accounts before you can see the team, and before they can see you. Tell your coach you signed up. Your own lifts save like normal.</p><button class="pill gold wide" data-okcheck>Check again</button></div></div>`;
   const h = _teamHTML(); return signedIn() ? h.replace(/<p class="fine sample">[^<]*<\/p>/, `<p class="fine">${SY.rosterAt ? "Teammates show up here once they open the new app. Turn yourself off in Me → Privacy." : "Loading teammates…"}</p>`) : h };

/* ---------- screens: sign in / create account / reset ---------- */
const _welcomeHTML = welcomeHTML;
function authShell(inner) { return `<div class="welcome"><div class="wscene">${heroSVG("stadium", { h: 844, cy: 180, r: 104 })}</div><div class="wkick">Cleary Baseball · 2026-27</div><h1>CU<br>Lifting</h1>${inner}<button class="linkb ctr" data-clogin>Coach? Sign in here →</button></div>` }
welcomeHTML = function () {
  if (ACCT && SY.mode === "newpass") return authShell(`<form class="wform" data-aform="newpass"><label>New password<input name="pw" type="password" autocomplete="new-password" minlength="8" required></label><p class="cerr">${esc(SY.err)}</p><button class="skew big">Save password</button></form>`);
  if (ACCT && !SY.ready) return authShell(SY.err ? `<p class="wp">${esc(SY.err)}</p><div class="btn2"><button class="skew" data-async="retry">Try again</button><button class="linkb" data-async="out">Sign out</button></div>` : `<p class="wp">Loading your lifts…</p>`);
  if (ACCT && SY.mode === "newpass") return authShell(`<form class="wform" data-aform="newpass"><label>New password<input name="pw" type="password" autocomplete="new-password" minlength="8" required></label><p class="cerr">${esc(SY.err)}</p><button class="skew big">Save password</button></form>`);
  if (ACCT) return _welcomeHTML();
  const err = `<p class="cerr" role="alert">${esc(SY.err)}</p>${SY.msg ? `<p class="fine">${esc(SY.msg)}</p>` : ""}`;
  if (SY.mode === "up") return authShell(`<p class="wp">New here? One time, about 30 seconds.</p><form class="wform" data-aform="up">
    <div class="frow"><label>First name<input name="fn" required autocomplete="given-name"></label><label>Last name<input name="ln" required autocomplete="family-name"></label></div>
    <div class="frow"><label>Jersey #<input name="num" inputmode="numeric" maxlength="2"></label><label>Class<select name="cls"><option>Fr</option><option>So</option><option>Jr</option><option>Sr</option><option>Grad</option></select></label></div>
    <div class="seg" data-seg="pos"><button type="button" class="on" data-v="Position">Position player</button><button type="button" data-v="Pitcher">Pitcher</button></div><input type="hidden" name="pos" value="Position">
    <label>Username<input name="u" required autocapitalize="none" autocomplete="username" maxlength="20" pattern="[A-Za-z0-9._]{3,20}" placeholder="e.g. kbeck12"></label>
    <label>Email<input name="em" type="email" required autocomplete="email" autocapitalize="none"></label><label>Password<input name="pw" type="password" minlength="8" required autocomplete="new-password" placeholder="At least 8 characters"></label>
    <p class="fine">A coach approves new accounts before you can see the team. Coaches can see your workouts, notes, body weight and readiness score. <a class="plink" href="privacy.html" target="_blank" rel="noopener">Who sees what, and how to be removed</a></p>
    ${err}<button class="skew big">${SY.busy ? "Creating…" : "Create account"}</button></form><button class="linkb ctr" data-amode="in">Already have an account? Sign in</button>`);
  if (SY.mode === "forgot") return authShell(`<form class="wform" data-aform="forgot"><label>Email<input name="em" type="email" required autocomplete="email" autocapitalize="none"></label>${err}<button class="skew big">Send reset link</button></form><button class="linkb ctr" data-amode="in">Back to sign in</button>`);
  if (SY.mode === "check") return authShell(`<p class="wp">${esc(SY.msg || "We sent you a confirmation email. Tap the link in it, then sign in here.")}</p><button class="skew big" data-amode="in">Go to sign in</button>`);
  return authShell(`<p class="wp">Same account as before — your username or email and password.</p><form class="wform" data-aform="in"><label>Username or email<input name="id" required autocapitalize="none" autocomplete="username"></label><label>Password<input name="pw" type="password" required autocomplete="current-password"></label>${err}<button class="skew big">${SY.busy ? "Signing in…" : "Sign in"}</button></form>
    <div class="btn2"><button class="linkb" data-amode="forgot">Forgot password?</button><button class="linkb" data-amode="up"><b>Create account</b></button></div>`) };
const _render = render;
render = function () { if (signedIn() && !SY.ready && !isCoach()) { $("#main").innerHTML = welcomeHTML(); $("#nav").hidden = true; return } _render() };

const authMsg = m => /invalid login/i.test(m) ? "That password doesn't match. Try again." : /not confirmed/i.test(m) ? "Confirm your email first (check your inbox), then sign in." : /already registered|already been registered/i.test(m) ? "That email already has an account. Sign in instead." : /rate limit|security purposes/i.test(m) ? "Too many tries. Wait a minute and try again." : m;
function amode(m) { SY.mode = m; SY.err = ""; SY.msg = ""; render(); scrollTo(0, 0) }
document.addEventListener("click", e => { const b = e.target.closest("[data-amode],[data-async],[data-aout]"); if (!b) return; e.preventDefault();
  if (b.dataset.amode) return amode(b.dataset.amode);
  if (b.dataset.async === "retry") { SY.err = ""; syncStart(); return }
  signOut() }, true);
document.addEventListener("submit", async e => { const f = e.target.closest("[data-aform]"); if (!f) return; e.preventDefault(); e.stopPropagation(); if (SY.busy) return;
  const d = Object.fromEntries(new FormData(f)), kind = f.dataset.aform, fail = m => { SY.busy = false; SY.err = authMsg(m || "Something went wrong. Try again."); render() };
  try {
    if (kind === "in") { let id = (d.id || "").trim(); SY.busy = true; SY.err = ""; render();
      id = await emailForSignIn(id, d.pw);
      setAcct(await af("/auth/v1/token?grant_type=password", { method: "POST", body: { email: id.toLowerCase(), password: d.pw } })); SY.busy = false; syncStart() }
    else if (kind === "up") { const u = (d.u || "").replace(/^@/, "").trim(); if (!/^[A-Za-z0-9._]{3,20}$/.test(u)) return fail("Pick a username: 3 to 20 letters, numbers, dots or underscores.");
      SY.busy = true; SY.err = ""; render();
      if (await usernameTaken(u)) return fail("That username is taken. Try another one.");
      const em = d.em.trim().toLowerCase(), me = { fn: d.fn.trim(), ln: d.ln.trim(), num: (d.num || "").trim(), cls: d.cls, pos: d.pos, u, at: ymd(today0()) };
      const j = await af("/auth/v1/signup?redirect_to=" + encodeURIComponent(location.origin + location.pathname), { method: "POST", body: { email: em, password: d.pw, data: { full_name: me.fn + " " + me.ln, username: u, team: TID } } });
      try { localStorage.setItem(PENDK, JSON.stringify({ em, me })) } catch (x) { } SY.busy = false;
      if (j && j.access_token) { setAcct(j); CFG.me = me; syncStart() } else { SY.mode = "check"; SY.msg = "Check " + em + " for a confirmation link, then come back and sign in."; render() } }
    else if (kind === "forgot") { SY.busy = true; render(); await af("/auth/v1/recover?redirect_to=" + encodeURIComponent(location.origin + location.pathname), { method: "POST", body: { email: d.em.trim().toLowerCase() } }); SY.busy = false; SY.err = ""; SY.msg = "If that email has an account, a reset link is on its way."; render() }
    else if (kind === "newpass") { if ((d.pw || "").length < 8) return fail("Use at least 8 characters."); SY.busy = true; render(); await af("/auth/v1/user", { method: "PUT", body: { password: d.pw } }, await atok()); SY.busy = false; SY.mode = "in"; toast("Password saved"); syncStart() }
  } catch (x) { fail(x && x.msg) } }, true);
async function signOut() { try { await pushNow() } catch (e) { } try { await af("/auth/v1/logout", { method: "POST" }, ACCT && ACCT.access_token) } catch (e) { }
  setAcct(null); try { [UK, LS, LSC, OLDLS].forEach(k => localStorage.removeItem(k)) } catch (e) { } location.reload() }

/* account card on Me */
const _meHTML = meHTML;
meHTML = function () { const h = _meHTML(); if (!signedIn()) return h; const card = `<div class="card cme"><div><b>Signed in</b><small>${esc(ACCT.user.email || "")} · saved to your Cleary account</small></div><button class="pill ghost sm" data-aout>Sign out</button></div>`;
  const prv = `<div class="sec-h"><h2>Privacy</h2></div><div class="card setc"><a class="setsw" href="privacy.html" target="_blank" rel="noopener"><span><b>Who sees what</b><small>What is saved, who can see it, and how to be removed</small></span>${I.fwd}</a>
   ${amCoach() ? "" : `<button class="setsw" data-delask><span><b>${CFG.del ? "You asked to be removed" : "Ask to remove my account"}</b><small>${CFG.del ? "Asked " + nice(pd(CFG.del)) + ". Tap to change your mind." : "Sends a request to your coaches"}</small></span>${I.fwd}</button>`}</div>`;
  return h.replace('<div class="body">', '<div class="body">' + card).replace('<div class="sec-h"><h2>Bodyweight</h2>', prv + '<div class="sec-h"><h2>Bodyweight</h2>') };
function delSheet() { const on = !!CFG.del, o = sheet(on ? "Keep my account" : "Remove my account", on ? `<p class="lead">You asked to be removed on ${nice(pd(CFG.del))}. Want to keep your account?</p><button class="pill gold wide" id="delgo">Keep my account</button>`
    : `<p class="lead">This asks your coaches to delete your account and everything in it: workouts, notes, weigh-ins, food and check-ins. It can't be undone once they do it.</p><p class="fine">You sign in to the pitching app with the same account, so that goes too.</p><button class="pill wide" id="delgo">Send the request</button>`);
  o.querySelector("#delgo").onclick = async e => { e.target.disabled = true; try { await af("/rest/v1/rpc/ask_removal", { method: "POST", body: { yes: !on } }, await atok()) } catch (x) { e.target.disabled = false; toast("That didn't send. Try again, or tell your coach in person.", 4000); return }
    CFG.del = on ? "" : ymd(today0()); saveNow(); closeOv(o); render(); toast(on ? "Request taken back" : "Request sent to your coaches") } }
document.addEventListener("click", async e => { const b = e.target.closest("[data-okcheck],[data-delask]"); if (!b) return;
  if ("delask" in b.dataset) return delSheet();
  b.disabled = true; b.textContent = "Checking…"; await rosterLoad(); if (SY.wait) { render(); toast("Not yet. Ask your coach to approve you.") } });

/* links from emails: password reset / confirm */
(async function () { const h = new URLSearchParams(location.hash.slice(1)); const at = h.get("access_token"); if (!at) return; history.replaceState(null, "", location.pathname + location.search);
  try { const u = await af("/auth/v1/user", null, at); setAcct({ access_token: at, refresh_token: h.get("refresh_token"), expires_in: +h.get("expires_in") || 3600, user: u }); if (h.get("type") === "recovery") { SY.mode = "newpass"; render(); return } } catch (e) { }
  syncStart() })().then(() => { if (ACCT && !SY.ready && !SY.busy && SY.mode !== "newpass") syncStart() });
if (!ACCT && typeof COACH !== "undefined" && COACH && COACH.refresh_token && !(CFG.me && !CFG.me.preview)) { setAcct(COACH); setTimeout(syncStart, 0) }
if (!ACCT) { migrateLocal() }
render();

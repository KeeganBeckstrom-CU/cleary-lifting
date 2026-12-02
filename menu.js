/* ============ CU LIFTING · Keegan's main menu ============
   Only Keegan sees it (his account, or a phone unlocked once with ?menu in the link).
   Switch between the Cleary and WLN apps, and share each team's link or QR code,
   so players go straight to their own team and never have to pick. */
"use strict";
const KB = { emails: ["keeganbeckstrom@gmail.com"], names: ["keeganbeckstrom", "keeganb"] };
const TEAMS = [
  { id: "cu", name: "Cleary University", app: "CU Lifting", sub: "Cleary Baseball · Cougars", bg: "linear-gradient(135deg,#0A2A5C,#050B1C 70%)", ac: "#B30838", ring: "#F3C34A", poster: ["#0A2A5C", "#050B1C", "#B30838", "#F3C34A"] },
  { id: "wln", name: "Walled Lake Northern", app: "WLN Lifting", sub: "WLN Baseball · Knights", bg: "linear-gradient(135deg,#4A0F1B,#0B0B0D 70%)", ac: "#8E2236", ring: "#C8CCD3", poster: ["#4A0F1B", "#0B0B0D", "#8E2236", "#C8CCD3"] }];
const tLink = id => TEAM.links[id], tIcon = id => TEAM.links[id] + "icons/icon-192.png";

function isKB() {
  try { if (/[?&]menu\b/.test(location.search)) localStorage.setItem("kb-menu", "1"); if (localStorage.getItem("kb-menu") === "1") return true } catch (e) { }
  const em = [typeof COACH !== "undefined" && COACH && COACH.user && COACH.user.email, typeof ACCT !== "undefined" && ACCT && ACCT.user && ACCT.user.email].filter(Boolean).map(x => String(x).toLowerCase());
  if (em.some(e => KB.emails.includes(e))) return true;
  const M = (typeof CFG !== "undefined" && CFG.me) || {}; const k = ((M.fn || "") + (M.ln || "")).toLowerCase().replace(/[^a-z]/g, "");
  return KB.names.includes(k) || KB.names.includes(String(M.u || "").toLowerCase()) }

/* QR code as SVG: dark squares on a soft silver tile (scanners need the contrast) */
function qrSVG(url, px) { const q = qrcode(0, "M"); q.addData(url); q.make(); const n = q.getModuleCount(), m = 2, N = n + m * 2; let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m},${r + m}h1v1h-1z`;
  return `<svg class="kbqr" viewBox="0 0 ${N} ${N}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR code for ${esc(url)}"><rect width="${N}" height="${N}" rx="1.2" fill="#E9ECF1"/><path d="${d}" fill="#0B0B0D"/></svg>` }

function kbMenu() { const here = TEAM.id;
  const team = T => `<button type="button" class="kbteam ${T.id === here ? "here" : ""}" data-kbgo="${T.id}" style="background:${T.bg};border-color:${T.id === here ? T.ring : "rgba(255,255,255,.14)"}">
      <img src="${tIcon(T.id)}" alt=""><span><b>${T.app}</b><small>${T.sub}</small></span><em style="background:${T.id === here ? "rgba(255,255,255,.12)" : T.ac}">${T.id === here ? "You're here" : "Switch ›"}</em></button>`;
  const share = T => `<div class="kbshare" style="background:${T.bg}">
      <div class="kbsh"><img src="${tIcon(T.id)}" alt=""><div><b>${T.name}</b><small>${esc(tLink(T.id).replace(/^https?:\/\//, ""))}</small></div></div>
      <div class="kbqrw" style="border-color:${T.ring}">${qrSVG(tLink(T.id), 200)}</div>
      <div class="kbbtns"><button type="button" data-kbcopy="${T.id}">Copy link</button><button type="button" data-kbshare="${T.id}">Share</button><button type="button" data-kbsave="${T.id}" style="background:${T.ac}">Save QR</button></div></div>`;
  sheet("Main menu", `<!--raw--><div class="kbm-in"><p class="kbnote">Only you see this. Switch teams, or send a team its own link so players go straight to it.</p>
    <h4 class="kbh">Teams</h4><div class="kbteams">${TEAMS.map(team).join("")}</div>
    <h4 class="kbh">Share with players</h4><div class="kbshares">${TEAMS.map(share).join("")}</div>
    <p class="kbnote">Each link opens only that team's app: its own colors, roster, leaderboards and coach view. Players add it to their Home Screen from there.</p></div><!--/raw-->`, "tall") }

/* printable / textable QR image for a team */
async function kbPoster(id) { const T = TEAMS.find(x => x.id === id), url = tLink(id), [c1, c2, ac, ring] = T.poster;
  const q = qrcode(0, "M"); q.addData(url); q.make(); const n = q.getModuleCount();
  const icon = await loadImg(tIcon(id)); const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d");
  TEAM.raw = true;
  try { const g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, c1); g.addColorStop(.7, c2); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    if (icon) { x.save(); x.beginPath(); x.arc(540, 170, 96, 0, Math.PI * 2); x.clip(); x.drawImage(icon, 440, 70, 200, 200); x.restore() }
    x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "italic 800 92px 'Barlow Condensed','Arial Narrow',sans-serif"; x.fillText(T.app.toUpperCase(), 540, 360);
    x.fillStyle = ring; x.font = "700 38px 'Barlow Condensed','Arial Narrow',sans-serif"; x.fillText(T.name.toUpperCase() + " BASEBALL", 540, 415);
    const S = 640, X = 220, Y = 470; x.fillStyle = ring; rr(x, X - 14, Y - 14, S + 28, S + 28, 40); x.fill(); x.fillStyle = "#E9ECF1"; rr(x, X, Y, S, S, 30); x.fill();
    const cell = (S - 60) / n; x.fillStyle = "#0B0B0D"; for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) if (q.isDark(r, cc)) x.fillRect(Math.floor(X + 30 + cc * cell), Math.floor(Y + 30 + r * cell), Math.ceil(cell), Math.ceil(cell));
    x.fillStyle = "#fff"; x.font = "800 50px 'Barlow Condensed','Arial Narrow',sans-serif"; x.fillText("SCAN WITH YOUR CAMERA", 540, 1200);
    x.fillStyle = "rgba(255,255,255,.7)"; x.font = "600 30px Barlow,sans-serif"; x.fillText(url.replace(/^https?:\/\//, ""), 540, 1255);
    x.fillStyle = ac; x.fillRect(0, 1320, 1080, 30) } finally { TEAM.raw = false }
  c.toBlob(async b => { const f = new File([b], T.id + "-lifting-qr.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { TEAM.raw = true; try { await navigator.share({ files: [f], title: T.app }); return } catch (e) { if (e.name === "AbortError") return } finally { TEAM.raw = false } }
    const u = URL.createObjectURL(b); overlay(`<!--raw--><div class="shprev"><img src="${u}" alt="${T.app} QR code"><p class="fine">Press and hold to save it, or download it to print.</p><a class="pill gold" download="${f.name}" href="${u}">Download</a><button class="pill ghost" data-close>Close</button></div><!--/raw-->`, "center") }, "image/png") }
function rr(x, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath() }

document.addEventListener("click", async e => { const t = e.target.closest("[data-kbmenu],[data-kbgo],[data-kbcopy],[data-kbshare],[data-kbsave]"); if (!t) return; const D = t.dataset;
  if ("kbmenu" in D) { kbMenu(); return }
  if (D.kbgo) { if (D.kbgo === TEAM.id) { $$(".ov").forEach(o => closeOv(o)); return } try { saveNow(); typeof pushNow === "function" && await Promise.race([pushNow(), new Promise(r => setTimeout(r, 1500))]) } catch (x) { } location.href = tLink(D.kbgo); return }
  const T = TEAMS.find(x => x.id === (D.kbcopy || D.kbshare || D.kbsave)), url = T && tLink(T.id); if (!T) return;
  if (D.kbcopy) { try { await navigator.clipboard.writeText(url); toast("Link copied: " + T.app) } catch (x) { prompt("Copy this link", url) } return }
  if (D.kbshare) { if (navigator.share) { TEAM.raw = true; try { await navigator.share({ title: T.app, text: T.name + " Baseball lifting. Open this, then add it to your Home Screen.", url }) } catch (x) { } finally { TEAM.raw = false } } else { try { await navigator.clipboard.writeText(url); toast("Link copied: " + T.app) } catch (x) { } } return }
  if (D.kbsave) { kbPoster(T.id); return } });

/* the menu button: top-right of every screen, only for Keegan */
const _kbRender = render;
render = function () { _kbRender.apply(this, arguments); kbBtn() };
function kbBtn() { const m = $("#main"); if (!m || !isKB() || m.querySelector(".kbm")) return;
  m.insertAdjacentHTML("afterbegin", `<button type="button" class="kbm" data-kbmenu aria-label="Main menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg><span>${TEAM.short}</span></button>`) }
kbBtn();

/* menu styles: set here (not in style.css) so each team card keeps its real colors in both apps */
(function () { const st = document.createElement("style"); st.textContent = `
.kbm{position:absolute;top:calc(env(safe-area-inset-top,0px) + 12px);right:12px;z-index:30;display:flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:18px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.22);color:#fff;font:800 14px var(--hd);letter-spacing:.6px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.kbm-in{display:flex;flex-direction:column;gap:10px}.kbnote{margin:0;color:var(--mute);font-size:13px;font-weight:600}
.kbh{margin:8px 0 0;font:800 15px var(--hd);text-transform:uppercase;letter-spacing:1px;color:var(--text)}
.kbteams,.kbshares{display:flex;flex-direction:column;gap:10px}
.kbteam{display:grid;grid-template-columns:52px 1fr auto;gap:12px;align-items:center;width:100%;padding:12px;border-radius:18px;border:2px solid;color:#fff;text-align:left;font:inherit;cursor:pointer}
.kbteam img,.kbsh img{width:52px;height:52px;border-radius:14px;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.kbteam b{display:block;font:800 21px var(--hd);text-transform:uppercase;letter-spacing:.4px}.kbteam small{color:rgba(255,255,255,.7);font-size:12px;font-weight:700}
.kbteam em{font-style:normal;font:800 13px var(--hd);letter-spacing:.5px;text-transform:uppercase;padding:7px 11px;border-radius:12px;white-space:nowrap}
.kbshare{border-radius:18px;padding:14px;border:1px solid rgba(255,255,255,.14);display:flex;flex-direction:column;align-items:center;gap:12px;color:#fff}
.kbsh{display:flex;gap:12px;align-items:center;width:100%}.kbsh img{width:44px;height:44px;border-radius:12px}.kbsh b{display:block;font:800 19px var(--hd);text-transform:uppercase}.kbsh small{color:rgba(255,255,255,.65);font-size:12px;font-weight:600;word-break:break-all}
.kbqrw{padding:8px;border-radius:18px;border:3px solid;background:rgba(0,0,0,.35)}.kbqr{display:block;border-radius:10px}
.kbbtns{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;width:100%}
.kbbtns button{height:42px;border-radius:12px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);color:#fff;font:800 14px var(--bd)}`; document.head.appendChild(st) })();

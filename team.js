/* ============ CU LIFTING · which team this copy of the app is for ============
   One codebase, two teams. The link decides the team, so players never pick:
     …/cleary-lifting/       → Cleary (CU)   — navy, red, gold
     …/cleary-lifting/wln/   → Walled Lake Northern (WLN) — maroon, silver, black
   Loaded first. For WLN it:
     - keeps this phone's saved data apart from Cleary's (separate local storage names)
     - swaps Cleary words for WLN ones and Cleary colors for WLN colors everywhere the app draws
   Server data is kept apart in sync.js / coach.js using TEAM.id. Images: wln/img and wln/icons. */
"use strict";
(function () {
  const W = /\/wln(\/|$)/.test(location.pathname);
  const base = location.origin + location.pathname.replace(/\/wln(\/.*)?$/, "/").replace(/[^/]*$/, "");
  const T = window.TEAM = W
    ? { id: "wln", short: "WLN", name: "Walled Lake Northern", app: "WLN Lifting", root: "../", url: base + "wln/" }
    : { id: "cu", short: "CU", name: "Cleary University", app: "CU Lifting", root: "", url: base };
  T.links = { cu: base, wln: base + "wln/" };
  if (!W) return;

  /* ---- this phone: WLN saves under its own names. Sign-ins are shared so a coach can switch teams without signing in again. ---- */
  const SHARED = new Set(["cleary-lift-auth", "cln-coach-auth", "kb-menu"]), P = "wln:", nk = k => SHARED.has(k) ? k : P + k;
  const S = Storage.prototype, g = S.getItem, s = S.setItem, r = S.removeItem;
  S.getItem = function (k) { return g.call(this, nk(k)) };
  S.setItem = function (k, v) { return s.call(this, nk(k), v) };
  S.removeItem = function (k) { return r.call(this, nk(k)) };
  if (window.IDBFactory) { const o = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, v) { return o.call(this, "wln-" + n, v) } }

  /* ---- words ---- */
  const WORDS = [
    [/>CLEARY UNIVERSITY</g, ">NORTHERN KNIGHTS<"], [/CLEARY UNIVERSITY/g, "WALLED LAKE NORTHERN"], [/CLEARY {1,2}COUGARS/g, "NORTHERN  KNIGHTS"], [/COUGARS/g, "KNIGHTS"], [/>CU</g, ">WLN<"], [/Cleary University/g, "Walled Lake Northern"],
    [/#CLEARYSTANDARD/g, "#NORTHERNSTANDARD"], [/The Cleary Standard/g, "The Northern Standard"], [/the Cleary Standard/g, "the Northern Standard"],
    [/Cleary Cougars/g, "Northern Knights"], [/Cougar Legend/g, "Knight Legend"], [/Cougar Claw/g, "Knight's Blade"], [/Cougars/g, "Knights"], [/Cougar/g, "Knight"],
    [/your Cleary coach account/g, "your coach account"], [/your Cleary account/g, "your lifting account"], [/Cleary accounts/g, "lifting accounts"],
    [/Cleary Baseball/g, "WLN Baseball"], [/CU LIFTING/g, "WLN LIFTING"], [/CU Lifting/g, "WLN Lifting"], [/CU<br>Lifting/g, "WLN<br>Lifting"],
    [/Same account as before — your username or email and password\./g, "Sign in with your username or email and password. New? Tap Create account."],
    [/CLEARY/g, "NORTHERN"], [/Cleary/g, "WLN"]];
  const words = t => { for (const [a, b] of WORDS) t = t.replace(a, b); return t };
  T.words = words;

  /* ---- colors: navy → black/graphite, red → maroon, gold → silver. Greens, oranges, purples stay. ---- */
  function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60 } return [h, s, l] }
  function hsl2rgb(h, s, l) { h = ((h % 360) + 360) % 360 / 360; if (!s) return [l, l, l].map(v => Math.round(v * 255));
    const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(v * 255)) }
  const cache = {};
  function recolor(r, g, b) { const key = r + "," + g + "," + b; if (cache[key]) return cache[key]; let [h, s, l] = rgb2hsl(r, g, b), out = [r, g, b];
    if (s >= .08) {
      if (h >= 185 && h <= 262) out = hsl2rgb(350, Math.min(s, 1) * .07, l * (l < .25 ? .82 : .97));            /* navy/blue → black & silver-grey */
      else if (h >= 328 || h <= 12) out = hsl2rgb(355, s * .78, l * (l > .62 ? .9 : .76));                     /* red → maroon */
      else if (h >= 36 && h <= 60) out = hsl2rgb(215, .07, Math.min(.93, .38 + l * .6));                        /* gold → silver */
    }
    return (cache[key] = out) }
  const hx = n => n.toString(16).padStart(2, "0");
  /* the crest's center disc: silver like the WLN logo, so the maroon knight sits on it the same way */
  const OVR = { f7f9fd: "#CDCFD3", dce4f2: "#B0B2B6", aebbd6: "#8A8D92" };
  function colors(t) {
    t = t.replace(/stop-color="#(F7F9FD|DCE4F2|AEBBD6)"/gi, (m, c) => `stop-color="${OVR[c.toLowerCase()]}" data-k="1"`);
    t = t.replace(/(?<!url\()(?<!href=["'])#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])(?!" data-k)/g, (m, c) => {
      if (c.length === 3) c = c.split("").map(x => x + x).join(""); const [r, g, b] = recolor(parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)); return "#" + hx(r) + hx(g) + hx(b) });
    return t.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*([,)])/g, (m, r, g, b, end) => { const c = recolor(+r, +g, +b); return (end === "," ? "rgba(" : "rgb(") + c.join(",") + end }) }
  /* parts wrapped in <!--raw--> … <!--/raw--> are left alone (the main menu shows both teams as they really look) */
  const fix = t => typeof t !== "string" ? t : t.indexOf("<!--raw-->") < 0 ? colors(words(t))
    : t.split(/(<!--raw-->[\s\S]*?<!--\/raw-->)/).map(x => x.startsWith("<!--raw-->") ? x : colors(words(x))).join("");
  T.raw = false; /* true while drawing something that must keep its own colors and words */
  T.fix = fix; T.colors = colors;

  /* everything the app writes into the page goes through fix() */
  const ih = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
  Object.defineProperty(Element.prototype, "innerHTML", { configurable: true, get: ih.get, set(v) { ih.set.call(this, fix(v)) } });
  const iah = Element.prototype.insertAdjacentHTML; Element.prototype.insertAdjacentHTML = function (p, v) { return iah.call(this, p, fix(v)) };
  /* share images drawn on canvas */
  const C = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (C) { ["fillStyle", "strokeStyle", "shadowColor"].forEach(k => { const d = Object.getOwnPropertyDescriptor(C, k); Object.defineProperty(C, k, { configurable: true, get: d.get, set(v) { d.set.call(this, typeof v === "string" && !T.raw ? colors(v) : v) } }) });
    const ft = C.fillText; C.fillText = function (t, ...a) { return ft.call(this, typeof t === "string" && !T.raw ? words(t) : t, ...a) };
    const mt = C.measureText; C.measureText = function (t) { return mt.call(this, typeof t === "string" && !T.raw ? words(t) : t) };
    if (window.CanvasGradient) { const ac = CanvasGradient.prototype.addColorStop; CanvasGradient.prototype.addColorStop = function (o, c) { return ac.call(this, o, T.raw ? c : colors(c)) } } }
  if (navigator.share) { const sh = navigator.share.bind(navigator); navigator.share = d => T.raw || !d ? sh(d) : sh(Object.assign({}, d, d.title ? { title: words(d.title) } : {}, d.text ? { text: words(d.text) } : {})) }

  /* the stylesheet, recolored. The page stays hidden until it's in (a split second). */
  const de = document.documentElement; de.style.visibility = "hidden";
  const show = () => { de.style.visibility = "" }; setTimeout(show, 2500);
  fetch(T.root + "style.css?v=" + (document.currentScript && (document.currentScript.src.match(/v=(\d+)/) || [])[1] || "1"))
    .then(r => r.ok ? r.text() : Promise.reject())
    .then(css => { const st = document.createElement("style"); st.textContent = colors(css); document.head.appendChild(st); show() })
    .catch(() => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = T.root + "style.css"; document.head.appendChild(l); show() });
})();

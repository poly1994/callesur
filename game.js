// Calle Sur — Bahía Palma. Juego original de acción arcade en 3D (lógica del juego; el dibujo 3D está en render3d.js).
(() => {
"use strict";
const S = window.STR;
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const hyp = Math.hypot;
let seed = 1;
const srnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = Math.random;
const pick = (arr, r = R) => arr[Math.floor(r() * arr.length)];
const fmt = n => "$" + Math.floor(n).toLocaleString("en-US");

// ---------------- save / idioma
const SAVE_KEY = "calle-sur-save";
const save = { money: 500, done: {}, lang: "es", sound: true, q: "", tod: "tarde" };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")); } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };
let lang = save.lang === "en" ? "en" : "es";
const t = (k, v) => { let s = (S[lang] && S[lang][k]) ?? S.es[k] ?? k; if (v) for (const n in v) s = s.split("{" + n + "}").join(v[n]); return s; };

// ---------------- mundo
const ROAD = 100, BLK = 300, CELL = 400, COLS = 9, ROWS = 9, SW = 14;
const CITY_W = COLS * CELL + ROAD, CITY_H = ROWS * CELL + ROAD;
const SAND_X = CITY_W, OCEAN_X = CITY_W + 300, SHORE = OCEAN_X + 30, WORLD_W = OCEAN_X + 900, WORLD_H = CITY_H;
const nodeX = i => i * CELL + ROAD / 2, nodeY = j => j * CELL + ROAD / 2;
const P = (i, j, ox = 0, oy = 0) => ({ x: nodeX(i) + ox, y: nodeY(j) + oy });
const LANE = 25;
const PASTEL = ["#f7a8c4", "#8fd6d0", "#ffd29a", "#c9b6f2", "#b5e8a8", "#fdf0d5", "#f9c784", "#9ad0ec", "#f4978e", "#ececec", "#ffb3d9", "#7ee0d3"];
const SPECIAL = { "3,2": "police", "6,5": "hospital", "1,7": "garage", "4,4": "park", "7,1": "park", "2,5": "park", "0,3": "park", "8,6": "hotel", "5,7": "plaza", "6,2": "plaza" };
const blocks = [];
const beachDeco = [];
const SPAWN_POLICE = { x: 1450, y: 1207 }, SPAWN_HOSP = { x: 2650, y: 2407 };
const GARAGE_DROP = { x: 650, y: 3240 }, HOTEL_DROP = P(9, 6, 0, 200);

function genCity() {
  seed = 20261201;
  for (let j = 0; j < ROWS; j++) {
    const row = [];
    for (let i = 0; i < COLS; i++) {
      const bx = i * CELL + ROAD, by = j * CELL + ROAD;
      const b = { i, j, x: bx, y: by, type: SPECIAL[i + "," + j] || "build", solids: [], builds: [], palms: [], deco: [] };
      const addB = (x, y, w, h, col, extra = {}) => { const s = { x, y, w, h, col, hgt: 18 + srnd() * 40, roof: srnd() < 0.22 ? "pool" : srnd() < 0.55 ? "ac" : "plain", ...extra }; b.solids.push(s); b.builds.push(s); return s; };
      const sidePalms = n => { for (let k = 0; k < n; k++) { const side = (srnd() * 4) | 0, u = 30 + srnd() * (BLK - 60); const pos = [[bx + u, by + 7], [bx + BLK - 7, by + u], [bx + u, by + BLK - 7], [bx + 7, by + u]][side]; b.palms.push({ x: pos[0], y: pos[1], r: srnd() * TAU, s: 0.8 + srnd() * 0.4 }); } };
      const ix = bx + 22, iy = by + 22, iw = BLK - 44;
      if (b.type === "build") {
        const r = srnd();
        const slot = (x, y, w, h) => { const sh = srnd() < 0.35 ? 8 + srnd() * 18 : 0; addB(x + sh * srnd(), y + sh * srnd(), w - sh, h - sh, pick(PASTEL, srnd)); if (sh > 14 && srnd() < 0.6) b.palms.push({ x: x + w - 10, y: y + h - 10, r: srnd() * TAU, s: 0.7 }); };
        if (r < 0.28) slot(ix, iy, iw, iw);
        else if (r < 0.64) { const f = 0.35 + srnd() * 0.3, g = 16; if (srnd() < 0.5) { const w1 = iw * f; slot(ix, iy, w1 - g / 2, iw); slot(ix + w1 + g / 2, iy, iw - w1 - g / 2, iw); } else { const h1 = iw * f; slot(ix, iy, iw, h1 - g / 2); slot(ix, iy + h1 + g / 2, iw, iw - h1 - g / 2); } }
        else { const h = (iw - 16) / 2; slot(ix, iy, h, h); slot(ix + h + 16, iy, h, h); slot(ix, iy + h + 16, h, h); slot(ix + h + 16, iy + h + 16, h, h); }
        sidePalms(2 + ((srnd() * 3) | 0));
      } else if (b.type === "park") {
        for (let k = 0; k < 11; k++) b.palms.push({ x: bx + 40 + srnd() * (BLK - 80), y: by + 40 + srnd() * (BLK - 80), r: srnd() * TAU, s: 0.8 + srnd() * 0.5, park: true });
        b.deco.push({ k: "pond", x: bx + 150 + (srnd() - 0.5) * 60, y: by + 150 + (srnd() - 0.5) * 60 });
      } else if (b.type === "plaza") {
        const f = { x: bx + 125, y: by + 125, w: 50, h: 50, fountain: true }; b.solids.push(f);
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.palms.push({ x: bx + 150 + Math.cos(a) * 95, y: by + 150 + Math.sin(a) * 95, r: a, s: 0.9 }); }
      } else if (b.type === "police") {
        addB(bx + 40, by + 30, 220, 150, "#3d5a80", { roof: "label", label: "police", hgt: 40 });
        b.deco.push({ k: "lot", x: bx + 30, y: by + 200, w: 240, h: 80 }); sidePalms(2);
      } else if (b.type === "hospital") {
        addB(bx + 30, by + 30, 240, 180, "#f4f4f4", { roof: "label", label: "hospital", hgt: 50, cross: true }); sidePalms(3);
      } else if (b.type === "garage") {
        addB(bx + 30, by + 30, 240, 180, "#8d99ae", { roof: "label", label: "garage", hgt: 26, door: true }); sidePalms(2);
      } else if (b.type === "hotel") {
        addB(bx + 25, by + 25, 250, 190, "#ff8fc7", { roof: "label", label: "hotel", hgt: 70 });
        b.deco.push({ k: "pool", x: bx + 40, y: by + 232, w: 150, h: 46 }); sidePalms(4);
      }
      row.push(b);
    }
    blocks.push(row);
  }
  for (let y = 60; y < WORLD_H; y += 90 + srnd() * 120) {
    const k = srnd();
    if (k < 0.45) beachDeco.push({ k: "umb", x: SAND_X + 70 + srnd() * 190, y, c: pick(["#ff3d8b", "#ffd23f", "#21e6c1", "#ff8a5b", "#4dabf7"], srnd) });
    else if (k < 0.75) beachDeco.push({ k: "towel", x: SAND_X + 60 + srnd() * 200, y, c: pick(["#ff3d8b", "#ffd23f", "#21e6c1", "#c9b6f2"], srnd), r: (srnd() - 0.5) * 0.6 });
    else beachDeco.push({ k: "palm", x: SAND_X + 20 + srnd() * 40, y, r: srnd() * TAU, s: 1 });
  }
  beachDeco.push({ k: "tower", x: SAND_X + 200, y: 1250 }, { k: "tower", x: SAND_X + 200, y: 2850 });
}

function blockAt(x, y) { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return (i >= 0 && i < COLS && j >= 0 && j < ROWS) ? blocks[j][i] : null; }
function pushOut(x, y, r) {
  let hit = null; const b = blockAt(x, y);
  if (b) for (const s of b.solids) {
    const cx = clamp(x, s.x, s.x + s.w), cy = clamp(y, s.y, s.y + s.h);
    const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
    if (d2 < r * r) {
      let nx, ny; const d = Math.sqrt(d2);
      if (d < 0.001) {
        const l = x - s.x, rr = s.x + s.w - x, tt = y - s.y, bb = s.y + s.h - y, m = Math.min(l, rr, tt, bb);
        if (m === l) { nx = -1; ny = 0; x = s.x - r; } else if (m === rr) { nx = 1; ny = 0; x = s.x + s.w + r; } else if (m === tt) { nx = 0; ny = -1; y = s.y - r; } else { nx = 0; ny = 1; y = s.y + s.h + r; }
      } else { nx = dx / d; ny = dy / d; x = cx + nx * r; y = cy + ny * r; }
      hit = { x, y, nx, ny };
    }
  }
  if (x < r) { x = r; hit = { x, y, nx: 1, ny: 0 }; }
  if (y < r) { y = r; hit = { x, y, nx: 0, ny: 1 }; }
  if (y > WORLD_H - r) { y = WORLD_H - r; hit = { x, y, nx: 0, ny: -1 }; }
  if (x > SHORE - r) { x = SHORE - r; hit = { x, y, nx: -1, ny: 0 }; }
  return hit;
}
function solidAt(x, y) { const b = blockAt(x, y); if (!b) return false; for (const s of b.solids) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return true; return false; }
function los(x1, y1, x2, y2) { const d = hyp(x2 - x1, y2 - y1), n = Math.ceil(d / 28); for (let k = 1; k < n; k++) { const f = k / n; if (solidAt(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f)) return false; } return true; }
function nbrDirs(i, j) { const o = []; if (i > 0) o.push([-1, 0]); if (i < COLS) o.push([1, 0]); if (j > 0) o.push([0, -1]); if (j < ROWS) o.push([0, 1]); return o; }
const nearestNode = (x, y) => [clamp(Math.round((x - 50) / CELL), 0, COLS), clamp(Math.round((y - 50) / CELL), 0, ROWS)];

// ---------------- estado
const G = { playing: false, paused: false, time: 0, heat: 0, stars: 0, evadeT: 0, seen: false, seenT: 0, bustT: 0, mission: null, waypoint: null,
  slow: false, jump: false, tank: false, night: false, shake: 0, bigT: 0, markerCool: 0, dlg: null, manageT: 0, ramCool: 0, saveT: 0 };
const TH = [0, 1, 4, 9, 16, 25];
const player = { x: nodeX(1) - 12, y: 1010, a: -Math.PI / 2, vx: 0, vy: 0, kx: 0, ky: 0, car: null, hp: 100, armor: 0, z: 0, vz: 0, anim: 0 };
let cars = [], peds = [], parts = [];
const focus = () => player.car || player;

const CT = {
  sedan: { max: 300, acc: 250, len: 42, wid: 20 }, compact: { max: 285, acc: 270, len: 36, wid: 19 }, suv: { max: 280, acc: 230, len: 46, wid: 23 },
  taxi: { max: 300, acc: 250, len: 42, wid: 20, col: "#ffd23f" }, sport: { max: 420, acc: 400, len: 44, wid: 20 },
  cop: { max: 370, acc: 340, len: 44, wid: 21, col: "#f5f5f5" }, flamenco: { max: 450, acc: 430, len: 46, wid: 21, col: "#ff4fa3" },
  relampago: { max: 640, acc: 640, len: 46, wid: 21, col: "#00e5ff" }
};
const CAR_COLS = ["#e63946", "#457b9d", "#f1faee", "#2a9d8f", "#e9c46a", "#264653", "#f4a261", "#8338ec", "#3a86ff", "#06d6a0", "#ef476f", "#222", "#bbb", "#ff70a6"];

function makeCar(type, x, y, a, driver = null) {
  const T = CT[type];
  return { type, x, y, a, vx: 0, vy: 0, vf: 0, hp: 100, maxSpd: T.max, acc: T.acc, len: T.len, wid: T.wid, col: T.col || pick(CAR_COLS),
    driver, cop: type === "cop", v: R() * 1000 | 0, z: 0, vz: 0, fireT: 0, dead: false, deadT: 0, keep: false, smokeT: 0,
    ai: { ti: null, tj: null, dx: 0, dy: 0, spd: 120 + R() * 50, stuck: 0, rev: 0, revS: 1, los: false, losT: 0, lead: 0.4 + R() * 0.9 } };
}
const RICO = {
  hero: true, name: "Rico Palma", scale: 1.16,
  skin: "#c88858", skinLight: "#e0ac7a", skinShadow: "#a06638",
  hair: "#1a120c", cap: "#148f86", capDark: "#0c5c57", capLogo: "#ff3d8b",
  glasses: "#1a120c", gold: "#f0c14b", goldDark: "#c4921a",
  shirt: "#f4ead8", pants: "#2a4a6e", pantsDark: "#1c334d",
  shoes: "#f7f7f7", shoeAccent: "#ff3d8b",
  flowers: ["#ff3d8b", "#16b5c9", "#ffd23f"]
};

function makePed(x, y, b) {
  const fem = R() < 0.48;
  return { x, y, a: 0, b, k: 0, dir: R() < 0.5 ? 1 : -1, spd: 11 + R() * 5,
    shirt: pick(["#ff3d8b", "#21e6c1", "#ffd23f", "#4dabf7", "#fff", "#ff8a5b", "#9b5de5", "#00bb77", "#f7efe3", "#2ec4b6", "#e63946", "#264653"]),
    skin: pick(["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac", "#d4a574", "#a0673f"]),
    hair: pick(["#1a120c", "#222", "#5b3a1a", "#111", "#3b2a1a", "#d4a017", "#4a2c0a"]),
    hairStyle: fem ? pick(["long", "ponytail", "bun", "short"]) : pick(["short", "fade", "curly", "bald"]),
    fem, pants: fem ? pick(["jeans", "skirt", "shorts"]) : pick(["jeans", "shorts", "slacks"]),
    pantsCol: pick(["#2c3e50", "#3d5a80", "#1a1a1a", "#5c4033", "#f5f0e6", "#4a90a4", "#1d3557"]),
    shoes: pick(["#f5f5f5", "#222", "#8b4513", "#ff3d8b", "#21e6c1"]),
    hat: R() < 0.16 ? pick(["cap", "sun"]) : null, glasses: R() < 0.14, chain: R() < 0.08,
    spr: fem ? pick([1, 4, 1]) : pick([2, 3, 2]), scale: 0.74 + R() * 0.1, state: "walk", t: 0, vx: 0, vy: 0, anim: R() * 10, alpha: 1, vip: false };
}
const pedCorners = b => [[b.x + 7, b.y + 7], [b.x + BLK - 7, b.y + 7], [b.x + BLK - 7, b.y + BLK - 7], [b.x + 7, b.y + BLK - 7]];

// ---------------- audio
const Snd = {
  ctx: null, eng: null, engG: null, sir: null, sirG: null, master: null,
  init() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const c = this.ctx = new A(); this.master = c.createGain(); this.master.gain.value = save.sound ? 0.5 : 0; this.master.connect(c.destination);
      this.eng = c.createOscillator(); this.eng.type = "sawtooth"; const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 500;
      this.engG = c.createGain(); this.engG.gain.value = 0; this.eng.connect(lp); lp.connect(this.engG); this.engG.connect(this.master); this.eng.start();
      this.sir = c.createOscillator(); this.sir.type = "triangle"; this.sirG = c.createGain(); this.sirG.gain.value = 0; this.sir.connect(this.sirG); this.sirG.connect(this.master); this.sir.start();
    } catch (e) { this.ctx = null; }
  },
  setOn(on) { if (this.master) this.master.gain.value = on ? 0.5 : 0; },
  update() {
    if (!this.ctx) return; const c = player.car, tm = this.ctx.currentTime;
    this.engG.gain.setTargetAtTime(c && G.playing && !G.paused ? 0.05 : 0, tm, 0.1);
    if (c) this.eng.frequency.setTargetAtTime(45 + Math.abs(c.vf) * 0.32, tm, 0.05);
    const p = focus(); const nearCop = G.stars > 0 && G.playing && !G.paused && cars.some(k => k.cop && k.driver === "cop" && hyp(k.x - p.x, k.y - p.y) < 800);
    this.sirG.gain.setTargetAtTime(nearCop ? 0.035 : 0, tm, 0.15);
    this.sir.frequency.setTargetAtTime(700 + 250 * Math.sin(G.time * 5), tm, 0.02);
  },
  beep(f, d = 0.12, type = "square", v = 0.12, when = 0) {
    if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + when;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + d); o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + d + 0.02);
  },
  noise(d = 0.3, v = 0.3) {
    if (!this.ctx) return; const c = this.ctx, n = c.sampleRate * d | 0, buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0);
    for (let k = 0; k < n; k++) a[k] = (R() * 2 - 1) * (1 - k / n) ** 2;
    const s = c.createBufferSource(), g = c.createGain(); g.gain.value = v; s.buffer = buf; s.connect(g); g.connect(this.master); s.start();
  },
  cash() { this.beep(988, 0.1, "square", 0.08); this.beep(1319, 0.25, "square", 0.08, 0.09); },
  star() { this.beep(330, 0.15, "sawtooth", 0.08); this.beep(262, 0.25, "sawtooth", 0.08, 0.12); },
  cheat() { [523, 659, 784, 1047].forEach((f, k) => this.beep(f, 0.12, "square", 0.07, k * 0.07)); }
};

// ---------------- UI helpers
function toast(msg, ms = 2200) { const el = document.createElement("div"); el.className = "toast"; el.textContent = msg; $("toasts").appendChild(el); while ($("toasts").children.length > 3) $("toasts").firstChild.remove(); setTimeout(() => el.remove(), ms); }
function bigMsg(title, sub = "", secs = 2.6) { $("bigT").textContent = title; $("bigS").textContent = sub; $("big").classList.remove("hidden"); G.bigT = secs; }
function addMoney(n) { save.money = Math.max(0, save.money + n); persist(); if (n > 0) { Snd.cash(); const p = focus(); parts.push({ type: "text", x: p.x, y: p.y - 30, vx: 0, vy: -40, life: 1.6, max: 1.6, txt: "+" + fmt(n), col: "#7dff9b" }); } }
function hurt(n) { if (player.armor > 0) { const a = Math.min(player.armor, n * 0.7); player.armor -= a; n -= a; } player.hp -= n; if (player.hp <= 0) wasted(); }

// ---------------- policía / estrellas
function setStars(n) { const old = G.stars; G.stars = clamp(n, 0, 5); G.heat = TH[G.stars]; G.evadeT = 0; if (G.stars > old) Snd.star(); if (G.stars === 0 && old > 0) calmCops(); }
function addHeat(n) {
  if (!G.playing) return;
  G.heat = Math.min(40, G.heat + n); let s = 0; for (let k = 1; k <= 5; k++) if (G.heat >= TH[k]) s = k;
  if (s > G.stars) { G.stars = s; Snd.star(); }
  G.evadeT = 0;
}
function calmCops() { for (const c of cars) if (c.cop && c.driver === "cop") { c.ai.ti = null; } }
function copSees(maxD = 420) { const p = focus(); return cars.some(c => c.cop && c.driver === "cop" && !c.dead && hyp(c.x - p.x, c.y - p.y) < maxD && los(c.x, c.y, p.x, p.y)); }

// ---------------- spawns
function onScreen(x, y, m = 0) { const r = R3D(); return r ? r.inView(x, y, m) : false; }
function spawnOnRoad(minD, maxD) {
  const p = focus();
  for (let k = 0; k < 50; k++) {
    const i = (R() * (COLS + 1)) | 0, j = (R() * (ROWS + 1)) | 0, nx = nodeX(i), ny = nodeY(j);
    const [dx, dy] = pick(nbrDirs(i, j)); const along = 70 + R() * 240;
    const x = nx + dx * along - dy * LANE, y = ny + dy * along + dx * LANE;
    const d = hyp(x - p.x, y - p.y); if (d < minD || d > maxD || onScreen(x, y, 60)) continue;
    if (cars.some(c => hyp(c.x - x, c.y - y) < 60)) continue;
    return { x, y, a: Math.atan2(dy, dx), dx, dy, ti: i + dx, tj: j + dy };
  }
  return null;
}
function spawnCar(kind) {
  const s = kind === "cop" && G.stars > 0 ? spawnOnRoad(350, 1000) : spawnOnRoad(500, 1250); if (!s) return null;
  const type = kind === "cop" ? "cop" : pick(["sedan", "sedan", "compact", "suv", "taxi", "sport", "compact", "sedan"]);
  const c = makeCar(type, s.x, s.y, s.a, kind === "cop" ? "cop" : "ai");
  Object.assign(c.ai, { ti: s.ti, tj: s.tj, dx: s.dx, dy: s.dy });
  const sp = Math.min(c.ai.spd, 140); c.vx = Math.cos(s.a) * sp; c.vy = Math.sin(s.a) * sp;
  cars.push(c); return c;
}
function spawnPed() {
  const p = focus();
  for (let k = 0; k < 20; k++) {
    const a = R() * TAU, d = 380 + R() * 420; const b = blockAt(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); if (!b) continue;
    const cs = pedCorners(b), k0 = (R() * 4) | 0, k1 = (k0 + 1) % 4, f = R();
    const x = cs[k0][0] + (cs[k1][0] - cs[k0][0]) * f, y = cs[k0][1] + (cs[k1][1] - cs[k0][1]) * f;
    if (onScreen(x, y, 30)) continue;
    const pd = makePed(x, y, b); pd.k = pd.dir > 0 ? k1 : k0; peds.push(pd); return pd;
  }
}
function manage() {
  const p = focus();
  cars = cars.filter(c => c === player.car || c.keep || hyp(c.x - p.x, c.y - p.y) < (c.cop && G.stars ? 1900 : 1600) || (onScreen(c.x, c.y, 40) && hyp(c.x - p.x, c.y - p.y) < 2600));
  peds = peds.filter(d => d.vip || hyp(d.x - p.x, d.y - p.y) < 950 || (onScreen(d.x, d.y, 10) && hyp(d.x - p.x, d.y - p.y) < 1300));
  let traffic = cars.filter(c => c.driver === "ai").length;
  const maxT = R3D() ? R3D().maxTraffic : 20; for (let k = 0; k < 3 && traffic < maxT; k++, traffic++) spawnCar("ai");
  const want = G.stars ? [0, 2, 3, 5, 7, 9][G.stars] : 2;
  let cops = cars.filter(c => c.cop && c.driver === "cop" && !c.dead).length;
  for (let k = 0; k < 2 && cops < want; k++, cops++) spawnCar("cop");
  if (!G.stars && cops > 2) { const extra = cars.filter(c => c.cop && c.driver === "cop" && !onScreen(c.x, c.y, 200)).slice(0, cops - 2); cars = cars.filter(c => !extra.includes(c)); }
  const maxP = R3D() ? R3D().maxPeds : 28; for (let k = 0; k < 4 && peds.length < maxP; k++) spawnPed();
}

// ---------------- física de carros
function damageCar(c, amt, imp) {
  if (c.dead) return;
  if (c === player.car) { G.shake = Math.min(14, Math.max(G.shake, imp / 28)); if (G.tank) return; }
  c.hp -= amt;
  for (let k = 0; k < 6; k++) parts.push({ type: "spark", x: c.x + (R() - .5) * c.len, y: c.y + (R() - .5) * c.wid, vx: (R() - .5) * 260, vy: (R() - .5) * 260, life: .35, max: .35, col: "#ffd23f", s: 2 });
  if (c === player.car || hyp(c.x - focus().x, c.y - focus().y) < 400) Snd.noise(0.18, Math.min(0.35, imp / 900));
  if (c.hp <= 0 && !c.fireT) { c.hp = 0; c.fireT = 3.2; if (c === player.car) toast(t("carFire")); }
}
function carPhys(c, thr, steer, hb, dt) {
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  let vf = c.vx * fx + c.vy * fy, vr = -c.vx * fy + c.vy * fx;
  const sand = c.x > SAND_X, air = c.z > 0;
  const maxS = c.maxSpd * (sand ? 0.72 : 1);
  if (c.dead || c.fireT) { thr = 0; hb = true; }
  if (!air) {
    if (thr > 0) { if (vf < -5) vf += 560 * thr * dt; else vf += c.acc * thr * dt * (1 - Math.max(0, vf) / maxS * 0.45); }
    else if (thr < 0) { if (vf > 5) vf += 560 * thr * dt; else vf += c.acc * 0.6 * thr * dt; }
    else vf -= Math.sign(vf) * Math.min(Math.abs(vf), (sand ? 150 : 75) * dt);
    if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 170 * dt);
    if (vf < -maxS * 0.4) vf = -maxS * 0.4;
    if (vf > maxS) vf -= (vf - maxS) * 3 * dt;
    vr *= Math.exp(-(hb ? 1.3 : sand ? 4 : 7.5) * dt);
    c.steerV = steer; const sf = clamp(vf / 110, -1, 1), tr = (hb ? 3.3 : 2.6) * (1 - Math.min(0.35, Math.abs(vf) / c.maxSpd * 0.35));
    c.a += steer * tr * sf * dt;
    if (hb && Math.abs(vr) > 60 && R() < 0.5) parts.push({ type: "skid", x: c.x - fx * c.len * .35, y: c.y - fy * c.len * .35, life: 4, max: 4, s: 3 });
  }
  const nfx = Math.cos(c.a), nfy = Math.sin(c.a);
  c.vx = nfx * vf - nfy * vr; c.vy = nfy * vf + nfx * vr; c.vf = vf;
  c.x += c.vx * dt; c.y += c.vy * dt;
  if (air || c.vz > 0) { c.vz -= 720 * dt; c.z += c.vz * dt; if (c.z <= 0) { c.z = 0; c.vz = 0; puff(c.x, c.y, 6, "#ccc"); if (c === player.car) G.shake = Math.max(G.shake, 5); } }
  if (c.z < 25) {
    for (const s of [1, -1]) {
      const ox = nfx * c.len * 0.28 * s, oy = nfy * c.len * 0.28 * s, r = c.wid / 2 + 1;
      const h = pushOut(c.x + ox, c.y + oy, r);
      if (h) { c.x = h.x - ox; c.y = h.y - oy; const imp = -(c.vx * h.nx + c.vy * h.ny); if (imp > 0) { c.vx += h.nx * imp * 1.35; c.vy += h.ny * imp * 1.35; if (imp > 85) damageCar(c, (imp - 85) * 0.13, imp); } }
    }
  }
  if (c.fireT > 0) { c.fireT -= dt; if (R() < 0.6) parts.push({ type: "fire", x: c.x + (R() - .5) * 16, y: c.y + (R() - .5) * 10, vx: (R() - .5) * 20, vy: -30 - R() * 30, life: .6, max: .6, s: 6 + R() * 6 }); if (c.fireT <= 0) explode(c); }
  else if (!c.dead && c.hp < 40 && R() < (40 - c.hp) / 60) parts.push({ type: "smoke", x: c.x + nfx * c.len * .35, y: c.y + nfy * c.len * .35, vx: (R() - .5) * 20, vy: -20, life: 1.2, max: 1.2, s: 6, col: c.hp < 20 ? "#333" : "#999" });
}
function puff(x, y, n, col) { for (let k = 0; k < n; k++) parts.push({ type: "smoke", x, y, vx: (R() - .5) * 80, vy: (R() - .5) * 80, life: .7, max: .7, s: 6, col }); }
function explode(c) {
  c.dead = true; c.fireT = 0; c.hp = 0; c.deadT = 0; c.vx *= 0.2; c.vy *= 0.2;
  G.shake = Math.max(G.shake, 16 - Math.min(14, hyp(c.x - focus().x, c.y - focus().y) / 40));
  parts.push({ type: "ring", x: c.x, y: c.y, life: .5, max: .5, s: 110 });
  for (let k = 0; k < 26; k++) { const a = R() * TAU, s = 60 + R() * 220; parts.push({ type: k % 3 ? "fire" : "smoke", x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .9, max: .9, s: 8 + R() * 10, col: "#444" }); }
  Snd.noise(0.8, 0.5);
  if (player.car === c) { exitCar(true); hurt(45); }
  else if (!player.car && hyp(player.x - c.x, player.y - c.y) < 90) { hurt(35); const d = hyp(player.x - c.x, player.y - c.y) || 1; player.kx = (player.x - c.x) / d * 300; player.ky = (player.y - c.y) / d * 300; }
  for (const o of cars) if (o !== c && !o.dead) { const d = hyp(o.x - c.x, o.y - c.y); if (d < 100) { o.vx += (o.x - c.x) / (d || 1) * 200; o.vy += (o.y - c.y) / (d || 1) * 200; damageCar(o, 18, 200); } }
  for (const p of peds) if (p.state !== "down" && hyp(p.x - c.x, p.y - c.y) < 100) knockPed(p, (p.x - c.x) * 3, (p.y - c.y) * 3, false);
  if (c.lastHitByPlayer > G.time - 4 || c === G.lastPlayerCar) addHeat(c.cop ? 4 : 2);
}
function collideCars() {
  for (let a = 0; a < cars.length; a++) {
    const A = cars[a]; if (A.z > 20) continue;
    for (let b = a + 1; b < cars.length; b++) {
      const B = cars[b]; if (B.z > 20) continue;
      if (Math.abs(A.x - B.x) > 60 || Math.abs(A.y - B.y) > 60) continue;
      for (const sa of [0.27, -0.27]) for (const sb of [0.27, -0.27]) {
        const ax = A.x + Math.cos(A.a) * A.len * sa, ay = A.y + Math.sin(A.a) * A.len * sa;
        const bx = B.x + Math.cos(B.a) * B.len * sb, by = B.y + Math.sin(B.a) * B.len * sb;
        const r = (A.wid + B.wid) / 2, dx = ax - bx, dy = ay - by, d = hyp(dx, dy);
        if (d >= r || d < 0.001) continue;
        const nx = dx / d, ny = dy / d, ov = (r - d) / 2;
        A.x += nx * ov; A.y += ny * ov; B.x -= nx * ov; B.y -= ny * ov;
        const vrel = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
        if (vrel < 0) {
          const j = -vrel * 0.75;
          A.vx += nx * j * 0.5; A.vy += ny * j * 0.5; B.vx -= nx * j * 0.5; B.vy -= ny * j * 0.5;
          const imp = -vrel;
          const pc = player.car, k = (A === pc || B === pc) ? 0.08 : 0.025;
          if (imp > 70) { damageCar(A, (imp - 70) * k, imp); damageCar(B, (imp - 70) * k, imp); }
          if (pc && (A === pc || B === pc)) {
            const o = A === pc ? B : A; o.lastHitByPlayer = G.time;
            if (o.cop && o.driver === "cop" && imp > 60 && G.ramCool <= 0) { addHeat(G.stars ? 2 : 3); G.ramCool = 1; }
          }
        }
      }
    }
  }
}
function knockPed(p, vx, vy, byPlayer) {
  if (p.state === "down") return;
  p.state = "down"; p.t = 0; p.vx = vx * 0.6; p.vy = vy * 0.6; p.spin = (R() - .5) * 12; p.a = Math.atan2(vy, vx);
  if (byPlayer) { addHeat(1); if (copSees(450)) addHeat(2); }
  if (p.vip && G.mission && G.mission.def.id === "taxi") failMission("fail_scared");
}
function carHits() {
  for (const c of cars) {
    if (c.z > 15) continue;
    const sp = hyp(c.vx, c.vy); if (sp < 45) continue;
    const fx = Math.cos(c.a), fy = Math.sin(c.a);
    const hitTest = (x, y, m) => { const dx = x - c.x, dy = y - c.y, lx = dx * fx + dy * fy, ly = -dx * fy + dy * fx; return Math.abs(lx) < c.len / 2 + m && Math.abs(ly) < c.wid / 2 + m; };
    for (const p of peds) if (p.state !== "down" && hitTest(p.x, p.y, 5)) { knockPed(p, c.vx, c.vy, c === player.car); if (c === player.car) Snd.noise(0.12, 0.2); }
    if (!player.car && player.z < 18 && c.driver && hitTest(player.x, player.y, 6) && sp > 70) {
      if (!player.hitCool || player.hitCool < G.time) { player.hitCool = G.time + 0.8; hurt(c.cop ? 6 : sp * 0.09); player.kx = c.vx * 0.9; player.ky = c.vy * 0.9; G.shake = 6; Snd.noise(0.15, 0.25); }
    }
  }
}

// ---------------- IA
function aiInit(c) {
  const [i, j] = nearestNode(c.x, c.y); let dx = nodeX(i) - c.x, dy = nodeY(j) - c.y;
  if (hyp(dx, dy) < 40) { [dx, dy] = pick(nbrDirs(i, j)); c.ai.ti = i + dx; c.ai.tj = j + dy; c.ai.dx = dx; c.ai.dy = dy; return; }
  if (Math.abs(dx) > Math.abs(dy)) { c.ai.dx = Math.sign(dx); c.ai.dy = 0; } else { c.ai.dx = 0; c.ai.dy = Math.sign(dy); }
  c.ai.ti = i; c.ai.tj = j;
}
function blockedAhead(c, range) {
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  const chk = (x, y, w) => { const dx = x - c.x, dy = y - c.y, lx = dx * fx + dy * fy, ly = Math.abs(-dx * fy + dy * fx); return lx > 0 && lx < range && ly < w; };
  for (const o of cars) if (o !== c && chk(o.x, o.y, 18)) return true;
  if (!player.car && chk(player.x, player.y, 20)) return true;
  return false;
}
function unstick(c, ctl, dt) {
  const ai = c.ai;
  if (ai.rev > 0) { ai.rev -= dt; ctl.thr = -1; ctl.steer = ai.revS; return; }
  if (Math.abs(c.vf) < 18 && ctl.thr > 0.3) { ai.stuck += dt; if (ai.stuck > 1.1) { ai.rev = 0.9; ai.revS = R() < 0.5 ? 1 : -1; ai.stuck = 0; } } else ai.stuck = Math.max(0, ai.stuck - dt);
}
function aiDrive(c, dt) {
  const ai = c.ai; if (ai.ti == null) aiInit(c);
  let tx = nodeX(ai.ti) - ai.dy * LANE, ty = nodeY(ai.tj) + ai.dx * LANE;
  if (hyp(tx - c.x, ty - c.y) < 32) {
    let opts = nbrDirs(ai.ti, ai.tj).filter(([dx, dy]) => !(dx === -ai.dx && dy === -ai.dy));
    if (!opts.length) opts = nbrDirs(ai.ti, ai.tj);
    const [dx, dy] = R() < 0.55 && opts.some(o => o[0] === ai.dx && o[1] === ai.dy) ? [ai.dx, ai.dy] : pick(opts);
    ai.ti += dx; ai.tj += dy; ai.dx = dx; ai.dy = dy;
    tx = nodeX(ai.ti) - ai.dy * LANE; ty = nodeY(ai.tj) + ai.dx * LANE;
  }
  const d = angDiff(c.a, Math.atan2(ty - c.y, tx - c.x));
  let target = ai.spd * (Math.abs(d) > 0.5 ? 0.45 : 1);
  if (blockedAhead(c, 75)) target = 0;
  const ctl = { thr: c.vf < target ? 0.8 : c.vf > target + 25 ? -0.7 : 0, steer: clamp(d * 2.4, -1, 1) };
  if (target > 0) unstick(c, ctl, dt); else ai.stuck = 0;
  carPhys(c, ctl.thr, ctl.steer, false, dt);
}
function copDrive(c, dt) {
  const ai = c.ai, p = focus(), pv = player.car ? player.car : player;
  const d = hyp(p.x - c.x, p.y - c.y);
  ai.losT -= dt; if (ai.losT <= 0) { ai.losT = 0.25; ai.los = d < 460 && los(c.x, c.y, p.x, p.y); }
  let tx, ty;
  const lead = Math.min(ai.lead, d / 300);
  if (ai.los && d < 400) { tx = p.x + (pv.vx || 0) * lead; ty = p.y + (pv.vy || 0) * lead; ai.ti = null; }
  else {
    if (ai.ti == null) { const [i, j] = nearestNode(c.x, c.y); ai.ti = i; ai.tj = j; }
    if (hyp(nodeX(ai.ti) - c.x, nodeY(ai.tj) - c.y) < 45) {
      let best = null, bd = 1e9;
      for (const [dx, dy] of nbrDirs(ai.ti, ai.tj)) { const ni = ai.ti + dx, nj = ai.tj + dy; const dd = hyp(nodeX(ni) - p.x, nodeY(nj) - p.y) + R() * 60 + (dx === -ai.dx && dy === -ai.dy ? 150 : 0); if (dd < bd) { bd = dd; best = [dx, dy]; } }
      ai.dx = best[0]; ai.dy = best[1]; ai.ti += best[0]; ai.tj += best[1];
    }
    tx = nodeX(ai.ti); ty = nodeY(ai.tj);
  }
  const da = angDiff(c.a, Math.atan2(ty - c.y, tx - c.x));
  const ctl = { thr: 1, steer: clamp(da * 2.6, -1, 1) };
  if (Math.abs(da) > 1.3 && c.vf > 160) ctl.thr = -0.5;
  if (Math.abs(da) > 2.3 && c.vf < 60) { ctl.thr = -0.8; ctl.steer = -Math.sign(da); }
  const pspd = player.car ? Math.abs(player.car.vf) : 0;
  if (d < 70 && pspd < 60) ctl.thr = 0.15;
  if (ctl.thr > 0.3) unstick(c, ctl, dt);
  c.maxSpd = CT.cop.max + G.stars * 22;
  carPhys(c, ctl.thr, ctl.steer, false, dt);
}

// ---------------- jugador
function nearestCar(maxD) { let best = null, bd = maxD; for (const c of cars) { if (c.dead || c.fireT || c.z > 5) continue; const d = hyp(c.x - player.x, c.y - player.y); if (d < bd) { bd = d; best = c; } } return best; }
function enterCar() {
  const c = nearestCar(48); if (!c) return;
  player.boardFromX = player.x; player.boardFromY = player.y; player.boardT = 0.42; player.boardMode = "in";
  if (c.driver === "ai" || c.driver === "cop") {
    const ex = c.x + Math.sin(c.a) * 22, ey = c.y - Math.cos(c.a) * 22;
    const pd = makePed(ex, ey, blockAt(ex, ey)); pd.state = "flee"; pd.t = 3; const a = R() * TAU; pd.vx = Math.cos(a) * 48; pd.vy = Math.sin(a) * 48;
    if (c.cop) { pd.shirt = "#1d3557"; pd.pantsCol = "#152536"; pd.hat = "cop"; pd.hairStyle = "short"; pd.spr = "cop"; } peds.push(pd);
    if (c.cop) addHeat(G.stars ? 3 : 4); else if (copSees(420)) addHeat(1);
    toast(t("stolen"));
  }
  c.driver = "player"; player.car = c; G.lastPlayerCar = c; Snd.init();
}
function exitCar(forced) {
  const c = player.car; if (!c) return;
  if (!forced && Math.abs(c.vf) > 90) return;
  player.car = null; c.driver = null;
  let placed = false;
  for (const s of [1, -1]) { const ex = c.x + Math.sin(c.a) * s * 26, ey = c.y - Math.cos(c.a) * s * 26; if (!pushOut(ex, ey, 9)) { player.x = ex; player.y = ey; placed = true; break; } }
  if (!placed) { player.x = c.x - Math.cos(c.a) * 34; player.y = c.y - Math.sin(c.a) * 34; }
  player.z = 0; player.vz = 0; player.a = c.a; player.kx = player.ky = 0;
  player.boardT = 0.4; player.boardMode = "out";
  const h = pushOut(player.x, player.y, 8); if (h) { player.x = h.x; player.y = h.y; }
  if (G.mission && G.mission.def.id === "taxi" && G.mission.step === 1) failMission("fail_left");
}
function action() { if (!G.playing || G.paused) return; Snd.init(); if (player.car) exitCar(false); else enterCar(); }
function doJump() {
  if (!G.jump || !G.playing || G.paused) return;
  if (player.car) { if (player.car.z <= 0) player.car.vz = 430; } else if (player.z <= 0) player.vz = 470;
  Snd.beep(300, 0.25, "sine", 0.1); Snd.beep(600, 0.2, "sine", 0.08, 0.08);
}
function camRel(mx, my) { const a = cam.yaw, fx = Math.cos(a), fy = Math.sin(a); return [fx * -my - fy * mx, fy * -my + fx * mx]; }
function updateFoot(dt) {
  let [mx, my] = camRel(input.mx, input.my); const m = hyp(mx, my); if (m > 1) { mx /= m; my /= m; }
  const run = input.sprint || m > 0.85, sp = run ? 60 : 24; player.run = run && m > 0.1;
  player.vx = mx * sp + player.kx; player.vy = my * sp + player.ky; player.kx *= Math.exp(-5 * dt); player.ky *= Math.exp(-5 * dt);
  if (m > 0.1) { player.a = Math.atan2(my, mx); player.anim += dt * sp * 0.09; }
  player.x += player.vx * dt; player.y += player.vy * dt;
  if (player.z > 0 || player.vz > 0) { player.vz -= 1000 * dt; player.z += player.vz * dt; if (player.z <= 0) { player.z = 0; player.vz = 0; } }
  if (player.z < 20) { const h = pushOut(player.x, player.y, 8); if (h) { player.x = h.x; player.y = h.y; } }
  player.x = clamp(player.x, 8, SHORE - 8); player.y = clamp(player.y, 8, WORLD_H - 8);
}
function playerCarCtl(c) {
  let thr = 0, steer = 0;
  if (input.joyOn) {
    const m = Math.min(1, hyp(input.mx, input.my)), [wx, wy] = camRel(input.mx, input.my);
    if (m > 0.2) {
      const d = angDiff(c.a, Math.atan2(wy, wx));
      if (Math.abs(d) < 2.0) { thr = m; steer = clamp(d * 2.4, -1, 1); if (Math.abs(d) > 1.1 && c.vf > 170) thr = 0.25; }
      else if (c.vf > 70) { thr = -1; steer = Math.sign(d); }
      else { thr = -m * 0.85; steer = -Math.sign(d); }
    }
  } else { thr = (input.up ? 1 : 0) - (input.down ? 1 : 0); steer = (input.right ? 1 : 0) - (input.left ? 1 : 0); }
  if (input.brake) thr = -1;
  return { thr, steer, hb: input.hb };
}

// ---------------- misiones
const MISSIONS = [
  { id: "entrega", start: P(1, 1, 200, 0), reward: 1500, col: "#ff8a5b", icon: "📦", time: 95 },
  { id: "carrera", start: P(8, 1, 200, 0), reward: 3000, col: "#21e6c1", icon: "🏁", time: 88 },
  { id: "fuga", start: P(4, 3, 200, 0), reward: 4000, col: "#ff4d6d", icon: "🚨", time: 150 },
  { id: "robo", start: P(2, 2, 0, 200), reward: 5000, col: "#ff4fa3", icon: "💎", time: 200 },
  { id: "taxi", start: P(5, 1, 200, 0), reward: 2500, col: "#ffd23f", icon: "⭐", time: 999 }
];
const RACE_CP = [P(9, 2, 150, 0), P(9, 4, 170, 0), P(9, 6, 150, 0), P(9, 8, 120, 0), P(7, 8), P(6, 6), P(6, 3), P(8, 1, 200, 0)];
const near = (o, pt, r) => hyp(o.x - pt.x, o.y - pt.y) < r;
const M = {
  entrega: {
    begin(m) { m.step = 0; m.target = { ...P(2, 6, 200, 0), r: 45 }; m.obj = "obj_pickup"; },
    tick(m) {
      const c = player.car;
      if (m.step === 0 && c && near(c, m.target, 50)) { m.step = 1; m.target = { ...P(7, 2, 0, 200), r: 45 }; m.obj = "obj_deliver"; toast(t("picked")); Snd.cash(); }
      else if (m.step === 1 && c && near(c, m.target, 50)) winMission();
    }
  },
  carrera: {
    begin(m) { m.step = 0; m.target = { ...RACE_CP[0], r: 70 }; m.obj = "obj_cp"; },
    tick(m) {
      const c = player.car; if (!c || !near(c, m.target, 75)) return;
      m.step++; Snd.beep(880, 0.1, "square", 0.08);
      if (m.step >= RACE_CP.length) return winMission();
      m.target = { ...RACE_CP[m.step], r: 70 };
    },
    text(m) { return player.car ? t("obj_cp", { n: m.step + 1, t: RACE_CP.length }) : t("needCar"); }
  },
  fuga: {
    begin(m) { setStars(3); m.obj = "obj_lose"; m.target = null; },
    tick(m) { if (G.stars === 0) winMission(); }
  },
  robo: {
    begin(m) { const s = P(6, 7, 200, LANE); const c = makeCar("flamenco", s.x, s.y, 0, null); c.keep = true; cars.push(c); m.car = c; m.step = 0; m.obj = "obj_steal"; m.target = { x: c.x, y: c.y, r: 30 }; },
    tick(m) {
      const c = m.car;
      if (c.dead || c.fireT) return failMission("fail_car");
      m.target = m.step === 0 ? { x: c.x, y: c.y, r: 30 } : { ...GARAGE_DROP, r: 50 };
      if (m.step === 0 && player.car === c) { m.step = 1; m.obj = "obj_garage"; setStars(Math.max(G.stars, 2)); }
      else if (m.step === 1 && player.car === c && near(c, GARAGE_DROP, 55)) winMission();
    },
    text(m) { return m.step === 1 && player.car !== m.car ? t("obj_steal") : t(m.obj); },
    end(m) { if (m.car) m.car.keep = false; }
  },
  taxi: {
    begin(m) {
      m.step = 0; m.obj = "obj_client"; const s = P(3, 5, 200, -42); m.target = { ...P(3, 5, 200, -LANE), r: 45 };
      const pd = makePed(s.x, s.y, null); pd.vip = true; pd.state = "idle"; pd.shirt = "#ffd23f"; pd.hair = "#111"; pd.hairStyle = "fade"; pd.glasses = true; pd.chain = true; pd.pantsCol = "#1a1a1a"; pd.hat = "cap"; pd.scale = 0.86; peds.push(pd); m.vip = pd;
    },
    tick(m) {
      const c = player.car;
      if (m.step === 0) {
        if (c && near(c, m.target, 60) && Math.abs(c.vf) < 70) {
          m.step = 1; m.hp0 = c.hp; m.car = c; peds = peds.filter(p => p !== m.vip);
          m.target = { ...HOTEL_DROP, r: 50 }; m.obj = "obj_hotel"; m.time = 85; toast(t("boarded")); Snd.cash();
        }
      } else {
        if (!G.tank && m.car.hp < m.hp0 - 35) return failMission("fail_scared");
        if (c && near(c, HOTEL_DROP, 55) && Math.abs(c.vf) < 140) winMission();
      }
    },
    end(m) { if (m.vip) peds = peds.filter(p => p !== m.vip); }
  }
};
function offerMission(def) { G.dlg = def; G.paused = true; $("dlgT").textContent = def.icon + " " + t("m_" + def.id); $("dlgP").textContent = t("d_" + def.id); $("dlgR").textContent = t("reward") + ": " + fmt(def.reward) + (save.done[def.id] ? "  ✔" : ""); $("dlgYes").textContent = t("go"); $("dlgNo").textContent = t("notnow"); $("dlg").classList.remove("hidden"); }
function startMission(id) {
  const def = MISSIONS.find(m => m.id === id); if (!def) return;
  if (G.mission) endMission();
  const m = G.mission = { def, step: 0, time: def.time, target: null, obj: "" };
  M[id].begin(m); G.waypoint = null; Snd.cheat(); updateHUD(true);
}
function endMission() { const m = G.mission; if (!m) return; if (M[m.def.id].end) M[m.def.id].end(m); G.mission = null; G.markerCool = 3; $("obj").classList.add("hidden"); }
function winMission() { const m = G.mission; endMission(); save.done[m.def.id] = (save.done[m.def.id] || 0) + 1; addMoney(m.def.reward); bigMsg(t("done"), "+" + fmt(m.def.reward)); }
function failMission(k) { if (!G.mission) return; endMission(); bigMsg(t("failed"), t(k)); Snd.star(); }

// ---------------- arrestado / hospital
function respawn(pt) {
  if (player.car) { const c = player.car; player.car = null; c.driver = null; }
  player.x = pt.x; player.y = pt.y; player.vx = player.vy = player.kx = player.ky = 0; player.z = 0; player.vz = 0;
  G.stars = 0; G.heat = 0; G.bustT = 0; G.evadeT = 0;
  cars = cars.filter(c => !(c.cop && c.driver === "cop") && !c.keep);
  G.shake = 0; cam.x = pt.x; cam.y = pt.y; if (R3D()) R3D().snapCam();
}
function busted() {
  const fine = Math.min(5000, Math.floor(save.money * 0.1));
  if (G.mission) failMission("fail_busted");
  addMoney(-fine); bigMsg(t("busted"), t("bustedSub", { n: fine.toLocaleString("en-US") })); Snd.star(); respawn(SPAWN_POLICE);
}
function wasted() {
  const bill = Math.min(save.money, 300);
  if (G.mission) failMission("fail_dead");
  addMoney(-bill); bigMsg(t("wasted"), t("wastedSub", { n: bill.toLocaleString("en-US") })); player.hp = 100; player.armor = 0; respawn(SPAWN_HOSP);
}
function updateWanted(dt) {
  G.ramCool -= dt;
  if (G.stars === 0) { G.bustT = 0; G.seen = false; return; }
  G.seenT -= dt; if (G.seenT <= 0) { G.seenT = 0.3; G.seen = copSees(520); }
  if (G.seen) G.evadeT = 0;
  else { G.evadeT += dt; if (G.evadeT > 3 + G.stars * 1.6) { G.stars--; G.heat = TH[G.stars]; G.evadeT = 0; if (G.stars === 0) { toast(t("copsGone")); calmCops(); } else toast(t("starLost")); } }
  const p = focus(), pc = player.car, spd = pc ? Math.abs(pc.vf) : 0;
  const close = cars.some(c => c.cop && c.driver === "cop" && !c.dead && hyp(c.x - p.x, c.y - p.y) < (pc ? 60 : 48));
  if (close && spd < 40 && (pc ? pc.z : player.z) < 5) G.bustT += dt * (pc ? 1 : 1.6); else G.bustT = Math.max(0, G.bustT - dt * 1.5);
  if (G.bustT >= 2.6) busted();
}

// ---------------- peatones
function updatePeds(dt) {
  for (const p of peds) {
    p.anim += dt * 6;
    if (p.state === "walk" && p.b) {
      const cs = pedCorners(p.b), tg = cs[p.k], dx = tg[0] - p.x, dy = tg[1] - p.y, d = hyp(dx, dy);
      if (d < 3) { if (R() < 0.15) p.dir = -p.dir; p.k = (p.k + p.dir + 4) % 4; }
      else { p.x += dx / d * p.spd * dt; p.y += dy / d * p.spd * dt; p.a = Math.atan2(dy, dx); }
      const pc = player.car; if (pc && Math.abs(pc.vf) > 150 && hyp(pc.x - p.x, pc.y - p.y) < 90) { p.state = "flee"; p.t = 1.5; const dd = hyp(p.x - pc.x, p.y - pc.y) || 1; p.vx = (p.x - pc.x) / dd * 50; p.vy = (p.y - pc.y) / dd * 50; }
    } else if (p.state === "flee") {
      p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a = Math.atan2(p.vy, p.vx); p.anim += dt * 8;
      const h = pushOut(p.x, p.y, 6); if (h) { p.x = h.x; p.y = h.y; const vx = p.vx; p.vx = -p.vy; p.vy = vx; }
      if (p.t <= 0) { const b = blockAt(p.x, p.y); if (b) { p.b = b; const cs = pedCorners(b); let bk = 0, bd = 1e9; cs.forEach((c, k) => { const d = hyp(c[0] - p.x, c[1] - p.y); if (d < bd) { bd = d; bk = k; } }); p.k = bk; p.state = "walk"; } else p.t = 1; }
    } else if (p.state === "down") {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-4 * dt); p.vy *= Math.exp(-4 * dt); p.a += (p.spin || 0) * dt * Math.max(0, 1 - p.t);
      const h = pushOut(p.x, p.y, 6); if (h) { p.x = h.x; p.y = h.y; }
      if (p.t > 4) p.alpha = Math.max(0, 1 - (p.t - 4) / 1.5);
    }
  }
  peds = peds.filter(p => p.alpha > 0);
}

// ---------------- trucos
const CHEATS = {
  DINERITO: () => { addMoney(50000); return t("c_money"); },
  SANITO: () => { player.hp = 100; player.armor = 100; if (player.car) { player.car.hp = 100; player.car.fireT = 0; } return t("c_health"); },
  TRANQUILO: () => { setStars(0); return t("c_clear"); },
  ATRAPAME: () => { setStars(5); return t("c_max"); },
  RELAMPAGO: () => { spawnSpecial(); return t("c_car"); },
  CAMARALENTA: () => { G.slow = !G.slow; return t("c_slow") + ": " + t(G.slow ? "on" : "off"); },
  BRINCOTE: () => { G.jump = !G.jump; $("bJump").classList.toggle("hidden", !G.jump); return t("c_jump") + ": " + t(G.jump ? "on" : "off") + (G.jump ? " (J / ⤴)" : ""); },
  TANQUE: () => { G.tank = !G.tank; if (G.tank && player.car) { player.car.hp = 100; player.car.fireT = 0; } return t("c_tank") + ": " + t(G.tank ? "on" : "off"); },
  NOCHECITA: () => { G.night = !G.night; return t("c_night"); }
};
function spawnSpecial() {
  const p = focus(), a = p.a || 0;
  for (const s of [1, -1, 2, -2]) {
    const x = p.x - Math.sin(a) * 36 * s, y = p.y + Math.cos(a) * 36 * s;
    if (!pushOut(x, y, 16) && !cars.some(c => hyp(c.x - x, c.y - y) < 30)) { const c = makeCar("relampago", x, y, a, null); cars.push(c); puff(x, y, 10, "#9ff"); return c; }
  }
  const c = makeCar("relampago", p.x + 40, p.y, a, null); cars.push(c); return c;
}
function applyCheat(raw) {
  const code = String(raw || "").toUpperCase().normalize("NFD").replace(/[^A-Z]/g, "");
  const f = CHEATS[code]; if (!f) return null;
  const msg = f(); Snd.cheat(); toast("🎮 " + msg, 2600); return msg;
}
let typed = "";

// ---------------- controles
const input = { mx: 0, my: 0, up: false, down: false, left: false, right: false, brake: false, hb: false, sprint: false, joyOn: false };
const keys = {};
function keyVec() {
  input.up = !!(keys.ArrowUp || keys.KeyW); input.down = !!(keys.ArrowDown || keys.KeyS); input.left = !!(keys.ArrowLeft || keys.KeyA); input.right = !!(keys.ArrowRight || keys.KeyD);
  input.hb = !!keys.Space; input.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
  if (!input.joyOn) { input.mx = (input.right ? 1 : 0) - (input.left ? 1 : 0); input.my = (input.down ? 1 : 0) - (input.up ? 1 : 0); }
}
addEventListener("keydown", e => {
  if (e.target && e.target.tagName === "INPUT") { if (e.key === "Enter") $("cheatBtn").click(); return; }
  if (e.code === "Escape") { togglePause(); return; }
  if (!$("title").classList.contains("hidden")) { if (e.code === "Enter" || e.code === "Space") $("playBtn").click(); return; }
  if (G.dlg) { if (e.code === "Enter") $("dlgYes").click(); return; }
  if (G.paused) return;
  if (/^Key[A-Z]$/.test(e.code) && !e.repeat) { typed = (typed + e.code[3]).slice(-14); for (const c in CHEATS) if (typed.endsWith(c)) { applyCheat(c); typed = ""; break; } }
  if (!e.repeat && (e.code === "KeyF" || e.code === "Enter")) action();
  if (!e.repeat && e.code === "KeyJ") doJump();
  keys[e.code] = true; input.joyOn = false; keyVec();
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
});
addEventListener("keyup", e => { keys[e.code] = false; keyVec(); });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; keyVec(); });
let joyId = null, joyX = 0, joyY = 0;
const joy = $("joy"), knob = $("knob"), JR = 58;
function joyHome() { joy.style.left = ""; joy.style.top = ""; knob.style.transform = ""; }
$("joyZone").addEventListener("pointerdown", e => {
  e.preventDefault(); Snd.init(); joyId = e.pointerId; joyX = e.clientX; joyY = e.clientY;
  joy.style.left = joyX + "px"; joy.style.top = joyY + "px"; input.joyOn = true; input.mx = input.my = 0;
  try { $("joyZone").setPointerCapture(e.pointerId); } catch (er) {}
});
$("joyZone").addEventListener("pointermove", e => {
  if (e.pointerId !== joyId) return; let dx = e.clientX - joyX, dy = e.clientY - joyY; const d = hyp(dx, dy);
  if (d > JR) { dx *= JR / d; dy *= JR / d; }
  knob.style.transform = `translate(${dx}px,${dy}px)`; input.mx = dx / JR; input.my = dy / JR;
});
const joyEnd = e => { if (e.pointerId !== joyId) return; joyId = null; input.mx = input.my = 0; joyHome(); };
$("joyZone").addEventListener("pointerup", joyEnd); $("joyZone").addEventListener("pointercancel", joyEnd);
function holdBtn(el, on, off) {
  el.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); Snd.init(); el.classList.add("down"); on(); });
  const up = () => { el.classList.remove("down"); if (off) off(); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", up);
}
holdBtn($("bAct"), action);
holdBtn($("bBrake"), () => { input.brake = true; }, () => { input.brake = false; });
holdBtn($("bJump"), doJump);
document.addEventListener("gesturestart", e => e.preventDefault());
document.addEventListener("contextmenu", e => e.preventDefault());

// ---------------- cámara (la vista 3D vive en render3d.js; aquí solo el estado compartido)
let W = innerWidth, H = innerHeight;
const cam = { x: player.x, y: player.y, z: 1, yaw: -Math.PI / 2 };
addEventListener("resize", () => { W = innerWidth; H = innerHeight; });
const R3D = () => window.R3D && window.R3D.ready ? window.R3D : null;
const hsh = (a, b = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function currentTarget() { const m = G.mission; if (m && m.target) return { ...m.target, col: "#ffd23f" }; if (G.waypoint) return { ...G.waypoint, r: 40, col: "#ff3d8b" }; return null; }

// ---------------- minimapa
const mini = $("mini"), mctx = mini.getContext("2d"), MS = 0.08;
const mapImg = document.createElement("canvas");
function buildMap() {
  mapImg.width = Math.ceil(WORLD_W * MS); mapImg.height = Math.ceil(WORLD_H * MS); const m = mapImg.getContext("2d"); m.scale(MS, MS);
  m.fillStyle = "#13809f"; m.fillRect(0, 0, WORLD_W, WORLD_H); m.fillStyle = "#e3cb93"; m.fillRect(SAND_X, 0, OCEAN_X - SAND_X + 20, WORLD_H);
  m.fillStyle = "#2f333a"; m.fillRect(0, 0, CITY_W, CITY_H);
  const roofs = { gravel: "#7b7d7f", white: "#d9d6cd", tile: "#b9553a", metal: "#a9aeb3" };
  for (const row of blocks) for (const b of row) {
    m.fillStyle = "#b8b4a8"; m.fillRect(b.x, b.y, BLK, BLK);
    m.fillStyle = b.type === "park" ? "#5f9448" : b.type === "plaza" ? "#cfc4ab" : b.type === "build" || b.type === "hotel" ? "#7da05f" : "#b2ada1"; m.fillRect(b.x + SW, b.y + SW, BLK - 2 * SW, BLK - 2 * SW);
    for (const s of b.builds) { m.fillStyle = b.type === "police" ? "#3d5a80" : b.type === "hospital" ? "#f2f2f2" : b.type === "hotel" ? "#e48fb8" : b.type === "garage" ? "#7f8894" : ["#7b7d7f", "#d9d6cd", "#a9aeb3", "#c9c2b5"][(hsh(s.x, s.y) * 4) | 0]; m.fillRect(s.x, s.y, s.w, s.h); }
  }
}
function drawMini() {
  const p = focus(), S2 = mini.width, VIEW = 1700, k = S2 / VIEW;
  mctx.save(); mctx.clearRect(0, 0, S2, S2); mctx.beginPath(); mctx.arc(S2 / 2, S2 / 2, S2 / 2, 0, TAU); mctx.clip();
  mctx.fillStyle = "#1fa5c9"; mctx.fillRect(0, 0, S2, S2);
  const sw = VIEW * MS * 1.5, rot = -(cam.yaw + Math.PI / 2); mctx.save(); mctx.translate(S2 / 2, S2 / 2); mctx.rotate(rot); mctx.drawImage(mapImg, p.x * MS - sw / 2, p.y * MS - sw / 2, sw, sw, -S2 * 0.75, -S2 * 0.75, S2 * 1.5, S2 * 1.5); mctx.restore();
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const dot = (x, y, r, col, edge, label) => {
    let dx0 = (x - p.x) * k, dy0 = (y - p.y) * k, dx = dx0 * cr - dy0 * sr, dy = dx0 * sr + dy0 * cr; const d = hyp(dx, dy), mx = S2 / 2 - 12;
    if (d > mx) { if (!edge) return; dx *= mx / d; dy *= mx / d; }
    mctx.fillStyle = col; mctx.strokeStyle = "#000"; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(S2 / 2 + dx, S2 / 2 + dy, r, 0, TAU); mctx.fill(); mctx.stroke();
    if (label) { mctx.font = "14px sans-serif"; mctx.textAlign = "center"; mctx.textBaseline = "middle"; mctx.fillText(label, S2 / 2 + dx, S2 / 2 + dy); }
  };
  if (!G.mission) for (const m of MISSIONS) dot(m.start.x, m.start.y, 10, m.col, true, m.icon);
  for (const c of cars) if (c.cop && c.driver === "cop" && !c.dead) dot(c.x, c.y, 6, G.stars && Math.floor(G.time * 6) % 2 ? "#2a6bff" : "#ff2a2a", false);
  const tg = currentTarget(); if (tg) dot(tg.x, tg.y, 10, tg.col, true);
  mctx.translate(S2 / 2, S2 / 2); mctx.rotate((player.car ? player.car.a : player.a) + Math.PI / 2 + rot);
  mctx.fillStyle = "#fff"; mctx.strokeStyle = "#000"; mctx.lineWidth = 2; mctx.beginPath(); mctx.moveTo(0, -13); mctx.lineTo(10, 10); mctx.lineTo(0, 5); mctx.lineTo(-10, 10); mctx.closePath(); mctx.fill(); mctx.stroke();
  mctx.restore();
}

// ---------------- HUD y menús
const hudCache = {};
function updateHUD(force) {
  const set = (id, v, prop = "textContent") => { if (force || hudCache[id + prop] !== v) { hudCache[id + prop] = v; $(id)[prop] = v; } };
  set("money", fmt(save.money));
  let st = ""; for (let k = 1; k <= 5; k++) st += `<span class="${k <= G.stars ? "on" : ""}">★</span>`; set("stars", st, "innerHTML");
  $("stars").classList.toggle("blink", G.stars > 0 && !G.seen);
  $("hpbar").style.width = clamp(player.hp, 0, 100) + "%"; $("arbar").parentElement.style.visibility = player.armor > 0 ? "visible" : "hidden"; $("arbar").style.width = player.armor + "%";
  const m = G.mission;
  if (m) {
    $("obj").classList.remove("hidden");
    const def = M[m.def.id]; const needCar = !player.car && (m.def.id === "entrega" || m.def.id === "taxi");
    set("objText", def.text ? def.text(m) : needCar ? t("needCar") : t(m.obj));
    set("objTime", m.time < 900 ? "⏱ " + Math.max(0, Math.ceil(m.time)) + "s" : "");
  }
  $("bust").classList.toggle("hidden", G.bustT < 0.25); $("bustbar").style.width = clamp(G.bustT / 2.6 * 100, 0, 100) + "%";
  set("actLbl", player.car ? t("exit") : t("enter"));
  if (force || hudCache.actIcon !== !!player.car) { hudCache.actIcon = !!player.car; $("bAct").firstChild.nodeValue = player.car ? "🚶" : "🚗"; }
}
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i]").forEach(el => el.textContent = t(el.dataset.i));
  $("langBtn").textContent = $("langBtn2").textContent = t("lang"); $("sndBtn").textContent = t(save.sound ? "snd_on" : "snd_off");
  if ($("qBtn")) $("qBtn").textContent = t("quality") + ": " + t(qual() === "alta" ? "q_high" : "q_low"); if ($("todBtn")) $("todBtn").textContent = t(save.tod === "dia" ? "tod_day" : "tod_sunset");
  $("helpTitle").innerHTML = $("helpMenu").innerHTML = t("help"); $("codeList").innerHTML = t("codes"); $("cheatIn").placeholder = "DINERITO…";
  if ($("heroName")) $("heroName").textContent = t("heroName"); if ($("heroTag")) $("heroTag").textContent = t("heroTag");
  renderMissionList(); updateHUD(true);
}
function renderMissionList() {
  const el = $("mlist"); el.innerHTML = "";
  for (const m of MISSIONS) {
    const b = document.createElement("button"); b.className = "mi" + (save.done[m.id] ? " done" : "");
    b.innerHTML = `<span>${m.icon} ${t("m_" + m.id)} ${save.done[m.id] ? "✔" : ""}</span><b>${fmt(m.reward)}</b>`;
    b.onclick = () => { G.waypoint = { x: m.start.x, y: m.start.y }; togglePause(false); toast(t("gps")); };
    el.appendChild(b);
  }
}
function togglePause(v) {
  if (!G.playing || G.dlg) return;
  G.paused = v === undefined ? !G.paused : v;
  $("menu").classList.toggle("hidden", !G.paused); $("cheatMsg").textContent = "";
  if (G.paused) renderMissionList();
  for (const k in keys) keys[k] = false; input.brake = false; keyVec();
}
$("pauseBtn").onclick = () => togglePause(true);
$("resumeBtn").onclick = () => togglePause(false);
$("cheatBtn").onclick = () => { const r = applyCheat($("cheatIn").value); $("cheatMsg").textContent = r ? "✅ " + t("cheatOk") + " " + r : "❌ " + t("cheatBad"); if (r) $("cheatIn").value = ""; };
const swapLang = () => { lang = lang === "es" ? "en" : "es"; save.lang = lang; persist(); applyLang(); };
$("langBtn").onclick = swapLang; $("langBtn2").onclick = swapLang;
$("sndBtn").onclick = () => { save.sound = !save.sound; persist(); Snd.setOn(save.sound); applyLang(); };
function qual() { return save.q || (matchMedia("(pointer:coarse)").matches ? "baja" : "alta"); }
if ($("qBtn")) $("qBtn").onclick = () => { save.q = qual() === "alta" ? "baja" : "alta"; persist(); if (window.R3D && window.R3D.ready) window.R3D.setQuality(save.q); applyLang(); };
if ($("todBtn")) $("todBtn").onclick = () => { save.tod = save.tod === "dia" ? "tarde" : "dia"; persist(); if (window.R3D && window.R3D.ready) window.R3D.setSky(); applyLang(); };
$("resetBtn").onclick = () => { if (confirm(t("reset_q"))) { save.money = 500; save.done = {}; persist(); applyLang(); } };
$("dlgYes").onclick = () => { const d = G.dlg; G.dlg = null; G.paused = false; $("dlg").classList.add("hidden"); startMission(d.id); };
$("dlgNo").onclick = () => { G.dlg = null; G.paused = false; $("dlg").classList.add("hidden"); G.markerCool = 4; };
$("playBtn").onclick = () => {
  if (!R3D()) return;
  Snd.init(); $("title").classList.add("hidden"); $("hud").classList.remove("hidden"); G.playing = true; G.paused = false;
  cam.x = player.x; cam.y = player.y; R3D().snapCam();
  if (navigator.maxTouchPoints > 0 || "ontouchstart" in window) $("touch").classList.remove("hidden");
  updateHUD(true);
};
addEventListener("touchstart", () => { if (G.playing) $("touch").classList.remove("hidden"); }, { passive: true });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (G.playing && !G.paused && !G.dlg) togglePause(true); if (Snd.ctx) Snd.ctx.suspend(); } else if (Snd.ctx && save.sound) Snd.ctx.resume(); });

// ---------------- ciclo del juego
function step(dt) {
  G.time += dt;
  if (player.boardT > 0) { player.boardT -= dt; if (player.boardT < 0) player.boardT = 0; }
  if (G.bigT > 0) { G.bigT -= dt; if (G.bigT <= 0) $("big").classList.add("hidden"); }
  G.shake *= Math.exp(-6 * dt); if (G.shake < 0.3) G.shake = 0;
  if (player.car) {
    const c = player.car, ctl = playerCarCtl(c); carPhys(c, ctl.thr, ctl.steer, ctl.hb, dt);
    if (player.car) { player.x = c.x; player.y = c.y; }
  } else updateFoot(dt);
  for (const c of cars) {
    if (c === player.car) continue;
    if (c.dead) { c.deadT += dt; carPhys(c, 0, 0, true, dt); continue; }
    if (c.driver === "ai") aiDrive(c, dt);
    else if (c.driver === "cop") { if (G.stars > 0) copDrive(c, dt); else { c.maxSpd = CT.cop.max; aiDrive(c, dt); } }
    else carPhys(c, 0, 0, true, dt);
  }
  collideCars(); carHits(); updatePeds(dt); updateWanted(dt);
  for (const q of parts) { q.life -= dt; if (q.vx !== undefined) { q.x += q.vx * dt; q.y += q.vy * dt; if (q.type !== "text") { q.vx *= 0.96; q.vy *= 0.96; } } }
  parts = parts.filter(q => q.life > 0); if (parts.length > 500) parts.splice(0, parts.length - 500);
  G.markerCool -= dt;
  const p = focus();
  if (G.mission) { const m = G.mission; m.time -= dt; M[m.def.id].tick(m, dt); if (G.mission === m && m.time <= 0) failMission("fail_time"); }
  else if (G.markerCool <= 0 && G.bigT <= 0 && !G.dlg) {
    for (const m of MISSIONS) if (near(p, m.start, 40)) { if (G.stars > 0) { toast(t("loseCops")); G.markerCool = 4; } else offerMission(m); break; }
  }
  if (G.waypoint && near(p, G.waypoint, 60)) G.waypoint = null;
  G.manageT -= dt; if (G.manageT <= 0) { G.manageT = 0.4; manage(); }
  G.saveT -= dt; if (G.saveT <= 0) { G.saveT = 5; persist(); }
}
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  try {
    if (G.playing && !G.paused) {
      acc += dt * (G.slow ? 0.4 : 1); const FIX = 1 / 60; let n = 0;
      while (acc >= FIX && n++ < 8) { step(FIX); acc -= FIX; }
      if (n >= 8) acc = 0;
      updateHUD(); drawMini();
    } else if (!G.playing) G.time += dt;
    Snd.update();
    if (R3D()) R3D().frame(dt * (G.slow && G.playing ? 0.6 : 1));
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}

// ---------------- arranque
genCity(); buildMap();
{ const c = makeCar("sedan", nodeX(1) + LANE, 950, -Math.PI / 2, null); c.col = "#ff4fa3"; c.v = 0; cars.push(c); }
for (let k = 0; k < 8; k++) manage();
cam.x = 1200; cam.y = 600;
applyLang();
requestAnimationFrame(frame);

// gancho para pruebas automáticas (no afecta el juego)
window.CalleSur = { G, player, save, RICO, heroName: "Rico Palma", get cars() { return cars; }, get peds() { return peds; }, get parts() { return parts; }, cam, step, setStars, applyCheat, startMission, MISSIONS, P, nodeX, nodeY, input, focus, enterCar, exitCar, makeCar, addCar: c => cars.push(c), RACE_CP, GARAGE_DROP, HOTEL_DROP, blocks, beachDeco, currentTarget, solidAt, hsh, t, qual, lang: () => lang, CT,
  K: { ROAD, BLK, CELL, COLS, ROWS, SW, LANE, CITY_W, CITY_H, SAND_X, OCEAN_X, SHORE, WORLD_W, WORLD_H, SPAWN_POLICE, SPAWN_HOSP } };
})();

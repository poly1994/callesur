// Calle Sur — vista 3D (three.js, vendored). Lee el estado de window.CalleSur y lo dibuja en 3D con cámara detrás de Rico.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { UltraHDRLoader } from "three/addons/loaders/UltraHDRLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const CS = window.CalleSur, K = CS.K, S = 0.112; // metros por unidad del juego
const TAU = Math.PI * 2, hsh = CS.hsh, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const M = "assets3d/models/", IMG = "assets3d/img/", SKY = "assets3d/skies/";
const R3D = window.R3D = { ready: false, maxTraffic: 20, maxPeds: 26, stats: { fps: 0, calls: 0, tris: 0 } };

// ---------- renderer / escena
const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.info.autoReset = false; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 1500);
scene.fog = new THREE.Fog(0xd8a988, 140, 900);
const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6b5a48, 0.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd2a0, 2.6); sun.castShadow = true; scene.add(sun, sun.target);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
const headL = new THREE.SpotLight(0xfff1d6, 0, 60, 0.55, 0.6, 1.2); scene.add(headL, headL.target);
const copL = [new THREE.PointLight(0xff2020, 0, 40, 1.6), new THREE.PointLight(0x2050ff, 0, 40, 1.6)]; copL.forEach(l => scene.add(l));
const flashL = new THREE.PointLight(0xffa040, 0, 60, 1.4); scene.add(flashL);
let composer = null, bloom = null, Q = null;
function setQuality(q) {
  const hi = (q || CS.qual()) === "alta";
  Q = hi ? { dpr: Math.min(2, devicePixelRatio || 1), sh: 2048, sd: 75, bloom: true, far: 950, traffic: 20, peds: 26 }
         : { dpr: Math.min(1.3, devicePixelRatio || 1), sh: 1024, sd: 50, bloom: false, far: 620, traffic: 13, peds: 16 };
  renderer.setPixelRatio(Q.dpr); renderer.setSize(innerWidth, innerHeight, false);
  sun.shadow.mapSize.set(Q.sh, Q.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  const c = sun.shadow.camera; c.left = c.bottom = -Q.sd; c.right = c.top = Q.sd; c.near = 1; c.far = 400; c.updateProjectionMatrix();
  camera.far = Q.far + 300; camera.updateProjectionMatrix(); scene.fog.far = Q.far;
  R3D.maxTraffic = Q.traffic; R3D.maxPeds = Q.peds;
  if (Q.bloom && !composer) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.3, 0.5, 0.92); composer.addPass(bloom); composer.addPass(new OutputPass());
  }
  if (composer) { composer.setPixelRatio(Q.dpr); composer.setSize(innerWidth, innerHeight); }
  R3D.quality = hi ? "alta" : "baja";
}
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); if (composer) composer.setSize(innerWidth, innerHeight); fx.width = innerWidth * Q.dpr; fx.height = innerHeight * Q.dpr; });
setQuality();

// ---------- carga
const ktx2 = new KTX2Loader().setTranscoderPath("vendor/three/examples/jsm/libs/basis/").detectSupport(renderer);
const gltfL = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
const texL = new THREE.TextureLoader();
let loaded = 0, total = 0;
const prog = () => { const b = document.getElementById("playBtn"); if (b && !R3D.ready) b.textContent = (CS.lang() === "en" ? "LOADING " : "CARGANDO ") + Math.round(loaded / Math.max(1, total) * 100) + "%"; };
const track = p => { total++; prog(); return p.then(v => { loaded++; prog(); return v; }); };
const glb = n => track(gltfL.loadAsync(M + n + ".glb"));
const tex = (n, rep = true, srgb = true) => track(texL.loadAsync(IMG + n)).then(t => { if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });

// ---------- utilidades de geometría
class GB { // acumulador de quads
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  quad(a, b, c, d, n, uv) { const o = this.p.length / 3; for (const v of [a, b, c, d]) this.p.push(v[0], v[1], v[2]); for (let k = 0; k < 4; k++) this.n.push(n[0], n[1], n[2]); this.u.push(...uv); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  top(x0, z0, x1, z1, y, ts = 1, ox = 0, oz = 0) { this.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, 1, 0], [(x0 + ox) / ts, -(z0 + oz) / ts, (x0 + ox) / ts, -(z1 + oz) / ts, (x1 + ox) / ts, -(z1 + oz) / ts, (x1 + ox) / ts, -(z0 + oz) / ts]); }
  walls(x0, z0, x1, z1, y0, y1, tw, th, v0 = 0, inner = false) {
    const F = [[[x1, z0], [x0, z0], [0, 0, -1]], [[x0, z1], [x1, z1], [0, 0, 1]], [[x0, z0], [x0, z1], [-1, 0, 0]], [[x1, z1], [x1, z0], [1, 0, 0]]];
    for (let [a, b, n] of F) { if (inner) { [a, b] = [b, a]; n = n.map(v => -v); } const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u1 = L / tw, va = v0, vb = v0 + (y1 - y0) / th;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, [0, va, u1, va, u1, vb, 0, vb]); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
const mesh = (g, m, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; scene.add(o); return o; };
function templateParts(root) { // lista de {geometry, material, matrix} relativo a la raíz
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), out = [];
  root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) out.push({ g: o.geometry, m: o.material, mx: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) }); });
  const box = new THREE.Box3(); for (const p of out) { if (!p.g.boundingBox) p.g.computeBoundingBox(); box.union(p.g.boundingBox.clone().applyMatrix4(p.mx)); }
  return { parts: out, box };
}
const chunks = []; // InstancedMesh por celda: culling por frustum y por distancia
function instance(gl, list, { cast = true, recv = true, center = true, dist = 0 } = {}) { // list: [{x,z,y,ry,s}] en metros
  if (!list.length) return [];
  const { parts, box } = templateParts(gl.scene), cx = center ? (box.min.x + box.max.x) / 2 : 0, cz = center ? (box.min.z + box.max.z) / 2 : 0;
  const base = new THREE.Matrix4().makeTranslation(-cx, -box.min.y, -cz), T = new THREE.Matrix4(), q = new THREE.Quaternion(), res = [];
  const CH = 70, cells = new Map();
  for (const e of list) { const k = Math.floor(e.x / CH) + "," + Math.floor(e.z / CH); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(e); }
  for (const cl of cells.values()) for (const p of parts) {
    const im = new THREE.InstancedMesh(p.g, p.m, cl.length); im.castShadow = cast; im.receiveShadow = recv;
    cl.forEach((e, k) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.ry || 0); const s = e.s || 1; T.compose(new THREE.Vector3(e.x, e.y || 0, e.z), q, new THREE.Vector3(s, e.sy || s, s)).multiply(base).multiply(p.mx); im.setMatrixAt(k, T); });
    im.computeBoundingSphere(); im.computeBoundingBox(); scene.add(im); res.push(im);
    if (dist) chunks.push({ im, c: im.boundingSphere.center.clone(), r: im.boundingSphere.radius, dist });
  }
  return res;
}
function cullChunks() { const cp = camera.position, k = Q.far < 900 ? 0.7 : 1; for (const ch of chunks) ch.im.visible = cp.distanceTo(ch.c) - ch.r < ch.dist * k; }

// ---------- materiales del mundo
const W = {};
async function loadWorldTex() {
  const [asph, side, grass, sand, ocean, roof, frond, bark] = await Promise.all(["g-asphalt.webp", "g-sidewalk.webp", "g-grass.webp", "g-sand.webp", "g-ocean.webp", "g-roof-gravel.webp", "palm-frond.webp", "palm-bark.webp"].map(n => tex(n)));
  W.asph = new THREE.MeshStandardMaterial({ map: asph, roughness: 0.92, color: 0xb8b8b8 });
  W.side = new THREE.MeshStandardMaterial({ map: side, roughness: 0.85 });
  W.grass = new THREE.MeshStandardMaterial({ map: grass, roughness: 1, color: 0xd8e8c8 });
  W.sand = new THREE.MeshStandardMaterial({ map: sand, roughness: 1, vertexColors: true });
  W.roof = new THREE.MeshStandardMaterial({ map: roof, roughness: 0.95, color: 0xd0d0d0 });
  W.concrete = new THREE.MeshStandardMaterial({ map: side, roughness: 0.9, color: 0xc8c2b8 });
  W.white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 }); W.yellow = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 });
  W.water = new THREE.MeshStandardMaterial({ map: ocean, color: 0x7fd0e0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.9 });
  W.pool = new THREE.MeshStandardMaterial({ color: 0x29b6e8, roughness: 0.05, emissive: 0x0a3a50, emissiveIntensity: 0.4 });
  W.frond = new THREE.MeshStandardMaterial({ map: frond, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 });
  W.bark = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95 });
  W.ac = new THREE.MeshStandardMaterial({ color: 0xa9adb2, roughness: 0.5, metalness: 0.4 });
  const styles = ["glass", "pink", "office", "mint", "beige"];
  W.fac = {};
  await Promise.all(styles.map(async n => { const [m, e] = await Promise.all([tex("fac-" + n + ".webp"), tex("fac-" + n + "-em.webp")]); W.fac[n] = new THREE.MeshStandardMaterial({ map: m, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: 0, roughness: n === "glass" || n === "office" ? 0.25 : 0.7, metalness: n === "office" ? 0.35 : 0.05 }); }));
  const [sm, se] = await Promise.all([tex("fac-shops.webp"), tex("fac-shops-em.webp")]);
  W.fac.shops = new THREE.MeshStandardMaterial({ map: sm, emissiveMap: se, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.6 });
}
const FAC = { glass: [14, 13.2], pink: [11, 9.9], office: [16, 9.9], mint: [10, 6.6], beige: [11, 9.9], shops: [20, 4.5] }; // metros por repetición [ancho, alto]

// ---------- ciudad
const tm = n => n * S;
let palmsList = [], lampList = [], tlList = [], benchList = [], plantList = [];
function buildCity(models) {
  const g = { asph: new GB(), side: new GB(), grass: new GB(), conc: new GB(), roof: new GB(), white: new GB(), yellow: new GB(), pool: new GB(), ac: new GB() }, fac = {};
  for (const k in FAC) fac[k] = new GB();
  const X0 = -1600, X1 = K.SAND_X, Z0 = -1600, Z1 = K.CITY_H + 1600;
  g.asph.top(tm(X0), tm(Z0), tm(X1), tm(Z1), 0, 6);
  const special = { police: [], hospital: [], garage: [] }, kit = [];
  const box = (gb, x0, z0, x1, z1, y0, y1, ts = 2) => { gb.top(x0, z0, x1, z1, y1, ts); gb.walls(x0, z0, x1, z1, y0, y1, ts, ts); };
  const procBuilding = (x0, z0, x1, z1, floors, style, shops, roofType, seed) => {
    const gh = shops ? 4.5 : 0, H = gh + floors * 3.3;
    if (shops) fac.shops.walls(x0, z0, x1, z1, 0, gh, FAC.shops[0], FAC.shops[1]);
    fac[style].walls(x0, z0, x1, z1, gh, H, FAC[style][0], FAC[style][1]);
    g.conc.walls(x0, z0, x1, z1, H, H + 0.9, 2, 2); g.conc.walls(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, H, H + 0.9, 2, 2, 0, true); g.conc.top(x0, z0, x0 + 0.3, z1, H + 0.9); g.conc.top(x1 - 0.3, z0, x1, z1, H + 0.9); g.conc.top(x0, z0, x1, z0 + 0.3, H + 0.9); g.conc.top(x0, z1 - 0.3, x1, z1, H + 0.9);
    g.roof.top(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, H + 0.05, 4);
    const w = x1 - x0, d = z1 - z0;
    if (roofType === "pool" && w > 12 && d > 12) { g.pool.top(x0 + w * 0.25, z0 + d * 0.3, x0 + w * 0.7, z0 + d * 0.62, H + 0.12, 4); }
    else for (let k = 0; k < 2 + ((seed * 7) | 0) % 3; k++) { const ax = x0 + 2 + hsh(seed * 99, k) * (w - 6), az = z0 + 2 + hsh(k, seed * 77) * (d - 6); box(g.ac, ax, az, ax + 1.8, az + 1.4, H, H + 1.2, 1); }
    return H;
  };
  for (const row of CS.blocks) for (const b of row) {
    const bx = tm(b.x), bz = tm(b.y), B = tm(K.BLK), sw = tm(K.SW);
    box(g.side, bx, bz, bx + B, bz + B, 0, 0.15, 2.5);
    const lot = b.type === "build" ? (hsh(b.i * 5 + 1, b.j * 3) < 0.4 ? "conc" : "grass") : (b.type === "park" || b.type === "hotel" ? "grass" : "conc");
    g[lot].top(bx + sw, bz + sw, bx + B - sw, bz + B - sw, 0.16, lot === "grass" ? 5 : 2.5);
    for (const s of b.builds) {
      const x0 = tm(s.x), z0 = tm(s.y), x1 = tm(s.x + s.w), z1 = tm(s.y + s.h);
      if (special[b.type]) { special[b.type].push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }); s.h3 = b.type === "hospital" ? 17 : 12; continue; }
      const u = hsh(s.x * 3 + 1, s.y * 5 + 2), big = s.w > 200 && s.h > 200;
      if (b.type === "hotel") { s.h3 = procBuilding(x0, z0, x1, z1, 15, "pink", true, "pool", u); continue; }
      if (big && u < 0.4) { const sc = Math.min(x1 - x0, z1 - z0) / 24.8, n = 8 + ((u * 50) | 0) % 10; kit.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, s: sc, n }); s.h3 = (7.2 + n * 3.6) * sc + 21 * sc; continue; }
      const floors = big ? 8 + ((u * 97) | 0) % 14 : 3 + Math.round((s.hgt - 18) / 40 * 9);
      const style = ["glass", "pink", "office", "mint", "beige", "glass", "beige"][((hsh(s.y, s.x) * 7) | 0)];
      s.h3 = procBuilding(x0, z0, x1, z1, floors, style === "office" && floors < 6 ? "beige" : style, floors >= 4 && u > 0.3, s.roof, u);
      if (s.w > 60) for (let k = 0; k < 3; k++) plantList.push({ x: x0 - 1.2, z: z0 + 2 + hsh(k, s.x) * (z1 - z0 - 4), ry: hsh(s.x, k) * 6 });
    }
    for (const d of b.deco) {
      if (d.k === "pond") g.pool.top(tm(d.x) - 5, tm(d.y) - 3.5, tm(d.x) + 5, tm(d.y) + 3.5, 0.2, 4);
      if (d.k === "pool") g.pool.top(tm(d.x), tm(d.y), tm(d.x + d.w), tm(d.y + d.h), 0.2, 4);
      if (d.k === "lot") { g.asph.top(tm(d.x), tm(d.y), tm(d.x + d.w), tm(d.y + d.h), 0.17, 6); for (let k = 0; k <= 6; k++) g.white.top(tm(d.x + 10 + k * 37) - 0.06, tm(d.y + 6), tm(d.x + 10 + k * 37) + 0.06, tm(d.y + 46), 0.18); }
    }
    for (const s of b.solids) if (s.fountain) { box(g.conc, tm(s.x), tm(s.y), tm(s.x + s.w), tm(s.y + s.h), 0, 0.7); g.pool.top(tm(s.x) + 0.4, tm(s.y) + 0.4, tm(s.x + s.w) - 0.4, tm(s.y + s.h) - 0.4, 0.72, 4); box(g.conc, tm(s.x + s.w / 2) - 0.3, tm(s.y + s.h / 2) - 0.3, tm(s.x + s.w / 2) + 0.3, tm(s.y + s.h / 2) + 0.3, 0.7, 2.2); s.h3 = 2; }
    for (const p of b.palms) palmsList.push({ x: tm(p.x), z: tm(p.y), s: p.s, ry: p.r });
    if (b.type === "park" || b.type === "plaza") for (let k = 0; k < 4; k++) benchList.push({ x: bx + 6 + hsh(b.i, k) * (B - 12), z: bz + 6 + hsh(k, b.j) * (B - 12), ry: hsh(b.i + k, b.j) * 6, y: 0.16 });
  }
  // relleno de ciudad fuera del mapa jugable (oeste, norte, sur) — solo decorado
  for (let j = -3; j < K.ROWS + 3; j++) for (let i = -3; i < K.COLS; i++) {
    if (i >= 0 && j >= 0 && j < K.ROWS) continue;
    const bx = tm(i * K.CELL + K.ROAD), bz = tm(j * K.CELL + K.ROAD), B = tm(K.BLK), u = hsh(i + 50, j + 50);
    box(g.side, bx, bz, bx + B, bz + B, 0, 0.15, 2.5);
    const st = ["glass", "pink", "office", "mint", "beige"][(u * 5) | 0];
    if (u < 0.5) procBuilding(bx + 2.5, bz + 2.5, bx + B - 2.5, bz + B - 2.5, 6 + ((u * 40) | 0) % 16, st, true, "ac", u);
    else { procBuilding(bx + 2.5, bz + 2.5, bx + B / 2 - 1, bz + B - 2.5, 4 + ((u * 30) | 0) % 8, st, true, "ac", u); procBuilding(bx + B / 2 + 1, bz + 2.5, bx + B - 2.5, bz + B - 2.5, 3 + ((u * 70) | 0) % 9, ["beige", "mint", "pink"][(u * 9 | 0) % 3], false, "pool", u * 3); }
  }
  // marcas viales
  const NX = i => tm(i * K.CELL + K.ROAD / 2), half = tm(K.ROAD / 2), L = tm(K.LANE);
  for (let i = 0; i <= K.COLS; i++) for (let j = 0; j < K.ROWS; j++) { // calles norte-sur
    const x = NX(i), za = NX(j) + half + 2.5, zb = NX(j + 1) - half - 2.5;
    g.yellow.top(x - 0.22, za, x - 0.08, zb, 0.02); g.yellow.top(x + 0.08, za, x + 0.22, zb, 0.02);
    for (const o of [-half + 0.6, half - 0.75]) g.white.top(x + o, za, x + o + 0.15, zb, 0.02);
    for (const z of [NX(j) + half + 0.4, NX(j + 1) - half - 2.4]) for (let k = -4; k <= 4; k++) if (k) g.white.top(x + k * 1.15 - 0.3, z, x + k * 1.15 + 0.3, z + 2, 0.021);
  }
  for (let j = 0; j <= K.ROWS; j++) for (let i = 0; i < K.COLS; i++) { // calles este-oeste
    const z = NX(j), xa = NX(i) + half + 2.5, xb = NX(i + 1) - half - 2.5;
    g.yellow.top(xa, z - 0.22, xb, z - 0.08, 0.02); g.yellow.top(xa, z + 0.08, xb, z + 0.22, 0.02);
    for (const o of [-half + 0.6, half - 0.75]) g.white.top(xa, z + o, xb, z + o + 0.15, 0.02);
    for (const x of [NX(i) + half + 0.4, NX(i + 1) - half - 2.4]) for (let k = -4; k <= 4; k++) if (k) g.white.top(x, z + k * 1.15 - 0.3, x + 2, z + k * 1.15 + 0.3, 0.021);
  }
  for (let i = 0; i <= K.COLS; i++) for (let j = 0; j <= K.ROWS; j++) { // farolas y semáforos en las esquinas
    const x = NX(i), z = NX(j), c = half + 1.2;
    lampList.push({ x: x - c, z: z - c, ry: Math.PI * 0.75 }, { x: x + c, z: z + c, ry: -Math.PI * 0.25 });
    if ((i + j) % 2 === 0) tlList.push({ x: x + c, z: z - c, ry: Math.PI * 0.25 }, { x: x - c, z: z + c, ry: -Math.PI * 0.75 });
  }
  const mats = { asph: W.asph, side: W.side, grass: W.grass, conc: W.concrete, roof: W.roof, white: W.white, yellow: W.yellow, pool: W.pool, ac: W.ac };
  for (const k in g) if (g[k].i.length) mesh(g[k].geo(), mats[k], k === "ac" || k === "conc", true);
  for (const k in fac) if (fac[k].i.length) mesh(fac[k].geo(), W.fac[k], true, true);
  // edificios especiales (modelos CC0)
  const fit = (gl, list) => { const { box } = templateParts(gl.scene); const w = box.max.x - box.min.x, d = box.max.z - box.min.z;
    return instance(gl, list.map(e => { const s = Math.min(e.w / w, e.d / d); return { x: e.x, z: e.z, s, ry: 0 }; })); };
  fit(models.police, special.police); fit(models.hospital, special.hospital); fit(models.garage, special.garage);
  // torres de vidrio apiladas
  const lobby = [], floor = [], crown = [];
  for (const t of kit) { lobby.push({ x: t.x, z: t.z, s: t.s }); for (let k = 0; k < t.n; k++) floor.push({ x: t.x, z: t.z, s: t.s, y: (7.2 + k * 3.6) * t.s }); crown.push({ x: t.x, z: t.z, s: t.s, y: (7.2 + t.n * 3.6) * t.s }); }
  instance(models.lobby, lobby); instance(models.floor, floor); instance(models.crown, crown);
  W.kitLit = []; for (const gl of [models.floor, models.crown, models.lobby]) gl.scene.traverse(o => { if (o.isMesh && /lit/.test(o.material.name)) W.kitLit.push(o.material); });
}

// ---------- palmeras procedurales (instanciadas)
function palmGeo(seed) {
  const r = k => hsh(seed * 31 + k, seed + 7), h = 8 + r(1) * 4, lean = 0.6 + r(2) * 1.6, tr = new GB(), fr = new GB();
  const pt = t => [lean * t * t, h * t, 0];
  const SEG = 8, RAD = 8;
  for (let s = 0; s < SEG; s++) for (let a = 0; a < RAD; a++) {
    const t0 = s / SEG, t1 = (s + 1) / SEG, a0 = a / RAD * TAU, a1 = (a + 1) / RAD * TAU, r0 = 0.24 - 0.1 * t0, r1 = 0.24 - 0.1 * t1, p0 = pt(t0), p1 = pt(t1);
    const v = (p, rr, an) => [p[0] + Math.cos(an) * rr, p[1], p[2] + Math.sin(an) * rr];
    tr.quad(v(p0, r0, a1), v(p0, r0, a0), v(p1, r1, a0), v(p1, r1, a1), [Math.cos(a0 + 0.4), 0, Math.sin(a0 + 0.4)], [(a + 1) / RAD, t0 * h / 1.2, a / RAD, t0 * h / 1.2, a / RAD, t1 * h / 1.2, (a + 1) / RAD, t1 * h / 1.2]);
  }
  const top = pt(1), N = 11;
  for (let k = 0; k < N; k++) {
    const az = k / N * TAU + r(10 + k) * 0.4, len = 3.6 + r(20 + k) * 1.4, up = 0.5 - r(30 + k) * 0.9, cw = Math.cos(az), sw = Math.sin(az);
    let prev = null;
    for (let s = 0; s <= 6; s++) {
      const t = s / 6, dist = len * t, y = top[1] + up * dist - 1.6 * t * t * len / 4, cx = top[0] + cw * dist, cz = top[2] + sw * dist, wd = 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08));
      const L = [cx - sw * wd, y - 0.05, cz + cw * wd], R = [cx + sw * wd, y - 0.05, cz - cw * wd];
      if (prev) fr.quad(prev[0], prev[1], R, L, [0, 1, 0], [prev[2], 0, prev[2], 1, t, 1, t, 0]);
      prev = [L, R, t];
    }
  }
  return [tr.geo(), fr.geo()];
}
function buildPalms() {
  const V = [0, 1, 2].map(palmGeo), lists = [[], [], []];
  const all = palmsList.concat(CS.beachDeco.filter(d => d.k === "palm").map(d => ({ x: tm(d.x), z: tm(d.y), s: 1, ry: d.r })));
  for (let y = -1400; y < K.CITY_H + 1400; y += 140) all.push({ x: tm(K.SAND_X - 30), z: tm(y), s: 1, ry: y }); // palmeras del malecón fuera del mapa
  all.forEach((p, k) => lists[k % 3].push({ x: p.x, z: p.z, ry: p.ry || 0, s: 0.85 + (p.s - 0.8) * 0.5 }));
  const T = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  V.forEach(([tg, fg], v) => { const L = lists[v]; for (const [g, m] of [[tg, W.bark], [fg, W.frond]]) { const im = new THREE.InstancedMesh(g, m, L.length); im.castShadow = true; im.receiveShadow = m === W.bark;
    L.forEach((p, k) => { q.setFromAxisAngle(up, p.ry); T.compose(new THREE.Vector3(p.x, 0.15, p.z), q, new THREE.Vector3(p.s, p.s, p.s)); im.setMatrixAt(k, T); }); im.computeBoundingSphere(); scene.add(im); } });
}

// ---------- playa y mar
let water;
function buildBeach(models) {
  const x0 = tm(K.SAND_X), x1 = tm(K.OCEAN_X) + 22, z0 = tm(-1600), z1 = tm(K.CITY_H + 1600), NX = 12, NZ = 60;
  const p = [], c = [], u = [], idx = [], shore = tm(K.OCEAN_X);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = x0 + (x1 - x0) * i / NX, z = z0 + (z1 - z0) * j / NZ, y = x < shore - 4 ? 0.02 : -Math.min(1.4, (x - shore + 4) * 0.06);
    p.push(x, y, z); u.push(x / 6, -z / 6); const wet = clamp((x - (shore - 9)) / 8, 0, 1); c.push(1 - wet * 0.35, 1 - wet * 0.38, 1 - wet * 0.4);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  mesh(g, W.sand, false, true);
  const wg = new THREE.PlaneGeometry(3000, z1 - z0 + 2000, 1, 1); wg.rotateX(-Math.PI / 2);
  const uv = wg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 3000 / 14, uv.getY(k) * (z1 - z0 + 2000) / 14);
  water = mesh(wg, W.water, false, true); water.position.set(shore + 1500 - 2, 0.05, (z0 + z1) / 2);
  const umb = [], loung = [], towers = [];
  for (const d of CS.beachDeco) { if (d.k === "umb") { umb.push({ x: tm(d.x), z: tm(d.y), ry: d.y }); loung.push({ x: tm(d.x) + 1.6, z: tm(d.y) + 0.6, ry: 1.57 }, { x: tm(d.x) - 1.6, z: tm(d.y) + 0.6, ry: 1.57 }); } if (d.k === "tower") towers.push({ x: tm(d.x), z: tm(d.y), ry: -Math.PI / 2 }); }
  instance(models.umb, umb, { dist: 200 }); instance(models.lounger, loung, { dist: 140, cast: false }); instance(models.tower, towers, { dist: 300 });
}

// ---------- carros: cada modelo se funde en 2 mallas (cuerpo con colores por vértice + vidrios)
const CAR_MODELS = { sedan: ["estate-car", "family-sedan", "classic-coupe"], compact: ["hatchback"], suv: ["suv", "pickup-truck", "delivery-van"], taxi: ["yellow-taxi", "city-taxi"], sport: ["muscle-car", "rally-car", "supercar"], cop: ["police-car"], flamenco: ["supercar"], relampago: ["supercar"] };
const carTpl = {};
function mergeCar(gl) {
  const { parts, box } = templateParts(gl.scene), B = { p: [], n: [], c: [], a: [], i: [] }, G = { p: [], n: [], c: [], a: [], i: [] };
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  for (const { g, m, mx } of parts) {
    const n = (m.name || "").toLowerCase(), glass = /glass|lens/.test(n) && !/mirror/.test(n), T = glass ? G : B, o = T.p.length / 3;
    const ek = /light_front|light_drl/.test(n) ? 1 : /light_rear|lamp_red|backlight|reflector_red/.test(n) ? 2 : /bar_blue/.test(n) ? 3 : /bar_white/.test(n) ? 4 : /amber/.test(n) ? 1 : 0;
    const paint = /^paint/.test(n) ? 1 : 0;
    col.copy(m.color || new THREE.Color(1, 1, 1)); if (ek === 1) col.setRGB(0.9, 0.9, 0.85); if (ek === 2) col.setRGB(0.5, 0.02, 0.02);
    nm.getNormalMatrix(mx); const P = g.attributes.position, N = g.attributes.normal;
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(mx); T.p.push(v.x - cx, v.y - box.min.y, v.z - cz);
      if (N) { v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); T.n.push(v.x, v.y, v.z); } else T.n.push(0, 1, 0);
      T.c.push(col.r, col.g, col.b); T.a.push(m.roughness ?? 0.5, m.metalness ?? 0, paint, ek);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) T.i.push(o + g.index.getX(k)); else for (let k = 0; k < P.count; k++) T.i.push(o + k);
  }
  const mk = T => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(T.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(T.c, 3)); g.setAttribute("aux", new THREE.Float32BufferAttribute(T.a, 4)); g.setIndex(T.i); g.computeBoundingSphere(); return g; };
  return { body: mk(B), glass: G.p.length ? mk(G) : null, len: box.max.z - box.min.z };
}
const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c1418, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.82 });
function carMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.2 });
  m.userData.u = { uPaint: { value: new THREE.Color(1, 0, 0) }, uK: { value: new THREE.Vector4(0, 0.4, 0, 0) }, uBurn: { value: 0 }, uRepaint: { value: 1 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aux; varying vec4 vAux;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAux = aux;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vAux; uniform vec3 uPaint; uniform vec4 uK; uniform float uBurn, uRepaint;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uPaint, vAux.z * uRepaint); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025), uBurn);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(vAux.z > 0.5 ? 0.22 : vAux.x, 1.0, uBurn);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vAux.z > 0.5 ? 0.35 : vAux.y * (1.0 - uBurn);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat ek = vAux.w; vec3 ec = ek < 0.5 ? vec3(0.) : ek < 1.5 ? vec3(1.,.95,.85) * uK.x : ek < 2.5 ? vec3(1.,.05,.02) * uK.y : ek < 3.5 ? vec3(.1,.3,1.) * uK.z : vec3(1.,.06,.04) * uK.w; totalEmissiveRadiance += ec * (1.0 - uBurn);");
  };
  m.customProgramCacheKey = () => "car3d";
  return m;
}
const carVis = new Map(), carPool = {};
function carVisual(c) {
  let v = carVis.get(c); if (v) return v;
  const set = CAR_MODELS[c.type] || CAR_MODELS.sedan, name = set[c.v % set.length], pool = carPool[name] || (carPool[name] = []);
  v = pool.pop();
  if (!v) { const t = carTpl[name], mat = carMaterial(), g = new THREE.Group(); const b = new THREE.Mesh(t.body, mat); b.castShadow = true; b.receiveShadow = true; g.add(b); if (t.glass) g.add(new THREE.Mesh(t.glass, glassMat)); v = { g, mat, name }; }
  const u = v.mat.userData.u, fixed = c.type === "taxi" || c.type === "cop";
  u.uRepaint.value = fixed ? 0 : 1; u.uPaint.value.set(c.type === "flamenco" ? "#ff4fa3" : c.type === "relampago" ? "#00d5f0" : c.col).convertSRGBToLinear(); u.uBurn.value = 0;
  scene.add(v.g); carVis.set(c, v); return v;
}

// ---------- personas
const pplTpl = {}; let rico = null;
function prepPerson(gl, colorTex) {
  const tpl = { scene: gl.scene, clips: gl.animations };
  gl.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (colorTex) { o.material = o.material.clone(); o.material.map = colorTex; } } });
  return tpl;
}
function makePerson(tpl) {
  const root = SkeletonUtils.clone(tpl.scene), outer = new THREE.Group(), inner = new THREE.Group(); inner.add(root); outer.add(inner); scene.add(outer);
  const mixer = new THREE.AnimationMixer(root), A = {};
  for (const n of ["idle", "walk"]) { const c = tpl.clips.find(c => c.name === n); if (c) { A[n] = mixer.clipAction(c); A[n].play(); A[n].setEffectiveWeight(n === "idle" ? 1 : 0); } }
  return { outer, inner, root, mixer, A, w: 0 };
}
function animPerson(P, speed, dt, run = false) { // speed m/s
  const target = speed > 0.25 ? 1 : 0; P.w += (target - P.w) * Math.min(1, dt * 8);
  if (P.A.walk) { P.A.walk.setEffectiveWeight(P.w); P.A.walk.timeScale = run ? clamp(speed / 2.6, 1.4, 2.4) : clamp(speed / 1.3, 0.6, 1.6); }
  if (P.A.idle) P.A.idle.setEffectiveWeight(1 - P.w);
  P.inner.rotation.x = run ? 0.16 * P.w : 0; P.mixer.update(dt);
}
function ricoAccessories(root) {
  root.updateMatrixWorld(true); const bone = n => root.getObjectByName(n), wp = n => bone(n).getWorldPosition(new THREE.Vector3());
  const head = bone("head"), hp = wp("head"), eL = wp("eye_L"), eR = wp("eye_R"), np = wp("neck");
  let top = 0; root.traverse(o => { if (o.isSkinnedMesh) { const b = new THREE.Box3().expandByObject(o, true); top = Math.max(top, b.max.y); } });
  const teal = new THREE.MeshStandardMaterial({ color: 0x148f86, roughness: 0.7 }), gold = new THREE.MeshStandardMaterial({ color: 0xf0c14b, roughness: 0.25, metalness: 1 }), lens = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.05, metalness: 0.8 });
  const eyeY = (eL.y + eR.y) / 2, ez = Math.max(eL.z, eR.z);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 10, 0, TAU, 0, Math.PI / 2), teal); cap.scale.set(1, 0.72, 1.08); cap.position.set(hp.x, top - 0.085, (hp.z + ez) / 2 - 0.02);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20, 1, false, -Math.PI / 2, Math.PI), teal); brim.scale.set(1, 1, 0.9); brim.position.set(hp.x, top - 0.085, cap.position.z + 0.075); brim.rotation.x = 0.12;
  const gl = new THREE.Group();
  for (const e of [eL, eR]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.004, 16), lens); l.rotation.x = Math.PI / 2; l.position.set(e.x, eyeY, ez + 0.04); const f = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0025, 6, 18), gold); f.position.copy(l.position); gl.add(l, f); }
  const br = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(eL.x - eR.x) - 0.04, 0.004, 0.004), gold); br.position.set((eL.x + eR.x) / 2, eyeY + 0.01, ez + 0.04); gl.add(br);
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.004, 0.1), gold); arm.position.set((eL.x + eR.x) / 2 + s * (Math.abs(eL.x - eR.x) / 2 + 0.027), eyeY + 0.01, ez - 0.01); gl.add(arm); }
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.007, 8, 32), gold); chain.position.set(np.x, np.y - 0.1, np.z + 0.035); chain.rotation.x = Math.PI / 2 - 0.45; chain.scale.set(1, 1.15, 1);
  const med = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.005, 16), gold); med.rotation.x = Math.PI / 2; med.position.set(np.x, np.y - 0.19, np.z + 0.1);
  for (const o of [cap, brim, gl, chain, med]) { o.traverse(k => k.castShadow = true); scene.add(o); head.attach(o); }
  for (const o of [chain, med]) bone("chest") ? bone("chest").attach(o) : null;
}
const pedVis = new Map(), pedPool = {};
const PED_KINDS = ["dog-walker", "hiker", "cyclist", "casual"];
function pedVisual(p) {
  let v = pedVis.get(p); if (v) return v;
  const kind = p.spr === "cop" ? "cop" : p.vip ? "casual" : PED_KINDS[(hsh(p.x | 0, p.y | 0) * PED_KINDS.length) | 0], pool = pedPool[kind] || (pedPool[kind] = []);
  v = pool.pop() || Object.assign(makePerson(pplTpl[kind]), { kind });
  v.outer.visible = true; v.inner.rotation.x = 0; pedVis.set(p, v); return v;
}

// ---------- marcadores, partículas, overlay
const markerTexCache = {};
function emojiTex(e) { if (markerTexCache[e]) return markerTexCache[e]; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); x.font = "96px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(e, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return markerTexCache[e] = t; }
const beamTex = (() => { const c = document.createElement("canvas"); c.width = 4; c.height = 128; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,.9)"); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const markers = [];
function marker(k) {
  if (markers[k]) return markers[k];
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 8, 32, 1, true), mat); beam.position.y = 4; const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), mat.clone()); ring.material.map = null; ring.material.opacity = 0.8; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25;
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, fog: false })); icon.scale.set(1.6, 1.6, 1); g.add(beam, ring, icon); scene.add(g);
  return markers[k] = { g, mat, ring, icon };
}
const MAXP = 700, pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 4), pSize = new Float32Array(MAXP);
pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 4)); pGeo.setAttribute("size", new THREE.BufferAttribute(pSize, 1));
const pMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uS: { value: 600 } },
  vertexShader: "attribute float size; attribute vec4 color; varying vec4 vC; uniform float uS; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*uS/-mv.z; gl_Position=projectionMatrix*mv; }",
  fragmentShader: "varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard; gl_FragColor=vec4(vC.rgb, vC.a*(1.-d*d)); }" });
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);
const fx = document.createElement("canvas"); fx.id = "fx"; fx.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1"; document.body.insertBefore(fx, document.getElementById("hud")); const fxc = fx.getContext("2d");
fx.width = innerWidth * Q.dpr; fx.height = innerHeight * Q.dpr;
let lampPools = null, lampMats = [];

// ---------- cielo / noche
const SKIES = { tarde: { f: "golden-hour", dir: [-0.96225, 0.087, 0.25783], col: 0xffc28a, sun: 2.8, exp: 1.0, bi: 1.0, fog: 0xd9a585 }, dia: { f: "scattered-cumulus", dir: [0.5, 0.707, 0.5], col: 0xfff0dc, sun: 3.2, exp: 0.9, bi: 1.0, fog: 0xbcd3e3 }, noche: { f: "moonlit-night", dir: [0.453, 0.42, 0.785], col: 0x9db8ff, sun: 0.25, exp: 1.0, bi: 0.18, fog: 0x0d1424 } };
const skyTex = {}; let curSky = null, night = false;
async function loadSky(k) { if (!skyTex[k]) skyTex[k] = new UltraHDRLoader().loadAsync(SKY + SKIES[k].f + "-2k.jpg").then(t => { t.mapping = THREE.EquirectangularReflectionMapping; return t; }); return skyTex[k]; }
async function setSky() {
  night = !!CS.G.night; const k = night ? "noche" : CS.save.tod === "dia" ? "dia" : "tarde", s = SKIES[k]; curSky = k;
  const t = await loadSky(k); if (curSky !== k) return;
  scene.background = t; scene.environment = t; scene.backgroundIntensity = s.bi; scene.environmentIntensity = night ? 0.12 : 0.9;
  renderer.toneMappingExposure = s.exp; scene.fog.color.set(s.fog); scene.fog.near = night ? 60 : 140;
  const d = new THREE.Vector3(...s.dir); const h = Math.hypot(d.x, d.z); d.y = Math.max(d.y, Math.tan(0.42) * h); sun.userData.dir = d.normalize(); sun.color.set(s.col); sun.intensity = s.sun;
  hemi.intensity = night ? 0.08 : 0.35;
  for (const k2 in W.fac) W.fac[k2].emissiveIntensity = night ? (k2 === "shops" ? 0.75 : 0.42) : (k2 === "shops" ? 0.2 : 0);
  for (const m of W.kitLit || []) m.emissiveIntensity = night ? 0.5 : 0.2;
  for (const m of lampMats) m.emissiveIntensity = night ? 3 : 0;
  if (lampPools) lampPools.visible = night;
  if (bloom) { bloom.strength = night ? 0.5 : 0.22; bloom.threshold = night ? 0.85 : 0.95; }
}

// ---------- cámara
const camS = { yaw: -Math.PI / 2, pitch: 0.2, dist: 4, manualT: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), orbit: 0 };
let drag = null;
canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
addEventListener("pointermove", e => { if (!drag || e.pointerId !== drag.id) return; camS.yaw += (e.clientX - drag.x) * 0.006; camS.pitch = clamp(camS.pitch + (e.clientY - drag.y) * 0.004, 0.02, 0.9); drag.x = e.clientX; drag.y = e.clientY; camS.manualT = 2.5; });
addEventListener("pointerup", () => drag = null);
function solidH(x, y) { const b = CS.blocks[Math.floor(y / K.CELL)]?.[Math.floor(x / K.CELL)]; if (!b) return 0; for (const s of b.solids) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return s.h3 || 10; return 0; }
function updateCam(dt, snap) {
  const pl = CS.player, c = pl.car, f = CS.focus(), tx = f.x * S, tz = f.y * S;
  const spd = c ? Math.abs(c.vf) * S : Math.hypot(pl.vx, pl.vy) * S;
  if (!CS.G.playing) { camS.orbit += dt * 0.12; camS.yaw = -Math.PI / 2 + Math.sin(camS.orbit) * 0.9 + Math.PI; camS.pitch = 0.12; }
  else if (camS.manualT > 0) camS.manualT -= dt;
  else { const head = c ? c.a : pl.a, rate = c ? (c.vf > -20 ? 2.6 * Math.min(1, Math.abs(c.vf) / 80 + 0.25) : 0) : (spd > 0.4 ? 1.3 : 0); camS.yaw += angDiff(camS.yaw, head) * Math.min(1, rate * dt); camS.pitch += ((c ? 0.2 : 0.16) - camS.pitch) * Math.min(1, dt * 1.5); }
  if (snap) camS.yaw = c ? c.a : pl.a;
  CS.cam.yaw = camS.yaw; CS.cam.x = f.x; CS.cam.y = f.y;
  let dist = CS.G.playing ? (c ? 7.8 + spd * 0.05 : 4.5) : 5.2; const th = c ? 1.3 + (c.z || 0) * S : 1.5 + (pl.z || 0) * S;
  const fx2 = Math.cos(camS.yaw), fz = Math.sin(camS.yaw), ch = Math.cos(camS.pitch), sh = Math.sin(camS.pitch);
  for (let k = 1; k <= 12; k++) { const d = dist * k / 12, x = (tx - fx2 * d * ch) / S, y = (tz - fz * d * ch) / S; if (solidH(x, y) > th + d * sh - 0.5) { dist = Math.max(1.6, dist * (k - 1) / 12); break; } }
  camS.dist += (dist - camS.dist) * (snap ? 1 : Math.min(1, dt * (dist < camS.dist ? 12 : 3)));
  const d = camS.dist; camera.position.set(tx - fx2 * d * ch, th + d * sh + 0.3, tz - fz * d * ch);
  if (CS.G.shake) camera.position.add(new THREE.Vector3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5)).multiplyScalar(CS.G.shake * 0.012));
  camera.lookAt(tx + fx2 * 2, th + 0.25, tz + fz * 2);
  const fov = 60 + Math.min(14, spd * 0.35); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
  // sombras siguen al foco (ajustadas a la rejilla para que no tiemblen)
  const sd = sun.userData.dir || new THREE.Vector3(0, 1, 0), step = Q.sd * 2 / Q.sh * 4, gx = Math.round(tx / step) * step, gz = Math.round(tz / step) * step;
  sun.target.position.set(gx, 0, gz); sun.position.set(gx + sd.x * 200, sd.y * 200, gz + sd.z * 200);
}

// ---------- frame
const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere();
R3D.inView = (x, y, m = 0) => { sph.center.set(x * S, 1.5, y * S); sph.radius = m * S + 2; return camera.position.distanceTo(sph.center) < Q.far && frustum.intersectsSphere(sph); };
R3D.snapCam = () => updateCam(0, true);
R3D.setQuality = setQuality; R3D.setSky = setSky;
let fpsT = 0, fpsN = 0, lastNight = null, flash = 0;
const tmpV = new THREE.Vector3();
R3D.frame = dt => {
  const G = CS.G, pl = CS.player, t = G.time;
  if (lastNight !== !!G.night) { lastNight = !!G.night; setSky(); }
  updateCam(dt);
  camera.updateMatrixWorld(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
  if (W.water.map) { W.water.map.offset.x = t * 0.01; W.water.map.offset.y = Math.sin(t * 0.3) * 0.02; }
  // carros
  const seen = new Set(); let copI = 0; copL.forEach(l => l.intensity = 0); headL.intensity = 0;
  const ph = Math.floor(t * 8) % 2;
  for (const c of CS.cars) {
    const v = carVisual(c); seen.add(c); const g = v.g, far = camera.position.distanceTo(tmpV.set(c.x * S, 0, c.y * S));
    g.visible = far < Q.far;
    g.position.set(c.x * S, (c.z || 0) * S, c.y * S); g.rotation.set(0, Math.PI / 2 - c.a, 0);
    const u = v.mat.userData.u; u.uBurn.value = c.dead ? 1 : 0;
    const chase = c.cop && c.driver === "cop" && G.stars > 0 && !c.dead;
    u.uK.value.set(night && c.driver ? 1.3 : 0.0, (c.driver ? (night ? 1.1 : 0.5) : 0) + (c.vf > 5 && c.driver === "player" && CS.input.brake ? 4 : 0), chase ? (ph ? 8 : 0.3) : 0, chase ? (ph ? 0.3 : 8) : 0);
    if (chase && copI < 2 && far < 90) { const l = copL[copI++]; l.position.set(c.x * S, 1.9, c.y * S); l.intensity = (night ? 40 : 12) * (copI === 1 ? (ph ? 1 : 0.1) : (ph ? 0.1 : 1)); }
    if (c === pl.car && night) { headL.position.set(c.x * S + Math.cos(c.a) * 2, 0.9, c.y * S + Math.sin(c.a) * 2); headL.target.position.set(c.x * S + Math.cos(c.a) * 22, 0, c.y * S + Math.sin(c.a) * 22); headL.intensity = 140; }
  }
  for (const [c, v] of carVis) if (!seen.has(c)) { scene.remove(v.g); carVis.delete(c); (carPool[v.name] || (carPool[v.name] = [])).push(v); }
  // personas
  const pseen = new Set();
  for (const p of CS.peds) {
    const v = pedVisual(p); pseen.add(p); const far = camera.position.distanceTo(tmpV.set(p.x * S, 0, p.y * S));
    v.outer.visible = far < 110 && frustum.intersectsSphere(sph.set(tmpV.setY(1), 1.5));
    if (!v.outer.visible) continue;
    let yaw = Math.PI / 2 - p.a; v.outer.position.set(p.x * S, 0.15, p.y * S); v.outer.rotation.y = yaw;
    if (p.state === "down") { v.inner.rotation.x = Math.min(1, p.t * 4) * Math.PI / 2; v.outer.position.y = 0.2 - (1 - (p.alpha ?? 1)) * 0.6; if (v.A.walk) v.A.walk.setEffectiveWeight(0); }
    else animPerson(v, p.state === "idle" ? 0 : p.state === "flee" ? 5 : p.spd * S, far < 60 ? dt : dt, p.state === "flee");
  }
  for (const [p, v] of pedVis) if (!pseen.has(p)) { v.outer.visible = false; pedVis.delete(p); pedPool[v.kind].push(v); }
  // Rico
  const R = rico, inCar = !!pl.car;
  if (inCar && !(pl.boardT > 0 && pl.boardMode === "in")) R.outer.visible = false;
  else {
    R.outer.visible = true; let x = pl.x, y = pl.y;
    if (inCar) { const k = 1 - pl.boardT / 0.42; x = pl.boardFromX + (pl.car.x - pl.boardFromX) * k; y = pl.boardFromY + (pl.car.y - pl.boardFromY) * k; }
    R.outer.position.set(x * S, 0.15 + (pl.z || 0) * S, y * S);
    const want = Math.PI / 2 - pl.a; R.yaw = R.yaw == null ? want : R.yaw + angDiff(R.yaw, want) * Math.min(1, dt * 12); R.outer.rotation.y = R.yaw;
    animPerson(R, G.playing ? Math.hypot(pl.vx, pl.vy) * S : 0, dt, pl.run);
  }
  // marcadores
  let mk = 0; const show = (x, y, r, col, icon, on = true) => { const m = marker(mk++); m.g.visible = on; if (!on) return; m.g.position.set(x * S, 0, y * S); const rr = Math.max(1.6, r * S); m.g.scale.set(rr, 1, rr); m.mat.color.set(col); m.ring.material.color.set(col); m.icon.visible = !!icon; if (icon) { m.icon.material.map = emojiTex(icon); m.icon.position.y = 3.2 + Math.sin(t * 3) * 0.25; m.icon.scale.set(1.6 / rr, 1.6, 1); } };
  if (G.playing) {
    if (!G.mission) for (const m of CS.MISSIONS) show(m.start.x, m.start.y, 34, m.col, m.icon);
    const tg = CS.currentTarget(); const robo0 = G.mission && G.mission.def.id === "robo" && G.mission.step === 0;
    if (tg && !robo0) show(tg.x, tg.y, tg.r, tg.col, G.mission && G.mission.def.id === "carrera" ? "🏁" : "");
    if (robo0) show(G.mission.car.x, G.mission.car.y, 0.1, "#ff4fa3", "💎");
    const vip = CS.peds.find(p => p.vip); if (vip) show(vip.x, vip.y, 14, "#ffd23f", "⭐");
  }
  for (let k = mk; k < markers.length; k++) markers[k].g.visible = false;
  // partículas
  let n = 0; flash *= Math.exp(-dt * 6);
  for (const q of CS.parts) { if (n >= MAXP || q.type === "text") continue; const f = q.life / q.max; let y = 0.6, s = 0.5, r = 1, g = 1, b = 1, a = f;
    if (q.type === "smoke") { const c = new THREE.Color(q.col || "#888"); r = c.r; g = c.g; b = c.b; y = 0.8 + (1 - f) * 2.5; s = q.s * S * (2 - f) * 3; a = f * 0.55; }
    else if (q.type === "fire") { r = 1; g = f > 0.5 ? 0.82 : 0.42; b = 0.1; y = 0.7 + (1 - f) * 1.4; s = q.s * S * 3 * f + 0.3; }
    else if (q.type === "spark") { r = 1; g = 0.85; b = 0.3; s = 0.18; }
    else if (q.type === "skid") { r = g = b = 0.05; y = 0.03; s = 0.45; a = 0.5 * f; }
    else if (q.type === "ring") { if (f > 0.9) flash = 1; r = 1; g = 0.7; b = 0.2; s = q.s * S * 2 * (1 - f) + 1; a = f * 0.7; y = 1; }
    pPos[n * 3] = q.x * S; pPos[n * 3 + 1] = y + (q.z || 0) * S; pPos[n * 3 + 2] = q.y * S; pCol.set([r, g, b, a], n * 4); pSize[n] = s; n++; }
  pGeo.setDrawRange(0, n); pGeo.attributes.position.needsUpdate = pGeo.attributes.color.needsUpdate = pGeo.attributes.size.needsUpdate = true;
  pMat.uniforms.uS.value = renderer.domElement.height / 2 / Math.tan(camera.fov * Math.PI / 360);
  flashL.intensity = flash * 400; if (flash > 0.05) { const f = CS.focus(); flashL.position.set(f.x * S, 3, f.y * S); }
  // dibujar
  renderer.info.reset(); cullChunks();
  if (Q.bloom && composer) composer.render(); else renderer.render(scene, camera);
  overlay();
  fpsN++; { const now = performance.now(); if (!fpsT) fpsT = now; if (now - fpsT > 1000) { R3D.stats.fps = Math.round(fpsN * 10000 / (now - fpsT)) / 10; R3D.stats.ms = Math.round((now - fpsT) / fpsN); fpsN = 0; fpsT = now; } }
  R3D.stats.calls = renderer.info.render.calls; R3D.stats.tris = renderer.info.render.triangles;
};
function overlay() {
  if (fx.width !== Math.round(innerWidth * Q.dpr)) { fx.width = Math.round(innerWidth * Q.dpr); fx.height = Math.round(innerHeight * Q.dpr); }
  const D = Q.dpr, w = fx.width, h = fx.height; fxc.setTransform(1, 0, 0, 1, 0, 0); fxc.clearRect(0, 0, w, h); if (!CS.G.playing) return;
  fxc.setTransform(D, 0, 0, D, 0, 0); const W2 = w / D, H2 = h / D;
  const proj = (x, y, hh) => { const v = new THREE.Vector3(x * S, hh, y * S).project(camera); return { x: (v.x + 1) / 2 * W2, y: (1 - v.y) / 2 * H2, behind: v.z > 1 }; };
  for (const q of CS.parts) if (q.type === "text") { const p = proj(q.x, q.y, 2.2 + (1 - q.life / q.max) * 1.5); if (p.behind) continue; fxc.globalAlpha = Math.min(1, q.life / q.max * 2); fxc.font = "900 22px sans-serif"; fxc.textAlign = "center"; fxc.lineWidth = 4; fxc.strokeStyle = "#000"; fxc.fillStyle = q.col; fxc.strokeText(q.txt, p.x, p.y); fxc.fillText(q.txt, p.x, p.y); fxc.globalAlpha = 1; }
  const tg = CS.currentTarget(); if (!tg) return; const p = proj(tg.x, tg.y, 2), f = CS.focus();
  if (!p.behind && p.x > 30 && p.x < W2 - 30 && p.y > 30 && p.y < H2 - 30) return;
  let a = Math.atan2(p.y - H2 / 2, p.x - W2 / 2); if (p.behind) a += Math.PI;
  const m = 60, k = Math.min((W2 / 2 - m) / Math.max(1e-6, Math.abs(Math.cos(a))), (H2 / 2 - m) / Math.max(1e-6, Math.abs(Math.sin(a))));
  const ax = W2 / 2 + Math.cos(a) * k, ay = H2 / 2 + Math.sin(a) * k;
  fxc.save(); fxc.translate(ax, ay); fxc.rotate(a); fxc.fillStyle = tg.col; fxc.strokeStyle = "#000"; fxc.lineWidth = 2; fxc.beginPath(); fxc.moveTo(18, 0); fxc.lineTo(-10, -13); fxc.lineTo(-4, 0); fxc.lineTo(-10, 13); fxc.closePath(); fxc.fill(); fxc.stroke(); fxc.restore();
  fxc.font = "bold 12px sans-serif"; fxc.textAlign = "center"; fxc.fillStyle = "#fff"; fxc.strokeStyle = "#000"; fxc.lineWidth = 3; const txt = Math.round(Math.hypot(tg.x - f.x, tg.y - f.y) * S) + " m";
  fxc.strokeText(txt, ax - Math.cos(a) * 28, ay - Math.sin(a) * 28); fxc.fillText(txt, ax - Math.cos(a) * 28, ay - Math.sin(a) * 28);
}

// ---------- arranque
(async () => {
  try {
    const carNames = [...new Set(Object.values(CAR_MODELS).flat())];
    const [, ricoTex, copTex, police, hospital, garage, lobby, floor, crown, lamp, tl, umb, lounger, tower, bench, plant, ricoGl, dogGl, hikerGl, cycGl, marshalGl, ...cars] = await Promise.all([
      loadWorldTex(), tex("rico-color.webp", false), tex("cop-color.webp", false),
      glb("police-station-lod1"), glb("hospital-building-lod1"), glb("parking-garage-lod1"), glb("glass-tower-lobby-floor-lod1"), glb("glass-tower-office-floor-lod1"), glb("glass-tower-crown-lod1"),
      glb("city-street-lamp-lod2"), glb("traffic-light-lod2"), glb("beach-umbrella-lod1"), glb("sun-lounger-lod2"), glb("lifeguard-tower-lod2"), glb("park-bench-lod2"), glb("bird-of-paradise-plant-lod2"),
      glb("casual-walker-lod1"), glb("dog-walker-lod2"), glb("hiker-lod2"), glb("cyclist-lod2"), glb("race-marshal-lod1"),
      ...carNames.map(n => glb(n + "-lod2"))]);
    ricoTex.flipY = false; copTex.flipY = false;
    carNames.forEach((n, k) => carTpl[n] = mergeCar(cars[k]));
    buildCity({ police, hospital, garage, lobby, floor, crown });
    buildPalms(); buildBeach({ umb, lounger, tower });
    lamp.scene.traverse(o => { if (o.isMesh && /led/.test(o.material.name)) { o.material.emissive.set(0xfff0c8); lampMats.push(o.material); } });
    instance(lamp, lampList, { dist: 230 }); instance(tl, tlList, { dist: 170 }); instance(bench, benchList, { dist: 120, cast: false }); instance(plant, plantList, { cast: false, dist: 110 });
    const pg = new THREE.PlaneGeometry(11, 11); pg.rotateX(-Math.PI / 2); lampPools = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb060, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), lampList.length);
    lampList.forEach((l, k) => lampPools.setMatrixAt(k, new THREE.Matrix4().makeTranslation(l.x - Math.cos(l.ry) * 0, 0.05, l.z))); lampPools.computeBoundingSphere(); lampPools.visible = false; scene.add(lampPools);
    pplTpl["dog-walker"] = prepPerson(dogGl); pplTpl.hiker = prepPerson(hikerGl); pplTpl.cyclist = prepPerson(cycGl); pplTpl.cop = prepPerson(marshalGl, copTex);
    const casual2 = await gltfL.loadAsync(M + "casual-walker-lod2.glb"); pplTpl.casual = prepPerson(casual2);
    const rt = prepPerson(ricoGl, ricoTex); ricoAccessories(rt.scene); rico = makePerson(rt); rico.outer.scale.setScalar(1.04);
    await setSky(); lastNight = !!CS.G.night;
    R3D.rico = rico; R3D.renderer = renderer; R3D.scene = scene; R3D.camera = camera; R3D.camS = camS; R3D.ready = true;
    updateCam(0, true); renderer.compile(scene, camera);
    const b = document.getElementById("playBtn"); if (b) b.textContent = CS.t("play");
    window.dispatchEvent(new Event("r3dready"));
  } catch (e) { console.error("R3D", e); R3D.error = String(e && e.stack || e); }
})();

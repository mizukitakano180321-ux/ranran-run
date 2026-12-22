// 松山城 脱出ラン：松山城の 本丸から 道後温泉本館まで 3Dの 町を 走って にげる。うしろから 武将が ずっと 追いかけてくる。
// 道は とちゅうで 何回か 二つに わかれる（Q / E か 画面の ボタンで えらぶ）。どの 分かれ道にも 矢印が 出る。
// 走りかたは かけっこと 同じ（左右の 足を こうごに ふむ）。いずれ カメラで 足を 読むので、カメラの 枠を 用意してある
// （さいしょは 準備画面に ふつうの 大きさ → 走りだすと 左下に 小さく）。カメラの 一歩は chaseCamStep('L' | 'R') を 呼ぶ。
// 地図の 向き：x が 東、z が 南（北が マイナス）。だいたい 実際の 2.5分の1。高さは 少し 大げさ。
import * as THREE from './three.module.min.js';
import { makeHi, GRAD } from './chars.js';
import { camAttach, camDetach, camPose } from './camera.js';

const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rnd = mulberry32(4129);
const R = (a, b) => a + (b - a) * rnd();
const pick = a => a[Math.floor(rnd() * a.length)];
const fmtT = t => t < 60 ? t.toFixed(1) + '秒' : Math.floor(t / 60) + '分' + (t % 60).toFixed(1).padStart(4, '0') + '秒';

const K = 1;             // かけっこの 速さ → 町を 走る 速さ（m/秒）
const BASE_M = { pow: 1, loss: .027, slow: .022, slowAt: 140, cap: .6, per: .03, keep: 900 };
const CATCH = 1.3;       // これより 近づかれたら つかまる
const START_GAP = 22;    // さいしょの 武将との きょり

// ---------------------------------------------------------------- 地面の 高さ（勝山＝松山城の 山、道後公園の 丘、道後の うしろの 山）
const HCX = 5, HCZ = -5, PKX = 750, PKZ = -100;
function hRaw(x, z) {
  const r = Math.hypot(x - HCX, z - HCZ);
  let h = r < 29 ? 40 : 34 * Math.exp(-(((r - 29) / 62) ** 2));
  h += 3 * Math.exp(-(((x - 40) ** 2) / 900 + ((z - 70) ** 2) / 2500)) * (r > 29 ? 1 : 0); // 二の丸の ふくらみ
  const pr = Math.hypot(x - PKX, z - PKZ);
  h += 7 * Math.exp(-(pr * pr) / 700);
  if (pr > 49 && pr < 59) h -= 2.4 * Math.sin(Math.PI * (pr - 49) / 10); // お堀
  h += (75 * sstep(880, 1010, x - (z + 300) * .3) * (1 - sstep(1035, 1078, x)) + 60 * sstep(-430, -520, z) * sstep(500, 700, x)) * sstep(-558, -535, z);
  return h;
}
const GX0 = -300, GZ0 = -560, GS = 6, NX = 230, NZ = 150, GW = NX + 1;
const HG = new Float32Array(GW * (NZ + 1));
for (let iz = 0; iz <= NZ; iz++) for (let ix = 0; ix <= NX; ix++) HG[iz * GW + ix] = hRaw(GX0 + ix * GS, GZ0 + iz * GS);
// 三角形の 面と ぴったり 同じ 高さ
function gy(x, z) {
  let fx = (x - GX0) / GS, fz = (z - GZ0) / GS; const ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0 || iz < 0 || ix >= NX || iz >= NZ) return 0;
  fx -= ix; fz -= iz;
  const a = HG[iz * GW + ix], d = HG[iz * GW + ix + 1], b = HG[(iz + 1) * GW + ix], c = HG[(iz + 1) * GW + ix + 1];
  return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}
const roadY = (x, z) => Math.max(gy(x, z), .15) + .07;

// ---------------------------------------------------------------- 道（ノードと えだ）。分かれ道では 左右に 二つ
const NODES = { T: [-12, -20], S: [-4, 6], F1: [30, 26], K: [20, 140], F2: [75, 6], RW: [165, -14], J1: [160, 110], KM: [430, 10], NM: [668, -70], DS: [750, -222], G: [772, -288] };
const NODE_NAME = { F1: '本丸の 出口（戸無門）', F2: '長者ヶ平', RW: 'ロープウェイ駅前', NM: '南町', DS: '道後温泉駅前' };
const EDGES = [
  { id: 'pre', a: 'T', b: 'S', name: '天守前', pts: [[-12, -20], [-8, -7], [-4, 6]], w: 5, k: 'gravel' },
  { id: 'e0', a: 'S', b: 'F1', name: '本丸広場', pts: [[-4, 6], [8, 14], [20, 20], [30, 26]], w: 5, k: 'gravel' },
  { id: 'e1a', a: 'F1', b: 'K', name: '県庁裏登城道', pts: [[30, 26], [31, 50], [21, 72], [27, 96], [16, 118], [20, 140]], w: 3.6, k: 'path', spd: 1.05, hint: '遠そう・ゆるい下り' },
  { id: 'e1a2', a: 'K', b: 'J1', name: '一番町の 電車通り', pts: [[20, 140], [70, 136], [120, 124], [160, 110]], w: 10, k: 'road', tram: 1 },
  { id: 'e1b', a: 'F1', b: 'F2', name: '長者ヶ平への 坂', pts: [[30, 26], [45, 23], [60, 11], [75, 6]], w: 4, k: 'path', hint: '近そう・山の中' },
  { id: 'e2a', a: 'F2', b: 'RW', name: '東雲口の 石段', pts: [[75, 6], [95, 2], [115, -4], [140, -10], [165, -14]], w: 3.4, k: 'stairs', spd: .82, hint: '近そう・急な石段' },
  { id: 'e2b', a: 'F2', b: 'RW', name: 'ロープウェイ沿いの 坂道', pts: [[75, 6], [90, -16], [108, -36], [128, -44], [148, -36], [165, -14]], w: 4, k: 'path', spd: 1.08, hint: '遠そう・ゆるい坂' },
  { id: 'e3a', a: 'RW', b: 'J1', name: 'ロープウェイ街', pts: [[165, -14], [168, 25], [166, 70], [160, 110]], w: 8, k: 'street', spd: .95, crowd: 1, hint: '遠そう・にぎやか' },
  { id: 'e3b', a: 'RW', b: 'KM', name: '勝山町の 裏道', pts: [[165, -14], [200, -30], [250, -36], [310, -30], [370, -14], [430, 10]], w: 5.5, k: 'lane', hint: '近そう・せまい道' },
  { id: 'e4', a: 'J1', b: 'KM', name: '大街道の 電車通り', pts: [[160, 110], [230, 112], [290, 100], [340, 70], [390, 35], [430, 10]], w: 10, k: 'road', tram: 1 },
  { id: 'e5', a: 'KM', b: 'NM', name: '上一万 → 南町', pts: [[430, 10], [520, -10], [610, -40], [668, -70]], w: 10, k: 'road', tram: 1 },
  { id: 'e6a', a: 'NM', b: 'DS', name: '道後公園前の 電車通り', pts: [[668, -70], [684, -130], [712, -190], [750, -222]], w: 10, k: 'road', tram: 1, hint: '遠そう？・まっすぐ' },
  { id: 'e6b', a: 'NM', b: 'DS', name: '道後公園（湯築城跡）', pts: [[668, -70], [688, -78], [712, -88], [740, -98], [752, -122], [758, -150], [762, -174], [758, -200], [750, -222]], w: 4, k: 'park', spd: .92, hint: '近そう・坂あり' },
  { id: 'e7a', a: 'DS', b: 'G', name: '道後ハイカラ通り', pts: [[750, -222], [742, -245], [748, -268], [762, -280], [772, -288]], w: 6, k: 'arcade', spd: .93, crowd: 1, hint: '近そう・人が多い' },
  { id: 'e7b', a: 'DS', b: 'G', name: '放生園・からくり時計', pts: [[750, -222], [772, -226], [792, -246], [792, -272], [772, -288]], w: 6, k: 'stone', spd: 1.05, hint: '遠そう・すいてる' },
];
const EBY = {}; EDGES.forEach(e => EBY[e.id] = e);
// ご当地アイテム（とると 少しの あいだ 速くなる。遠回りの 道に 多め）
const ITEMS = [
  { e: 'e1a', f: .55, icon: '🍵', name: 'お茶', t: 6 },
  { e: 'e3a', f: .45, icon: '🍊', name: 'みかんジュース', t: 8 },
  { e: 'e4', f: .4, icon: '🍡', name: '坊っちゃん団子', t: 8 },
  { e: 'e6a', f: .5, icon: '🍊', name: 'みかんジュース', t: 7 },
  { e: 'e7b', f: .35, icon: '♨️', name: '足湯で ひとやすみ', t: 5 },
];

function prepEdge(e) {
  const cur = new THREE.CatmullRomCurve3(e.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal', .5);
  const n = Math.max(4, Math.ceil(cur.getLength() / 1.5)), sp = cur.getSpacedPoints(n);
  e.n = n; e.x = new Float32Array(n + 1); e.z = new Float32Array(n + 1); e.c = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) { e.x[i] = sp[i].x; e.z[i] = sp[i].z; if (i) e.c[i] = e.c[i - 1] + Math.hypot(e.x[i] - e.x[i - 1], e.z[i] - e.z[i - 1]); }
  e.len = e.c[n]; e.spd = e.spd || 1;
}
EDGES.forEach(prepEdge);
const P0 = { x: 0, z: 0, tx: 0, tz: 1 };
function onEdge(e, u, o = P0) {
  u = clamp(u, 0, e.len); let lo = 0, hi = e.n;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (e.c[m] <= u) lo = m; else hi = m; }
  const t = (u - e.c[lo]) / Math.max(1e-6, e.c[hi] - e.c[lo]), dx = e.x[hi] - e.x[lo], dz = e.z[hi] - e.z[lo], l = Math.hypot(dx, dz) || 1;
  o.x = lerp(e.x[lo], e.x[hi], t); o.z = lerp(e.z[lo], e.z[hi], t); o.tx = dx / l; o.tz = dz / l; return o;
}
const OUT = {}, IN = {};
for (const e of EDGES) { (OUT[e.a] = OUT[e.a] || []).push(e); (IN[e.b] = IN[e.b] || []).push(e); }
// ゴールまでの いちばん 短い きょり
const DIST = { G: 0 };
for (let k = 0; k < 12; k++) for (const e of EDGES) if (DIST[e.b] != null) DIST[e.a] = Math.min(DIST[e.a] ?? 1e9, DIST[e.b] + e.len);
// 分かれ道：来た 向きから 見て 左・右を きめる
const FORK = {};
for (const [n, outs] of Object.entries(OUT)) {
  if (outs.length < 2) continue;
  const ie = IN[n][0], a = onEdge(ie, ie.len - .5, { ...P0 }), fx = a.tx, fz = a.tz;
  const side = e => { const p = onEdge(e, 10, { ...P0 }), dx = p.x - NODES[n][0], dz = p.z - NODES[n][1]; return -fz * dx + fx * dz; }; // ＋なら 右
  const o = [...outs].sort((p, q) => side(p) - side(q));
  FORK[n] = { n, outs: o, sel: 0, fx, fz };
}

// ---------------------------------------------------------------- 絵の 道具
const TC = new Map();
const toon = (c, o) => { const k = String(c) + (o ? JSON.stringify(o) : ''); let m = TC.get(k); if (!m) TC.set(k, m = new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD, ...(o || {}) })); return m; };
// 動かない メッシュを 材質ごとに 1つに まとめる（描く 回数を へらす）
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  const walk = o => { if (o.userData.dyn) return; for (const c of o.children) walk(c);
    if (o.isMesh && !o.isInstancedMesh && o.material && !Array.isArray(o.material) && o.geometry.attributes.position.count < 30000 && !o.userData.keep) { const k = o.material.uuid + (o.castShadow ? 's' : ''); (groups.get(k) || groups.set(k, []).get(k)).push(o); } };
  walk(root);
  let merged = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = list.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(o.matrixWorld); return g; });
    const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let k = 0; for (const g of parts) { pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2); k += g.attributes.position.count; g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m);
    for (const o of list) o.parent.remove(o); merged += list.length;
  }
  return merged;
}
function cvs(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
function ctex(c, rep = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
function noiseFill(g, w, h, n, cols, s = [1, 3]) { for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); const r = R(s[0], s[1]); g.fillRect(R(0, w), R(0, h), r, r); } }
const FONT = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif';
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// 四角すい台（屋根・石垣の 台）
function frustumGeo(wb, db, wt, dt, h, top = true) {
  const B = [[-wb / 2, 0, -db / 2], [wb / 2, 0, -db / 2], [wb / 2, 0, db / 2], [-wb / 2, 0, db / 2]], T = [[-wt / 2, h, -dt / 2], [wt / 2, h, -dt / 2], [wt / 2, h, dt / 2], [-wt / 2, h, dt / 2]];
  const p = [], uv = [], quad = (a, b, c, d) => { p.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0); };
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(B[i], T[i], T[j], B[j]); }
  if (top) quad(T[0], T[3], T[2], T[1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
// 三角の 屋根（棟が z 向き）
function prismGeo() { const s = new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); }
const PRISM = prismGeo(), BOX = new THREE.BoxGeometry(1, 1, 1), BOXB = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
function mesh(g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, sh = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.y = ry; o.castShadow = sh; o.receiveShadow = true; return o; }
// 文字の 看板（キャンバス）
function signTex(lines, o = {}) {
  const W = o.w || 512, H = o.h || 160;
  return ctex(cvs(W, H, (g) => {
    g.fillStyle = o.bg || '#fffaf1'; rrect(g, 4, 4, W - 8, H - 8, o.r ?? 22); g.fill();
    if (o.border !== false) { g.lineWidth = 8; g.strokeStyle = o.bd || '#1b2847'; g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.fillStyle = l.c || o.fg || '#1b2847'; g.font = `${l.b ? 900 : 800} ${l.s || 56}px ${FONT}`; g.fillText(l.t, W / 2 + (l.dx || 0), l.y ?? H / 2); });
  }), false);
}
function label(text, sub, col = '#1b2847') {
  const t = signTex(sub ? [{ t: text, s: 58, y: 64, b: 1 }, { t: sub, s: 32, y: 122, c: '#6a7488' }] : [{ t: text, s: 64, b: 1 }], { w: 512, h: sub ? 160 : 120, bd: col });
  const m = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }), s = new THREE.Sprite(m);
  s.renderOrder = 10; s.userData.ar = sub ? 512 / 160 : 512 / 120; return s;
}

// ---------------------------------------------------------------- 場面づくり（いちどだけ）
let W3 = null;
function build() {
  rnd = mulberry32(4129);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9fd0f0');
  scene.fog = new THREE.Fog('#cfe6f3', 420, 2300);
  const hemi = new THREE.HemisphereLight('#dceeff', '#8c9a70', 1.45); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d2', 2.7); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 400 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .4;
  scene.add(sun, sun.target);
  const SUN = new THREE.Vector3(-.5, .75, .45).normalize();
  // 空（上は こい青 → 地平線は うすい）
  { const g = new THREE.SphereGeometry(3000, 24, 12), c = [], p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 3000, a = new THREE.Color('#cfe6f3').lerp(new THREE.Color('#4f9be0'), clamp(y * 2.2, 0, 1)); c.push(a.r, a.g, a.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))); }
  // 雲
  const clouds = new THREE.Group(); scene.add(clouds);
  { const cm = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#c8d8e8', emissiveIntensity: .55, fog: false });
    for (let i = 0; i < 16; i++) { const gr = new THREE.Group(), cx = R(-600, 1500), cz = R(-1300, 700); for (let j = 0; j < 5; j++) gr.add(mesh(new THREE.SphereGeometry(1, 10, 7), cm, R(-40, 40), R(-6, 8), R(-20, 20), R(22, 46), R(12, 20), R(18, 30), 0, false)); gr.position.set(cx, R(240, 330), cz); clouds.add(gr); } clouds.userData.dyn = false; mergeStatic(clouds); clouds.userData.dyn = true; }

  // 地面
  const ROADS = []; // 道の 点（建物や 木を よけるため）
  for (const e of EDGES) for (let i = 0; i <= e.n; i += 2) ROADS.push([e.x[i], e.z[i], e.w / 2, e, i]);
  const RH = new Map(), rk = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12);
  for (const r of ROADS) { const k = rk(r[0], r[1]); (RH.get(k) || RH.set(k, []).get(k)).push(r); }
  const nearRoad = (x, z, pad) => { const i0 = Math.floor(x / 12), j0 = Math.floor(z / 12), n = Math.ceil((pad + 6) / 12); for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) for (const r of RH.get(i + ',' + j) || []) if (Math.hypot(x - r[0], z - r[1]) < r[2] + pad) return r; return null; };
  {
    const pos = [], col = [], idx = [], c = new THREE.Color();
    for (let iz = 0; iz <= NZ; iz++) for (let ix = 0; ix <= NX; ix++) {
      const x = GX0 + ix * GS, z = GZ0 + iz * GS, h = HG[iz * GW + ix]; pos.push(x, h, z);
      const r = Math.hypot(x - HCX, z - HCZ), pr = Math.hypot(x - PKX, z - PKZ), n = (Math.sin(x * .13) * Math.cos(z * .11) + Math.sin(x * .031 + z * .027)) * .5;
      if (r < 30) c.set('#dccfae');
      else if (r < 185 && h > .6) c.set('#4f8a41').offsetHSL(n * .02, 0, n * .04);
      else if (pr < 49) c.set('#7fb55b').offsetHSL(0, 0, n * .03);
      else if (pr < 60) c.set('#6f7a5c');
      else if (h > 1.5) c.set('#5d8f4c').offsetHSL(n * .02, 0, n * .05);
      else if (x < -60 || z > 220 || x > 900) c.set('#8fb36a').offsetHSL(0, 0, n * .05);
      else c.set('#cbc5b8').offsetHSL(0, 0, n * .03);
      col.push(c.r, c.g, c.b);
    }
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { const a = iz * GW + ix, b = a + GW, cc = b + 1, d = a + 1; idx.push(a, b, d, b, cc, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, toon('#ffffff', { vertexColors: true })); m.receiveShadow = true; scene.add(m);
    // 外側の 田畑と 遠くの 山
    const far = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), toon('#93b56e')); far.position.y = -.6; scene.add(far);
    const mm = toon('#6f9a7c');
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + R(-.05, .05), d = R(1500, 2300), h = R(160, 380); const cone = mesh(new THREE.ConeGeometry(R(260, 480), h, 7), mm, 390 + Math.cos(a) * d, h / 2 - 10, -100 + Math.sin(a) * d * .8, 1, 1, 1, R(0, 3), false); cone.receiveShadow = false; scene.add(cone); }
    // お堀の 水（道後公園）
    const water = new THREE.Mesh(new THREE.RingGeometry(48.5, 59.5, 64).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: '#4f9fc4', gradientMap: GRAD, transparent: true, opacity: .9 }));
    water.position.set(PKX, -.35, PKZ); scene.add(water);
    // 石手川っぽい 川（南の はし）
    const riv = new THREE.Mesh(new THREE.PlaneGeometry(1400, 26).rotateX(-Math.PI / 2), toon('#5aa7cf')); riv.position.set(420, .05, 300); riv.rotation.y = .12; scene.add(riv);
  }

  // ---- 道
  const roadTex = {
    road: e => cvs(128, 256, (g, w, h) => { g.fillStyle = '#6c6f76'; g.fillRect(0, 0, w, h); noiseFill(g, w, h, 900, ['#62656c', '#777a81', '#5d6067']); g.fillStyle = '#f4f4f0'; g.fillRect(4, 0, 4, h); g.fillRect(w - 8, 0, 4, h);
      if (e.tram) { g.fillStyle = '#8c8578'; g.fillRect(w * .22, 0, w * .56, h); noiseFill(g, w, h, 200, ['#958e80', '#7f786b']); g.fillStyle = '#4a4440'; for (const u of [.29, .39, .61, .71]) g.fillRect(w * u - 2, 0, 4, h); g.fillStyle = '#d9d4ca'; for (const u of [.29, .39, .61, .71]) g.fillRect(w * u - 1, 0, 1.5, h); }
      else { g.fillStyle = '#f4f4f0'; g.fillRect(w / 2 - 2, 0, 4, h * .5); } }),
    street: () => cvs(128, 128, (g, w, h) => { g.fillStyle = '#d9c7a6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9a581'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); } for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 24 + (j % 2) * 12, j * 16); g.lineTo(i * 24 + (j % 2) * 12, j * 16 + 16); g.stroke(); } g.fillStyle = '#a88f6a'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h); }),
    lane: () => cvs(128, 128, (g, w, h) => { g.fillStyle = '#8a8c90'; g.fillRect(0, 0, w, h); noiseFill(g, w, h, 500, ['#808286', '#95979b']); g.fillStyle = '#eceae2'; g.fillRect(6, 0, 3, h); g.fillRect(w - 9, 0, 3, h); }),
    path: () => cvs(128, 128, (g, w, h) => { g.fillStyle = '#c9b38a'; g.fillRect(0, 0, w, h); noiseFill(g, w, h, 700, ['#bba57c', '#d6c29b', '#ad9670'], [1, 4]); g.fillStyle = '#8f7a58'; g.fillRect(0, 0, 7, h); g.fillRect(w - 7, 0, 7, h); }),
    gravel: () => cvs(128, 128, (g, w, h) => { g.fillStyle = '#e2d7bd'; g.fillRect(0, 0, w, h); noiseFill(g, w, h, 900, ['#d3c7aa', '#efe6cf', '#c9bc9c'], [1, 3]); }),
    park: () => cvs(128, 128, (g, w, h) => { g.fillStyle = '#d8c9a4'; g.fillRect(0, 0, w, h); noiseFill(g, w, h, 600, ['#cbbb93', '#e4d6b2'], [1, 3]); g.fillStyle = '#7d6a4a'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h); }),
    stairs: () => cvs(128, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c6c0b3'); gr.addColorStop(.8, '#a9a295'); gr.addColorStop(1, '#5e584f'); g.fillStyle = gr; g.fillRect(0, 0, w, h); noiseFill(g, w, h, 200, ['#b3ad9f', '#d2ccbf']); g.fillStyle = '#6b6356'; g.fillRect(0, 0, 9, h); g.fillRect(w - 9, 0, 9, h); }),
    arcade: () => cvs(128, 128, (g, w, h) => { g.fillStyle = '#c98f6a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e6c9a2'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if ((i + j) % 2) g.fillRect(i * 32, j * 32, 32, 32); g.strokeStyle = 'rgba(80,50,30,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(0, i * 32, w, 0); g.strokeRect(i * 32, 0, 0, h); } }),
    stone: () => cvs(128, 128, (g, w, h) => { g.fillStyle = '#cfc8bb'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a69e90'; g.lineWidth = 3; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) g.strokeRect(i * 44 + (j % 2) * 20 - 10, j * 32, 44, 32); noiseFill(g, w, h, 200, ['#c2bbad', '#ddd6c9']); }),
  };
  const TILE = { road: 8, street: 4, lane: 4, path: 3, gravel: 3, park: 3, stairs: .9, arcade: 4, stone: 4 };
  const SIDEWALK = new THREE.MeshToonMaterial({ map: ctex(cvs(64, 64, (g, w, h) => { g.fillStyle = '#c9c2b4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ada594'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(0, i * 16, w, 0); g.strokeRect(i * 16, 0, 0, h); } })), gradientMap: GRAD, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  function ribbon(e, w, lift, mat, tile) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= e.n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(e.n, i + 1), dx = e.x[i1] - e.x[i0], dz = e.z[i1] - e.z[i0], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      const cy = Math.max(gy(e.x[i], e.z[i]), .15);
      for (const s of [1, 0, -1]) { const x = e.x[i] + nx * w / 2 * s, z = e.z[i] + nz * w / 2 * s; pos.push(x, (s ? Math.max(gy(x, z), cy - .4, .15) : cy) + lift, z); uv.push((1 - s) / 2, e.c[i] / tile); }
      if (i) { const a = (i - 1) * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
  }
  for (const e of EDGES) {
    const t = ctex(roadTex[e.k](e)); const mat = new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    ribbon(e, e.w, .07, mat, TILE[e.k]);
    if (e.k === 'road' || e.k === 'street') ribbon(e, e.w + 6, .05, SIDEWALK, 4);
    if (e.k === 'stairs') { // 石段の 手すりの 石
      for (let i = 0; i <= e.n; i += 3) { const p = onEdge(e, e.c[i], { ...P0 }); for (const s of [-1, 1]) scene.add(mesh(BOXB, toon('#8f877a'), p.x - p.tz * (e.w / 2 + .3) * s, gy(p.x, p.z) - .2, p.z + p.tx * (e.w / 2 + .3) * s, .35, .7, 1.6, Math.atan2(p.tx, p.tz), false)); }
    }
  }
  // お堀の 橋
  { const wood = toon('#a0522d'), deck = toon('#8a6a4a');
    for (const e of [EBY.e6b]) { let inB = false, s0 = 0;
      for (let i = 0; i <= e.n; i++) { const wet = gy(e.x[i], e.z[i]) < -.3; if (wet && !inB) { inB = true; s0 = Math.max(0, e.c[i] - 3); } if ((!wet || i === e.n) && inB) { inB = false; const s1 = Math.min(e.len, e.c[i] + 3), a = onEdge(e, s0, { ...P0 }), b = onEdge(e, s1, { ...P0 }), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, L = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z);
        scene.add(mesh(BOXB, deck, mx, -.2, mz, e.w + .6, .44, L, ry));
        for (const s of [-1, 1]) { const ox = Math.cos(ry) * (e.w / 2 + .2) * s, oz = -Math.sin(ry) * (e.w / 2 + .2) * s; scene.add(mesh(BOXB, wood, mx + ox, .2, mz + oz, .18, .95, L, ry)); scene.add(mesh(BOXB, wood, mx + ox, 1.05, mz + oz, .26, .14, L + .4, ry)); } } } } }

  // ---- 地面の 矢印（すべての 道に、進む 向きの ＞ を ならべる）
  const CHEV = (() => { const s = new THREE.Shape([[-1.2, -.25], [0, .85], [1.2, -.25], [1.2, -.8], [0, .3], [-1.2, -.8]].map(p => new THREE.Vector2(p[0], p[1]))); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); })();
  const chevMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .92, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  { const list = [];
    for (const e of EDGES) for (let u = 6; u < e.len - 5; u += 8) { const p = onEdge(e, u, { ...P0 }), q = onEdge(e, u + 1.2, { ...P0 }), y = roadY(p.x, p.z) + .05, y2 = roadY(q.x, q.z) + .05; list.push([p.x, y, p.z, Math.atan2(p.tx, p.tz), -Math.atan2(y2 - y, 1.2), Math.min(1.1, e.w / 6.5)]); }
    const im = new THREE.InstancedMesh(CHEV, chevMat, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
    list.forEach((c, i) => { eu.set(c[4], c[3], 0); q.setFromEuler(eu); m4.compose(new THREE.Vector3(c[0], c[1], c[2]), q, new THREE.Vector3(c[5], 1, c[5])); im.setMatrixAt(i, m4); });
    im.renderOrder = 2; scene.add(im); }

  // ---- 分かれ道の 看板と 大きな 矢印
  const ARROW = (() => { const s = new THREE.Shape([[-.42, -1.1], [.42, -1.1], [.42, .05], [1.05, .05], [0, 1.3], [-1.05, .05], [-.42, .05]].map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: .38, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2 }); g.translate(0, 0, -.19); g.rotateX(Math.PI / 2); return g; })();
  const arrowOL = new THREE.MeshBasicMaterial({ color: '#1b2847', side: THREE.BackSide });
  for (const f of Object.values(FORK)) {
    const [nx, nz] = NODES[f.n]; f.arrows = [];
    f.outs.forEach((e, i) => {
      const p = onEdge(e, Math.min(11, e.len * .4), { ...P0 }), gr = new THREE.Group();
      const m = new THREE.Mesh(ARROW, new THREE.MeshToonMaterial({ color: '#ff8a1e', gradientMap: GRAD, emissive: '#ff6a00', emissiveIntensity: .35, transparent: true })), ol = new THREE.Mesh(ARROW, arrowOL); ol.scale.setScalar(1.09);
      gr.add(m, ol); gr.userData.dyn = true; gr.position.set(p.x, roadY(p.x, p.z) + 3, p.z); gr.rotation.y = Math.atan2(p.tx, p.tz); scene.add(gr);
      f.arrows.push({ g: gr, m, y0: gr.position.y });
    });
    // 看板：分かれ目の 少し 先、道と 道の あいだ
    const a0 = onEdge(f.outs[0], 9, { ...P0 }), a1 = onEdge(f.outs[1], 9, { ...P0 });
    let bx = (a0.x + a1.x) / 2 - nx, bz = (a0.z + a1.z) / 2 - nz; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
    let sx = nx + bx * 6, sz = nz + bz * 6; for (let k = 0; k < 30 && nearRoad(sx, sz, .9); k++) { sx += bx * 1; sz += bz * 1; }
    const post = new THREE.Group(), wood = toon('#8a5a32'); post.position.set(sx, gy(sx, sz), sz); post.rotation.y = Math.atan2(-f.fx, -f.fz);
    post.add(mesh(BOXB, wood, 0, 0, 0, .22, 4.2, .22));
    f.outs.forEach((e, i) => { const side = i ? '右' : '左', ar = i ? '▶' : '◀';
      const t = signTex([{ t: `${ar} ${e.name}`, s: 46, y: 58, b: 1 }, { t: e.hint || '', s: 36, y: 118, c: /近/.test(e.hint) ? '#c2410c' : '#2a5bbf' }], { w: 640, h: 170, bg: '#fff3dc', bd: '#6b3e1f' });
      const b = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.12), new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD, side: THREE.DoubleSide })); b.position.set((i ? 1 : -1) * 1.4, 3.55 - i * 1.28, .14); b.castShadow = true; post.add(b); });
    scene.add(post);
  }

  // ---- 建物（窓は シェーダーで 描く）
  function facadeMat(kind) {
    const m = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: GRAD });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFac;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 isc = vec3(1.0);
        #ifdef USE_INSTANCING
        isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
        vFac = vec3(abs(normal.x) > .5 ? position.z * isc.z : position.x * isc.x, position.y * isc.y, abs(normal.y) < .5 ? 1.0 : 0.0);`);
      const win = kind === 'city' ? `float cx = fract(vFac.x / 2.6), cy = fract((fl - 1.0) / 3.3);
          float w = step(.18, cx) * step(cx, .82) * step(.28, cy) * step(cy, .86) * step(3.8, fl);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .52, .66) + .12 * cy, w * .9);
          float sh = step(fl, 3.2) * step(1.2, fl) * step(.12, fract(vFac.x / 6.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .32, .34), sh * .55);`
        : kind === 'house' ? `float cx = fract(vFac.x / 3.4), cy = fract((fl - 1.0) / 2.9);
          float w = step(.3, cx) * step(cx, .7) * step(.35, cy) * step(cy, .8) * step(1.6, fl);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .42, .5), w * .85);`
        : `float cx = fract(vFac.x / 1.1), cy = fract((fl - 1.0) / 3.0);
          float band = step(.82, cy);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .21, .13), band * .9);
          float lat = step(1.6, fl) * step(.35, cy) * step(cy, .75) * (1.0 - step(.08, cx) * step(cx, .92));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .26, .16), lat * .8);`;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFac;').replace('#include <color_fragment>', `#include <color_fragment>
        if (vFac.z > .5) { float fl = vFac.y; ${win} }`);
    };
    return m;
  }
  const BL = { city: [], house: [], wood: [] }, ROOF = [], BH = new Map(), bk = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20);
  const NOGO = [[-16, -30, 45], [PKX, PKZ, 66], [790, -306, 26], [726, -220, 16], [712, -226, 15], [784, -226, 8], [178, -48, 12], [62, -8, 9], [160, 122, 9]];
  function canPlace(x, z, rad) {
    if (hRaw(x, z) > .9 && Math.hypot(x - PKX, z - PKZ) > 70) return false;
    if (x > 148 - rad && x < 172 + rad && z > 116 && z < 224) return false; // 大街道の アーケード
    if (Math.hypot(x - HCX, z - HCZ) < 175) return false;
    for (const n of NOGO) if (Math.hypot(x - n[0], z - n[1]) < n[2] + rad * .6) return false;
    if (nearRoad(x, z, rad + 2.2)) return false;
    const i0 = Math.floor(x / 20), j0 = Math.floor(z / 20);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const b of BH.get(i + ',' + j) || []) if (Math.hypot(x - b[0], z - b[1]) < (rad + b[2]) * .82) return false;
    return true;
  }
  function zone(x, z) { if (x > 640 && z < -140) return 'dogo'; if (x < 330 && z > 40) return 'center'; if (z < -10 && x < 470) return 'old'; return 'mid'; }
  const CITYC = ['#f1ede4', '#e4ddd0', '#d7d9dc', '#c9ccd2', '#efe3cf', '#d9cbb5', '#bcc6cf', '#e8e2d6', '#cfc0aa'], HOUSEC = ['#f2ece0', '#e9dfcc', '#ddd3c2', '#f4efe6', '#d9d2c6', '#e7d9c0'], WOODC = ['#efe2c8', '#e8d6b6', '#f3ead6'];
  function addB(x, z, w, d, ry, zn, front) {
    let kind, h;
    if (zn === 'center') { kind = rnd() < .85 ? 'city' : 'house'; h = kind === 'city' ? R(10, 34) : R(6, 9); }
    else if (zn === 'mid') { kind = rnd() < .55 ? 'city' : 'house'; h = kind === 'city' ? R(8, 20) : R(5, 8); }
    else if (zn === 'old') { kind = 'house'; h = R(4.5, 8); }
    else { kind = rnd() < .45 ? 'wood' : rnd() < .5 ? 'house' : 'city'; h = kind === 'city' ? R(12, 26) : R(5, 9); }
    if (front && zn === 'center' && rnd() < .3) h *= .6;
    const gyy = Math.min(gy(x - w / 2, z - d / 2), gy(x + w / 2, z + d / 2), gy(x, z)) - 1;
    const c = new THREE.Color(pick(kind === 'city' ? CITYC : kind === 'house' ? HOUSEC : WOODC)).offsetHSL(0, 0, R(-.03, .03));
    BL[kind].push([x, gyy, z, w, h + 1, d, ry, c]);
    if (kind !== 'city' && rnd() < (kind === 'wood' ? 1 : .7)) ROOF.push([x, gyy + h + 1, z, w * 1.12, Math.min(w, d) * R(.3, .42), d * 1.12, ry, new THREE.Color(pick(['#7d8591', '#8a909b', '#727a86', '#9a7f6f', '#6f7783', '#8f949c']))]);
    const k = bk(x, z); (BH.get(k) || BH.set(k, []).get(k)).push([x, z, Math.hypot(w, d) / 2 * .8]);
  }
  // 道ぞいに ならべる
  for (const e of EDGES) {
    if (!['road', 'street', 'lane', 'arcade', 'stone'].includes(e.k)) continue;
    for (const s of [1, -1]) {
      let u = 3; while (u < e.len - 3) {
        const p = onEdge(e, u, { ...P0 }), nx = -p.tz * s, nz = p.tx * s, w = R(7, 12), d = R(9, 14), off = e.w / 2 + (e.k === 'road' || e.k === 'street' ? 3.4 : 1.6) + d / 2;
        const x = p.x + nx * off, z = p.z + nz * off, rad = Math.hypot(w, d) / 2 * .8;
        if (canPlace(x, z, rad)) { addB(x, z, d, w, Math.atan2(p.tx, p.tz), zone(x, z), true); u += w + .6; } else u += 2;
      }
    }
  }
  // すきまを うめる（町の かたまり）
  for (let x = 150; x < 900; x += 15) for (let z = -330; z < 230; z += 15) {
    const px = x + R(-4, 4), pz = z + R(-4, 4), w = R(8, 14), d = R(8, 14);
    if (x > 820 && z < -150) continue;
    const r = nearRoad(px, pz, 40), ri = r ? r[4] : 0, re = r ? r[3] : null, ry = r ? Math.atan2(re.x[Math.min(re.n, ri + 1)] - re.x[Math.max(0, ri - 1)], re.z[Math.min(re.n, ri + 1)] - re.z[Math.max(0, ri - 1)]) : 0;
    if (canPlace(px, pz, Math.hypot(w, d) / 2 * .8)) addB(px, pz, w, d, r ? ry + (rnd() < .5 ? 0 : Math.PI / 2) : R(0, 3), zone(px, pz), false);
  }
  // 西側（城の 西・南の 町）
  for (let x = -260; x < 160; x += 16) for (let z = 60; z < 260; z += 16) { const w = R(8, 14), d = R(8, 14); if (canPlace(x, z, Math.hypot(w, d) / 2 * .8)) addB(x, z, w, d, 0, 'center', false); }
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), YV = new THREE.Vector3(0, 1, 0);
  for (const [kind, arr] of Object.entries(BL)) {
    if (!arr.length) continue;
    const im = new THREE.InstancedMesh(BOXB, facadeMat(kind), arr.length);
    arr.forEach((b, i) => { qq.setFromAxisAngle(YV, b[6]); m4.compose(new THREE.Vector3(b[0], b[1], b[2]), qq, new THREE.Vector3(b[3], b[4], b[5])); im.setMatrixAt(i, m4); im.setColorAt(i, b[7]); });
    im.castShadow = im.receiveShadow = true; scene.add(im);
  }
  { const im = new THREE.InstancedMesh(PRISM, toon('#ffffff'), ROOF.length);
    ROOF.forEach((b, i) => { qq.setFromAxisAngle(YV, b[6]); m4.compose(new THREE.Vector3(b[0], b[1], b[2]), qq, new THREE.Vector3(b[3], b[4], b[5])); im.setMatrixAt(i, m4); im.setColorAt(i, b[7]); });
    im.castShadow = true; im.receiveShadow = true; scene.add(im); }

  // ---- 木
  const TR = [], PINE = [];
  const okTree = (x, z, pad = 3.8) => !nearRoad(x, z, pad);
  for (let i = 0; i < 5200 && TR.length < 1900; i++) { // 城山の 森
    const a = R(0, TAU), r = Math.sqrt(R(35 * 35, 178 * 178)), x = HCX + Math.cos(a) * r, z = HCZ + Math.sin(a) * r;
    if (hRaw(x, z) < .7 || !okTree(x, z)) continue; if (Math.hypot(x - 62, z + 8) < 9 || Math.hypot(x - 178, z + 48) < 12) continue;
    TR.push([x, gy(x, z), z, R(.8, 1.35), new THREE.Color(pick(['#3f7a36', '#4b8a3c', '#356b33', '#5a9445', '#2f6230'])).offsetHSL(0, 0, R(-.03, .03))]);
  }
  for (let i = 0; i < 900 && TR.length < 2150; i++) { // 道後公園
    const a = R(0, TAU), r = Math.sqrt(R(0, 47 * 47)), x = PKX + Math.cos(a) * r, z = PKZ + Math.sin(a) * r; if (!okTree(x, z, 2.5)) continue;
    TR.push([x, gy(x, z), z, R(.8, 1.2), new THREE.Color(rnd() < .22 ? pick(['#f4b6c8', '#f7c6d3']) : pick(['#4b8a3c', '#5a9445', '#3f7a36']))]);
  }
  for (const e of [EBY.e3b, EBY.e4, EBY.e5, EBY.e6a]) for (let u = 8; u < e.len - 6; u += 13) { const p = onEdge(e, u, { ...P0 }); for (const s of [-1, 1]) { const off = e.w / 2 + (e.k === 'road' ? 1.6 : 1.2), x = p.x - p.tz * off * s, z = p.z + p.tx * off * s; TR.push([x, gy(x, z), z, R(.65, .8), new THREE.Color(pick(['#4b8a3c', '#5a9445']))]); } }
  for (let i = 0; i < 26; i++) { const a = R(0, TAU), r = R(8, 27), x = HCX + Math.cos(a) * r, z = HCZ + Math.sin(a) * r; if (okTree(x, z, 2.5) && Math.hypot(x + 16, z + 30) > 14) PINE.push([x, 40, z, R(.8, 1.1)]); }
  {
    const trunkG = new THREE.CylinderGeometry(.18, .28, 2.6, 6).translate(0, 1.3, 0), crownG = new THREE.IcosahedronGeometry(2.1, 1).translate(0, 3.9, 0);
    const ti = new THREE.InstancedMesh(trunkG, toon('#6b4a32'), TR.length), ci = new THREE.InstancedMesh(crownG, toon('#ffffff'), TR.length);
    TR.forEach((t, i) => { qq.setFromAxisAngle(YV, R(0, TAU)); m4.compose(new THREE.Vector3(t[0], t[1] - .2, t[2]), qq, new THREE.Vector3(t[3], t[3] * R(.9, 1.25), t[3])); ti.setMatrixAt(i, m4); ci.setMatrixAt(i, m4); ci.setColorAt(i, t[4]); });
    ci.castShadow = ti.castShadow = true; ci.receiveShadow = true; scene.add(ti, ci);
    // 松
    const pg = new THREE.SphereGeometry(1, 9, 6), pm = toon('#2f5d2e'), tm = toon('#5a3d28');
    for (const p of PINE) { const gr = new THREE.Group(); gr.position.set(p[0], p[1], p[2]); gr.scale.setScalar(p[3]); const lean = R(-.3, .3);
      gr.add(mesh(new THREE.CylinderGeometry(.16, .26, 4.2, 6).translate(0, 2.1, 0), tm, 0, 0, 0, 1, 1, 1, 0)); gr.children[0].rotation.z = lean * .4;
      for (let j = 0; j < 3; j++) gr.add(mesh(pg, pm, lean * 1.6 + R(-.9, .9), 3.2 + j * .9, R(-.9, .9), R(1.6, 2.3), .55, R(1.3, 1.9))); scene.add(gr); }
  }

  // ---- 松山城（石垣・天守・門・櫓）
  const stoneTex = ctex(cvs(256, 128, (g, w, h) => { g.fillStyle = '#8f8a80'; g.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { const x = i * 30 + (j % 2) * 15 + R(-3, 3), y = j * 16; g.fillStyle = pick(['#a39d91', '#b3ada2', '#9a9488', '#bdb7ab', '#a8a296']); rrect(g, x + 1, y + 1, 28 + R(-4, 4), 14, 4); g.fill(); } }));
  const stoneM = new THREE.MeshToonMaterial({ map: stoneTex, gradientMap: GRAD });
  const castle = new THREE.Group(); scene.add(castle);
  { // 本丸の 石垣（ぐるっと。出口の 門の ところだけ あける）
    const gate = Math.atan2(20 - HCZ, 20 - HCX), pos = [], uv = [], idx = []; let k = 0;
    const N = 120;
    for (let i = 0; i <= N; i++) {
      const a = gate + .16 + (TAU - .32) * i / N, ca = Math.cos(a), sa = Math.sin(a), xt = HCX + ca * 29.3, zt = HCZ + sa * 29.3, xb = HCX + ca * 32.5, zb = HCZ + sa * 32.5;
      pos.push(xt, 40.6, zt, xb, gy(xb, zb) - .6, zb); uv.push(i * .9, 1, i * .9, 0);
      if (i) { idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } k += 2;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, stoneM); m.material.side = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; castle.add(m);
    // 塀（白い かべに 黒い 屋根）
    const wallW = toon('#f3f0e8'), roofD = toon('#454c58');
    for (let i = 0; i < N; i += 1) { const a = gate + .16 + (TAU - .32) * (i + .5) / N, x = HCX + Math.cos(a) * 29.6, z = HCZ + Math.sin(a) * 29.6, L = 29.6 * (TAU - .32) / N + .05;
      castle.add(mesh(BOXB, wallW, x, 40.4, z, .5, 1.4, L, -a, false)); castle.add(mesh(PRISM, roofD, x, 41.8, z, 1.1, .45, L + .05, -a, false)); }
    // 櫓（やぐら）
    for (const a of [gate + 1.2, gate + 2.6, gate - 1.3, gate - 2.4, gate + 3.6]) { const x = HCX + Math.cos(a) * 27.5, z = HCZ + Math.sin(a) * 27.5; yagura(castle, x, 40.2, z, -a + Math.PI / 2, .8); }
    // 門（筒井門っぽい 櫓門）：道の 上を くぐる
    const e = EBY.e0, gp = onEdge(e, 24, { ...P0 }), gry = Math.atan2(gp.tx, gp.tz), gx = gp.x, gz = gp.z, gyy = gy(gx, gz);
    for (const s of [-1, 1]) castle.add(mesh(BOXB, stoneM, gx - gp.tz * 5.2 * s, gyy - 2, gz + gp.tx * 5.2 * s, 4.5, 8.4, 6, gry));
    const gh = new THREE.Group(); gh.position.set(gx, gyy + 5.4, gz); gh.rotation.y = gry; castle.add(gh);
    gh.add(mesh(BOXB, toon('#f3f0e8'), 0, 0, 0, 15, 3.2, 5)); gh.add(mesh(BOXB, toon('#2c2a2a'), 0, 0, 0, 15.1, 1.2, 5.1));
    gh.add(mesh(frustumGeo(17.5, 7.5, 13, 2.2, 2.3), toon('#454c58'), 0, 3.2, 0)); gh.add(mesh(BOXB, toon('#3a404b'), 0, 5.4, 0, 13.4, .35, .45));
    for (const s of [-1, 1]) gh.add(mesh(BOXB, toon('#3b2a1c'), 2.6 * s, -5.4, 0, .5, 5.4, .5));
  }
  { // 天守（3重の 白い かべ＋下の 黒い 板。屋根は 重なる）
    const T = new THREE.Group(); T.position.set(-16, 40, -30); T.rotation.y = .18; castle.add(T);
    const wallTex = ctex(cvs(256, 128, (g, w, h) => { g.fillStyle = '#f5f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#26221f'; g.fillRect(0, h * .55, w, h * .45); g.strokeStyle = '#3d3632'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(i * 10, h * .55); g.lineTo(i * 10, h); g.stroke(); }
      g.fillStyle = '#3a312b'; for (let i = 0; i < 4; i++) { g.fillRect(24 + i * 60, h * .16, 26, 26); g.strokeStyle = '#d8d0c4'; g.lineWidth = 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(24 + i * 60 + k * 6.5, h * .16); g.lineTo(24 + i * 60 + k * 6.5, h * .16 + 26); g.stroke(); } } }), false);
    const wm = new THREE.MeshToonMaterial({ map: wallTex, gradientMap: GRAD }), rm = toon('#4a5262'), rr = toon('#39404c'), gold = toon('#e3b33a', { emissive: '#7a5a10', emissiveIntensity: .4 });
    T.add(mesh(frustumGeo(19, 16, 16, 13, 5.5), stoneM, 0, -.5, 0));
    let y = 5; const tiers = [[14.5, 11.5, 5.4], [11.5, 9, 4.4], [8.6, 6.8, 4.2]];
    tiers.forEach(([w, d, h], i) => {
      T.add(mesh(BOXB, wm, 0, y, 0, w, h, d));
      const ew = w + 4.4, ed = d + 4.4;
      T.add(mesh(frustumGeo(ew, ed, w - .6, d - .6, 1.6), rm, 0, y + h - .2, 0));
      if (i < 2) { // 千鳥破風（三角の 飾り屋根）
        for (const s of [-1, 1]) T.add(mesh(PRISM, rr, 0, y + h - .2, s * (d / 2 + .6), w * .42, 2.1, 2.4, Math.PI / 2 * 0));
      }
      y += h + 1.1;
    });
    // いちばん上の 入母屋
    T.add(mesh(frustumGeo(12, 10.4, 3.6, 2.4, 3.2), rm, 0, y - 1.1, 0)); T.add(mesh(PRISM, rm, 0, y + 1.6, 0, 3.8, 1.9, 7.6, Math.PI / 2)); T.add(mesh(BOXB, rr, 0, y + 3.4, 0, 7.8, .35, .5));
    for (const s of [-1, 1]) T.add(mesh(new THREE.ConeGeometry(.35, 1.1, 6), gold, s * 3.9, y + 3.9, 0, 1, 1, 1, 0)); // しゃちほこ
    // 小天守・渡り櫓
    yagura(T, -12, 0, 7, .4, 1.15); yagura(T, 10, 0, 9, -.2, 1);
  }
  function yagura(par, x, y, z, ry, s) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); par.add(g);
    g.add(mesh(BOXB, toon('#f3f0e8'), 0, 0, 0, 7, 3.4, 5.4)); g.add(mesh(BOXB, toon('#2b2724'), 0, 0, 0, 7.05, 1.4, 5.45)); g.add(mesh(frustumGeo(9.4, 7.8, 4.6, 1.6, 2.4), toon('#4a5262'), 0, 3.3, 0)); g.add(mesh(BOXB, toon('#39404c'), 0, 5.6, 0, 4.8, .3, .4)); }
  // ロープウェイ（長者ヶ平の 駅 → 東雲口の 駅）
  const ROPE = { a: new THREE.Vector3(62, gy(62, -8) + 7, -8), b: new THREE.Vector3(178, gy(178, -48) + 7, -48), cars: [] };
  { const st = (x, z, ry, big) => { const g = new THREE.Group(); g.position.set(x, gy(x, z), z); g.rotation.y = ry; scene.add(g);
      g.add(mesh(BOXB, toon('#e9e4d8'), 0, 0, 0, big ? 14 : 9, big ? 7 : 6, big ? 10 : 7)); g.add(mesh(BOXB, toon('#a33a2c'), 0, big ? 7 : 6, 0, big ? 14.6 : 9.6, .8, big ? 10.6 : 7.6)); g.add(mesh(BOXB, toon('#3d5a73'), 0, 1, (big ? 5 : 3.5) + .02, big ? 10 : 6, 2.6, .1)); return g; };
    st(62, -8, Math.atan2(ROPE.b.x - ROPE.a.x, ROPE.b.z - ROPE.a.z), false); const lo = st(178, -48, Math.atan2(ROPE.b.x - ROPE.a.x, ROPE.b.z - ROPE.a.z) + Math.PI, true);
    const sg = signTex([{ t: 'ロープウェイ', s: 64, b: 1 }], { w: 512, h: 110, bg: '#a33a2c', fg: '#fff', bd: '#fff' }); const sm = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.7), new THREE.MeshBasicMaterial({ map: sg })); sm.position.set(0, 8.6, 5.4); sm.rotation.y = 0; lo.add(sm);
    const dir = ROPE.b.clone().sub(ROPE.a), side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    for (const s of [-1, 1]) { const o = side.clone().multiplyScalar(2.2 * s); const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([ROPE.a.clone().add(o), ROPE.b.clone().add(o)]), new THREE.LineBasicMaterial({ color: '#333' })); scene.add(l); }
    for (let i = 0; i < 2; i++) { const c = new THREE.Group(); c.add(mesh(BOXB, toon('#e8432f'), 0, -3.4, 0, 2.2, 2.2, 2.6)); c.add(mesh(BOXB, toon('#f2f2f2'), 0, -2.3, 0, 2.25, .9, 2.65)); c.add(mesh(BOXB, toon('#3a3a3a'), 0, -1.2, 0, .12, 2.4, .12)); c.userData.dyn = true; scene.add(c); ROPE.cars.push({ g: c, t: i * .5, s: i ? 1 : -1, o: side.clone().multiplyScalar(2.2 * (i ? 1 : -1)) }); }
  }

  // ---- 町の かざり：電車（路面電車）、架線柱、街灯、のぼり、人
  const TRAMS = [];
  function tram(body) { const g = new THREE.Group(), b = toon(body), cr = toon('#f6eedc'), dk = toon('#2b3846'), gr = toon('#5c6168');
    g.add(mesh(BOXB, b, 0, .45, 0, 2.3, 1.5, 11)); g.add(mesh(BOXB, cr, 0, 1.95, 0, 2.3, 1.35, 11)); g.add(mesh(BOXB, dk, 0, 2.05, 0, 2.34, .85, 10.2)); g.add(mesh(BOXB, gr, 0, 3.3, 0, 2.1, .25, 10.6));
    g.add(mesh(BOXB, dk, 0, 3.55, 0, .08, 1.1, 1.6)); mergeStatic(g); return g; }
  for (const [ids, off, col, sp] of [[['e1a2', 'e4'], -1.6, '#f08a24', 6], [['e4'], 1.6, '#f08a24', 5], [['e5', 'e6a'], -1.6, '#f08a24', 6.5], [['e5', 'e6a'], 1.6, '#3f8ad6', 5.5]]) {
    const es = ids.map(i => EBY[i]), L = es.reduce((a, e) => a + e.len, 0), g = tram(col); g.userData.dyn = true; scene.add(g); TRAMS.push({ es, L, off, g, s: R(0, L), v: sp * (rnd() < .5 ? 1 : -1) });
  }
  { const pole = toon('#7d8288');
    for (const e of EDGES.filter(e => e.tram)) for (let u = 10; u < e.len; u += 26) { const p = onEdge(e, u, { ...P0 }); for (const s of [-1, 1]) { const x = p.x - p.tz * (e.w / 2 + .8) * s, z = p.z + p.tx * (e.w / 2 + .8) * s; scene.add(mesh(BOXB, pole, x, gy(x, z), z, .22, 6.2, .22, 0, false)); } scene.add(mesh(BOXB, pole, p.x, gy(p.x, p.z) + 5.9, p.z, e.w + 1.8, .14, .14, Math.atan2(p.tx, p.tz), false)); } }
  // 街灯・のぼり（ロープウェイ街、ハイカラ通り）
  const lampM = toon('#3b3f46'), glowM = new THREE.MeshBasicMaterial({ color: '#fff1c4' });
  for (const e of [EBY.e3a, EBY.e7b]) for (let u = 6; u < e.len - 4; u += 12) { const p = onEdge(e, u, { ...P0 }); for (const s of [-1, 1]) { const x = p.x - p.tz * (e.w / 2 + .9) * s, z = p.z + p.tx * (e.w / 2 + .9) * s, y = gy(x, z); scene.add(mesh(BOXB, lampM, x, y, z, .16, 4.2, .16, 0, false)); scene.add(mesh(new THREE.SphereGeometry(.38, 10, 8), glowM, x, y + 4.4, z, 1, 1, 1, 0, false)); } }
  const flagCols = ['#e5484d', '#f08a24', '#2a6fd6', '#2f9d5c', '#f2c230'];
  for (const e of [EBY.e3a, EBY.e7a, EBY.e7b, EBY.e4]) for (let u = 9; u < e.len - 4; u += 7 + R(0, 4)) { const p = onEdge(e, u, { ...P0 }), s = rnd() < .5 ? -1 : 1, x = p.x - p.tz * (e.w / 2 + .5) * s, z = p.z + p.tx * (e.w / 2 + .5) * s, y = gy(x, z);
    scene.add(mesh(BOXB, lampM, x, y, z, .06, 3.2, .06, 0, false)); const f = mesh(new THREE.PlaneGeometry(.6, 2), toon(pick(flagCols), { side: THREE.DoubleSide }), x - p.tz * .32 * s, y + 2.1, z + p.tx * .32 * s, 1, 1, 1, Math.atan2(p.tx, p.tz), false); scene.add(f); }
  // 人（にぎやかな 道に 多め）
  { const bodyG = new THREE.CapsuleGeometry(.26, .8, 3, 8).translate(0, .78, 0), headG = new THREE.SphereGeometry(.2, 10, 8).translate(0, 1.62, 0), PPL = [];
    for (const e of EDGES) { if (['path', 'stairs', 'gravel'].includes(e.k) && rnd() < .5) continue; const n = Math.round(e.len / (e.crowd ? 4 : e.k === 'park' ? 18 : 22));
      for (let i = 0; i < n; i++) { const u = R(8, e.len - 4), p = onEdge(e, u, { ...P0 }), s = rnd() < .5 ? -1 : 1, off = (e.k === 'road' || e.k === 'street') ? e.w / 2 + R(.8, 2.6) : e.crowd ? R(1.5, e.w / 2 - .3) : e.w / 2 + R(.4, 1.4), x = p.x - p.tz * off * s, z = p.z + p.tx * off * s; PPL.push([x, roadY(x, z) - .05, z, R(0, TAU)]); } }
    for (let i = 0; i < 40; i++) { const a = R(0, TAU), r = R(10, 26), x = HCX + Math.cos(a) * r, z = HCZ + Math.sin(a) * r; if (!nearRoad(x, z, 1.2)) PPL.push([x, 40.1, z, R(0, TAU)]); } // お城の 観光客
    const legG = new THREE.CapsuleGeometry(.2, .5, 3, 8).translate(0, .45, 0).scale(1.1, 1, .8), topG = new THREE.CapsuleGeometry(.25, .38, 3, 8).translate(0, 1.1, 0).scale(1, 1, .8), faceG = new THREE.SphereGeometry(.19, 12, 9).translate(0, 1.62, 0), hairG = new THREE.SphereGeometry(.205, 12, 8, 0, TAU, 0, Math.PI * .55).translate(0, 1.64, -.02);
    const li = new THREE.InstancedMesh(legG, toon('#ffffff'), PPL.length), bi = new THREE.InstancedMesh(topG, toon('#ffffff'), PPL.length), fi = new THREE.InstancedMesh(faceG, toon('#f2c9a6'), PPL.length), hi = new THREE.InstancedMesh(hairG, toon('#ffffff'), PPL.length);
    const tops = ['#e5484d', '#2a6fd6', '#f2c230', '#2f9d5c', '#f4f4f2', '#7a5ad6', '#f08a24', '#3b3e46', '#e98bb0', '#8fc1e8', '#c9a27a'], legs = ['#2b3346', '#3b3e46', '#5a6a8a', '#c9b48e', '#1f2430', '#6b4a3a'], hairs = ['#1b1512', '#2b2220', '#5a3a24', '#8a6a4a', '#d9d4cc'];
    PPL.forEach((p, i) => { qq.setFromAxisAngle(YV, p[3]); const sc = R(.82, 1.06); m4.compose(new THREE.Vector3(p[0], p[1], p[2]), qq, new THREE.Vector3(sc, sc, sc)); for (const m of [li, bi, fi, hi]) m.setMatrixAt(i, m4); bi.setColorAt(i, new THREE.Color(pick(tops))); li.setColorAt(i, new THREE.Color(pick(legs))); hi.setColorAt(i, new THREE.Color(pick(hairs))); });
    li.castShadow = bi.castShadow = true; scene.add(li, bi, fi, hi); }

  // ---- 大街道の 入口（アーケード）と ロープウェイ街の 門
  function arch(x, z, ry, text, col, w = 12) { const g = new THREE.Group(); g.position.set(x, gy(x, z), z); g.rotation.y = ry; scene.add(g);
    for (const s of [-1, 1]) g.add(mesh(BOXB, toon('#5a6068'), s * w / 2, 0, 0, .6, 7, .6));
    g.add(mesh(BOXB, toon(col), 0, 6.2, 0, w + 1.4, 2, .7));
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(w * .82, 1.5), new THREE.MeshBasicMaterial({ map: signTex([{ t: text, s: 70, b: 1 }], { w: 640, h: 120, bg: col, fg: '#fff', bd: '#fff' }), side: THREE.DoubleSide })); sm.position.set(0, 7.2, .4); g.add(sm); const sm2 = sm.clone(); sm2.position.z = -.4; g.add(sm2); return g; }
  { const j = NODES.J1; arch(j[0], j[1] + 12, 0, '大街道', '#1f4fa0', 14);
    const ag = new THREE.Group(); scene.add(ag); const glass = new THREE.MeshToonMaterial({ color: '#e6f1f7', gradientMap: GRAD, transparent: true, opacity: .55, side: THREE.DoubleSide });
    for (let z = j[1] + 14; z < j[1] + 110; z += 6) { ag.add(mesh(BOXB, toon('#7f8790'), j[0] - 7, 0, z, .3, 8, .3, 0, false)); ag.add(mesh(BOXB, toon('#7f8790'), j[0] + 7, 0, z, .3, 8, .3, 0, false)); }
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 96, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), glass); roof.position.set(j[0], 7.8, j[1] + 62); roof.scale.y = .35; ag.add(roof);
    for (let z = j[1] + 20; z < j[1] + 108; z += 6) { const x = j[0] + R(-4, 4); ag.add(mesh(bodyGeo(), toon(pick(['#e5484d', '#2a6fd6', '#f2c230', '#f4f4f2'])), x, 0, z, 1, 1, 1, R(0, 6))); }
    const rw = EBY.e3a, p = onEdge(rw, 4, { ...P0 }); arch(p.x, p.z, Math.atan2(p.tx, p.tz), 'ロープウェイ街', '#a33a2c', 10); }
  function bodyGeo() { return new THREE.CapsuleGeometry(.26, .8, 3, 8).translate(0, .78, 0); }

  // ---- 道後：道後公園の 展望台、道後温泉駅、坊っちゃん列車、からくり時計、ハイカラ通りの アーケード、本館
  { const tw = new THREE.Group(); const p = onEdge(EBY.e6b, EBY.e6b.len * .4, { ...P0 }); tw.position.set(p.x + 7, gy(p.x + 7, p.z - 3), p.z - 3); scene.add(tw);
    for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) tw.add(mesh(BOXB, toon('#7a5236'), a, 0, b, .3, 5, .3)); tw.add(mesh(BOXB, toon('#8a6040'), 0, 5, 0, 4.2, .3, 4.2)); tw.add(mesh(frustumGeo(5, 5, .4, .4, 1.8), toon('#4a5262'), 0, 7.4, 0)); for (const [a, b] of [[-1.8, -1.8], [1.8, -1.8], [1.8, 1.8], [-1.8, 1.8]]) tw.add(mesh(BOXB, toon('#7a5236'), a, 5, b, .2, 2.4, .2)); }
  { // 道後温泉駅（洋風の 駅舎）
    const s = new THREE.Group(); s.position.set(726, 0, -220); s.rotation.y = Math.PI / 2; scene.add(s);
    s.add(mesh(BOXB, toon('#f1e3c0'), 0, 0, 0, 18, 6.5, 9)); s.add(mesh(BOXB, toon('#b4562f'), 0, 0, 0, 18.1, 1.3, 9.1)); for (let i = -3; i <= 3; i++) s.add(mesh(BOXB, toon('#3b4d5c'), i * 2.4, 2.2, 4.52, 1.3, 2.6, .1));
    s.add(mesh(frustumGeo(19.4, 10.4, 15, 4, 2.6), toon('#4f7a6a'), 0, 6.5, 0)); s.add(mesh(BOXB, toon('#f1e3c0'), 0, 6.5, 2.5, 4.4, 4.6, 4)); s.add(mesh(frustumGeo(5.2, 4.8, 1, 1, 2.4), toon('#4f7a6a'), 0, 11.1, 2.5));
    const clk = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), new THREE.MeshBasicMaterial({ map: ctex(cvs(128, 128, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill(); g.strokeStyle = '#1b2847'; g.lineWidth = 6; g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 24); g.moveTo(64, 64); g.lineTo(92, 72); g.stroke(); }), false) })); clk.position.set(0, 9, 4.52); s.add(clk);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), new THREE.MeshBasicMaterial({ map: signTex([{ t: '道後温泉駅', s: 70, b: 1 }], { w: 640, h: 110, bg: '#1b2847', fg: '#fff', bd: '#e3b33a' }) })); sm.position.set(0, 5.4, 4.6); s.add(sm); }
  { // 坊っちゃん列車（小さな SL と 客車）
    const tr = new THREE.Group(); tr.position.set(712, 0, -226); tr.rotation.y = 0; scene.add(tr); tr.add(mesh(BOXB, toon('#4a4440'), 0, -.05, 0, 2.4, .12, 26, 0, false));
    const bk = toon('#262626'), gn = toon('#2f6b4f'), cr = toon('#efe6cf');
    tr.add(mesh(new THREE.CylinderGeometry(.85, .85, 4, 14).rotateX(Math.PI / 2), bk, 0, 1.6, -8.6)); tr.add(mesh(BOXB, bk, 0, .3, -7.6, 2.2, 1, 6)); tr.add(mesh(BOXB, bk, 0, .9, -5.6, 2.2, 2.8, 2.2)); tr.add(mesh(new THREE.CylinderGeometry(.3, .22, 2.2, 10), bk, 0, 2.2, -10)); tr.add(mesh(BOXB, toon('#c9a23a'), 0, 1.6, -10.62, 1.2, .5, .1));
    for (const z of [-1, 5.5]) { tr.add(mesh(BOXB, gn, 0, .4, z, 2.2, 2.2, 5.8)); tr.add(mesh(BOXB, cr, 0, 1.5, z, 2.25, .7, 5.85)); tr.add(mesh(BOXB, toon('#5b3b2a'), 0, 2.6, z, 2.4, .3, 6.2)); } }
  { // からくり時計
    const c = new THREE.Group(); c.position.set(784, gy(784, -226), -226); scene.add(c);
    c.add(mesh(BOXB, toon('#f2ead8'), 0, 0, 0, 3, 6.5, 3)); c.add(mesh(new THREE.CylinderGeometry(1.7, 1.9, 2.6, 8), toon('#b9874e'), 0, 7.8, 0)); c.add(mesh(new THREE.SphereGeometry(1.8, 12, 8, 0, TAU, 0, Math.PI / 2), toon('#5fa38a'), 0, 9.1, 0)); c.add(mesh(new THREE.ConeGeometry(.25, 1.4, 8), toon('#e3b33a'), 0, 11.2, 0));
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(.9, 20), new THREE.MeshBasicMaterial({ color: '#fffdf4' })); f.position.set(Math.sin(i * Math.PI / 2) * 1.52, 5.2, Math.cos(i * Math.PI / 2) * 1.52); f.rotation.y = i * Math.PI / 2; c.add(f); } }
  { // 道後ハイカラ通り（アーケード）
    const e = EBY.e7a, glass = new THREE.MeshToonMaterial({ color: '#f3efe2', gradientMap: GRAD, transparent: true, opacity: .6, side: THREE.DoubleSide }), rib = toon('#6b5a48'), lan = toon('#e5484d', { emissive: '#a0201c', emissiveIntensity: .35 });
    for (let u = 4; u < e.len - 2; u += 4.5) { const p = onEdge(e, u, { ...P0 }), ry = Math.atan2(p.tx, p.tz), y = roadY(p.x, p.z);
      for (const s of [-1, 1]) scene.add(mesh(BOXB, rib, p.x - p.tz * (e.w / 2 + .3) * s, y, p.z + p.tx * (e.w / 2 + .3) * s, .25, 6.4, .25, ry, false));
      const r = new THREE.Mesh(new THREE.CylinderGeometry(e.w / 2 + .5, e.w / 2 + .5, 4.6, 12, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), glass); r.position.set(p.x, y + 6.3, p.z); r.rotation.y = ry; r.scale.set(.45, 1, 1); scene.add(r);
      if (((u / 4.5) | 0) % 2) { const l = mesh(new THREE.CylinderGeometry(.3, .3, .7, 10), lan, p.x, y + 4.6, p.z, 1, 1, 1, 0, false); scene.add(l); } }
    arch(e.x[3], e.z[3], Math.atan2(e.x[4] - e.x[2], e.z[4] - e.z[2]) , '道後ハイカラ通り', '#7a3b2a', e.w + 1.5); }
  // 道後温泉本館（ゴール）
  const HONKAN = new THREE.Group(); HONKAN.position.set(790, gy(790, -306), -306); HONKAN.rotation.y = -.78; scene.add(HONKAN);
  { const woodTex = ctex(cvs(256, 128, (g, w, h) => { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4128'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 22, w, 22); for (let i = 0; i <= 8; i++) g.fillRect(i * 32 - 3, 0, 6, h);
      g.fillStyle = '#b5482e'; for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 6, 26, 20, 48); g.strokeStyle = '#f1e6cf'; g.lineWidth = 2; for (let i = 0; i < 8; i++) for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(i * 32 + 6, 26 + k * 12); g.lineTo(i * 32 + 26, 26 + k * 12); g.stroke(); } }));
    const wm = new THREE.MeshToonMaterial({ map: woodTex, gradientMap: GRAD }), rm = toon('#5a6070'), rr = toon('#444a56');
    let y = 0; for (const [w, d, h] of [[28, 20, 4.2], [23, 16, 3.8], [17, 12, 3.4]]) { const t = woodTex.clone(); t.repeat.set(w / 8, 1); t.needsUpdate = true;
      HONKAN.add(mesh(BOXB, new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD }), 0, y, 0, w, h, d)); HONKAN.add(mesh(frustumGeo(w + 4.6, d + 4.6, w - 1, d - 1, 1.7), rm, 0, y + h - .1, 0)); y += h + 1.2; }
    HONKAN.add(mesh(frustumGeo(20, 15, 6, 2, 3.6), rm, 0, y - 1.2, 0)); HONKAN.add(mesh(BOXB, rr, 0, y + 2.3, 0, 6.4, .35, .5));
    // 振鷺閣（てっぺんの 赤い ガラスの 小さな やぐら）と 白い さぎ
    const sk = new THREE.Group(); sk.position.y = y + 2.5; HONKAN.add(sk);
    sk.add(mesh(BOXB, toon('#7a4a2c'), 0, 0, 0, 3.6, .4, 3.6)); sk.add(mesh(BOXB, toon('#c2362a', { emissive: '#7a1410', emissiveIntensity: .5 }), 0, .4, 0, 3, 2, 3)); for (const [a, b] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) sk.add(mesh(BOXB, toon('#5a3420'), a, .4, b, .3, 2.1, .3));
    sk.add(mesh(frustumGeo(4.8, 4.8, .5, .5, 1.8), rm, 0, 2.4, 0)); sk.add(mesh(new THREE.SphereGeometry(.35, 10, 8), toon('#ffffff'), 0, 4.6, 0, 1.3, .9, 1)); sk.add(mesh(new THREE.CylinderGeometry(.08, .1, .8, 6), toon('#ffffff'), 0, 5.1, .3, 1, 1, 1, 0)); sk.add(mesh(new THREE.ConeGeometry(.08, .5, 6).rotateX(Math.PI / 2), toon('#e3b33a'), 0, 5.5, .6));
    // 正面の 唐破風（入口）
    const ent = new THREE.Group(); ent.position.set(0, 0, 10.6); HONKAN.add(ent); ent.add(mesh(BOXB, toon('#6b4128'), 0, 0, 0, 7, 3.6, 2.4)); ent.add(mesh(new THREE.CylinderGeometry(3.4, 3.4, 3.2, 14, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), rr, 0, 4.2, 0, 1, .55, 1)); ent.add(mesh(BOXB, toon('#f1e6cf'), 0, .2, 1.22, 3.2, 2.6, .1));
    const noren = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.3), new THREE.MeshBasicMaterial({ map: signTex([{ t: '道後温泉', s: 66, b: 1 }], { w: 512, h: 200, bg: '#b5482e', fg: '#fff', bd: '#7a2a1a' }) })); noren.position.set(0, 2.2, 1.3); ent.add(noren); }
  // ゴールの 門
  { const g = NODES.G, e = EBY.e7a, p = onEdge(e, e.len - 1, { ...P0 }); const gate = new THREE.Group(); gate.position.set(g[0], roadY(g[0], g[1]), g[1]); gate.rotation.y = Math.atan2(-p.tx, -p.tz); scene.add(gate);
    for (const s of [-1, 1]) gate.add(mesh(new THREE.CylinderGeometry(.22, .22, 5.4, 10).translate(0, 2.7, 0), toon('#c0392b'), s * 4.2, 0, 0));
    const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: signTex([{ t: '♨ GOAL 道後温泉本館', s: 60, b: 1 }], { w: 768, h: 130, bg: '#f7931e', fg: '#fff', bd: '#fff' }), side: THREE.DoubleSide })); b.position.y = 5; gate.add(b); }

  // ---- 地名の 札（全体マップの ときに 大きく 見える）
  const LABELS = [];
  for (const [t, sub, x, z, y, col] of [['松山城', '天守', -16, -30, 72, '#1b2847'], ['ロープウェイ', '東雲口駅', 178, -48, 22, '#a33a2c'], ['大街道', 'アーケード', 160, 128, 22, '#1f4fa0'], ['上一万', '', 430, 10, 18, '#1b2847'], ['道後公園', '湯築城跡', PKX, PKZ, 26, '#2f7d4a'], ['道後温泉駅', '坊っちゃん列車', 728, -214, 22, '#1b2847'], ['道後温泉本館', 'ゴール！', 790, -306, 34, '#c0392b'], ['勝山町', '裏道', 280, -34, 16, '#6a7488'], ['南町', '', 668, -70, 16, '#6a7488']]) {
    const s = label(t, sub || null, col); s.position.set(x, gy(x, z) + y, z); scene.add(s); LABELS.push({ s, goal: t === '道後温泉本館' });
  }

  // ---- ご当地アイテム（浮かんでいる）
  const ITM = ITEMS.map(it => { const e = EBY[it.e], u = e.len * it.f, p = onEdge(e, u, { ...P0 });
    const t = ctex(cvs(128, 128, (g) => { g.fillStyle = 'rgba(255,250,241,.95)'; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fill(); g.lineWidth = 7; g.strokeStyle = '#f7931e'; g.stroke(); g.font = `72px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.icon, 64, 70); }), false);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); s.scale.set(1.8, 1.8, 1); s.position.set(p.x, roadY(p.x, p.z) + 1.6, p.z); scene.add(s); return { ...it, eo: e, u, s, y0: s.position.y }; });

  // ---- 全体マップ用の ルートの 線（さいしょの 地図の ときだけ 見せる）
  const routeMap = new THREE.Group(); routeMap.userData.dyn = true; scene.add(routeMap);
  { const mA = new THREE.MeshBasicMaterial({ color: '#1b2847', depthTest: false, transparent: true, opacity: .85, fog: false, side: THREE.DoubleSide }), mB = new THREE.MeshBasicMaterial({ color: '#ffa23a', depthTest: false, transparent: true, fog: false, side: THREE.DoubleSide });
    const flat = (e, w) => { const pos = [], idx = []; for (let i = 0; i <= e.n; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(e.n, i + 1), dx = e.x[i1] - e.x[i0], dz = e.z[i1] - e.z[i0], l = Math.hypot(dx, dz) || 1; for (const sgn of [1, -1]) pos.push(e.x[i] - dz / l * w / 2 * sgn, roadY(e.x[i], e.z[i]) + 2, e.z[i] + dx / l * w / 2 * sgn); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
    for (const e of EDGES) { if (e.id === 'pre') continue; const a = new THREE.Mesh(flat(e, 15), mA), b = new THREE.Mesh(flat(e, 8.5), mB); a.renderOrder = 3; b.renderOrder = 4; routeMap.add(a, b); }
    for (const f of Object.values(FORK)) { const [x, z] = NODES[f.n]; const d = new THREE.Mesh(new THREE.CircleGeometry(11, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, fog: false, side: THREE.DoubleSide })); d.position.set(x, roadY(x, z) + 2.2, z); d.renderOrder = 5; routeMap.add(d);
      const r = new THREE.Mesh(new THREE.RingGeometry(11, 15, 24).rotateX(-Math.PI / 2), mA); r.position.copy(d.position); r.renderOrder = 5; routeMap.add(r); } }
  const merged = mergeStatic(scene);
  // ---- 主人公と 武将
  const camera = new THREE.PerspectiveCamera(52, 1, .3, 6000);
  W3 = { scene, camera, sun, SUN, TRAMS, ROPE, LABELS, ITM, HONKAN, castle, routeMap, nearRoad, merged, clouds };
}

// ---------------------------------------------------------------- 武将（よろい・かぶと・刀・旗）
function makeBushou() {
  const c = makeHi('bushou'); c.root.userData.isBushou = true;
  const lac = ctex(cvs(128, 128, (g, w, h) => { g.fillStyle = '#9a1f1f'; g.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) { g.fillStyle = '#5a0f12'; g.fillRect(0, j * 16 + 13, w, 3); g.fillStyle = '#1b1b20'; for (let i = 0; i < 16; i++) g.fillRect(i * 8 + 3, j * 16 + 3, 2, 9); } g.fillStyle = '#e3b33a'; for (let j = 0; j < 8; j += 2) for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 6, j * 16 + 6, 3, 3); }));
  const LAC = new THREE.MeshToonMaterial({ map: lac, gradientMap: GRAD }), BLK = toon('#1c1c22'), GLD = toon('#e8b923', { emissive: '#8a6a10', emissiveIntensity: .45 }), RED = toon('#a31f1f'), STL = toon('#dfe6ee', { emissive: '#6a7a8a', emissiveIntensity: .3 }), WHT = toon('#f4f1ea');
  const add = (par, g, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; par.add(o); return o; };
  // 胴
  const doG = new THREE.LatheGeometry([[.13, -.02], [.15, .1], [.2, .26], [.205, .36], [.17, .44]].map(p => new THREE.Vector2(p[0], p[1])), 18);
  add(c.torso, doG, LAC, 0, 0, 0, 0, 0, 0, 1.38, 1, 1.02);
  add(c.torso, new THREE.CircleGeometry(.06, 16), GLD, 0, .3, .215, 0, 0, 0);
  // 草摺（腰の 板）
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + .26, o = add(c.hips, BOX, LAC, Math.sin(a) * .2, -.13, Math.cos(a) * .15, .22 * Math.cos(a), a, -.22 * Math.sin(a) * 0, .13, .22, .03); o.rotation.order = 'YXZ'; o.rotation.set(-.2, a, 0); }
  // 袖（肩の 板）・籠手・すね当て
  for (const [S, sg] of [[c.L, 1], [c.R, -1]]) {
    add(S.sh, BOX, LAC, sg * .07, -.09, 0, 0, 0, sg * .22, .035, .24, .19);
    add(S.el, new THREE.CylinderGeometry(.05, .042, .22, 10), BLK, 0, -.12, 0);
    add(S.kn, new THREE.CylinderGeometry(.062, .05, .27, 10), BLK, 0, -.18, .01); add(S.kn, BOX, GLD, 0, -.12, .062, 0, 0, 0, .05, .02, .01);
  }
  // 兜
  const H = c.head;
  add(H, new THREE.SphereGeometry(.19, 20, 10, 0, TAU, 0, Math.PI / 2), BLK, 0, .19, -.01, 0, 0, 0, 1.05, .95, 1.08);
  add(H, new THREE.CylinderGeometry(.2, .3, .14, 20, 1, true, Math.PI * .3, Math.PI * 1.4), LAC, 0, .13, -.01, 0, 0, 0);
  add(H, new THREE.CylinderGeometry(.205, .205, .03, 20, 1, false, -Math.PI * .45, Math.PI * .9), BLK, 0, .2, .005, .2, 0, 0, 1, 1, 1.1);
  for (const s of [-1, 1]) { add(H, BOX, LAC, s * .2, .17, .07, 0, s * .9, 0, .08, .09, .015); add(H, new THREE.CylinderGeometry(.006, .02, .36, 6), GLD, s * .07, .38, .19, -.25, 0, -s * .42, 1, 1, .4); }
  add(H, new THREE.TorusGeometry(.055, .013, 6, 16, Math.PI), GLD, 0, .27, .2, 0, 0, Math.PI);
  // 面頬（口もとの 面）と ひげ
  add(H, new THREE.SphereGeometry(1, 14, 8, -Math.PI * .45, Math.PI * .9, Math.PI * .55, Math.PI * .4), RED, 0, .13, .005, 0, 0, 0, .148, .17, .155);
  for (const s of [-1, 1]) add(H, new THREE.CapsuleGeometry(.008, .05, 2, 6), WHT, s * .03, .085, .148, 0, 0, s * 1.2);
  // 刀（右手で ふりあげる）と さや
  const sw = new THREE.Group(); sw.position.set(0, -.27, .01); c.R.el.add(sw);
  add(sw, new THREE.CylinderGeometry(.018, .018, .2, 8), BLK, 0, 0, 0); add(sw, new THREE.CylinderGeometry(.045, .045, .012, 12), GLD, 0, -.1, 0);
  add(sw, BOX, STL, 0, -.56, .012, 0, 0, 0, .016, .86, .05); add(sw, BOX, toon('#ffffff', { emissive: '#bcd2e6', emissiveIntensity: .6 }), 0, -.56, .04, 0, 0, 0, .008, .84, .012); sw.rotation.x = -.35;
  add(c.hips, BOX, BLK, .2, -.02, -.05, 1.05, 0, -.15, .035, .72, .045);
  // 旗指物
  const flag = new THREE.Group(); flag.position.set(0, .3, -.22); c.torso.add(flag);
  add(flag, new THREE.CylinderGeometry(.012, .012, 1.5, 6), toon('#3a2a1c'), 0, .7, 0);
  const ft = ctex(cvs(128, 256, (g, w, h) => { g.fillStyle = '#b3211d'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(64, 90, 40, 0, TAU); g.fill(); g.fillStyle = '#b3211d'; g.font = `900 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('待', 64, 92); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, 10); }), false);
  const fm = add(flag, new THREE.PlaneGeometry(.4, .8), new THREE.MeshToonMaterial({ map: ft, gradientMap: GRAD, side: THREE.DoubleSide }), 0, 1.02, -.02, 0, Math.PI, 0);
  c.flag = flag; c.flagM = fm; c.sword = sw;
  return c;
}

// ---------------------------------------------------------------- 音
let ac = null, muted = false;
function tone(f, d, type = 'triangle', vol = .08, slide = 0, delay = 0) {
  if (muted) return;
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); } catch (e) { /* 音なし */ }
}
const sfxStep = (foot, c) => { const p = (foot === 'L' ? 320 : 410) + Math.min(260, c * 14); tone(p, .06, 'triangle', .08, p * 1.25); };
const taiko = (v = .3) => { tone(90, .22, 'sine', v, 45); tone(160, .06, 'square', v * .12, 80); };

// ---------------------------------------------------------------- 走る しくみ
let ctx = null, onExit = null, st = null, raf = 0, last = 0, acc = 0, wired = false, hero = null, bushou = null, heroKey = '';
const SAY = { go: ['まてーい！', 'にがさんぞ〜！'], near: ['つかまえたぞ〜！', 'もう すぐ そこじゃ！', 'まてまて〜い！'], far: ['うおおお！ まてい！', 'どこへ 行く〜！', 'にがすものか！'], fork: ['そっちか！', 'む、 道が わかれておる！'], item: ['ずるいぞ〜！'], idle: ['はぁ、はぁ… まだまだ！', 'わしから にげられると 思うな！', '道後の 湯は わしのものじゃ！'] };
function fresh() {
  for (const f of Object.values(FORK)) f.sel = 0;
  const M = { ...BASE_M, ...(ctx.mods || {}) };
  return { phase: 'intro', t: 0, introT: 0, cdT: 0, spd: 0, combo: 0, steps: 0, alts: 0, same: 0, lastFoot: null, lastStepAt: 0, ivl: 700, kmh: 0, maxKmh: 0, M,
    path: [{ e: EBY.pre, s0: -EBY.pre.len }, { e: EBY.e0, s0: 0 }], s: 0, sb: -START_GAP, vb: 0, minGap: START_GAP, boostT: 0, got: new Set(), sayT: 4, sayKey: '', dashT: 0, dashCd: 14,
    yaw: 0, camYaw: 0, camPos: null, camLook: null, endT: 0, result: null, lastEdge: 'e0', route: ['本丸広場'], heart: 0, forkSaid: '' };
}
function segAt(s) { const p = st.path; for (let i = p.length - 1; i >= 0; i--) if (s >= p[i].s0 || i === 0) return p[i]; return p[0]; }
function posAt(s, o = { ...P0 }) { const g = segAt(s); onEdge(g.e, s - g.s0, o); o.y = roadY(o.x, o.z); o.e = g.e; o.u = s - g.s0; return o; }
// プレイヤーの 先の 点（まだ 通っていない 分かれ道は 今えらんでいる ほう）
function ahead(d) {
  const g = st.path[st.path.length - 1]; let e = g.e, u = st.s - g.s0 + d;
  for (let k = 0; k < 6 && u > e.len; k++) { const n = e.b, outs = OUT[n]; if (!outs) { u = e.len; break; } u -= e.len; e = FORK[n] ? FORK[n].outs[FORK[n].sel] : outs[0]; }
  const o = onEdge(e, u, { ...P0 }); o.y = roadY(o.x, o.z); return o;
}
function nextFork() {
  const g = st.path[st.path.length - 1]; let e = g.e, d = e.len - (st.s - g.s0);
  for (let k = 0; k < 6; k++) { const n = e.b; if (FORK[n]) return { f: FORK[n], d }; const outs = OUT[n]; if (!outs) return null; e = outs[0]; d += e.len; }
  return null;
}
function remain() { const g = st.path[st.path.length - 1]; return Math.max(0, g.e.len - (st.s - g.s0) + (DIST[g.e.b] || 0)); }
const comboMul = () => 1 + Math.min(st.M.cap, st.combo * st.M.per);

// カメラ（camera.js）からの 一歩。準備画面では 左右 2歩 つづけて ふむと スタート
export function chaseCamStep(foot) {
  if (!st) return;
  if (st.phase === 'intro') { const n = performance.now(); st.camPre = (n - (st.camPreT || 0) < 2200 ? st.camPre || 0 : 0) + 1; st.camPreT = n; st.camPreF = foot; if (st.camPre < 2) { footUI(foot); sfxStep(foot, 0); return; } }
  stepFoot(foot, 'cam');
}
function stepFoot(foot, src = 'key') {
  if (!st || st.phase === 'result' || st.phase === 'caught' || st.phase === 'goal') return;
  const n = performance.now(), manual = src !== 'cam';
  if (manual) { if (n - (st['bt' + foot] || 0) < 133) return; st['bt' + foot] = n; }
  footUI(foot);
  if (st.phase === 'intro') { sfxStep(foot, 0); countdown(); return; }
  if (st.phase !== 'run') { sfxStep(foot, 0); return; }
  const M = st.M; let kk = (manual ? .9 : 1) * M.pow;
  if (st.steps) st.ivl = st.ivl * .6 + Math.min(700, n - st.lastStepAt) * .4;
  st.steps++; st.lastStepAt = n;
  const alt = st.lastFoot !== foot; if (alt && st.lastFoot) st.alts++; st.lastFoot = foot;
  const cs = 1 + (M.pow - 1) * .7;
  if (alt) { st.combo++; st.spd = Math.min((10 + Math.min(5, st.combo * .22)) * cs, st.spd + (1.7 + Math.min(1.6, st.combo * .1)) * kk); }
  else { st.combo = M.recover ? Math.floor(st.combo / 2) : 0; st.spd = Math.min(8.5 * cs, st.spd + 1.25 * kk); st.same++; if (st.same % 4 === 1) banner('左右 こうごに！', 700, 'small'); }
  sfxStep(foot, st.combo);
}
function footUI(foot) {
  const el = $(foot === 'L' ? '#cL' : '#cR'); el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 90);
  if (st && st.phase === 'run') { $('#cL').classList.toggle('next', foot === 'R'); $('#cR').classList.toggle('next', foot === 'L'); }
}
function chooseFork(i) {
  if (!st || st.phase !== 'run' && st.phase !== 'countdown') return;
  const nf = nextFork(); if (!nf || nf.d > 90) return;
  if (nf.f.sel !== i) { nf.f.sel = i; tone(i ? 700 : 560, .08, 'triangle', .08, i ? 900 : 700); }
  forkUI(nf, true);
}
let bannerT = 0;
function banner(t, ms = 1000, cls = '') { const b = $('#cBanner'); b.textContent = t; b.className = cls; void b.offsetWidth; b.classList.add('pop'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.add('hide'), ms); }
function say(key, force) {
  if (!st || (!force && st.sayT > 0)) return; const a = SAY[key]; let t = pick(a); if (a.length > 1 && t === st.sayKey) t = pick(a); st.sayKey = t;
  const el = $('#cSay'); el.textContent = t; el.classList.remove('hide'); st.sayShow = 2.2; st.sayT = 5 + R(0, 3);
}
function countdown() {
  if (st.phase !== 'intro') return;
  st.phase = 'countdown'; st.cdT = 0; st.cd = 3; banner('3', 800); tone(440, .13); taiko(.35);
  $('#cReady').classList.add('hide'); moveCam(true);
}

// 60回／秒で 計算
function tick(dt) {
  if (st.phase === 'intro') { st.introT += dt; return; }
  if (st.phase === 'countdown') {
    st.cdT += dt; const c = 3 - Math.floor(st.cdT);
    if (c !== st.cd) { st.cd = c; if (c > 0) { banner(String(c), 800); tone(440, .13); taiko(.35); } else { st.phase = 'run'; st.t = 0; banner('GO!!', 900); tone(880, .25, 'triangle', .11); taiko(.5); say('go', true); $('#cL').classList.add('next'); $('#cR').classList.add('next'); } }
    return;
  }
  if (st.phase === 'caught' || st.phase === 'goal' || st.phase === 'result') { st.endT += dt; return; }
  if (st.phase !== 'run') return;
  st.t += dt; st.sayT -= dt; if (st.sayShow > 0 && (st.sayShow -= dt) <= 0) $('#cSay').classList.add('hide');
  const M = st.M, now = performance.now(), gap0 = now - st.lastStepAt, I = Math.max(st.ivl, gap0);
  st.spd *= 1 - (M.loss + M.slow * Math.min(1.6, Math.max(0, (I - M.slowAt) / 260)));
  if (gap0 > M.keep) st.combo = 0;
  if (st.spd < .05) { st.spd = 0; st.combo = 0; }
  if (st.boostT > 0) st.boostT -= dt;
  const seg = st.path[st.path.length - 1], mod = seg.e.spd * (st.boostT > 0 ? 1.4 : 1);
  const vr = st.spd * comboMul() * mod, v = vr * K;
  st.kmh += (vr * 3.6 - st.kmh) * .12; if (vr * 3.6 > st.maxKmh) st.maxKmh = vr * 3.6;
  st.s += v * dt;
  // 分かれ道・つぎの 道へ
  for (let k = 0; k < 3; k++) {
    const g = st.path[st.path.length - 1]; if (st.s < g.s0 + g.e.len) break;
    const n = g.e.b;
    if (n === 'G') { st.s = g.s0 + g.e.len; finish(true); return; }
    const ne = FORK[n] ? FORK[n].outs[FORK[n].sel] : OUT[n][0];
    st.path.push({ e: ne, s0: g.s0 + g.e.len }); st.route.push(ne.name);
    banner('📍 ' + ne.name, 1400, 'place'); if (FORK[n]) { tone(660, .1, 'triangle', .08, 990); st.forkSaid = n; setTimeout(() => say('fork'), 900); }
  }
  // アイテム
  const cur = st.path[st.path.length - 1];
  W3.ITM.forEach((it, i) => { if (st.got.has(i) || it.eo !== cur.e) return; if (st.s - cur.s0 >= it.u) { st.got.add(i); st.boostT = it.t; it.s.visible = false; banner(`${it.icon} ${it.name}！ ${it.t}秒 スピードアップ！`, 1500, 'small'); [660, 880, 1175, 1568].forEach((f, j) => tone(f, .14, 'triangle', .09, 0, j * .06)); say('item'); } });
  // 武将
  const gap = st.s - st.sb;
  if (st.t > 1.4) {
    if (st.dashCd > 0) st.dashCd -= dt; else if (st.dashT <= 0 && gap > 10) { st.dashT = 2.2; st.dashCd = R(12, 18); say('far', true); taiko(.4); }
    if (st.dashT > 0) st.dashT -= dt;
    // 武将の 速さ：ふつうは 5.6→6.8m/秒。はなれるほど 速くなって ずっと うしろに ついてくる（ときどき ダッシュ）
    const bseg = segAt(st.sb), base = 5.6 + 1.2 * sstep(0, 90, st.t), rub = clamp((gap - 8) * .5, -1.5, 14);
    st.vb = Math.max(1.5, (base + rub) * (st.dashT > 0 ? 1.3 : 1) * (.65 + .35 * bseg.e.spd));
    st.sb = Math.min(st.s, st.sb + st.vb * dt);
  } else st.vb = 0;
  const g2 = st.s - st.sb; if (g2 < st.minGap) st.minGap = g2;
  if (g2 < 5) say('near'); else if (st.sayT < -4) say('idle');
  st.heart -= dt; if (g2 < 8 && st.heart <= 0) { taiko(.16 + (8 - g2) * .04); st.heart = .25 + g2 * .06; }
  if (g2 < CATCH) finish(false);
}
function finish(escaped) {
  st.phase = escaped ? 'goal' : 'caught'; st.endT = 0; $('#cFork').classList.add('hide');
  if (escaped) { banner('にげきった！', 1800); [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .22, 'triangle', .11, 0, i * .09)); $('#cSay').textContent = 'む、むねん…！'; $('#cSay').classList.remove('hide'); st.sayShow = 3; }
  else { banner('つかまった！', 1800, 'bad'); tone(220, .5, 'sawtooth', .1, 90); taiko(.6); $('#cSay').textContent = 'つかまえたぞ〜！'; $('#cSay').classList.remove('hide'); st.sayShow = 3; }
  const gap = Math.max(0, st.s - st.sb), ec = escaped ? 70 + (gap > 40 ? 30 : gap > 20 ? 15 : 0) : 0, ep = escaped ? 40 : 0;
  st.result = { escaped, time: st.t, gap, minGap: st.minGap, ec, ep, dist: st.s, left: remain(), route: st.route.slice(), steps: st.steps, alts: st.alts, maxKmh: st.maxKmh };
  setTimeout(() => showEnd(), 2300);
}
function showEnd() {
  if (!st || !st.result) return; st.phase = 'result';
  const r = st.result, g = ctx.onResult ? ctx.onResult(r) : null, left = ctx.tickets ? ctx.tickets() : 0;
  $('#cEndCard').classList.toggle('lose', !r.escaped);
  $('#cEndBadge').textContent = r.escaped ? '松山城 脱出 せいこう！' : '武将に つかまった…';
  $('#cEndTitle').textContent = r.escaped ? 'にげきった！' : 'ざんねん！';
  $('#cResTime').textContent = fmtT(r.time);
  $('#cResGap').textContent = r.escaped ? Math.round(r.gap) + 'm' : 'あと ' + Math.round(r.left) + 'm';
  $('#cResGapL').textContent = r.escaped ? '武将との きょり' : 'ゴールまで';
  $('#cResMin').textContent = r.minGap.toFixed(1) + 'm';
  $('#cResMax').textContent = Math.round(r.maxKmh) + 'km/h';
  $('#cRoute').innerHTML = r.route.map(n => `<span>${esc(n)}</span>`).join('<i>→</i>') + (r.escaped ? '<i>→</i><span class="goal">♨ 道後温泉本館</span>' : '');
  const rw = $('#cReward');
  if (ctx.free) rw.className = 'rReward hide'; // 体験版：チケット・ごほうびは ない
  else if (r.escaped && g) { rw.className = 'rReward'; rw.innerHTML = `<span class="rwL">ごほうび</span><span class="rwI">コイン <b>+${g.ec}</b></span><span class="rwI">ポイント <b>+${g.ep}</b></span>`; }
  else { rw.className = 'rReward off'; rw.innerHTML = '<span class="rwL">チケットは へっていないよ。もう一回 チャレンジ！</span>'; }
  $('#cEndSay').textContent = r.escaped ? `「む、むねん…！ 道後温泉まで にげきるとは、あっぱれじゃ！」${r.minGap < 4 ? '（あぶなかった〜！）' : ''}` : r.left < 250 ? '「ふはは、つかまえたぞ！ あと少しじゃったのう。左右 こうごに ふむと 速く 走れるぞ。」' : '「ふはは、つかまえたぞ！ 分かれ道は 近い ほうを えらぶと よいかもしれんぞ。」';
  const again = $('#cAgain'); again.classList.toggle('hide', r.escaped && !(left > 0)); again.querySelector('small').textContent = ctx.free ? '' : r.escaped ? `（チケット のこり ${left}まい）` : '（チケットは へらない）'; $('#cHome').textContent = ctx.homeTxt || 'もどる';
  $('#cEnd').classList.remove('hide'); setTimeout(() => (again.classList.contains('hide') ? $('#cHome') : again).focus(), 50);
}
function forkUI(nf, force) {
  const box = $('#cFork');
  if (!nf || nf.d > 85 || st.phase !== 'run' && st.phase !== 'countdown') { if (!box.classList.contains('hide')) box.classList.add('hide'); return; }
  const f = nf.f, key = f.n + ':' + f.sel;
  if (box.classList.contains('hide')) { box.classList.remove('hide'); if (st.phase === 'run') { tone(988, .09, 'triangle', .07); tone(1318, .12, 'triangle', .07, 0, .1); } }
  $('#cForkD').textContent = Math.max(0, Math.round(nf.d));
  if (!force && box.dataset.k === key) return; box.dataset.k = key;
  $('#cForkQ').textContent = `${NODE_NAME[f.n] || ''}で 道が 二つに わかれる！` + (camPose() ? '（手を あげて えらぶ）' : '');
  f.outs.forEach((e, i) => { const b = $('#cF' + i); b.classList.toggle('on', f.sel === i); b.querySelector('b').textContent = e.name; const sm = b.querySelector('small'); sm.textContent = e.hint || ''; sm.className = /近/.test(e.hint) ? 'near' : 'far'; });
}

// ---------------------------------------------------------------- 画面（毎フレーム）
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
let mapBase = null;
const MAPB = { x0: -50, x1: 830, z0: -330, z1: 170 };
function drawMapBase() {
  const c = $('#cMap'), w = c.width, h = c.height, g = c.getContext('2d'), sx = w / (MAPB.x1 - MAPB.x0), sz = h / (MAPB.z1 - MAPB.z0), s = Math.min(sx, sz), ox = (w - (MAPB.x1 - MAPB.x0) * s) / 2, oz = (h - (MAPB.z1 - MAPB.z0) * s) / 2;
  const T = (x, z) => [ox + (x - MAPB.x0) * s, oz + (z - MAPB.z0) * s]; mapBase = { T, s };
  const b = document.createElement('canvas'); b.width = w; b.height = h; const q = b.getContext('2d');
  q.fillStyle = '#f2eee3'; q.fillRect(0, 0, w, h);
  q.fillStyle = '#b9d9a0'; q.beginPath(); q.arc(...T(HCX, HCZ), 130 * s, 0, TAU); q.fill(); q.fillStyle = '#dccfae'; q.beginPath(); q.arc(...T(HCX, HCZ), 30 * s, 0, TAU); q.fill();
  q.fillStyle = '#b9d9a0'; q.beginPath(); q.arc(...T(PKX, PKZ), 58 * s, 0, TAU); q.fill(); q.strokeStyle = '#7fb6d6'; q.lineWidth = Math.max(2, 9 * s); q.beginPath(); q.arc(...T(PKX, PKZ), 54 * s, 0, TAU); q.stroke();
  q.lineCap = q.lineJoin = 'round';
  for (const e of EDGES) { q.strokeStyle = e.tram ? '#9aa1ab' : '#b3a68f'; q.lineWidth = Math.max(2.4, e.w * s * 1.1); q.beginPath(); for (let i = 0; i <= e.n; i += 2) { const p = T(e.x[i], e.z[i]); i ? q.lineTo(...p) : q.moveTo(...p); } const p = T(e.x[e.n], e.z[e.n]); q.lineTo(...p); q.stroke(); }
  q.font = `800 ${Math.round(11 * (w / 230))}px ${FONT}`; q.fillStyle = '#1b2847'; q.textAlign = 'center';
  q.fillText('🏯', ...T(-16, -20)); q.fillText('♨', ...T(790, -296));
  q.fillStyle = '#6a7488'; q.font = `700 ${Math.round(9 * (w / 230))}px ${FONT}`; q.fillText('松山城', ...T(-10, 60)); q.fillText('大街道', ...T(160, 150)); q.fillText('道後', ...T(770, -320 + 10));
  mapBase.img = b;
}
function drawMap() {
  const c = $('#cMap'), g = c.getContext('2d'); if (!mapBase) drawMapBase(); const { T, s } = mapBase;
  g.drawImage(mapBase.img, 0, 0);
  // 通った 道と、えらんでいる 先の 道
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#f7931e'; g.lineWidth = Math.max(3, 5 * s);
  g.beginPath(); let first = true; for (const p of st.path) { if (p.e.id === 'pre') continue; for (let i = 0; i <= p.e.n; i += 2) { const q = T(p.e.x[i], p.e.z[i]); first ? g.moveTo(...q) : g.lineTo(...q); first = false; } } g.stroke();
  const nf = nextFork(); if (nf) { for (let i = 0; i < 2; i++) { const e = nf.f.outs[i]; g.strokeStyle = nf.f.sel === i ? 'rgba(247,147,30,.55)' : 'rgba(27,40,71,.18)'; g.setLineDash(nf.f.sel === i ? [] : [4, 4]); g.beginPath(); for (let k = 0; k <= e.n; k += 2) { const q = T(e.x[k], e.z[k]); k ? g.lineTo(...q) : g.moveTo(...q); } g.stroke(); } g.setLineDash([]); }
  const b = posAt(st.sb), p = posAt(st.s);
  g.fillStyle = '#c0392b'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(...T(b.x, b.z), 5, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#f7931e'; g.beginPath(); g.arc(...T(p.x, p.z), 6, 0, TAU); g.fill(); g.stroke();
}
function resize() {
  const r = ctx.renderer, sz = r.getSize(V1); W3.camera.aspect = sz.x / Math.max(1, sz.y); W3.camera.updateProjectionMatrix();
}
let hudT = 0, lastHud = {};
function setTxt(id, v) { if (lastHud[id] === v) return; lastHud[id] = v; $(id).textContent = v; }
function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; acc += dt;
  while (acc >= 1 / 60) { tick(1 / 60); acc -= 1 / 60; }
  const { scene, camera, sun, SUN } = W3, t = now / 1000;
  resize();
  // 主人公
  const p = posAt(st.s), ay = Math.atan2(p.tx, p.tz);
  let dy = ay - st.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); st.yaw += dy * Math.min(1, dt * 9);
  const vr = st.phase === 'run' ? st.spd * comboMul() * K * p.e.spd * (st.boostT > 0 ? 1.4 : 1) : 0;
  hero.root.position.set(p.x, p.y + .03, p.z); hero.root.rotation.y = st.yaw;
  ctx.animChar(hero, dt, st.phase === 'caught' ? 0 : vr, false, t);
  if (st.phase === 'caught') { hero.root.rotation.y = st.yaw + Math.PI * Math.min(1, st.endT * 2); }
  // 武将
  const b = posAt(st.sb), by = Math.atan2(b.tx, b.tz);
  bushou.root.position.set(b.x, b.y + .03, b.z);
  if (st.phase === 'caught') { bushou.root.lookAt(p.x, b.y + .03, p.z); } else bushou.root.rotation.y = by;
  const bv = st.phase === 'run' ? st.vb : st.phase === 'goal' ? Math.max(0, 3 - st.endT * 2) : 0;
  ctx.animChar(bushou, dt, bv, false, t);
  // 刀を ふりあげる
  bushou.R.sh.rotation.set(-2.5 + Math.sin(t * 9) * .25 * (bv > .5 ? 1 : .2), 0, -.25); bushou.R.el.rotation.x = -.5;
  bushou.flag.rotation.z = Math.sin(t * 6) * .05; bushou.flagM.rotation.x = Math.sin(t * 9) * .12;
  if (st.phase === 'goal') { bushou.L.sh.rotation.set(-.2, 0, .1); bushou.R.sh.rotation.set(-.2, 0, -.2); }
  // 電車・ロープウェイ
  for (const tr of W3.TRAMS) { tr.s += tr.v * dt; if (tr.s < 0 || tr.s > tr.L) { tr.v *= -1; tr.s = clamp(tr.s, 0, tr.L); }
    let u = tr.s, e = tr.es[0]; for (const ee of tr.es) { e = ee; if (u <= ee.len) break; u -= ee.len; } const q = onEdge(e, u, { ...P0 }); tr.g.position.set(q.x - q.tz * tr.off, roadY(q.x, q.z), q.z + q.tx * tr.off); tr.g.rotation.y = Math.atan2(q.tx, q.tz); }
  for (const c of W3.ROPE.cars) { c.t = (c.t + dt * .025) % 2; const k = c.t < 1 ? c.t : 2 - c.t; c.g.position.lerpVectors(W3.ROPE.a, W3.ROPE.b, c.s > 0 ? k : 1 - k).add(c.o); }
  for (const it of W3.ITM) if (it.s.visible) { it.s.position.y = it.y0 + Math.sin(t * 3 + it.u) * .25; }
  // 分かれ道の 矢印
  const nf = (st.phase === 'run' || st.phase === 'countdown') ? nextFork() : null;
  for (const f of Object.values(FORK)) f.arrows.forEach((a, i) => {
    const on = f.sel === i, cur = nf && nf.f === f, k = cur ? (on ? 1.45 : .8) : .9;
    a.g.scale.setScalar(lerp(a.g.scale.x, k, Math.min(1, dt * 8)));
    a.g.position.y = a.y0 + (on && cur ? .6 + Math.abs(Math.sin(t * 4)) * .8 : .3);
    a.m.material.color.set(on ? '#ff8a1e' : '#ffffff'); a.m.material.emissive.set(on ? '#ff6a00' : '#555555'); a.m.material.opacity = on || !cur ? 1 : .6;
  });
  // カメラ
  let cp, cl;
  // うしろの 武将も 画面に 入るように、道の 上を 武将の さらに うしろから 追う（かどで 建物に かくれるときは 近づく）
  const gap = st.s - st.sb, fwdP = ahead(6), fx = fwdP.x - p.x, fz = fwdP.z - p.z, fl = Math.hypot(fx, fz) || 1;
  let cy = Math.atan2(fx / fl, fz / fl); if (st.camYaw == null) st.camYaw = cy; let dc = cy - st.camYaw; dc = Math.atan2(Math.sin(dc), Math.cos(dc)); st.camYaw += dc * Math.min(1, dt * 2.6);
  let D = clamp(gap + 6.5, 8, 26), cq = null;
  for (let k = 0; k < 9; k++) { cq = posAt(Math.max(st.s - D, st.path[0].s0 + .1)); let ok = true; for (let j = 1; j < 6 && ok; j++) { const x = lerp(cq.x, p.x, j / 6), z = lerp(cq.z, p.z, j / 6); if (!W3.nearRoad(x, z, 2.5)) ok = false; } if (ok || D <= 8) break; D -= 2; }
  const chaseP = V1.set(cq.x, 0, cq.z); chaseP.y = Math.max(cq.y + 2.7 + D * .1, p.y + 2.2 + D * .07, gy(cq.x, cq.z) + 2);
  const bq = posAt(st.sb), lk = D > gap + 2 ? .62 : 1; const chaseL = V2.set(lerp(bq.x, p.x, lk) + Math.sin(st.camYaw) * 1.5, lerp(bq.y, p.y, lk) + 1.15, lerp(bq.z, p.z, lk) + Math.cos(st.camYaw) * 1.5); st.camD = lerp(st.camD || D, D, Math.min(1, dt * 3));
    // 全体マップ：準備画面に かくれない 場所に ルート全体が 入るように
  const asp = camera.aspect, FR = freeArea(), od = Math.max(960 / FR.fw / (.728 * asp), 480 / FR.fh / .728), oa = -.1 + Math.sin(t * .09) * .1, OV = new THREE.Vector3(380 + Math.sin(oa) * od * .5, od * .866, -80 + Math.cos(oa) * od * .5), OL = new THREE.Vector3(380, 0, -80);
  if (st.phase === 'intro') { cp = OV; cl = OL; }
  else if (st.phase === 'countdown') { const k = sstep(0, 2.9, st.cdT), arc = Math.sin(k * Math.PI) * 60; cp = V3.lerpVectors(OV, chaseP, k); cp.y += arc; cl = new THREE.Vector3().lerpVectors(OL, chaseL, k); }
  else if (st.phase === 'caught' || (st.phase === 'result' && st.result && !st.result.escaped)) { const a = st.camYaw + Math.PI / 2 + Math.min(1, st.endT * .5) * .9; cp = new THREE.Vector3(p.x + Math.sin(a) * 6, p.y + 2.6, p.z + Math.cos(a) * 6); cl = new THREE.Vector3((p.x + b.x) / 2, p.y + 1.2, (p.z + b.z) / 2); }
  else if (st.phase === 'goal' || st.phase === 'result') { // ゴール：本館を ななめ前から 見る
    const k = sstep(0, 2.2, st.endT), hp = W3.HONKAN.position, gx = NODES.G[0], gz = NODES.G[1], ax = gx - hp.x, az = gz - hp.z, al = Math.hypot(ax, az) || 1, ux = ax / al, uz = az / al, c7 = Math.cos(.85), s7 = Math.sin(.85);
    const dx = ux * c7 - uz * s7, dz = ux * s7 + uz * c7;
    cp = new THREE.Vector3().lerpVectors(chaseP, new THREE.Vector3(gx + dx * 16 + ux * 3, hp.y + 9, gz + dz * 16 + uz * 3), k); cl = new THREE.Vector3().lerpVectors(chaseL, new THREE.Vector3(lerp(gx, hp.x, .45), hp.y + 5, lerp(gz, hp.z, .45)), k); }
  else { cp = chaseP; cl = chaseL; if (gap < 4) { cp = cp.clone(); cp.x += Math.sin(t * 50) * .05 * (4 - gap); cp.y += Math.cos(t * 43) * .05 * (4 - gap); } }
  if (st.dbgCam) { cp = new THREE.Vector3(...st.dbgCam[0]); cl = new THREE.Vector3(...st.dbgCam[1]); }
  if (!st.camPos) { st.camPos = cp.clone(); st.camLook = cl.clone(); }
  const sm = st.phase === 'run' ? 1 - Math.exp(-dt * 7) : st.phase === 'countdown' || st.phase === 'intro' ? 1 : 1 - Math.exp(-dt * 4);
  st.camPos.lerp(cp, sm); st.camLook.lerp(cl, sm);
  camera.position.copy(st.camPos); camera.lookAt(st.camLook);
  const runFov = clamp(54 - ((st.camD || 8) - 8) * 1.0, 38, 54) + (st.phase === 'run' ? clamp(vr - 6, 0, 6) * .7 : 0);
  camera.fov = st.phase === 'intro' ? 40 : st.phase === 'countdown' ? lerp(40, runFov, sstep(0, 2.6, st.cdT)) : runFov;
  { // 全体マップの ときは 準備画面を よけて 地図を ずらす／走るときは 足ボタンを よけて 少し 上に
    const sz = ctx.renderer.getSize(V3), k = st.phase === 'intro' ? 1 : st.phase === 'countdown' ? 1 - sstep(0, 2.6, st.cdT) : 0;
    const ox = FR.ox * k, oy = FR.oy * k + .1 * (1 - k);
    camera.setViewOffset(sz.x, sz.y, sz.x * ox, sz.y * oy, sz.x, sz.y); }
  scene.fog.near = st.phase === 'intro' || st.phase === 'countdown' && st.cdT < 1.2 ? 4000 : 420; scene.fog.far = scene.fog.near === 4000 ? 9000 : 2300;
  W3.clouds.visible = st.phase !== 'intro' && !(st.phase === 'countdown' && st.cdT < 1.4);
  $('#chase').classList.toggle('isIntro', st.phase === 'intro');
  camera.updateProjectionMatrix();
  W3.routeMap.visible = st.phase === 'intro' || (st.phase === 'countdown' && st.cdT < 1.6);
  $('#cDir').classList.toggle('hide', st.phase === 'intro' || st.phase === 'goal' || st.phase === 'result' || st.phase === 'caught');
  // 影は 主人公の まわりだけ
  const focus = st.phase === 'intro' ? OL : p; sun.target.position.set(focus.x, focus.y || 0, focus.z); sun.position.copy(sun.target.position).addScaledVector(SUN, 200);
  // 地名の 札（いつも 同じくらいの 大きさに 見える）
  for (const L of W3.LABELS) { const d = camera.position.distanceTo(L.s.position), k = st.phase === 'intro' || st.phase === 'countdown' && st.cdT < 1.5 ? .728 * clamp(.022 + .03 * Math.min(FR.fw, FR.fh * 1.2), .022, .042) : .03; const h = d * k; L.s.scale.set(h * L.s.userData.ar, h, 1); L.s.material.opacity = st.phase === 'run' ? clamp((d - 40) / 60, 0, L.goal ? 1 : .85) : 1; }
  ctx.renderer.render(scene, camera);
  // HUD
  hudT -= dt; if (hudT <= 0) { hudT = .08;
    setTxt('#cTime', st.t.toFixed(1)); setTxt('#cLeft', String(Math.round(remain()))); setTxt('#cKmh', String(Math.round(st.kmh)));
    const gg = Math.max(0, gap); setTxt('#cGap', gg < 10 ? gg.toFixed(1) : String(Math.round(gg)));
    $('#cGapBar').style.width = (clamp(1 - gg / 40, 0, 1) * 100).toFixed(1) + '%'; $('#cDanger').classList.toggle('hot', gg < 5);
    if (st.phase === 'run' || st.phase === 'countdown' || st.phase === 'intro') drawMap();
    forkUI(nf);
    $('#cVig').style.opacity = st.phase === 'run' ? clamp((7 - gg) / 5, 0, 1).toFixed(2) : st.phase === 'caught' ? '1' : '0';
    $('#cBoost').classList.toggle('hide', !(st.boostT > 0 && st.phase === 'run'));
  }
  // 進む 向きの 矢印（いつも 出す）
  { const a2 = ahead(st.phase === 'run' ? 22 : 12), cf = V1.subVectors(st.camLook, st.camPos); const ca = Math.atan2(cf.x, cf.z), ta = Math.atan2(a2.x - p.x, a2.z - p.z); let rel = ca - ta; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const deg = clamp(rel * 180 / Math.PI, -150, 150); $('#cDirA').style.transform = `rotate(${deg.toFixed(0)}deg)`;
    const nfd = nf && nf.d < 85 ? nf : null;
    setTxt('#cDirT', nfd ? `あと ${Math.max(0, Math.round(nfd.d))}m で 分かれ道（${nfd.f.sel ? '右' : '左'}へ）` : Math.abs(deg) < 18 ? 'まっすぐ' : deg > 0 ? (deg > 60 ? '右へ まがる' : 'ななめ右') : (deg < -60 ? '左へ まがる' : 'ななめ左')); }
  // 武将の ふきだし
  if (!$('#cSay').classList.contains('hide')) { V1.set(b.x, b.y + 2.6, b.z).project(camera); const el = $('#cSay'), sw = innerWidth, sh = innerHeight;
    if (V1.z > 1 || Math.abs(V1.x) > 1.05 || V1.y < -1.1) { el.style.left = sw / 2 + 'px'; el.style.top = (sh - 150) + 'px'; el.classList.add('back'); } else { el.style.left = clamp((V1.x * .5 + .5) * sw, 90, sw - 90) + 'px'; el.style.top = clamp((-V1.y * .5 + .5) * sh, 90, sh - 140) + 'px'; el.classList.remove('back'); } }
}

// 準備画面と 上の 表示に かくれない 部分（全体マップを ここに 出す）
let frC = null, frT = 0;
function freeArea() {
  const now = performance.now(); if (frC && now - frT < 400) return frC; frT = now;
  const W = innerWidth, H = innerHeight, r = $('#cReady').getBoundingClientRect(), top = 64, bot = H - (H < 540 ? 84 : 110);
  let x0 = 0, x1 = W, y0 = top, y1 = bot;
  if (r.width && !$('#cReady').classList.contains('hide')) { if (r.right < W * .6 && r.width < W * .55) x0 = r.right + 6; else y1 = Math.min(y1, r.top - 4); }
  const fw = Math.max(.25, (x1 - x0) / W), fh = Math.max(.18, (y1 - y0) / H);
  return frC = { fw, fh, ox: -((x0 + x1) / 2 - W / 2) / W, oy: (H / 2 - (y0 + y1) / 2) / H };
}
// ---------------------------------------------------------------- カメラの 枠（足の 読みとりは あとで）
function moveCam(mini) {
  const el = $('#cCam'), a = el.getBoundingClientRect();
  (mini ? $('#chase') : $('#cCamSlot')).appendChild(el); el.classList.toggle('mini', mini);
  const b = el.getBoundingClientRect(); if (!a.width || !b.width) return;
  el.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

function wire() {
  if (wired) return; wired = true;
  const press = (id, foot) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); stepFoot(foot); });
  press('#cL', 'L'); press('#cR', 'R');
  $('#cF0').addEventListener('click', () => chooseFork(0)); $('#cF1').addEventListener('click', () => chooseFork(1));
  $('#cStart').addEventListener('click', () => { if (st && st.phase === 'intro') countdown(); });
  $('#cQuit').addEventListener('click', () => close());
  $('#cMute').addEventListener('click', () => { muted = !muted; $('#cMute').classList.toggle('off', muted); $('#cMute').setAttribute('aria-pressed', String(muted)); });
  $('#cAgain').addEventListener('click', () => again());
  $('#cHome').addEventListener('click', () => close());
  addEventListener('keydown', e => {
    if (!st || $('#chase').classList.contains('hide')) return;
    if (['KeyA', 'KeyD', 'KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') stepFoot('L');
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') stepFoot('R');
    else if (e.code === 'KeyQ' || e.code === 'Digit1') chooseFork(0);
    else if (e.code === 'KeyE' || e.code === 'Digit2') chooseFork(1);
    else if (e.code === 'Escape') close();
    else if ((e.code === 'Enter' || e.code === 'Space') && st.phase === 'intro') countdown();
    else if ((e.code === 'Enter' || e.code === 'Space') && st.phase === 'result') { const f = document.activeElement; if (f && f.id === 'cHome') close(); else if (!$('#cAgain').classList.contains('hide')) again(); else close(); }
  }, true);
}
function begin() {
  st = fresh(); last = performance.now(); acc = 0; lastHud = {};
  for (const it of W3.ITM) it.s.visible = true;
  $('#cEnd').classList.add('hide'); $('#cReady').classList.remove('hide'); $('#cFork').classList.add('hide'); $('#cSay').classList.add('hide'); $('#cBanner').classList.add('hide');
  $('#cL').classList.remove('next'); $('#cR').classList.remove('next');
  if ($('#cCam').classList.contains('mini')) moveCam(false);
  const p = posAt(0); st.yaw = Math.atan2(p.tx, p.tz); st.camYaw = null;
}
function again() { if (!st) return; begin(); }
function close() {
  if (!st) return; const res = st.result; st = null; cancelAnimationFrame(raf); camDetach();
  if (onExit) onExit(res, () => { $('#chase').classList.add('hide'); });
}
export function openChase(c, exit) {
  ctx = c; onExit = exit;
  if (!W3) build();
  const key = (c.d || 'hero') + JSON.stringify(c.wear || {}); // c.d：体験版で えらんだ キャラ
  if (!hero || heroKey !== key) { if (hero) W3.scene.remove(hero.root); hero = makeHi(c.d || 'hero', c.wear); heroKey = key; W3.scene.add(hero.root); hero.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
  if (!bushou) { bushou = makeBushou(); bushou.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); W3.scene.add(bushou.root); }
  wire();
  camAttach($('#cCam'), { step: chaseCamStep, hand: s => chooseFork(s === 'L' ? 0 : 1) });
  $('#chase').classList.remove('hide');
  begin();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
export const CHASE_KM = Math.round((DIST.S + 0) / 10) / 100;
export const chaseDebug = () => st;
export const chaseWorld = () => W3;
export const chaseInfo = () => ({ edges: EDGES.map(e => [e.id, e.a, e.b, +e.len.toFixed(1), e.spd]), dist: DIST });
export const chaseForks = () => FORK;

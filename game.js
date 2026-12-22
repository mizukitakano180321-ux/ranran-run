// らんらんRUN — 愛媛大学 城北キャンパス ラン
import * as THREE from './three.module.min.js';
import { CAMPUS } from './campus.js';
import { openRace } from './race.js';
import { openChase } from './chase.js';
import { P, ICON, ITEMS, save, reward, raceMods, useItem, setReady, wearLook, onChange, connectCloud, resetSave, hasKey, giveKey, takeKey, giveGear, equip, equipped, debugMax, debugRestore, isMaxed, PRANKS, prank, MAXMONEY, debugMoney, debugMoneyRestore, isRich, spend } from './save.js';
import { openShop, openCoop, openGym, openBag, closeMenu, fillAbil, tone } from './menus.js';
import { COURSES, makeLeg } from './trip.js';
import { buildRooms, roomCollide, roomExit, roomGround, ANIMALS, makeBouquet } from './rooms.js';
import { makeHi, setAniso } from './chars.js';
import { designFor, portrait, DESIGNS } from './designs.js';
import { openOnline } from './online.js';
import { openGhost } from './ghost.js';

const $ = s => document.querySelector(s);
// 体験版（taiken.html）：同じ 3D キャンパスを 使い、メニューは taiken.js。3D の コースラン（crun.js）は ここで 動かす
const TRIAL = document.documentElement.dataset.mode === 'trial';
let CRUN = null; // 3D コースランの あいだ：{ step(dt, T), cam(dt, camera), bodies() }
const isTouch = matchMedia('(pointer: coarse)').matches;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rand = mulberry32(20261206);
const R = (a, b) => a + (b - a) * rand();
const pick = a => a[Math.floor(rand() * a.length)];

// ---------------------------------------------------------------- geometry helpers
function pip(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
let QX = 0, QZ = 0;
function segD2(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; QX = ax + dx * t; QZ = az + dz * t; return (px - QX) ** 2 + (pz - QZ) ** 2; }
function edgeDist(x, z, p) { let m = 1e18; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const d = segD2(x, z, p[j][0], p[j][1], p[i][0], p[i][1]); if (d < m) m = d; } return Math.sqrt(m); }
function nearestOn(x, z, p) { let m = 1e18, nx = 0, nz = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const d = segD2(x, z, p[j][0], p[j][1], p[i][0], p[i][1]); if (d < m) { m = d; nx = QX; nz = QZ; } } QX = nx; QZ = nz; return Math.sqrt(m); }
function polyDist(x, z, p) { return pip(x, z, p) ? 0 : edgeDist(x, z, p); }
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); }
function bbox(p) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return { x0, z0, x1, z1 }; }
function interior(p) { const b = bbox(p); let best = null, bd = -1; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const x = b.x0 + (b.x1 - b.x0) * (i + .5) / 16, z = b.z0 + (b.z1 - b.z0) * (j + .5) / 16; if (!pip(x, z, p)) continue; const d = edgeDist(x, z, p); if (d > bd) { bd = d; best = [x, z]; } } return best || [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; }
function obb(p) { let best = 0, a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const dx = p[i][0] - p[j][0], dz = p[i][1] - p[j][1], L = dx * dx + dz * dz; if (L > best) { best = L; a = Math.atan2(dz, dx); } } const c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of p) { const u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2; return { a, c, s, cx: uc * c - vc * s, cz: uc * s + vc * c, L: u1 - u0, W: v1 - v0 }; }
const obbPt = (o, u, v) => [o.cx + u * o.c - v * o.s, o.cz + u * o.s + v * o.c];
const gkey = (i, j) => (i + 4096) * 8192 + (j + 4096);
class PolyGrid {
  constructor(c = 16) { this.c = c; this.m = new Map(); }
  add(p, item) { const b = bbox(p), c = this.c; item.p = p; for (let i = Math.floor(b.x0 / c); i <= Math.floor(b.x1 / c); i++) for (let j = Math.floor(b.z0 / c); j <= Math.floor(b.z1 / c); j++) { const k = gkey(i, j); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(item); } return item; }
  at(x, z) { return this.m.get(gkey(Math.floor(x / this.c), Math.floor(z / this.c))) || []; }
  hit(x, z) { for (const it of this.at(x, z)) if (pip(x, z, it.p)) return it; return null; }
  near(x, z, d) { const c = this.c; for (let i = Math.floor((x - d) / c); i <= Math.floor((x + d) / c); i++) for (let j = Math.floor((z - d) / c); j <= Math.floor((z + d) / c); j++) for (const it of this.m.get(gkey(i, j)) || []) if (polyDist(x, z, it.p) < d) return it; return null; }
}

// ---------------------------------------------------------------- renderer & scene
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 1.75 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const HORIZON = new THREE.Color('#d4e7f2');
scene.fog = new THREE.Fog(HORIZON, 170, 1080); // 遠くは すこし かすむ
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.4, 7000);
const MAXANI = Math.min(8, renderer.capabilities.getMaxAnisotropy()); setAniso(MAXANI);

const hemi = new THREE.HemisphereLight('#d9ecff', '#93a173', 1.5); // 空の青と、芝生の 照りかえし
scene.add(hemi);
const SUN_DIR = new THREE.Vector3(-0.45, 0.6, 0.66).normalize();
const sun = new THREE.DirectionalLight('#ffecc8', 2.85);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 600 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35;
scene.add(sun, sun.target);

const GRAD = (() => { const v = [128, 168, 204, 232, 250, 255], d = new Uint8Array(v.length * 4); v.forEach((x, i) => d.set([x, x, x, 255], i * 4)); const t = new THREE.DataTexture(d, v.length, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })(); // やわらかい かげ

// ---------------------------------------------------------------- canvas textures
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rx = 1, ry = 1, rep = true) { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI; return t; }
function wrap(w, h, x, y, r, f) { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const X = x + dx, Y = y + dy; if (X < -r || X > w + r || Y < -r || Y > h + r) continue; f(X, Y); } }
const hsla = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function speckle(g, w, h, n, f) { for (let i = 0; i < n; i++) { g.fillStyle = f(); g.fillRect(R(0, w), R(0, h), R(1, 2.5), R(1, 2.5)); } }
function blobs(g, w, h, n, rr, col) { for (let i = 0; i < n; i++) { const x = R(0, w), y = R(0, h), r = R(rr[0], rr[1]), cc = col(); wrap(w, h, x, y, r, (X, Y) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, cc); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(X - r, Y - r, 2 * r, 2 * r); }); } }

function grassTex(h, s, l, tile) { // 芝生の 地面：まだらを ひかえめに、細かい 葉の すじを たくさん
  const N = 512, [c, g] = mk(N, N); g.fillStyle = hsla(h, s, l); g.fillRect(0, 0, N, N);
  blobs(g, N, N, 20, [50, 130], () => hsla(h + R(-6, 6), s + R(-4, 4), l + R(-5, 5), 0.22));
  for (let i = 0; i < 16000; i++) { const x = R(0, N), y = R(0, N), k = R(-1, 1); g.strokeStyle = hsla(h + R(-10, 12), s + R(-8, 10), l + k * 12, R(.3, .7)); g.lineWidth = R(.8, 1.7); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.5 + R(-1.5, 1.5), y - R(3, 8)); g.stroke(); }
  return tex(c, 1 / tile, 1 / tile);
}
function paveTex() {
  const [c, g] = mk(256, 256); g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, 256, 256);
  const bw = 32, bh = 16;
  for (let y = 0; y < 256; y += bh) for (let x = -(y / bh % 2) * bw / 2; x < 256; x += bw) { const l = R(76, 86); g.fillStyle = hsla(R(30, 40), R(8, 14), l); g.fillRect(x + 1, y + 1, bw - 2, bh - 2); }
  speckle(g, 256, 256, 900, () => `rgba(80,70,60,${R(.05, .16)})`);
  blobs(g, 256, 256, 10, [20, 50], () => 'rgba(120,100,80,0.08)');
  return tex(c, 1 / 4.5, 1 / 4.5);
}
function brickTex() {
  const [c, g] = mk(256, 256); g.fillStyle = '#d7c3ae'; g.fillRect(0, 0, 256, 256);
  const bw = 32, bh = 16;
  for (let y = 0; y < 256; y += bh) for (let x = -(y / bh % 2) * bw / 2; x < 256; x += bw) { g.fillStyle = hsla(R(10, 22), R(38, 52), R(50, 62)); g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3); }
  speckle(g, 256, 256, 700, () => `rgba(60,30,20,${R(.05, .15)})`);
  return tex(c, 1 / 3.2, 1 / 3.2);
}
function asphaltTex() {
  const [c, g] = mk(256, 256); g.fillStyle = '#74777b'; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 5000, () => `rgba(${R(30, 200)},${R(30, 200)},${R(30, 200)},${R(.08, .25)})`);
  blobs(g, 256, 256, 14, [20, 60], () => `rgba(40,40,45,0.1)`);
  return tex(c, 1 / 7, 1 / 7);
}
function parkTex() {
  const [c, g] = mk(128, 256); g.fillStyle = '#7d8085'; g.fillRect(0, 0, 128, 256);
  speckle(g, 128, 256, 2200, () => `rgba(${R(30, 200)},${R(30, 200)},${R(30, 200)},${R(.08, .25)})`);
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 4, 256); g.fillRect(0, 0, 128, 4);
  return tex(c, 1 / 2.5, 1 / 5.5);
}
function roofTex() {
  const [c, g] = mk(256, 256); g.fillStyle = '#b4b1aa'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { g.fillStyle = `rgba(${R(150, 190)},${R(150, 185)},${R(145, 180)},0.5)`; g.fillRect(x + 1, y + 1, 30, 30); }
  blobs(g, 256, 256, 12, [20, 70], () => 'rgba(90,90,85,0.12)');
  speckle(g, 256, 256, 1200, () => `rgba(60,60,60,${R(.05, .12)})`);
  return tex(c, 1 / 8, 1 / 8);
}
function trailTex() { // decomposed-granite walking path
  const [c, g] = mk(256, 256); g.fillStyle = '#cdb68e'; g.fillRect(0, 0, 256, 256);
  blobs(g, 256, 256, 18, [18, 60], () => `rgba(${R(150, 190)},${R(120, 150)},${R(80, 110)},0.16)`);
  speckle(g, 256, 256, 4200, () => rand() < .5 ? `rgba(110,85,55,${R(.1, .3)})` : `rgba(250,240,220,${R(.15, .35)})`);
  return tex(c, 1 / 5, 1 / 5);
}
function chainTex() {
  const [c, g] = mk(64, 64); g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(70,90,80,0.95)'; g.lineWidth = 2.2;
  for (let k = -64; k < 128; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); }
  const t = tex(c, 1 / 0.8, 1 / 0.8); return t;
}
const STYLES = {
  white: { wall: '#efebe3', trim: '#d8d3c9', frame: '#c4c0b8', glass: ['#58738c', '#a8c2d6'], bay: 3.4, win: [.14, .2, .72, .52] },
  tile: { wall: '#e2d1b4', trim: '#cdb894', frame: '#efe7da', glass: ['#4f6a82', '#9fbbd0'], bay: 3.2, win: [.16, .22, .68, .5], tiles: true },
  gray: { wall: '#cfcdc7', trim: '#b9b6ae', frame: '#e9e7e2', glass: ['#4a6276', '#9db6ca'], bay: 3.4, win: [.12, .22, .76, .5], ties: true },
  brick: { wall: '#b87458', trim: '#e9dfd0', frame: '#f1ebe0', glass: ['#465f73', '#97b0c4'], bay: 3.0, win: [.2, .2, .6, .55], brick: true },
  band: { wall: '#f1efe9', trim: '#dedad2', frame: '#cfcfcb', glass: ['#4d6c86', '#a5c4dc'], bay: 3.6, win: [0, .22, 1, .48] },
  modern: { wall: '#f4f3ef', trim: '#e1dfda', frame: '#9aa1a8', glass: ['#3f5f7a', '#9cc0dc'], bay: 3.0, win: [.06, .1, .88, .78] },
  shop: { wall: '#efe6d3', trim: '#dccfb6', frame: '#7d6a55', glass: ['#3c566b', '#a9c8dc'], bay: 3.0, win: [.06, .14, .88, .7], awning: true },
  wood: { wall: '#b98a5b', trim: '#8e6a46', frame: '#5f4a36', glass: ['#3f5a6c', '#a3c2d4'], bay: 3.0, win: [.1, .16, .8, .62], slats: true },
  gym: { wall: '#ddd9cf', trim: '#c9c3b6', frame: '#e8e5df', glass: ['#57728a', '#a6c0d4'], bay: 4, win: [.08, .08, .84, .16], tall: 10.5 },
  deck: { wall: '#c9c6bf', trim: '#b2afa8', frame: '#c9c6bf', glass: ['#2f3236', '#55595f'], bay: 4, win: [0, .35, 1, .42] },
  school: { wall: '#f2eee4', trim: '#dcd6ca', frame: '#bfc3c4', glass: ['#58738c', '#a8c2d6'], bay: 3.6, win: [.08, .2, .84, .55] },
  hospital: { wall: '#f4f2ee', trim: '#e3dfd8', frame: '#b9bec4', glass: ['#58738c', '#b0cade'], bay: 3.2, win: [.18, .24, .64, .44] },
  // 図書館：ベージュの かべ、窓の前に 白い X の すじかい、各階の 上に うす緑の ひさし
  lib: { wall: '#e4d9c2', trim: '#a9d4bf', frame: '#d6d2c9', glass: ['#4d6a80', '#a6c4d8'], bay: 4.2, win: [.06, .2, .88, .66] },
  // 法文学部本館：灰色の コンクリート、横長の 窓（ブラインド）、丸い 換気口。各階の 深い ひさしは buildFidelity で
  hobun: { wall: '#cdc7c3', trim: '#c7c1bd', frame: '#d3d6d8', glass: ['#46596a', '#97adbc'], bay: 4.15, win: [0, .33, 1, .45] },
  // 総合教育棟1：灰色の 4階。横長の 窓の 上に 丸い 換気口が ならぶ
  sogo: { wall: '#d6d4cf', trim: '#cdcbc6', frame: '#e6e7e7', glass: ['#4a5d6c', '#a4b9c7'], bay: 3.6, win: [0, .2, 1, .5] },
  // 共通講義棟B：グレージュの かべ、白い わくの 窓（はしら・ひさし・ピンクの 門は buildFidelity で）
  kogib: { wall: '#e0dad1', trim: '#d6cfc5', frame: '#f1f2f2', glass: ['#4b6274', '#a9c1d2'], bay: 4.225, win: [.06, .16, .88, .58] },
  // 南加記念ホール：ベージュの しっくい、はしらがたの でっぱりの あいだに 3まいの 大きな 窓（シャンパン色の わく）
  hall: { wall: '#ebe3d0', trim: '#e0d8c5', frame: '#c9b994', glass: ['#353f49', '#6d7c88'], bay: 5.0, win: [.23, .14, .54, .57] },
  // 共通講義棟A：グレージュの はしらと はり、うすい 灰色の こしかべ、白い カーテンの 引きちがい窓
  muse: { wall: '#d5d4d0', trim: '#c8c6c1', frame: '#c6b99c', glass: ['#3b454c', '#8e9ca4'], bay: 4.2, win: [.11, .28, .78, .5] },
  kogia: { wall: '#d6d4ce', trim: '#8c8170', frame: '#e4e5e3', glass: ['#4a5a68', '#a7b9c6'], bay: 6.4, win: [.12, .16, .86, .45] },
  // 工学部4号館：濃い 灰色の コンクリート。はしらの あいだの おくまった わくに 横長の 窓（1・2階の 柱の 列は buildKogakuB）
  kog4: { wall: '#9fa2a4', trim: '#999c9e', frame: '#c3c6c9', glass: ['#2c3741', '#788b99'], bay: 4.1, win: [.1, .3, .8, .42] },
  // 工学部3号館：明るい 灰色。こしかべの 帯と 横に ならぶ 窓（シャンパン色の わく、上に 換気の ガラリ）
  kog3: { wall: '#cfcac0', trim: '#c3beb4', frame: '#c4b79b', glass: ['#3a4651', '#8fa2b0'], bay: 6.6, win: [.06, .2, .88, .46] },
  // 工学部2号館：バルコニーの おくの かべ（白い わくの 窓、白い X の すじかい、灰色の ルーバー）。床と 茶色の 手すりは buildKogakuB
  kog2: { wall: '#b4b1aa', trim: '#dad8d2', frame: '#eef0f0', glass: ['#3c4955', '#91a6b5'], bay: 12.8, win: [.2, .18, .74, .56], texW: 256 },
  // 工学部本館・1号館：白い 角タイル、黒い わくの 横長の 窓
  ktile: { wall: '#e8e7e3', trim: '#dad9d4', frame: '#2c2f33', glass: ['#2a343d', '#7b8d9b'], bay: 3.6, win: [.05, .26, .9, .42] },
  // 教育学部本館：灰色の かべ、白い わくの 窓が 横に つづく
  edu1: { wall: '#c6c4be', trim: '#b9b7b1', frame: '#eef0f0', glass: ['#4b6373', '#a9c3d2'], bay: 3.2, win: [.03, .26, .94, .44] },
  // 教育学部2号館：バルコニーの おくの かべ（床・こしかべ・すじかいは buildEdu）
  edu2: { wall: '#a19f99', trim: '#c4c2bc', frame: '#dfe2e2', glass: ['#394955', '#8ca1b0'], bay: 3.2, win: [.1, .15, .8, .6] },
  // 教育学部3号館：でっぱった はしら、窓の 両がわに 白い パネル
  edu3: { wall: '#bfbbb3', trim: '#c9c5bd', frame: '#aaa69d', glass: ['#44535e', '#9eb1bd'], bay: 6.2, win: [.3, .22, .5, .4] },
  // デジタル情報人材育成機構：グレージュの パネル、小さな ひさしの 窓（1・2階の たて長の 窓は buildFidelity）
  media: { wall: '#d4cec4', trim: '#c9c3b8', frame: '#5e564d', glass: ['#3b4752', '#91a4b1'], bay: 3.1, win: [.17, .29, .66, .37] },
};
// 窓ガラス 1まい（上が こく、まん中が 明るい）。blind で 白い ブラインド、noShine で 反射の すじ なし
function glassPane(g, S, u0, y0, u1, y1, blind, noShine) {
  const gg = g.createLinearGradient(0, y0, 0, y1); gg.addColorStop(0, S.glass[0]); gg.addColorStop(.6, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(u0, y0, u1 - u0, y1 - y0);
  if (blind) { const bh = (y1 - y0) * R(.3, .9); g.fillStyle = 'rgba(226,227,225,.8)'; g.fillRect(u0, y0, u1 - u0, bh); g.fillStyle = 'rgba(150,150,146,.4)'; for (let yy = y0 + 3; yy < y0 + bh; yy += 4) g.fillRect(u0, yy, u1 - u0, 1); }
  if (!noShine) { const w = u1 - u0; g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(u0 + w * .15, y0); g.lineTo(u0 + w * .32, y0); g.lineTo(u0 + w * .1, y1); g.lineTo(u0, y1); g.lineTo(u0, y0 + (y1 - y0) * .4); g.fill(); }
}
function facadeTex(st) {
  const S = STYLES[st], W = S.texW || 128, H = st === 'gym' ? 336 : 152;
  const [c, g] = mk(W, H);
  g.fillStyle = S.wall; g.fillRect(0, 0, W, H);
  if (S.tiles) { g.strokeStyle = 'rgba(120,95,60,0.18)'; g.lineWidth = 1; for (let y = 0; y < H; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } for (let y = 0; y < H; y += 6) for (let x = (y / 6 % 2) * 9; x < W; x += 18) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 6); g.stroke(); } }
  if (S.brick) { for (let y = 0; y < H; y += 7) for (let x = -(y / 7 % 2) * 8; x < W; x += 16) { g.fillStyle = hsla(R(12, 20), R(35, 48), R(44, 56)); g.fillRect(x + 1, y + 1, 14, 5); } }
  if (S.slats) { for (let x = 0; x < W; x += 8) { g.fillStyle = hsla(28, R(38, 48), R(44, 56)); g.fillRect(x, 0, 6, H); } }
  if (S.ties) { g.fillStyle = 'rgba(90,90,90,0.25)'; for (let y = 10; y < H; y += 30) for (let x = 12; x < W; x += 32) { g.beginPath(); g.arc(x, y, 1.4, 0, TAU); g.fill(); } }
  speckle(g, W, H, 700, () => `rgba(70,60,50,${R(.03, .09)})`);
  // grime gradient near bottom of each floor
  const gr0 = g.createLinearGradient(0, H * .75, 0, H); gr0.addColorStop(0, 'rgba(0,0,0,0)'); gr0.addColorStop(1, 'rgba(70,60,50,0.12)'); g.fillStyle = gr0; g.fillRect(0, H * .75, W, H * .25);
  const [wx, wy, ww, wh] = S.win; const x = wx * W, y = wy * H, w = ww * W, h = wh * H;
  if (st === 'gym') { // high band windows + plain lower wall
    for (let k = 0; k < 3; k++) { const xx = 8 + k * 40; g.fillStyle = S.frame; g.fillRect(xx - 2, 18, 34, 52); const gg = g.createLinearGradient(0, 20, 0, 68); gg.addColorStop(0, S.glass[0]); gg.addColorStop(1, S.glass[1]); g.fillStyle = gg; g.fillRect(xx, 20, 30, 48); }
    g.fillStyle = S.trim; g.fillRect(0, 0, W, 8); g.fillRect(0, H - 40, W, 40);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, H - 40, W, 3);
  } else if (st === 'lib') { // 大きな窓 ＋ X の すじかい ＋ 上に うす緑の ひさし
    g.fillStyle = S.frame; g.fillRect(x - 3, y - 3, w + 6, h + 6);
    const gg = g.createLinearGradient(0, y, 0, y + h); gg.addColorStop(0, S.glass[0]); gg.addColorStop(.55, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(x + w * .2, y); g.lineTo(x + w * .34, y); g.lineTo(x + w * .14, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h * .6); g.fill();
    g.fillStyle = S.frame; for (const k of [1, 2]) g.fillRect(x + w * k / 3 - 1.5, y, 3, h);
    g.lineCap = 'round';
    for (const [lw, col, o] of [[9, 'rgba(0,0,0,0.2)', 3], [8, '#f1eee8', 0], [2, 'rgba(255,255,255,0.9)', -2]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x + 4 + o, y + 4 + o); g.lineTo(x + w - 4 + o, y + h - 4 + o); g.moveTo(x + w - 4 + o, y + 4 + o); g.lineTo(x + 4 + o, y + h - 4 + o); g.stroke(); }
    g.fillStyle = S.trim; g.fillRect(0, 0, W, 13); g.fillStyle = 'rgba(40,80,60,0.25)'; g.fillRect(0, 13, W, 4);
    g.fillStyle = '#d9cdb4'; g.fillRect(0, H - 9, W, 9);
  } else if (st === 'sogo') { // 窓 1.2〜2.55m、その上に 丸い 換気口の 列（2.55〜3.0m）
    g.fillStyle = S.frame; g.fillRect(0, 32, W, 72);
    for (let k = 0; k < 3; k++) { const a = 3 + k * 41, b = a + 39, gg = g.createLinearGradient(0, 54, 0, 102); gg.addColorStop(0, S.glass[0]); gg.addColorStop(.6, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(a, 54, b - a, 48);
      if (k !== 1) { const bh = k ? 30 : 42; g.fillStyle = 'rgba(228,231,233,.78)'; g.fillRect(a, 54, b - a, bh); g.fillStyle = 'rgba(150,158,166,.45)'; for (let yy = 57; yy < 54 + bh; yy += 4) g.fillRect(a, yy, b - a, 1); }
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(a + 5, 54); g.lineTo(a + 13, 54); g.lineTo(a + 3, 102); g.lineTo(a, 102); g.lineTo(a, 70); g.fill(); }
    g.fillStyle = '#dcdddd'; g.fillRect(0, 34, W, 18); g.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < W; x += 32) g.fillRect(x, 34, 1.5, 18);
    for (const vx of [16, 48, 80, 112]) { g.fillStyle = '#8a8c8f'; g.beginPath(); g.arc(vx, 43, 5.5, 0, TAU); g.fill(); g.fillStyle = '#a7a9ac'; g.beginPath(); g.arc(vx - .8, 42.2, 4, 0, TAU); g.fill(); }
    const sh = g.createLinearGradient(0, 32, 0, 42); sh.addColorStop(0, 'rgba(40,40,45,.35)'); sh.addColorStop(1, 'rgba(40,40,45,0)'); g.fillStyle = sh; g.fillRect(0, 32, W, 10);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 104, W, 3); g.fillStyle = 'rgba(80,75,70,.12)'; g.fillRect(0, 128, W, 1.5); g.fillRect(0, 0, W, 1.5);
  } else if (st === 'kogib') { // 窓 1.0〜3.2m（白い わく、上に らんま）。上は ひさしの かげ
    const a = 8, b = 120, y0 = 24, y1 = 112;
    g.fillStyle = S.frame; g.fillRect(a - 3, y0 - 3, b - a + 6, y1 - y0 + 6);
    const gg = g.createLinearGradient(0, y0, 0, y1); gg.addColorStop(0, S.glass[0]); gg.addColorStop(.55, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(a, y0, b - a, y1 - y0);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(a + 14, y0); g.lineTo(a + 30, y0); g.lineTo(a + 8, y1); g.lineTo(a, y1); g.lineTo(a, y0 + 40); g.fill();
    g.fillStyle = 'rgba(235,238,240,.6)'; g.fillRect(a + 2, 48, 32, 30);
    g.fillStyle = S.frame; g.fillRect(a, 44, b - a, 4); for (const k of [1, 2]) g.fillRect(a + (b - a) * k / 3 - 2, y0, 4, y1 - y0); g.fillRect(a + (b - a) / 2 - 1.5, y0, 3, 20);
    const sh = g.createLinearGradient(0, 0, 0, 22); sh.addColorStop(0, 'rgba(60,52,45,.35)'); sh.addColorStop(1, 'rgba(60,52,45,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, 22);
    g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(a - 3, y1 + 3, b - a + 6, 3);
  } else if (st === 'hobun') { // 窓は 床から 0.85〜2.55m（キャンバス y 50〜118）。上は ひさしの かげ と 丸い 換気口
    const y0 = 50, y1 = 118, nP = 4, pw = W / nP;
    g.fillStyle = 'rgba(40,40,45,.16)'; g.fillRect(0, y0 - 5, W, y1 - y0 + 9);
    g.fillStyle = S.frame; g.fillRect(0, y0, W, y1 - y0);
    for (let k = 0; k < nP; k++) {
      const a = k * pw + 2.5, b = (k + 1) * pw - 2.5, gg = g.createLinearGradient(0, y0, 0, y1); gg.addColorStop(0, S.glass[0]); gg.addColorStop(.6, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(a, y0 + 3, b - a, y1 - y0 - 6);
      if (k !== 2) { const bh = (y1 - y0 - 6) * (k === 0 ? .92 : k === 1 ? .5 : .7); g.fillStyle = 'rgba(232,234,236,.78)'; g.fillRect(a, y0 + 3, b - a, bh); g.fillStyle = 'rgba(150,158,166,.45)'; for (let yy = y0 + 6; yy < y0 + 3 + bh; yy += 4) g.fillRect(a, yy, b - a, 1); } // ブラインド
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(a + 4, y0 + 3); g.lineTo(a + 12, y0 + 3); g.lineTo(a + 2, y1 - 3); g.lineTo(a, y1 - 3); g.lineTo(a, y0 + 20); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, y0, W, 3); g.fillStyle = '#d9d7d2'; g.fillRect(0, y1, W, 3);
    const sh = g.createLinearGradient(0, 0, 0, 30); sh.addColorStop(0, 'rgba(45,45,50,.42)'); sh.addColorStop(1, 'rgba(45,45,50,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, 30);
    for (const vx of [28, 96]) { g.fillStyle = '#9b9995'; g.beginPath(); g.arc(vx, 33, 3.8, 0, TAU); g.fill(); g.fillStyle = '#58585b'; g.beginPath(); g.arc(vx, 33, 2.3, 0, TAU); g.fill(); g.fillStyle = 'rgba(80,72,64,.07)'; g.fillRect(vx - 1.5, 37, 3, 12); }
  } else if (st === 'hall') { // 南加：はしらがたの でっぱり、3まいの 大きな 窓、軒下の 細い 換気口
    g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, 13, H); g.fillRect(W - 13, 0, 13, H);
    g.fillStyle = 'rgba(95,80,60,.18)'; g.fillRect(13, 0, 2.5, H); g.fillRect(W - 15.5, 0, 2.5, H);
    const a = 30, b = 98, y0 = 22, y1 = 108;
    g.fillStyle = S.frame; g.fillRect(a - 3, y0 - 3, b - a + 6, y1 - y0 + 6);
    const gg = g.createLinearGradient(0, y0, 0, y1); gg.addColorStop(0, S.glass[0]); gg.addColorStop(.55, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(a, y0, b - a, y1 - y0);
    g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(a + 8, y0); g.lineTo(a + 20, y0); g.lineTo(a + 4, y1); g.lineTo(a, y1); g.lineTo(a, y0 + 30); g.fill();
    g.fillStyle = S.frame; for (const k of [1, 2]) g.fillRect(a + (b - a) * k / 3 - 1.5, y0, 3, y1 - y0);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(a - 3, y1 + 3, b - a + 6, 3);
    g.fillStyle = 'rgba(55,50,45,.6)'; g.fillRect(34, 7, 60, 3);
  } else if (st === 'muse') { // 愛大ミューズ：灰色の しっくい。シャンパン色の わくの 窓（床から 0.8〜2.75m、上に らんま）、小さな 丸い 換気口
    const a = 14, b = 114, y0 = 42, y1 = 120;
    g.fillStyle = 'rgba(40,40,45,.14)'; g.fillRect(a - 4, y0 - 4, b - a + 8, y1 - y0 + 8);
    g.fillStyle = S.frame; g.fillRect(a, y0, b - a, y1 - y0);
    for (const [u0, u1] of [[a + 3, a + 33], [a + 35, a + 65], [a + 67, b - 3]]) {
      const gg = g.createLinearGradient(0, y0 + 16, 0, y1 - 3); gg.addColorStop(0, S.glass[0]); gg.addColorStop(.6, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(u0, y0 + 16, u1 - u0, y1 - y0 - 19);
      g.fillStyle = 'rgba(70,80,88,.9)'; g.fillRect(u0, y0 + 3, u1 - u0, 11); // らんま
      if (rand() < .55) { const bh = (y1 - y0 - 19) * R(.25, .7); g.fillStyle = 'rgba(226,224,218,.75)'; g.fillRect(u0, y0 + 16, u1 - u0, bh); g.fillStyle = 'rgba(150,150,146,.4)'; for (let yy = y0 + 19; yy < y0 + 16 + bh; yy += 4) g.fillRect(u0, yy, u1 - u0, 1); }
      g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(u0 + 4, y0 + 16); g.lineTo(u0 + 11, y0 + 16); g.lineTo(u0 + 3, y1 - 3); g.lineTo(u0, y1 - 3); g.lineTo(u0, y0 + 30); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(a, y0, b - a, 2.5); g.fillStyle = '#d6d4cf'; g.fillRect(a - 3, y1, b - a + 6, 3.5); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(a - 3, y1 + 3.5, b - a + 6, 2);
    for (const vx of [a + 18, b - 18]) { g.fillStyle = '#8f8e8a'; g.beginPath(); g.arc(vx, y0 - 13, 3.4, 0, TAU); g.fill(); g.fillStyle = '#b9b8b3'; g.beginPath(); g.arc(vx - .6, y0 - 13.6, 2.2, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(80,76,70,.1)'; g.fillRect(0, 0, W, 2); g.fillRect(W - 2, 0, 2, H);
  } else if (st === 'kogia') { // 共通講義棟A：上に グレージュの はり、左に はしら。窓は 2つ（引きちがい、白い カーテン）
    const y0 = 24, y1 = 90;
    for (const [a, b] of [[20, 70], [74, 124]]) {
      g.fillStyle = S.frame; g.fillRect(a - 2, y0 - 2, b - a + 4, y1 - y0 + 4);
      const gg = g.createLinearGradient(0, y0, 0, y1); gg.addColorStop(0, S.glass[0]); gg.addColorStop(.6, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(a, y0, b - a, y1 - y0);
      g.fillStyle = 'rgba(246,246,242,.9)'; g.fillRect(a + 1, y0 + 1, (b - a) / 2 - 2, (y1 - y0) * R(.35, .8)); g.fillRect((a + b) / 2 + 1, y0 + 1, (b - a) / 2 - 2, (y1 - y0) * R(.3, .7));
      g.fillStyle = S.frame; g.fillRect((a + b) / 2 - 1.5, y0, 3, y1 - y0); g.fillRect(a, y0 + 14, b - a, 2);
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(a - 2, y1 + 2, b - a + 4, 2);
    }
    g.fillStyle = S.trim; g.fillRect(0, 0, W, 15); g.fillRect(0, 0, 13, H);
    const sh = g.createLinearGradient(0, 15, 0, 26); sh.addColorStop(0, 'rgba(50,45,40,.3)'); sh.addColorStop(1, 'rgba(50,45,40,0)'); g.fillStyle = sh; g.fillRect(13, 15, W - 13, 11);
    g.fillStyle = 'rgba(50,45,40,.25)'; g.fillRect(13, 15, 2.5, H - 15);
  } else if (st === 'kog4') { // 工学部4号館：はしらの でっぱり、おくまった わくの 中に 横長の 窓（4まい）、Pコンの あと
    g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(0, 0, 12, H); g.fillStyle = 'rgba(40,40,40,.22)'; g.fillRect(12, 0, 2.5, H);
    const a = 20, b = 122, y0 = 34, y1 = 110;
    g.fillStyle = '#878a8c'; g.fillRect(a, y0, b - a, y1 - y0);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(a, y0, b - a, 7); g.fillRect(a, y0, 5, y1 - y0); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(a, y1 - 2.5, b - a, 2.5);
    const wa = a + 8, wb = b - 6, w0 = y0 + 14, w1 = y1 - 10;
    g.fillStyle = S.frame; g.fillRect(wa - 2, w0 - 2, wb - wa + 4, w1 - w0 + 4);
    for (let k = 0; k < 4; k++) glassPane(g, S, wa + (wb - wa) * k / 4 + 1.2, w0, wa + (wb - wa) * (k + 1) / 4 - 1.2, w1, rand() < .4);
    g.fillStyle = 'rgba(70,70,70,.2)'; g.fillRect(0, 0, W, 1.5); g.fillRect(14, 72, 6, 1); g.fillRect(122, 72, 6, 1);
    g.fillStyle = 'rgba(60,60,60,.32)'; for (const x of [34, 70, 106]) { g.beginPath(); g.arc(x, 20, 1.6, 0, TAU); g.fill(); g.beginPath(); g.arc(x, 128, 1.6, 0, TAU); g.fill(); }
  } else if (st === 'kog3') { // 工学部3号館：こしかべの 帯、5まい ならぶ 窓（上に ガラリ）、左に 白っぽい はしら
    const y0 = 28, y1 = 102;
    g.fillStyle = '#bdb8ae'; g.fillRect(0, y1, W, H - y1); g.fillRect(0, 0, W, y0 - 5);
    g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, 127, W, 1.2); g.fillRect(0, y1 + 1, W, 2.5);
    g.fillStyle = S.frame; g.fillRect(10, y0, W - 14, y1 - y0);
    g.fillStyle = '#8e8a82'; g.fillRect(12, y0 + 2, W - 18, 9); g.fillStyle = 'rgba(255,255,255,.35)'; for (let y = y0 + 3; y < y0 + 11; y += 2.5) g.fillRect(12, y, W - 18, .8);
    for (let k = 0; k < 5; k++) { const pw = (W - 18) / 5; glassPane(g, S, 12 + k * pw + 1.3, y0 + 13, 12 + (k + 1) * pw - 1.3, y1 - 2, rand() < .5); }
    g.fillStyle = '#e2ded6'; g.fillRect(0, 0, 8, H); g.fillStyle = 'rgba(60,55,50,.22)'; g.fillRect(8, 0, 2, H);
  } else if (st === 'kog2') { // 工学部2号館：バルコニーの おくの かべ（256px = 12.8m）
    g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(0, 0, W, 10);
    for (const [a, b] of [[40, 124], [164, 250]]) {
      const y0 = 24, y1 = 114; for (let k = 0; k < 4; k++) glassPane(g, S, a + (b - a) * k / 4, y0, a + (b - a) * (k + 1) / 4, y1, false, true);
      g.fillStyle = S.frame; for (let k = 0; k <= 4; k++) g.fillRect(a + (b - a) * k / 4 - 1.5, y0, 3, y1 - y0); g.fillRect(a, y0, b - a, 3); g.fillRect(a, y0 + 30, b - a, 3); g.fillRect(a, y1 - 3, b - a, 3);
    }
    for (const x0 of [0, 128]) { g.fillStyle = '#8f8c85'; g.fillRect(x0 + 4, 10, 28, H - 10); g.fillStyle = '#c9c6bf'; for (let y = 12; y < H; y += 7) g.fillRect(x0 + 4, y, 28, 4); }
    g.lineCap = 'round'; for (const [lw, col, o] of [[8, 'rgba(0,0,0,.18)', 2], [6, '#eef0ee', 0]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(166 + o, 16 + o); g.lineTo(207 + o, 76 + o); g.lineTo(166 + o, 138 + o); g.moveTo(248 + o, 16 + o); g.lineTo(207 + o, 76 + o); g.lineTo(248 + o, 138 + o); g.stroke(); }
    g.fillStyle = '#eef0ee'; g.beginPath(); g.arc(207, 76, 6, 0, TAU); g.fill();
    g.fillStyle = '#d4d2cc'; g.fillRect(0, H - 7, W, 7);
  } else if (st === 'ktile') { // 工学部本館：白い 角タイル（0.22m）、黒い わくの 横長の 窓
    g.strokeStyle = 'rgba(115,115,110,.2)'; g.lineWidth = 1; for (let y = 0; y <= H; y += 8) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); } for (let x = 0; x <= W; x += 8) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
    const a = 6, b = 122, y0 = 40, y1 = 104;
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(a - 3, y0 - 3, b - a + 6, y1 - y0 + 6);
    g.fillStyle = S.frame; g.fillRect(a, y0, b - a, y1 - y0);
    glassPane(g, S, a + 3, y0 + 21, (a + b) / 2 - 1.5, y1 - 3, rand() < .6); glassPane(g, S, (a + b) / 2 + 1.5, y0 + 21, b - 3, y1 - 3, rand() < .6);
    glassPane(g, S, a + 3, y0 + 3, b - 3, y0 + 18, false);
    g.fillStyle = '#d2d1cc'; g.fillRect(a - 3, y1 + 3, b - a + 6, 3);
  } else if (st === 'edu1') { // 教育学部本館：白い わくの 窓が 横に つづく（3まい）
    const y0 = 40, y1 = 106;
    g.fillStyle = S.frame; g.fillRect(1, y0 - 3, W - 2, y1 - y0 + 6);
    for (let k = 0; k < 3; k++) { const u0 = 4 + k * 40.5, u1 = u0 + 38; glassPane(g, S, u0, y0, u1, y1, rand() < .45); g.fillStyle = S.frame; g.fillRect((u0 + u1) / 2 - 1.2, y0, 2.4, y1 - y0); g.fillRect(u0, y0 + 16, u1 - u0, 2); }
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(1, y1 + 3, W - 2, 2); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y1 + 6, W, 5);
    g.fillStyle = 'rgba(70,70,70,.15)'; g.fillRect(0, 0, W, 2); g.fillRect(0, 128, W, 1);
  } else if (st === 'edu2') { // 教育学部2号館：バルコニーの おくの かべ
    const a = 12, b = 116, y0 = 22, y1 = 112;
    g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(0, 0, W, 12);
    g.fillStyle = S.frame; g.fillRect(a - 2, y0 - 2, b - a + 4, y1 - y0 + 4);
    glassPane(g, S, a, y0 + 26, (a + b) / 2 - 1.5, y1, rand() < .5); glassPane(g, S, (a + b) / 2 + 1.5, y0 + 26, b, y1, rand() < .5); glassPane(g, S, a, y0, b, y0 + 23, false);
  } else if (st === 'edu3') { // 教育学部3号館：はしら、窓の 両がわに 白い パネル、横の めじ
    g.fillStyle = '#cdc9c1'; g.fillRect(0, 0, 14, H); g.fillStyle = 'rgba(50,45,40,.25)'; g.fillRect(14, 0, 2.5, H); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, 2, H);
    const y0 = 34, y1 = 96, a = 42, b = 104;
    g.fillStyle = '#eeece7'; g.fillRect(a - 17, y0, 17, y1 - y0); g.fillRect(b, y0, 17, y1 - y0);
    g.fillStyle = S.frame; g.fillRect(a, y0, b - a, y1 - y0);
    glassPane(g, S, a + 2, y0 + 2, (a + b) / 2 - 1, y1 - 2, rand() < .5); glassPane(g, S, (a + b) / 2 + 1, y0 + 2, b - 2, y1 - 2, rand() < .5);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(a - 17, y1, b - a + 34, 3);
    g.fillStyle = 'rgba(60,55,50,.2)'; g.fillRect(16, 120, W - 16, 1.2); g.fillRect(16, 0, W - 16, 1.2); g.fillRect(72, y1 + 3, 1.2, H - y1 - 3);
  } else if (st === 'media') { // デジタル情報人材育成機構：小さな ひさしの ついた 窓（2まい）
    const a = 22, b = 106, y0 = 44, y1 = 100;
    g.fillStyle = '#ece7de'; g.fillRect(a - 6, y0 - 10, b - a + 12, 5); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(a - 6, y0 - 5, b - a + 12, 3);
    g.fillStyle = S.frame; g.fillRect(a, y0, b - a, y1 - y0);
    glassPane(g, S, a + 2.5, y0 + 2.5, (a + b) / 2 - 1.2, y1 - 2.5, rand() < .4); glassPane(g, S, (a + b) / 2 + 1.2, y0 + 2.5, b - 2.5, y1 - 2.5, rand() < .4);
    g.fillStyle = 'rgba(70,65,60,.14)'; for (const y of [0, 70, 124]) g.fillRect(0, y, W, 1.2); g.fillRect(0, 0, 1.2, H);
  } else {
    g.fillStyle = S.frame; g.fillRect(x - 3, y - 3, w + 6, h + 6);
    const gg = g.createLinearGradient(0, y, 0, y + h); gg.addColorStop(0, S.glass[0]); gg.addColorStop(0.55, S.glass[1]); gg.addColorStop(1, S.glass[0]); g.fillStyle = gg; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(x + w * .15, y); g.lineTo(x + w * .35, y); g.lineTo(x + w * .1, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h * .7); g.fill();
    g.fillStyle = S.frame; const nm = st === 'band' || st === 'modern' ? 3 : 1; for (let k = 1; k <= nm; k++) g.fillRect(x + w * k / (nm + 1) - 1.5, y, 3, h);
    if (st === 'modern') g.fillRect(x, y + h * .5 - 1.5, w, 3);
    if (st !== 'modern' && st !== 'shop') { g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(x + 2, y + 2, w - 4, h * 0.22); g.fillStyle = 'rgba(220,226,232,0.6)'; for (let k = 0; k < 6; k++) g.fillRect(x + 2, y + 2 + h * .22 + k * 3, w - 4, 1); } // curtains/blinds
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x - 3, y + h + 3, w + 6, 3);
    if (S.awning) { for (let k = 0; k < W; k += 16) { g.fillStyle = k / 16 % 2 ? '#f7931e' : '#fff6ea'; g.fillRect(k, y - 12, 16, 9); } }
    g.fillStyle = S.trim; g.fillRect(0, H - 10, W, 10); g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(0, H - 10, W, 2);
  }
  const t = tex(c, 1 / S.bay, 1 / (st === 'gym' ? S.tall : 3.8));
  return t;
}
function atlasTex() { // town atlas: [house wall | apartment] / [roof tiles | plain]
  const [c, g] = mk(512, 512);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);
  // house facade (0..256, 0..256)
  speckle(g, 256, 256, 400, () => `rgba(80,70,60,${R(.04, .1)})`);
  const win = (x, y, w, h) => { g.fillStyle = '#8a8478'; g.fillRect(x - 3, y - 3, w + 6, h + 6); const gg = g.createLinearGradient(0, y, 0, y + h); gg.addColorStop(0, '#5a7088'); gg.addColorStop(1, '#a9c0cf'); g.fillStyle = gg; g.fillRect(x, y, w, h); g.fillStyle = '#8a8478'; g.fillRect(x + w / 2 - 1.5, y, 3, h); };
  win(30, 40, 70, 50); win(150, 40, 70, 50); win(40, 160, 60, 48); g.fillStyle = '#6b5440'; g.fillRect(150, 150, 50, 106); g.fillStyle = '#c9a77c'; g.fillRect(154, 154, 42, 102);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 124, 256, 6);
  // apartment (256..512, 0..256): 4 floors x 3 units
  for (let f = 0; f < 4; f++) for (let u = 0; u < 3; u++) { const x = 256 + 8 + u * 83, y = 6 + f * 63; win(x + 8, y + 8, 60, 34); g.fillStyle = '#d9d5cd'; g.fillRect(x, y + 44, 80, 14); g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x, y + 58, 80, 3); }
  // roof tiles (0..256, 256..512)
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 256, 256, 256);
  for (let y = 256; y < 512; y += 10) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, y, 256, 2); for (let x = (y / 10 % 2) * 6; x < 256; x += 12) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, y, 1.5, 10); } }
  // plain (256..512, 256..512)
  g.fillStyle = '#f4f4f2'; g.fillRect(256, 256, 256, 256); speckle(g, 512, 512, 0, () => '#000');
  const t = tex(c, 1, 1, false); return t;
}

// ---------------------------------------------------------------- geometry builders
class Geo { // non-indexed accumulator
  constructor(color = false, uv = true) { this.p = []; this.n = []; this.u = uv ? [] : null; this.c = color ? [] : null; }
  tri(a, b, c, n, uva, uvb, uvc, col) { this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); if (this.u) this.u.push(...(uva || [0, 0]), ...(uvb || [0, 0]), ...(uvc || [0, 0])); if (this.c) { const k = col || [1, 1, 1]; this.c.push(...k, ...k, ...k); } }
  triN(a, b, c, n, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx; if (cx * n[0] + cy * n[1] + cz * n[2] < 0) this.tri(a, c, b, n, 0, 0, 0, col); else this.tri(a, b, c, n, 0, 0, 0, col); }
  add(geo, m, col, uvMap) { const g = geo.index ? geo.toNonIndexed() : geo; const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; const nm = new THREE.Matrix3().getNormalMatrix(m); const v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); if (this.u) { let uu = U ? U.getX(i) : 0, vv = U ? U.getY(i) : 0; if (uvMap) [uu, vv] = uvMap(uu, vv, i); this.u.push(uu, vv); } if (this.c) { const k = typeof col === 'function' ? col(i, v) : col; this.c.push(k[0], k[1], k[2]); } } }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); if (this.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (this.c) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
}
const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), E = new THREE.Euler();
function mat(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) { E.set(rx, ry, rz); Q.setFromEuler(E); return new THREE.Matrix4().compose(V1.set(x, y, z), Q, V2.set(sx, sy, sz)); }
function shapeOf(p) { const s = new THREE.Shape(); p.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); s.closePath(); return s; }
function flat(polys, y) { const g = new THREE.ShapeGeometry(polys.map(shapeOf)); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; }
function walls(G, p, y0, y1, uOff = 0) { // outward-facing quads, u = perimeter metres, v = height
  let s = uOff; const n = p.length;
  for (let i = 0; i < n; i++) {
    let a = p[i], b = p[(i + 1) % n]; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.05) continue;
    let nx = -dz / L, nz = dx / L; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (pip(mx + nx * 0.06, mz + nz * 0.06, p)) { [a, b] = [b, a]; nx = -nx; nz = -nz; }
    const N = [nx, 0, nz], A0 = [a[0], y0, a[1]], B0 = [b[0], y0, b[1]], B1 = [b[0], y1, b[1]], A1 = [a[0], y1, a[1]];
    const ua = s, ub = s + L;
    G.tri(A0, B0, B1, N, [ua, y0], [ub, y0], [ub, y1]); G.tri(A0, B1, A1, N, [ua, y0], [ub, y1], [ua, y1]);
    s += L;
  }
}
// parts of segment a-b (t in 0..1) that lie inside any convex cut polygon
function cutSpans(a, b, cuts) {
  const out = [];
  for (const c of cuts) {
    let t0 = 0, t1 = 1; const R = c.R, n = R.length; let area = 0; for (let i = 0; i < n; i++) { const p = R[i], q = R[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    const sg = area > 0 ? 1 : -1; let ok = true;
    for (let i = 0; i < n && ok; i++) { const p = R[i], q = R[(i + 1) % n]; const ex = q[0] - p[0], ez = q[1] - p[1]; const f = v => sg * (ex * (v[1] - p[1]) - ez * (v[0] - p[0])); const fa = f(a), fb = f(b); if (fa < 0 && fb < 0) ok = false; else if (fa < 0) t0 = Math.max(t0, fa / (fa - fb)); else if (fb < 0) t1 = Math.min(t1, fa / (fa - fb)); }
    if (ok && t1 - t0 > 1e-4) out.push([t0, t1, c.H]);
  }
  out.sort((x, y) => x[0] - y[0]); return out;
}
function wallsCut(G, p, y0, y1, cuts) {
  if (!cuts || !cuts.length) return walls(G, p, y0, y1);
  let s = 0; const n = p.length;
  for (let i = 0; i < n; i++) {
    let a = p[i], b = p[(i + 1) % n]; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.05) continue;
    let nx = -dz / L, nz = dx / L; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (pip(mx + nx * 0.06, mz + nz * 0.06, p)) { [a, b] = [b, a]; nx = -nx; nz = -nz; }
    const N = [nx, 0, nz], sp = cutSpans(a, b, cuts); const pts = []; let t = 0;
    for (const [c0, c1, H] of sp) { if (c0 > t) pts.push([t, c0, y0]); pts.push([Math.max(t, c0), c1, Math.min(H, y1)]); t = Math.max(t, c1); }
    if (t < 1) pts.push([t, 1, y0]);
    for (const [t0, t1, yb] of pts) { if (t1 - t0 < 1e-4 || yb >= y1) continue; const ax = lerp(a[0], b[0], t0), az = lerp(a[1], b[1], t0), bx = lerp(a[0], b[0], t1), bz = lerp(a[1], b[1], t1); const ua = s + L * t0, ub = s + L * t1; G.tri([ax, yb, az], [bx, yb, bz], [bx, y1, bz], N, [ua, yb], [ub, yb], [ub, y1]); G.tri([ax, yb, az], [bx, y1, bz], [ax, y1, az], N, [ua, yb], [ub, y1], [ua, y1]); }
    s += L;
  }
}
function addPolySegsCut(p, cuts) {
  if (!cuts || !cuts.length) return addPolySegs(p);
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i]; let t = 0; for (const [c0, c1] of cutSpans(a, b, cuts)) { if (c0 > t) addSeg(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[0], b[0], c0), lerp(a[1], b[1], c0)); t = Math.max(t, c1); } if (t < 1) addSeg(lerp(a[0], b[0], t), lerp(a[1], b[1], t), b[0], b[1]); }
}
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); UNIT_BOX.translate(0, 0.5, 0);
const GABLE = (() => { const g = new THREE.BufferGeometry(); const v = [-.5, 0, -.5, .5, 1, 0, -.5, 1, 0, -.5, 0, -.5, .5, 0, -.5, .5, 1, 0, -.5, 0, .5, -.5, 1, 0, .5, 1, 0, -.5, 0, .5, .5, 1, 0, .5, 0, .5, -.5, 0, -.5, -.5, 1, 0, -.5, 0, .5, .5, 0, -.5, .5, 0, .5, .5, 1, 0]; const uv = [0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, .5, 1, 1, 0, 0, 0, 1, 0, .5, 1]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; })();
const HIP = (() => { const g = new THREE.BufferGeometry(); const r = .22; const v = [-.5, 0, -.5, r, 1, 0, -r, 1, 0, -.5, 0, -.5, .5, 0, -.5, r, 1, 0, -.5, 0, .5, -r, 1, 0, r, 1, 0, -.5, 0, .5, r, 1, 0, .5, 0, .5, -.5, 0, -.5, -r, 1, 0, -.5, 0, .5, .5, 0, -.5, .5, 0, .5, r, 1, 0]; const uv = [0, 0, .7, 1, .3, 1, 0, 0, 1, 0, .7, 1, 0, 0, .3, 1, .7, 1, 0, 0, .7, 1, 1, 0, 0, 0, .5, 1, 1, 0, 0, 0, 1, 0, .5, 1]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; })();

// ---------------------------------------------------------------- instancing in spatial chunks (so culling works)
function chunked(geo, material, items, fill, cell = 110, shadow = true) {
  const groups = new Map();
  for (const it of items) { const k = gkey(Math.floor(it.x / cell), Math.floor(it.z / cell)); let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(it); }
  const col = new THREE.Color();
  for (const a of groups.values()) { const im = new THREE.InstancedMesh(geo, material, a.length); a.forEach((it, i) => fill(im, i, it, col)); im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = shadow; scene.add(im); }
}
function smoothBlob(detail, amp) {
  const g = new THREE.IcosahedronGeometry(1, detail), pos = g.attributes.position, map = new Map(), verts = [], idx = [];
  for (let i = 0; i < pos.count; i++) { const k = pos.getX(i).toFixed(3) + ',' + pos.getY(i).toFixed(3) + ',' + pos.getZ(i).toFixed(3); let id = map.get(k); if (id === undefined) { id = verts.length / 3; map.set(k, id); verts.push(pos.getX(i), pos.getY(i), pos.getZ(i)); } idx.push(id); }
  const cols = [];
  for (let i = 0; i < verts.length; i += 3) { const x = verts[i], y = verts[i + 1], z = verts[i + 2]; const n = 1 + (Math.sin(x * 4.1 + y * 2.3) * .5 + Math.sin(z * 3.7 - y * 3.1) * .35 + Math.sin(x * 7.3 + z * 6.1) * .25 + Math.sin(x * 11.3 - z * 9.7 + y * 8.9) * .18 + Math.sin(y * 13.1 + z * 12.3) * .12) * amp; verts[i] *= n; verts[i + 1] *= n; verts[i + 2] *= n; const sh = .5 + .5 * clamp((y + .75) / 1.6, 0, 1) * (.86 + .14 * (n - 1) / amp); cols.push(sh, sh * 1.01, sh * .97); }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); ng.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); ng.setIndex(idx); ng.computeVertexNormals(); return ng;
}
const SEE = { c: { value: new THREE.Vector2() }, r: { value: 0 }, d: { value: 0 } };
function seeThrough(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uSeeC = SEE.c; sh.uniforms.uSeeR = SEE.r; sh.uniforms.uSeeD = SEE.d;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSeeZ;').replace('#include <project_vertex>', '#include <project_vertex>\nvSeeZ = -mvPosition.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uSeeC; uniform float uSeeR; uniform float uSeeD; varying float vSeeZ;').replace('void main() {', 'void main() {\n if (uSeeR > 0.0 && vSeeZ < uSeeD) { float dd = length(gl_FragCoord.xy - uSeeC) / uSeeR; float ck = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0); if (dd < 0.7 || (dd < 1.0 && ck < 1.0)) discard; }');
  };
  m.customProgramCacheKey = () => 'see';
  return m;
}

// ---------------------------------------------------------------- collision world
const COL = { c: 5, m: new Map() };
function addSeg(ax, az, bx, bz, r = 0) { const s = [ax, az, bx, bz, r], c = COL.c, e = r + 1; for (let i = Math.floor((Math.min(ax, bx) - e) / c); i <= Math.floor((Math.max(ax, bx) + e) / c); i++) for (let j = Math.floor((Math.min(az, bz) - e) / c); j <= Math.floor((Math.max(az, bz) + e) / c); j++) { const k = gkey(i, j); let a = COL.m.get(k); if (!a) COL.m.set(k, a = []); a.push(s); } }
function addPolySegs(p) { for (let i = 0, j = p.length - 1; i < p.length; j = i++) addSeg(p[j][0], p[j][1], p[i][0], p[i][1]); }
function addCircle(x, z, r) { addSeg(x, z, x, z, r); }
function addBoxCol(x, z, w, d, a) { const c = Math.cos(a), s = Math.sin(a), pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]); addPolySegs(pts); }
function collide(p, r) {
  for (let it = 0; it < 3; it++) {
    let moved = false; const i0 = Math.floor(p.x / COL.c), j0 = Math.floor(p.z / COL.c);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const a = COL.m.get(gkey(i, j)); if (!a) continue; for (const s of a) { const d2 = segD2(p.x, p.z, s[0], s[1], s[2], s[3]), RR = r + s[4]; if (d2 < RR * RR) { const d = Math.sqrt(d2); let nx = 1, nz = 0; if (d > 1e-5) { nx = (p.x - QX) / d; nz = (p.z - QZ) / d; } p.x = QX + nx * RR; p.z = QZ + nz * RR; moved = true; } } }
    if (!moved) break;
  }
}

// ---------------------------------------------------------------- world data
const BLD = new PolyGrid(16);    // solid footprints (for camera, placement, location)
const BLOCK = new PolyGrid(16);  // no trees / no npc
const GREEN = new PolyGrid(16);  // lawns
const TOP = new PolyGrid(16);    // paved surfaces laid over lawns (paths, trails, parking, bike pads)
const lawn = (x, z) => !!GREEN.hit(x, z) && !TOP.hit(x, z);
const PASS = new PolyGrid(16);   // ground-floor passages through buildings
const PASSAGES = (CAMPUS.passages || []).map(q => { const tx = -q.dz, tz = q.dx, w = q.w / 2, e = .3; const R = [[q.x + tx * w - q.dx * e, q.z + tz * w - q.dz * e], [q.x - tx * w - q.dx * e, q.z - tz * w - q.dz * e], [q.x - tx * w + q.dx * (q.T + e), q.z - tz * w + q.dz * (q.T + e)], [q.x + tx * w + q.dx * (q.T + e), q.z + tz * w + q.dz * (q.T + e)]]; return { ...q, tx, tz, R, hosts: q.b.map(i => CAMPUS.buildings[i]) }; });
const solidAt = (x, z) => !!BLD.hit(x, z) && !PASS.hit(x, z);
const ROADP = CAMPUS.road, CAMPUSP = CAMPUS.campus, SCIP = CAMPUS.science;
const TRAM_Z = 234, SOUTH = { z0: 221, z1: 247, x0: -470, x1: 470 };
const LIMIT = { x0: -334, x1: 342, z0: -478, z1: 244 };
const HIMP = () => CAMPUS.himata.concat(CAMPUS.layers.field, CAMPUS.layers.green.filter(p => bbox(p).z1 < -290));
let HIM = null, HIM_BB = null;
const named = [];
const extraBuildings = [];
function walkable(x, z) { if (x < LIMIT.x0 || x > LIMIT.x1 || z < LIMIT.z0 || z > LIMIT.z1) return false; if (z > SOUTH.z0 && z < SOUTH.z1 && x > LIMIT.x0) return true; if (pip(x, z, ROADP)) return true; if (z < -290) { for (const p of HIM) if (pip(x, z, p)) return true; } return false; }
function inCampus(x, z) { return pip(x, z, CAMPUSP) || pip(x, z, SCIP); }

// ---------------------------------------------------------------- materials
let TX = {};
const mats = {};
function lam(o) { return new THREE.MeshLambertMaterial(o); }
function groundMat(map, order, extra = {}) { return lam({ map, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order * 2, ...extra }); }

// ---------------------------------------------------------------- build: ground
function buildGround() {
  TX.grass = grassTex(88, 40, 40, 6); TX.trail = trailTex(); TX.pave = paveTex(); TX.brick = brickTex(); TX.asph = asphaltTex(); TX.park = parkTex(); TX.roof = roofTex(); TX.chain = chainTex();
  const town = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200).rotateX(-Math.PI / 2), lam({ color: '#b9b0a0' })); town.position.y = -0.25; town.receiveShadow = true; scene.add(town);
  const L = CAMPUS.layers;
  const add = (geo, m) => { const ms = new THREE.Mesh(geo, m); ms.receiveShadow = true; scene.add(ms); return ms; };
  // roads: map polygon + southern tram street
  const south = [[SOUTH.x0, SOUTH.z0], [SOUTH.x1, SOUTH.z0], [SOUTH.x1, SOUTH.z1], [SOUTH.x0, SOUTH.z1]];
  add(flat([ROADP, south], 0), groundMat(TX.asph, 0));
  // sidewalks along south street
  add(flat([[[SOUTH.x0, SOUTH.z1 - 3.5], [SOUTH.x1, SOUTH.z1 - 3.5], [SOUTH.x1, SOUTH.z1], [SOUTH.x0, SOUTH.z1]]], 0.08), groundMat(TX.pave, 1));
  add(flat([CAMPUSP, SCIP, ...L.pave], 0.06), groundMat(TX.pave, 1));
  // the official map paints in this order: promenade, lawns, paths over lawns, parking / bikes, earth trails
  add(flat(L.promenade, 0.08), groundMat(TX.brick, 2));
  add(flat(L.green, 0.11), groundMat(TX.grass, 3));
  { const [c, g] = mk(128, 128); g.fillStyle = '#d6c29b'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 1600, () => `rgba(120,90,60,${R(.05, .15)})`); add(flat(L.field, 0.11), groundMat(tex(c, 1 / 6, 1 / 6), 3)); }
  add(flat(L.paveTop, 0.13), groundMat(TX.pave, 4));
  const pk = flat(L.parking, 0.15); // parking: stall-aligned uv
  { const pos = pk.attributes.position, uv = pk.attributes.uv; const os = L.parking.map(obb); for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); let o = os[0], bd = 1e9; for (let k = 0; k < os.length; k++) { const d = Math.hypot(x - os[k].cx, z - os[k].cz); if (d < bd) { bd = d; o = os[k]; } } uv.setXY(i, (x * o.c + z * o.s), (-x * o.s + z * o.c) - (-o.cx * o.s + o.cz * o.c) + o.W / 2); } }
  add(pk, groundMat(TX.park, 5));
  // bike racks stand on a paved apron
  const pads = L.bike.map(p => { const o = obb(p); const e = 1.1; return [obbPt(o, -o.L / 2 - e, -o.W / 2 - e), obbPt(o, o.L / 2 + e, -o.W / 2 - e), obbPt(o, o.L / 2 + e, o.W / 2 + e), obbPt(o, -o.L / 2 - e, o.W / 2 + e)]; });
  add(flat(pads, 0.15), groundMat(TX.pave, 5, { color: '#ebe6dd' }));
  add(flat(L.trail, 0.16), groundMat(TX.trail, 6));
  { // グリーンプラザ：アスファルトの こみち（白い 御影石の ふち）。愛大ミューズの 南・東：灰色の れんが（ふちは 明るい 石）
    const GZ = CAMPUS.gplaza, MU = CAMPUS.muse;
    if (GZ) {
      const AS = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#6f6a6e'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 6000, () => `rgba(${R(40, 210)},${R(40, 200)},${R(40, 205)},${R(.06, .2)})`); blobs(g, 256, 256, 10, [20, 60], () => 'rgba(60,50,58,.08)'); return tex(c, 1 / 5, 1 / 5); })();
      const GB = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#7d7a76'; g.fillRect(0, 0, 256, 256);
        for (let y = 0, r = 0; y < 256; y += 16, r++) for (let x = (r % 2) * -16; x < 256; x += 32) { g.fillStyle = `hsl(${R(20, 40)},${R(3, 8)}%,${R(52, 70)}%)`; g.fillRect(x + 1, y + 1, 30, 14); }
        speckle(g, 256, 256, 1200, () => `rgba(40,35,30,${R(.04, .12)})`); return tex(c, 1 / 3.2, 1 / 3.2); })();
      add(flat(GZ.asph, 0.155), groundMat(null, 6, { color: '#e2e0da' }));
      add(flat(GZ.asphIn, 0.16), groundMat(AS, 7));
      add(flat(GZ.brick, 0.155), groundMat(null, 6, { color: '#d7d3cb' }));
      add(flat(GZ.brickIn, 0.16), groundMat(GB, 7));
      for (const p of [...GZ.asph, ...GZ.brick]) TOP.add(p, { k: 'top' });
    }
    if (MU) {
      const ST = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#9d9a94'; g.fillRect(0, 0, 256, 256); // 中庭の 御影石の 石だたみ（0.1m 角）
        for (let y = 0, r = 0; y < 256; y += 12.8, r++) for (let x = (r % 2) * -6; x < 256; x += 12.8) { g.fillStyle = `hsl(${R(25, 45)},${R(3, 9)}%,${R(58, 76)}%)`; g.fillRect(x + 1, y + 1, 11, 11); }
        speckle(g, 256, 256, 1500, () => `rgba(50,45,40,${R(.04, .12)})`); return tex(c, 1 / 2, 1 / 2); })();
      const SL = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#3c3e41'; g.fillRect(0, 0, 256, 256); // テラスの スレート（0.6m 角）
        for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { g.fillStyle = `hsl(${R(200, 230)},${R(3, 8)}%,${R(30, 40)}%)`; g.fillRect(x + 1.5, y + 1.5, 61, 61); }
        speckle(g, 256, 256, 1800, () => `rgba(200,200,205,${R(.03, .08)})`); return tex(c, 1 / 2.4, 1 / 2.4); })();
      add(flat(MU.setts, 0.165), groundMat(ST, 8));
      add(flat([...MU.terrace, ...MU.apron], 0.17), groundMat(SL, 8));
      for (const p of [...MU.setts, ...MU.terrace, ...MU.apron]) TOP.add(p, { k: 'top' });
    }
    const ES = CAMPUS.esq;
    if (ES) { // e-スクエア：灰色の 平板（あじろ ばり）、テーブルの まわりは 八角形の タイル。工学部2号館の 前は 歩道と 赤い 自転車レーン
      const AJ = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#5c5a57'; g.fillRect(0, 0, 256, 256); // 0.2×0.1m の 平板を 2まいずつ むきを かえて
        for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 32, y = j * 32, hor = (i + j) % 2 === 0; for (let k = 0; k < 2; k++) { g.fillStyle = `hsl(${R(30, 50)},${R(2, 6)}%,${R(50, 62)}%)`; if (hor) g.fillRect(x + 1, y + 1 + k * 16, 30, 14); else g.fillRect(x + 1 + k * 16, y + 1, 14, 30); } }
        speckle(g, 256, 256, 2500, () => `rgba(30,28,26,${R(.04, .14)})`); return tex(c, 1 / 1.6, 1 / 1.6); })();
      const OC = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#4d4947'; g.fillRect(0, 0, 256, 256); const s = 64, k = s * .29, m = 1.6;
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * s, y = j * s; g.fillStyle = rand() < .45 ? `hsl(${R(8, 18)},${R(18, 30)}%,${R(36, 46)}%)` : `hsl(${R(20, 40)},${R(3, 8)}%,${R(46, 58)}%)`;
          g.beginPath(); g.moveTo(x + k + m, y + m); g.lineTo(x + s - k - m, y + m); g.lineTo(x + s - m, y + k + m); g.lineTo(x + s - m, y + s - k - m); g.lineTo(x + s - k - m, y + s - m); g.lineTo(x + k + m, y + s - m); g.lineTo(x + m, y + s - k - m); g.lineTo(x + m, y + k + m); g.closePath(); g.fill(); }
        for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const x = i * s, y = j * s; g.fillStyle = `hsl(${R(10, 30)},${R(5, 22)}%,${R(40, 52)}%)`; g.beginPath(); g.moveTo(x, y - k + 2.5); g.lineTo(x + k - 2.5, y); g.lineTo(x, y + k - 2.5); g.lineTo(x - k + 2.5, y); g.closePath(); g.fill(); }
        speckle(g, 256, 256, 2500, () => `rgba(230,225,220,${R(.04, .12)})`); return tex(c, 1 / 1.6, 1 / 1.6); })();
      const SW = (() => { const [c, g] = mk(128, 128); g.fillStyle = '#9d9a94'; g.fillRect(0, 0, 128, 128); // 0.3m 角の 明るい 平板（黒い つぶ）
        for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) { g.fillStyle = `hsl(${R(30, 45)},${R(2, 5)}%,${R(70, 80)}%)`; g.fillRect(x + 1, y + 1, 30, 30); }
        speckle(g, 128, 128, 1400, () => `rgba(40,40,45,${R(.15, .45)})`); return tex(c, 1 / 1.2, 1 / 1.2); })();
      add(flat(ES.pave, 0.165), groundMat(AJ, 8));
      add(flat(ES.oct, 0.17), groundMat(OC, 9));
      add(flat(ES.walk2, 0.12), groundMat(SW, 4));
      add(flat(ES.red, 0.07), groundMat(null, 3, { color: '#b5483f' }));
      for (const p of [...ES.pave, ...ES.walk2]) TOP.add(p, { k: 'top' });
    }
  }
  add(flat(L.stop, 0.25), lam({ color: '#c9c4ba' }));
  L.green.forEach(p => GREEN.add(p, { k: 'g' }));
  for (const p of [...L.paveTop, ...L.parking, ...pads, ...L.trail]) TOP.add(p, { k: 'top' });
  L.parking.forEach(p => BLOCK.add(p, { k: 'park' })); L.bike.forEach(p => BLOCK.add(p, { k: 'bike' }));
  // curbs along campus edges
  const curb = new Geo(false, false); for (const p of [CAMPUSP, SCIP]) { const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]); curb.add(UNIT_BOX, mat((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), L2, 0.18, 0.3)); } }
  add(curb.build(), lam({ color: '#d9d4ca' }));
  // tram rails
  const rail = new Geo(false, false); for (const dz of [-0.72, 0.72]) rail.add(UNIT_BOX, mat(0, 0.02, TRAM_Z + dz, 0, SOUTH.x1 - SOUTH.x0, 0.08, 0.1));
  add(rail.build(), lam({ color: '#5d6066' }));
  add(flat([[[SOUTH.x0, TRAM_Z - 1.4], [SOUTH.x1, TRAM_Z - 1.4], [SOUTH.x1, TRAM_Z + 1.4], [SOUTH.x0, TRAM_Z + 1.4]]], 0.01), groundMat(null, 1, { color: '#8f8c85' }));
  // road centre dashes on south street
  const dash = new Geo(false, false); for (let x = SOUTH.x0; x < SOUTH.x1; x += 9) dash.add(UNIT_BOX, mat(x, 0.01, TRAM_Z - 6, 0, 4, 0.02, 0.18)); add(dash.build(), lam({ color: '#f4f1e8' }));
}

// ---------------------------------------------------------------- build: buildings
const FLOOR = 3.8;
// 1つの かたまりを 公式マップどおりに 分けた たてもの（grp が おなじ）：となりが 同じ高さ以上の さかいめには ふちを 立てない
function parapetNoSeam(G, b, all, h) {
  const p = b.p, nb = all.filter(o => o !== b && o.grp === b.grp && o.f * FLOOR + .5 >= h - .01), n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[i], c = p[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .05) continue;
    let nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2; if (pip(mx + nx * .06, mz + nz * .06, p)) { nx = -nx; nz = -nz; }
    if (nb.some(o => pip(mx + nx * .3, mz + nz * .3, o.p))) continue;
    const N = [nx, 0, nz]; G.tri([a[0], h, a[1]], [c[0], h, c[1]], [c[0], b.h, c[1]], N); G.tri([a[0], h, a[1]], [c[0], b.h, c[1]], [a[0], b.h, a[1]], N);
  }
}
function buildBuildings(all, campusExtras) {
  const wallG = {}, parG = new Geo(true), roofPolys = [], gymRoof = new Geo(true, false), clutter = new Geo(true, false);
  for (const b of all) {
    const p = b.p;
    if (b.s === 'pool') { buildPool(b); continue; }
    const gym = b.s === 'gym';
    const h = gym ? STYLES.gym.tall : b.f * FLOOR + 0.5;
    b.h = h + (gym ? 0.4 : 0.9);
    const cuts = PASSAGES.filter(q => q.hosts.includes(b));
    (wallG[b.s] ||= new Geo()); wallsCut(wallG[b.s], p, 0, h, cuts);
    const tc = lin(STYLES[b.s].trim);
    const gable = b.roof === 'gable';
    if (!gable) { const pg = new Geo(); if (b.grp) parapetNoSeam(pg, b, all, h); else walls(pg, p, h, b.h); for (let i = 0; i < pg.p.length / 3; i++) { parG.p.push(pg.p[i * 3], pg.p[i * 3 + 1], pg.p[i * 3 + 2]); parG.n.push(pg.n[i * 3], pg.n[i * 3 + 1], pg.n[i * 3 + 2]); parG.u.push(0, 0); parG.c.push(...tc); } roofPolys.push({ p, y: h + 0.02 }); }
    BLD.add(p, b); BLOCK.add(p, { k: 'b' });
    if (!b.noCol) addPolySegsCut(p, cuts);
    const ar = polyArea(p);
    if (gym) {
      const o = obb(p); if (ar / (o.L * o.W) > 0.84) { // barrel roof
        const span = o.W, sag = Math.min(2.6, span * 0.12), Rr = (span * span / 4 + sag * sag) / (2 * sag), th = 2 * Math.asin(span / 2 / Rr);
        const cy = h + sag - Rr; const seg = 14, col = lin('#7f9fa8');
        for (let k = 0; k < seg; k++) { const t0 = -th / 2 + th * k / seg, t1 = -th / 2 + th * (k + 1) / seg; const v0 = Math.sin(t0) * Rr, y0 = cy + Math.cos(t0) * Rr, v1 = Math.sin(t1) * Rr, y1 = cy + Math.cos(t1) * Rr; const a0 = obbPt(o, -o.L / 2 - .3, v0), b0 = obbPt(o, o.L / 2 + .3, v0), a1 = obbPt(o, -o.L / 2 - .3, v1), b1 = obbPt(o, o.L / 2 + .3, v1); const tm = (t0 + t1) / 2, nv = Math.sin(tm), ny = Math.cos(tm); const N = [-o.s * nv, ny, o.c * nv]; const shade = k % 2 ? 1 : 0.94; const cc = col.map(x => x * shade); gymRoof.triN([a0[0], y0, a0[1]], [b0[0], y0, b0[1]], [b1[0], y1, b1[1]], N, cc); gymRoof.triN([a0[0], y0, a0[1]], [b1[0], y1, b1[1]], [a1[0], y1, a1[1]], N, cc); }
        for (const su of [-1, 1]) { const ec = lin('#e1ddd3'); for (let k = 0; k < seg; k++) { const t0 = -th / 2 + th * k / seg, t1 = -th / 2 + th * (k + 1) / seg; const A = obbPt(o, su * o.L / 2, Math.sin(t0) * Rr), B = obbPt(o, su * o.L / 2, Math.sin(t1) * Rr), C = obbPt(o, su * o.L / 2, 0); const N = [su * o.c, 0, su * o.s]; gymRoof.triN([A[0], cy + Math.cos(t0) * Rr, A[1]], [B[0], cy + Math.cos(t1) * Rr, B[1]], [C[0], h, C[1]], N, ec); } }
        b.h = h + sag;
      }
    } else if (gable && b.gabIn) { // 南加：まわりは 平らな 屋根と うすい のき、まん中に 内がわへ ひっこんだ 切妻（妻かべは 白）
      const o = obb(p), sEnd = obbPt(o, o.L / 2, 0)[1] > obbPt(o, -o.L / 2, 0)[1] ? 1 : -1, por = b.portico || 0, ov = .35;
      const V = o.W / 2 - b.gabIn, y0 = h + .5, y1 = y0 + (b.rise || 4), rc = lin('#5c6166'), wc = lin('#f3f1ec'), uA = -o.L / 2 - ov, uB = o.L / 2 + ov, VV = V + ov;
      for (const sv of [1, -1]) {
        const A = obbPt(o, uA, sv * VV), Bq = obbPt(o, uB, sv * VV), C = obbPt(o, uB, 0), D = obbPt(o, uA, 0), nl = Math.hypot(y1 - y0, VV), N = [-o.s * sv * (y1 - y0) / nl, VV / nl, o.c * sv * (y1 - y0) / nl];
        gymRoof.triN([A[0], y0 - ov * (y1 - y0) / V, A[1]], [Bq[0], y0 - ov * (y1 - y0) / V, Bq[1]], [C[0], y1, C[1]], N, rc); gymRoof.triN([A[0], y0 - ov * (y1 - y0) / V, A[1]], [C[0], y1, C[1]], [D[0], y1, D[1]], N, rc);
      }
      for (const u of [-o.L / 2, o.L / 2]) { const L1 = obbPt(o, u, V), R1 = obbPt(o, u, -V), T = obbPt(o, u, 0), sg = Math.sign(u); gymRoof.triN([L1[0], y0, L1[1]], [R1[0], y0, R1[1]], [T[0], y1 - .12, T[1]], [o.c * sg, 0, o.s * sg], wc); }
      b.h = y1; b.gab = { o, sEnd, por, h, V, y0, y1 };
    } else if (gable) { // 切妻屋根（ポーチの ある はしは のばす）。白い 三角の 妻かべ
      const o = obb(p), sEnd = obbPt(o, o.L / 2, 0)[1] > obbPt(o, -o.L / 2, 0)[1] ? 1 : -1, por = b.portico || 0, ov = .6;
      const rh = Math.min(5, o.W * .2), V = o.W / 2 + ov, y0 = h - .1, y1 = h + rh, rc = lin('#6b7177'), wc = lin(STYLES[b.s].wall);
      const uA = -o.L / 2 - ov - (sEnd < 0 ? por : 0), uB = o.L / 2 + ov + (sEnd > 0 ? por : 0);
      for (const sv of [1, -1]) {
        const A = obbPt(o, uA, sv * V), Bq = obbPt(o, uB, sv * V), C = obbPt(o, uB, 0), D = obbPt(o, uA, 0), nl = Math.hypot(y1 - y0, V), N = [-o.s * sv * (y1 - y0) / nl, V / nl, o.c * sv * (y1 - y0) / nl];
        gymRoof.triN([A[0], y0, A[1]], [Bq[0], y0, Bq[1]], [C[0], y1, C[1]], N, rc); gymRoof.triN([A[0], y0, A[1]], [C[0], y1, C[1]], [D[0], y1, D[1]], N, rc);
      }
      for (const u of [uA + ov * .5, uB - ov * .5]) { const L1 = obbPt(o, u, o.W / 2), R1 = obbPt(o, u, -o.W / 2), T = obbPt(o, u, 0), sg = Math.sign(u); gymRoof.triN([L1[0], h, L1[1]], [R1[0], h, R1[1]], [T[0], y1 - .2, T[1]], [o.c * sg, 0, o.s * sg], wc); }
      b.h = y1; b.gab = { o, sEnd, por, h };
    } else if (b.f >= 2 && ar > 120 && b.s !== 'hobun') { // rooftop clutter
      const n = Math.min(5, 1 + Math.floor(ar / 500));
      for (let k = 0; k < n; k++) { const bb = bbox(p); for (let t = 0; t < 12; t++) { const x = R(bb.x0, bb.x1), z = R(bb.z0, bb.z1); if (!pip(x, z, p) || edgeDist(x, z, p) < 3.2) continue; const w = R(1.6, 4.5), d = R(1.4, 3.4), hh = R(0.9, 2.4), c = rand() < .3 ? lin('#9aa3a8') : lin('#d9d6cf'); clutter.add(UNIT_BOX, mat(x, h, z, -obb(p).a, w, hh, d), c); break; } }
      const ip = interior(p); if (edgeDist(ip[0], ip[1], p) > 3) clutter.add(UNIT_BOX, mat(ip[0], h, ip[1], -obb(p).a, 4.2, 3, 4.2), lin('#e6e2da'));
    }
    if (b.n && !b.hideName) { const ip = interior(p); const prev = named.find(x => x.n === b.n); if (!prev) named.push({ n: b.n, p: [p], x: ip[0], z: ip[1], h: b.h }); else { prev.p.push(p); if (b.h > prev.h) prev.h = b.h; } }
  }
  for (const st in wallG) { const t = facadeTex(st); const m = seeThrough(lam({ map: t })); const ms = new THREE.Mesh(wallG[st].build(), m); ms.castShadow = ms.receiveShadow = true; scene.add(ms); }
  const par = new THREE.Mesh(parG.build(), seeThrough(lam({ vertexColors: true, side: THREE.DoubleSide }))); par.castShadow = par.receiveShadow = true; scene.add(par);
  const roofGeo = new THREE.ShapeGeometry(roofPolys.map(r => shapeOf(r.p))); roofGeo.rotateX(-Math.PI / 2);
  { // lift each roof vertex to its building height
    const pos = roofGeo.attributes.position; let vi = 0; const groups = roofGeo.groups.length ? roofGeo.groups : [{ start: 0, count: roofGeo.index.count }];
    const idx = roofGeo.index; groups.forEach((gr, gi) => { const y = roofPolys[gi].y; for (let i = gr.start; i < gr.start + gr.count; i++) pos.setY(idx.getX(i), y); }); vi; pos.needsUpdate = true; roofGeo.clearGroups();
  }
  const roof = new THREE.Mesh(roofGeo, seeThrough(lam({ map: TX.roof }))); roof.receiveShadow = true; roof.castShadow = true; scene.add(roof);
  const gr = new THREE.Mesh(gymRoof.build(), lam({ vertexColors: true, side: THREE.DoubleSide })); gr.castShadow = gr.receiveShadow = true; scene.add(gr);
  const cl = new THREE.Mesh(clutter.build(), seeThrough(lam({ vertexColors: true }))); cl.castShadow = cl.receiveShadow = true; scene.add(cl);
  if (!campusExtras) return;
  // sheds & parking deck
  const shed = new Geo(); const shedPar = new Geo(true);
  for (const p of CAMPUS.sheds) { walls(shed, p, 0, 3.3); BLD.add(p, { h: 3.5 }); BLOCK.add(p, { k: 'b' }); addPolySegs(p); }
  const sm = new THREE.Mesh(shed.build(), lam({ map: facadeTex('gray') })); sm.castShadow = sm.receiveShadow = true; scene.add(sm);
  const sr = new THREE.Mesh(flat(CAMPUS.sheds, 3.3), lam({ color: '#9da3a6' })); sr.castShadow = true; scene.add(sr);
  { const p = CAMPUS.parkdeck; const g = new Geo(); walls(g, p, 0, 6.6); const m = new THREE.Mesh(g.build(), lam({ map: facadeTex('deck') })); m.castShadow = m.receiveShadow = true; scene.add(m); const top = new THREE.Mesh(flat([p], 6.6), lam({ map: TX.park })); top.receiveShadow = true; scene.add(top); BLD.add(p, { h: 6.6, n: '立体駐車場' }); BLOCK.add(p, { k: 'b' }); addPolySegs(p); const ip = interior(p); named.push({ n: '立体駐車場', p: [p], x: ip[0], z: ip[1], h: 6.6 }); const o = obb(p); for (let k = 0; k < 7; k++) carSpots.push({ x: 0, z: 0, a: 0, y: 6.6, pt: obbPt(o, R(-o.L / 2 + 3, o.L / 2 - 3), R(-o.W / 2 + 2, o.W / 2 - 2)) }); }
}

function buildPool(b) {
  const p = b.p, o = obb(p);
  const deck = new THREE.Mesh(flat([p], 0.2), groundMat(null, 7, { color: '#dcd8cf' })); deck.receiveShadow = true; scene.add(deck);
  const wl = Math.min(50, o.L - 5), ww = Math.min(21, o.W - 4);
  const [c, g] = mk(512, 256); g.fillStyle = '#3fa9d6'; g.fillRect(0, 0, 512, 256); for (let k = 1; k < 8; k++) { g.fillStyle = 'rgba(255,255,255,0.65)'; g.fillRect(0, k * 32 - 1, 512, 2); g.fillStyle = '#1f5d9a'; g.fillRect(14, k * 32 - 16 - 2, 484, 4); } blobs(g, 512, 256, 40, [10, 30], () => 'rgba(255,255,255,0.18)');
  const wt = tex(c, 1, 1, false); TX.water = wt;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(wl, ww).rotateX(-Math.PI / 2), groundMat(wt, 9, { emissive: '#0a3550', emissiveIntensity: 0.5 }));
  water.position.set(o.cx, 0.24, o.cz); water.rotation.y = -o.a; scene.add(water);
  const rim = new Geo(false, false); for (const [u, v, L2, W2] of [[0, ww / 2 + .4, wl + 1.6, .8], [0, -ww / 2 - .4, wl + 1.6, .8], [wl / 2 + .4, 0, .8, ww], [-wl / 2 - .4, 0, .8, ww]]) { const q = obbPt(o, u, v); rim.add(UNIT_BOX, mat(q[0], 0.2, q[1], -o.a, L2, 0.12, W2)); }
  scene.add(new THREE.Mesh(rim.build(), groundMat(null, 10, { color: '#f4f2ec' })));
  fence(p, 2.4, null); BLD.add(p, { h: 2.5 }); BLOCK.add(p, { k: 'b' }); addPolySegs(p);
  const ip = interior(p); named.push({ n: b.n, p: [p], x: ip[0], z: ip[1], h: 3 });
}

const fenceGeo = new Geo(), postGeo = new Geo(false, false);
function fence(p, h, gapAt, gapW = 2.2) {
  let s = 0; const n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .1) continue;
    const steps = Math.max(1, Math.round(L / 2.5));
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps; const A = [lerp(a[0], b[0], t0), lerp(a[1], b[1], t0)], B = [lerp(a[0], b[0], t1), lerp(a[1], b[1], t1)];
      if (gapAt && Math.hypot((A[0] + B[0]) / 2 - gapAt[0], (A[1] + B[1]) / 2 - gapAt[1]) < gapW) continue;
      const dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), N = [-dz / l, 0, dx / l];
      fenceGeo.tri([A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], h, B[1]], N, [s, 0], [s + l, 0], [s + l, h]); fenceGeo.tri([A[0], 0, A[1]], [B[0], h, B[1]], [A[0], h, A[1]], N, [s, 0], [s + l, h], [s, h]);
      postGeo.add(UNIT_BOX, mat(A[0], 0, A[1], 0, .08, h + .05, .08));
      if (gapAt) addSeg(A[0], A[1], B[0], B[1]);
      s += l;
    }
  }
}

// ---------------------------------------------------------------- courts
function buildCourts() {
  for (const p of CAMPUS.layers.court) {
    const o = obb(p); const along = o.W >= 33; // courts' long side along v?
    const n = Math.max(1, Math.floor((along ? o.L : o.W) / 16));
    const [c, g] = mk(512, Math.round(512 * o.W / o.L));
    const sx = c.width / o.L, sz = c.height / o.W;
    g.fillStyle = '#4c8f63'; g.fillRect(0, 0, c.width, c.height); blobs(g, c.width, c.height, 30, [20, 60], () => 'rgba(255,255,255,0.05)');
    g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2, sx * 0.08);
    for (let k = 0; k < n; k++) {
      let cu, cv, cl, cw; // centre (u,v) & dims in metres
      if (along) { cu = -o.L / 2 + (k + .5) * o.L / n; cv = 0; cl = 10.97; cw = 23.77; } else { cu = 0; cv = -o.W / 2 + (k + .5) * o.W / n; cl = 23.77; cw = 10.97; }
      const X = (cu + o.L / 2) * sx, Y = (cv + o.W / 2) * sz;
      g.fillStyle = '#5aa56d'; g.fillRect(X - cl / 2 * sx - 3 * sx, Y - cw / 2 * sz - 3 * sz, (cl + 6) * sx, (cw + 6) * sz);
      g.strokeRect(X - cl / 2 * sx, Y - cw / 2 * sz, cl * sx, cw * sz);
      if (along) { g.beginPath(); g.moveTo(X - cl / 2 * sx, Y); g.lineTo(X + cl / 2 * sx, Y); g.moveTo(X, Y - 6.4 * sz); g.lineTo(X, Y + 6.4 * sz); g.moveTo(X - 4.11 * sx, Y - cw / 2 * sz); g.lineTo(X - 4.11 * sx, Y + cw / 2 * sz); g.moveTo(X + 4.11 * sx, Y - cw / 2 * sz); g.lineTo(X + 4.11 * sx, Y + cw / 2 * sz); g.moveTo(X - 4.11 * sx, Y - 6.4 * sz); g.lineTo(X + 4.11 * sx, Y - 6.4 * sz); g.moveTo(X - 4.11 * sx, Y + 6.4 * sz); g.lineTo(X + 4.11 * sx, Y + 6.4 * sz); g.stroke(); }
      else { g.beginPath(); g.moveTo(X, Y - cw / 2 * sz); g.lineTo(X, Y + cw / 2 * sz); g.moveTo(X - 6.4 * sx, Y); g.lineTo(X + 6.4 * sx, Y); g.moveTo(X - cl / 2 * sx, Y - 4.11 * sz); g.lineTo(X + cl / 2 * sx, Y - 4.11 * sz); g.moveTo(X - cl / 2 * sx, Y + 4.11 * sz); g.lineTo(X + cl / 2 * sx, Y + 4.11 * sz); g.moveTo(X - 6.4 * sx, Y - 4.11 * sz); g.lineTo(X - 6.4 * sx, Y + 4.11 * sz); g.moveTo(X + 6.4 * sx, Y - 4.11 * sz); g.lineTo(X + 6.4 * sx, Y + 4.11 * sz); g.stroke(); }
      // net
      const net = new THREE.Mesh(new THREE.BoxGeometry(along ? cl + 1 : 0.05, 0.95, along ? 0.05 : cw * 0 + 0.05), lam({ color: '#f5f5f5', transparent: true, opacity: .8 }));
      const q = obbPt(o, cu, cv); net.geometry = along ? new THREE.BoxGeometry(cl + 1, .95, .05) : new THREE.BoxGeometry(.05, .95, cw * 0 + 11.9); net.position.set(q[0], .5, q[1]); net.rotation.y = -o.a; scene.add(net);
    }
    const t = tex(c, 1, 1, false);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(o.L, o.W).rotateX(-Math.PI / 2), groundMat(t, 6)); pl.position.set(o.cx, 0.16, o.cz); pl.rotation.y = -o.a; pl.receiveShadow = true; scene.add(pl);
    const ring = [obbPt(o, -o.L / 2, -o.W / 2), obbPt(o, o.L / 2, -o.W / 2), obbPt(o, o.L / 2, o.W / 2), obbPt(o, -o.L / 2, o.W / 2)];
    // gap on the edge facing campus centre
    let best = null, bd = 1e9; for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(m[0], m[1]); if (d < bd) { bd = d; best = m; } }
    fence(ring, 3.6, best, 2.6); BLOCK.add(ring, { k: 'court' });
  }
}

// ---------------------------------------------------------------- hedges, gates
function buildEdges() {
  const hedge = new Geo(true, false), gates = CAMPUS.gates.map(g => { let best = null, bd = 1e9; for (const P of [CAMPUSP, SCIP, ...CAMPUS.himata]) for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const d = segD2(g.x, g.z, P[j][0], P[j][1], P[i][0], P[i][1]); if (d < bd) { bd = d; best = [QX, QZ, P]; } } return { ...g, bx: best[0], bz: best[1], P: best[2] }; });
  CAMPUS.gatesB = gates;
  for (const P of [CAMPUSP, SCIP]) {
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); const steps = Math.max(1, Math.round(L / 3));
      for (let k = 0; k < steps; k++) {
        const A = [lerp(a[0], b[0], k / steps), lerp(a[1], b[1], k / steps)], B = [lerp(a[0], b[0], (k + 1) / steps), lerp(a[1], b[1], (k + 1) / steps)], M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        if (gates.some(g => Math.hypot(M[0] - g.bx, M[1] - g.bz) < g.w / 2 + 1.2)) continue;
        if (CAMPUS.gate && M[0] > 70 && M[1] > 44 && M[1] < 92) continue; // 正門の 前：歩道と 石の 植え込み（buildFidelity）
        if (BLD.near(M[0], M[1], 1.4)) continue;
        const l = Math.hypot(B[0] - A[0], B[1] - A[1]); const sh = R(0.85, 1);
        hedge.add(UNIT_BOX, mat(M[0], 0, M[1], -Math.atan2(B[1] - A[1], B[0] - A[0]), l + 0.3, R(1.0, 1.25), 0.95), [0.17 * sh, 0.36 * sh, 0.12 * sh]);
        addSeg(A[0], A[1], B[0], B[1], 0.35);
      }
    }
  }
  const hm = new THREE.Mesh(hedge.build(), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD })); hm.castShadow = hm.receiveShadow = true; scene.add(hm);
  // gate pillars
  const pil = new Geo(true, false);
  for (const g of gates) {
    const P = g.P; let ex = 0, ez = 0, bd = 1e9;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const d = segD2(g.bx, g.bz, P[j][0], P[j][1], P[i][0], P[i][1]); if (d < bd) { bd = d; ex = P[i][0] - P[j][0]; ez = P[i][1] - P[j][1]; } }
    const L = Math.hypot(ex, ez); ex /= L; ez /= L; const big = g.n === '正門' || g.n === '本部正門';
    const own = g.n === '正門' && CAMPUS.gate; // 正門の 門柱は buildFidelity で 写真どおりに
    if (!own) for (const s of [-1, 1]) { const x = g.bx + ex * s * (g.w / 2 + .5), z = g.bz + ez * s * (g.w / 2 + .5); pil.add(UNIT_BOX, mat(x, 0, z, -Math.atan2(ez, ex), big ? 1.4 : .7, big ? 2.6 : 1.9, big ? 1.4 : .7), lin(big ? '#c4c0b7' : '#cfcac0')); addCircle(x, z, big ? .8 : .45); }
    g.ex = ex; g.ez = ez;
    if (g.n === '正門') { // name stone + guide board inside the main gate
      const sg = pip(g.bx - ez * 3, g.bz + ex * 3, P) ? 1 : -1; const inx = -ez * sg, inz = ex * sg;
      const ix = g.bx + inx * 6, iz = g.bz + inz * 6;
      const sx = ix + ex * (g.w / 2 + 4), sz = iz + ez * (g.w / 2 + 4);
      const [c, gg] = mk(512, 192); gg.fillStyle = '#5d5a55'; gg.fillRect(0, 0, 512, 192); blobs(gg, 512, 192, 30, [10, 40], () => 'rgba(255,255,255,0.06)'); speckle(gg, 512, 192, 1500, () => `rgba(255,255,255,${R(.03, .1)})`); gg.fillStyle = '#f3efe6'; gg.font = '700 96px "M PLUS Rounded 1c","IPAGothic",sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('愛媛大学', 256, 100);
      const ry = Math.atan2(-inx, -inz);
      g.inx = inx; g.inz = inz;
      if (!own) { const st = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, .7), [lam({ color: '#5d5a55' }), lam({ color: '#5d5a55' }), lam({ color: '#6a6660' }), lam({ color: '#5d5a55' }), lam({ map: tex(c, 1, 1, false) }), lam({ color: '#5d5a55' })]);
      st.position.set(sx, 1.1, sz); st.rotation.y = ry; st.castShadow = true; scene.add(st); addBoxCol(sx, sz, 4.4, 1, -ry);
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, .3, 1.3), lam({ color: '#8e8a83' })); base.position.set(sx, .15, sz); base.rotation.y = ry; scene.add(base); }
      mapBoardAt = { x: ix - ex * (g.w / 2 + 4), z: iz - ez * (g.w / 2 + 4), ry: Math.atan2(inx, inz) };
      START.x = g.bx + inx * 11; START.z = g.bz + inz * 11; START.ry = Math.atan2(inx, inz);
    }
  }
  const pm = new THREE.Mesh(pil.build(), lam({ vertexColors: true })); pm.castShadow = pm.receiveShadow = true; scene.add(pm);
}
// ---------------------------------------------------------------- building entrances & ground-floor passages
// door positions: entrance marks of the older official map, plus doors where a path meets a wall (precomputed)
const DOORS = [];
function buildEntrances() {
  const G = new Geo(true, false);
  const frame = lin('#d8d5ce'), glass = lin('#3d5363'), canopy = lin('#eeebe4'), slab = lin('#c9c4ba'), mull = lin('#c9ccd0');
  for (const d of CAMPUS.doors || []) {
    const { x, z, nx, nz } = d, ry = Math.atan2(nx, nz);
    if (PASS.near(x, z, 1.8)) continue; // the passage itself is the way in
    const at = (o, y, w2, h, dd, col) => G.add(UNIT_BOX, mat(x + nx * o, y, z + nz * o, ry, w2, h, dd), col);
    at(.08, 0, 3.0, 2.75, .16, frame); at(.15, .1, 2.5, 2.45, .12, glass); at(.22, .1, .1, 2.45, .05, mull); at(.22, 1.05, 2.5, .08, .05, mull);
    at(.95, 2.95, 3.9, .2, 1.9, canopy); at(.85, 0, 3.6, .14, 1.7, slab);
    DOORS.push({ x, z, nx, nz, b: CAMPUS.buildings[d.b], extra: d.extra });
  }
  const m = new THREE.Mesh(G.build(), seeThrough(lam({ vertexColors: true }))); m.castShadow = m.receiveShadow = true; scene.add(m);
  const ap = CAMPUS.aprons || []; ap.forEach(P => TOP.add(P, { k: 'door' }));
  if (ap.length) { const a = new THREE.Mesh(flat(ap, 0.14), groundMat(TX.pave, 4)); a.receiveShadow = true; scene.add(a); }
}
function buildPassages() {
  if (!PASSAGES.length) return;
  const side = new Geo(true, false), ceil = new Geo(true, false), lamp = new Geo(false, false), floor = [];
  const wallC = lin('#ddd7cc'), baseC = lin('#9c968d'), ceilC = lin('#cbc6bd'), colC = lin('#e4e0d8');
  for (const q of PASSAGES) {
    PASS.add(q.R, q);
    const inHost = (x, z) => q.hosts.some(b => pip(x, z, b.p));
    const P = (s, u) => [q.x + q.dx * s + q.tx * u, q.z + q.dz * s + q.tz * u];
    const span = u => { let s0 = null, s1 = null; for (let s = -1; s <= q.T + 1; s += .1) { const [x, z] = P(s, u); if (inHost(x, z)) { if (s0 === null) s0 = s; s1 = s; } } return s0 === null ? null : [s0, s1 + .1]; };
    const H = q.H, hw = q.w / 2;
    for (const sg of [-1, 1]) {
      const sp = span(sg * hw); if (!sp) continue; const [s0, s1] = sp;
      const A = P(s0, sg * hw), B = P(s1, sg * hw), N = [-q.tx * sg, 0, -q.tz * sg];
      // inner wall facing the corridor, with a darker skirting band
      for (const [y0, y1, c] of [[0, .45, baseC], [.45, H, wallC]]) { const v = [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]]; side.triN(v[0], v[1], v[2], N, c); side.triN(v[0], v[2], v[3], N, c); }
      addSeg(A[0], A[1], B[0], B[1], .05);
    }
    const sc = span(0) || [0, q.T]; const c0 = P(sc[0], -hw), c1 = P(sc[0], hw), c2 = P(sc[1], hw), c3 = P(sc[1], -hw);
    ceil.triN([c0[0], H, c0[1]], [c1[0], H, c1[1]], [c2[0], H, c2[1]], [0, -1, 0], ceilC); ceil.triN([c0[0], H, c0[1]], [c2[0], H, c2[1]], [c3[0], H, c3[1]], [0, -1, 0], ceilC);
    for (let s = sc[0] + 2; s < sc[1] - 1; s += 4) { const [x, z] = P(s, 0); lamp.add(UNIT_BOX, mat(x, H - .08, z, Math.atan2(q.dx, q.dz), .5, .06, 1.6)); }
    floor.push([P(-.6, -hw), P(-.6, hw), P(q.T + .6, hw), P(q.T + .6, -hw)]);
  }
  const sm = new THREE.Mesh(side.build(), seeThrough(lam({ vertexColors: true }))); sm.receiveShadow = true; scene.add(sm);
  const cm = new THREE.Mesh(ceil.build(), seeThrough(lam({ vertexColors: true }))); scene.add(cm);
  scene.add(new THREE.Mesh(lamp.build(), seeThrough(new THREE.MeshBasicMaterial({ color: '#fff6dc' }))));
  const fm = new THREE.Mesh(flat(floor, 0.145), groundMat(TX.pave, 4)); fm.receiveShadow = true; scene.add(fm);
}
let mapBoardAt = null; const START = { x: 62, z: 70, ry: -Math.PI / 2 };

// ---------------------------------------------------------------- bikes & cars
const carSpots = [];
function buildBikesCars() {
  const roof = new Geo(true, false), posts = new Geo(false, false), bikes = [];
  for (const p of CAMPUS.layers.bike) {
    const o = obb(p); if (o.L < 2) continue;
    if (o.cx < -140 && o.cz > 100) { // 工学部の まわり：白い かまぼこ形の 屋根（写真）
      const n = 7, Wd = o.W + .8, sag = .42, rc = lin('#e4e6e6');
      for (let k = 0; k < n; k++) { const vm = -Wd / 2 + Wd * (k + .5) / n, q = obbPt(o, 0, vm), y = 2.12 + sag * (1 - (2 * vm / Wd) ** 2); roof.add(UNIT_BOX, mat(q[0], y, q[1], -o.a + Math.PI / 2, Wd / n + .06, .07, o.L + .3, 0, Math.atan(8 * sag * vm / (Wd * Wd))), rc); }
      for (const s of [-1, 1]) { const q = obbPt(o, 0, s * Wd / 2); roof.add(UNIT_BOX, mat(q[0], 2.0, q[1], -o.a, o.L + .3, .14, .1), lin('#b9bcbe')); }
    } else roof.add(UNIT_BOX, mat(o.cx, 2.25, o.cz, -o.a, o.L + .2, .1, o.W + .5), lin(pick(['#a9b9a2', '#b8c0c4', '#9fb4b9'])));
    for (let u = -o.L / 2 + .3; u <= o.L / 2; u += 4) { const q = obbPt(o, u, 0); posts.add(UNIT_BOX, mat(q[0], 0, q[1], 0, .1, 2.25, .1)); }
    const rows = o.W > 3.4 ? [-o.W / 4, o.W / 4] : [0];
    for (const v of rows) for (let u = -o.L / 2 + .5; u < o.L / 2 - .3; u += .7) if (rand() < .62) { const q = obbPt(o, u, v); bikes.push({ q, x: q[0], z: q[1], a: o.a + Math.PI / 2 + R(-.08, .08), c: pick(['#e9e6df', '#2b2d33', '#b3262c', '#3d6fb6', '#e7c14a', '#7a8a96', '#f2a2b8', '#4f8a5b']) }); }
    addPolySegs([obbPt(o, -o.L / 2, -o.W / 2), obbPt(o, o.L / 2, -o.W / 2), obbPt(o, o.L / 2, o.W / 2), obbPt(o, -o.L / 2, o.W / 2)]);
  }
  const rm = new THREE.Mesh(roof.build(), seeThrough(lam({ vertexColors: true }))); rm.castShadow = true; rm.receiveShadow = true; scene.add(rm);
  scene.add(new THREE.Mesh(posts.build(), lam({ color: '#8c949a' })));
  // bike model
  const bg = new Geo(true, false), dark = [.06, .06, .07], white = [1, 1, 1];
  const wheel = new THREE.CylinderGeometry(.33, .33, .05, 8, 1, true);
  bg.add(wheel, mat(0, .35, .52, 0, 1, 1, 1, 0, Math.PI / 2), dark); bg.add(wheel, mat(0, .35, -.52, 0, 1, 1, 1, 0, Math.PI / 2), dark);
  bg.add(UNIT_BOX, mat(0, .35, 0, 0, .05, .05, 1.04, 0.0), white); bg.add(UNIT_BOX, mat(0, .45, -.1, 0, .05, .5, .05, -0.25), white); bg.add(UNIT_BOX, mat(0, .9, -.2, 0, .2, .06, .26), dark); bg.add(UNIT_BOX, mat(0, .6, .42, 0, .05, .45, .05, .2), white); bg.add(UNIT_BOX, mat(0, 1.02, .38, 0, .5, .04, .04), dark); bg.add(UNIT_BOX, mat(0, .7, .58, 0, .3, .2, .22), white);
  chunked(bg.build(), lam({ vertexColors: true, side: THREE.DoubleSide }), bikes, (im, i, b, col) => { im.setMatrixAt(i, mat(b.q[0], .12, b.q[1], -b.a + Math.PI / 2)); im.setColorAt(i, col.set(b.c)); }, 110, false);
  const col = new THREE.Color();
  // cars
  for (const p of CAMPUS.layers.parking) { const o = obb(p); const rows = o.W >= 10 ? [-o.W / 2 + 2.75, o.W / 2 - 2.75] : o.W >= 4.5 ? [0] : []; for (const v of rows) for (let u = -o.L / 2 + 1.25; u < o.L / 2 - 1; u += 2.5) if (rand() < .42) carSpots.push({ pt: obbPt(o, u + 0.0, v), a: o.a + Math.PI / 2, y: .1 }); }
  const cg = new Geo(true, false);
  cg.add(UNIT_BOX, mat(0, .28, 0, 0, 1.72, .62, 4.3), white); cg.add(UNIT_BOX, mat(0, .88, -.25, 0, 1.56, .56, 2.3), [.15, .19, .24]); cg.add(UNIT_BOX, mat(0, 1.42, -.25, 0, 1.5, .06, 2.1), white);
  const tire = new THREE.CylinderGeometry(.32, .32, .22, 10); for (const [x, z] of [[-.8, 1.35], [.8, 1.35], [-.8, -1.35], [.8, -1.35]]) cg.add(tire, mat(x, .32, z, 0, 1, 1, 1, 0, Math.PI / 2), dark);
  cg.add(UNIT_BOX, mat(0, .45, 2.16, 0, 1.4, .18, .04), [1, .95, .8]); cg.add(UNIT_BOX, mat(0, .5, -2.16, 0, 1.4, .14, .04), [.8, .1, .1]);
  const cm = new THREE.InstancedMesh(cg.build(), lam({ vertexColors: true }), carSpots.length);
  carSpots.forEach((s, i) => { const a = s.a || 0; cm.setMatrixAt(i, mat(s.pt[0], s.y, s.pt[1], -a + Math.PI / 2)); cm.setColorAt(i, col.set(pick(['#f4f4f2', '#1c1d22', '#c3c6ca', '#8b1d22', '#2a4a7a', '#e0d6c2', '#5f6a72', '#f4f4f2']))); if (s.y < 1) addBoxCol(s.pt[0], s.pt[1], 1.9, 4.4, a - Math.PI / 2); });
  cm.castShadow = true; cm.receiveShadow = true; scene.add(cm);
}

// ---------------------------------------------------------------- trees
const trees = [];
const NOTREE = [{ x0: -138, x1: -72.5, z0: -158, z1: -127 }]; // 木を 勝手に 植えない 所（教育学部の 松の 庭）
function canTree(x, z, r = 2.4) { if (!lawn(x, z)) return false; if (NOTREE.some(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1)) return false; if (BLOCK.near(x, z, r) || TOP.near(x, z, r * .8)) return false; if (DOORS.some(d => Math.hypot(d.x - x, d.z - z) < 6)) return false; for (const t of nearTrees(x, z)) if (Math.hypot(t.x - x, t.z - z) < (t.r + r) * 1.05) return false; return true; }
const TG = new Map(); function nearTrees(x, z) { const out = []; const i0 = Math.floor(x / 10), j0 = Math.floor(z / 10); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const a = TG.get(gkey(i, j)); if (a) out.push(...a); } return out; }
function addTree(t) { trees.push(t); const k = gkey(Math.floor(t.x / 10), Math.floor(t.z / 10)); let a = TG.get(k); if (!a) TG.set(k, a = []); a.push(t); }
// 木の 色は 緑〜黄緑だけ（クスノキ：こい緑／イチョウ：黄緑／カエデ：明るい緑／マツ：深い緑）
const SPECIES = { kusu: ['#3f7a32', '#4b8838', '#36702e', '#56923c'], ginkgo: ['#86b23e', '#93bd48', '#7aa738'], maple: ['#5c9b3a', '#69a744', '#4f8d35', '#74ae4a'], pine: ['#2e5a30', '#376537'], sakura: ['#5f9440'] };
function plantTrees() {
  const L = CAMPUS.layers;
  // walk polygon edges and plant on the lawn side, set back from the path so canopies don't swallow it
  const along = (p, step, inset, prob, make) => { const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], Ln = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Ln < 6) continue; const nx = -(b[1] - a[1]) / Ln, nz = (b[0] - a[0]) / Ln; for (let s = R(2, step * .7); s < Ln - 2; s += step * R(.85, 1.2)) { if (rand() > prob) continue; const t = make(); for (const sg of [1, -1]) { const X = lerp(a[0], b[0], s / Ln) + nx * (inset + t.r * .3) * sg, Z = lerp(a[1], b[1], s / Ln) + nz * (inset + t.r * .3) * sg; if (canTree(X, Z, t.r)) { addTree({ ...t, x: X, z: Z }); break; } } } } };
  // maples beside the pedestrian promenades
  for (const p of L.promVis) along(p, 12, 2.4, .85, () => ({ r: R(2.2, 2.8), sp: rand() < .75 ? 'maple' : 'ginkgo' }));
  // trees lining the earth trails of the green promenade / plaza
  for (const p of [...L.trail, ...(CAMPUS.gplaza ? CAMPUS.gplaza.brick : [])]) along(p, 16, 2.6, .6, () => ({ r: R(2.4, 3.2), sp: rand() < .6 ? 'kusu' : rand() < .5 ? 'maple' : 'ginkgo' }));
  // lawn edges, then a few solitary trees in big lawns
  for (const p of L.green) along(p, 18, 2.4, .5, () => ({ r: R(2.2, 3.0), sp: rand() < .7 ? 'kusu' : rand() < .55 ? 'ginkgo' : 'maple' }));
  for (const p of L.green) { const b = bbox(p); for (let x = b.x0; x < b.x1; x += 24) for (let z = b.z0; z < b.z1; z += 24) { const X = x + R(-6, 6), Z = z + R(-6, 6); if (rand() < .3 && pip(X, Z, p) && edgeDist(X, Z, p) > 7) { const r = R(3, 4.2); if (canTree(X, Z, r)) addTree({ x: X, z: Z, r, sp: rand() < .8 ? 'kusu' : 'ginkgo' }); } } }
  // street trees (ginkgo) along the outside roads
  for (const P of [CAMPUSP]) { const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], Ln = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = -(b[1] - a[1]) / Ln, nz = (b[0] - a[0]) / Ln; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (pip(mx + nx * .3, mz + nz * .3, P)) { nx = -nx; nz = -nz; } for (let s = 6; s < Ln - 3; s += 18) { const X = lerp(a[0], b[0], s / Ln) + nx * 2.2, Z = lerp(a[1], b[1], s / Ln) + nz * 2.2; if (!pip(X, Z, ROADP) || pip(X, Z, SCIP) || BLD.near(X, Z, 3) || CAMPUS.gatesB.some(g => Math.hypot(g.bx - X, g.bz - Z) < g.w / 2 + 3)) continue; if (polyDist(X, Z, CAMPUSP) > 2.6) continue; addTree({ x: X, z: Z, r: R(2.2, 2.6), sp: 'ginkgo', street: true }); } } }
  // special pine
  const matsu = CAMPUS.spots.find(s => s.n === 'お手植の松'); if (matsu) addTree({ x: matsu.x, z: matsu.z, r: 4.5, sp: 'pine', big: true });
  // 愛大ミューズの 中庭（歴史を学ぶ庭）：築山の 大きな クスノキ、ネムノキ、西の 芝生の 大きな 木。南の テラスの さくら
  if (CAMPUS.muse) {
    addTree({ x: MUSE_KUSU.x, z: MUSE_KUSU.z, r: 5.8, sp: 'kusu', big: true });
    for (const [x, z, r, s] of [[-91.5, -8.2, 3.1, 'maple'], [-131, -3, 4.6, 'kusu'], [-116, -5, 3.4, 'ginkgo'], [-112, 4.5, 2.8, 'maple'], [-139, 3, 2.6, 'kusu'], [-76.5, 37.6, 2.6, 'sakura']]) addTree({ x, z, r, sp: s });
  }
  // グリーンプラザ：西の はしの 大きな クスノキの 並木、丸い ウッドデッキの 木
  if (CAMPUS.gplaza) {
    for (let z = 9; z < 60; z += 7.5) { const Z = z + R(-.8, .8), X = -294.97 - (Z - 8.62) * .039 + R(3.2, 4); if (inCampus(X, Z) && !TOP.near(X, Z, 1.4) && !BLOCK.near(X, Z, 1.2) && !BLD.near(X, Z, 3)) addTree({ x: X, z: Z, r: R(4.2, 4.9), sp: 'kusu' }); }
    for (const [x, z] of GP_DECKS) addTree({ x, z, r: 2.7, sp: rand() < .5 ? 'maple' : 'kusu' });
  }
  // e-スクエア：北の 芝生の 帯の 木（御影石の ベンチの あいだ）
  if (CAMPUS.esq) for (const [x, z, r, s] of [[-203.4, 122.4, 2.0, 'maple'], [-187.6, 122.6, 2.4, 'sakura'], [-179.6, 122.4, 2.3, 'maple'], [-170.4, 122.8, 2.4, 'sakura']]) if (!BLOCK.near(x, z, .6) && !TOP.near(x, z, .6)) addTree({ x, z, r, sp: s });
  // 愛大ミュージアム東口への道に かかる木は、道の わきへ よける
  for (const t of trees) { const p = MUSE_PATH; if (t.x > p.x0 - 1 && t.x < p.x1 && t.z > p.z0 - t.r * .7 && t.z < p.z1 + t.r * .7) t.z = t.z > (p.z0 + p.z1) / 2 ? p.z1 + t.r * .8 + .5 : p.z0 - t.r * .8 - .5; }
  // instancing
  const trunkG = new THREE.CylinderGeometry(.16, .26, 1, 6); trunkG.translate(0, .5, 0);
  const blobG = smoothBlob(3, .16);
  const pineG = smoothBlob(2, .24); pineG.scale(1, .4, 1); pineG.computeVertexNormals();
  const blobsList = [], pineList = [];
  for (const t of trees) {
    if (t.sp === 'pine') { const th = t.big ? 2.2 : 1.8; t.th = th; const layers = t.big ? 4 : 3; for (let k = 0; k < layers; k++) { const sp2 = t.big ? 2 : 1; pineList.push({ x: t.x + R(-1, 1) * sp2, y: th + 1 + k * 1.3, z: t.z + R(-1, 1) * sp2, s: t.r * (1 - k * .18), c: pick(SPECIES.pine) }); for (let j = 0; j < 2; j++) { const a = R(0, TAU), d = t.r * (1 - k * .18) * R(.55, .8); pineList.push({ x: t.x + Math.cos(a) * d, y: th + .8 + k * 1.3 + R(-.2, .3), z: t.z + Math.sin(a) * d, s: t.r * (1 - k * .18) * R(.38, .55), c: pick(SPECIES.pine) }); } } continue; }
    t.r *= .86; const th = t.r * R(.8, 1.05); t.th = th; const c = pick(SPECIES[t.sp]);
    blobsList.push({ x: t.x, y: th + t.r * .55, z: t.z, s: t.r, c });
    const n = t.r > 2.8 ? 6 : 5, a0 = R(0, TAU); for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU + R(-.3, .3), d = t.r * R(.5, .68); blobsList.push({ x: t.x + Math.cos(a) * d, y: th + t.r * R(.15, .7), z: t.z + Math.sin(a) * d, s: t.r * R(.42, .6), c: pick(SPECIES[t.sp]) }); }
    if (t.sp !== 'pine') blobsList.push({ x: t.x + R(-.5, .5), y: th + t.r * 1.15, z: t.z + R(-.5, .5), s: t.r * .55, c });
  }
  trees.forEach(t => addCircle(t.x, t.z, t.big ? .7 : .35));
  chunked(trunkG, seeThrough(lam({ color: '#6b5240' })), trees, (im, i, t) => { const tw = t.big ? 2.2 : t.r * .32; im.setMatrixAt(i, mat(t.x, .1, t.z, R(0, TAU), tw, (t.th || 2.5) + t.r * .6, tw, t.big ? .15 : 0)); });
  const leafM = treeMat(false);
  chunked(blobG, leafM, blobsList, (im, i, b, col) => { im.setMatrixAt(i, mat(b.x, b.y, b.z, R(0, TAU), b.s, b.s * R(.8, .95), b.s)); im.setColorAt(i, col.set(b.c).offsetHSL(R(-.012, .012), R(-.04, .02), R(-.05, .04))); });
  chunked(pineG, treeMat(true), pineList, (im, i, b, col) => { im.setMatrixAt(i, mat(b.x, b.y, b.z, R(0, TAU), b.s, b.s, b.s)); im.setColorAt(i, col.set(b.c)); });
}

// ---------------------------------------------------------------- 芝生の 草（カメラの まわりだけ 1本ずつ 立てる。風で なびき、主人公が 通ると よける）
const GRASS = { u: null, S: 60 };
function buildGrass() {
  const M = { x0: -345, z0: -490, x1: 355, z1: 255 }, PPM = 2, W = Math.ceil((M.x1 - M.x0) * PPM), H = Math.ceil((M.z1 - M.z0) * PPM);
  const [c, g] = mk(W, H); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const poly = (p, col) => { g.fillStyle = col; g.beginPath(); p.forEach(([x, z], i) => { const X = (x - M.x0) * PPM, Y = (z - M.z0) * PPM; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.fill(); };
  CAMPUS.layers.green.forEach(p => poly(p, '#fff'));
  const cut = new Set(); for (const G of [TOP, BLD, BLOCK]) for (const a of G.m.values()) for (const it of a) cut.add(it.p);
  g.filter = 'blur(1px)'; cut.forEach(p => poly(p, '#000')); g.filter = 'none';
  for (const t of trees) { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc((t.x - M.x0) * PPM, (t.z - M.z0) * PPM, (t.big ? 1.3 : .5) * PPM, 0, TAU); g.fill(); }
  const mask = new THREE.CanvasTexture(c); mask.flipY = false; mask.generateMipmaps = false; mask.minFilter = mask.magFilter = THREE.LinearFilter; mask.colorSpace = THREE.NoColorSpace;
  // 草の たば（細い 葉が 3〜4本。根もとは こく、先は 明るい 黄緑）
  const rr = mulberry32(77), NB = isTouch ? 3 : 4, SEG = isTouch ? 2 : 3, pos = [], bt = [], idx = [];
  for (let b = 0; b < NB; b++) {
    const a = rr() * TAU, d = Math.sqrt(rr()) * .17, bx = Math.cos(a) * d, bz = Math.sin(a) * d, ry = rr() * TAU, w = .034 + rr() * .026, h = .6 + rr() * .4, lean = .1 + rr() * .24;
    const cx = Math.cos(ry), sx = Math.sin(ry), b0 = pos.length / 3;
    for (let k = 0; k <= SEG; k++) { const t = k / SEG, ww = w * (1 - t * .9), ly = h * t, lz = lean * t * t; for (const e of [-1, 1]) { const lx = e * ww; pos.push(bx + lx * cx + lz * sx, ly, bz - lx * sx + lz * cx); bt.push(t); } }
    for (let k = 0; k < SEG; k++) { const i = b0 + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  const S = GRASS.S = isTouch ? 44 : 60, N = Math.round(S * S * (isTouch ? 4.5 : 7.5)), n1 = Math.ceil(Math.sqrt(N)), off = new Float32Array(N * 4), tint = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = i % n1, b = Math.floor(i / n1); off[i * 4] = (a + rr()) / n1 * S; off[i * 4 + 1] = (b + rr()) / n1 * S; off[i * 4 + 2] = rr() * TAU; off[i * 4 + 3] = .5 + rr() * .55 + (rr() < .1 ? .45 : 0); tint[i] = rr(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); for (let k = 0; k < 4; k++) { const t = off[i * 4 + k]; off[i * 4 + k] = off[j * 4 + k]; off[j * 4 + k] = t; } } // まぜておくと、へらしても まばらに なるだけ
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('bt', new THREE.Float32BufferAttribute(bt, 1)); geo.setIndex(idx);
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 1)); geo.instanceCount = N;
  const U = GRASS.u = { uTime: { value: 0 }, uC: { value: new THREE.Vector3() }, uPl: { value: new THREE.Vector3(0, -9, 0) }, uS: { value: S }, uFar: { value: S * .5 }, uMask: { value: mask }, uMR: { value: new THREE.Vector4(M.x0, M.z0, M.x1 - M.x0, M.z1 - M.z0) }, uH: { value: .52 },
    uBase: { value: new THREE.Color('#2b521c') }, uTip: { value: new THREE.Color('#bdd86c') }, uTip2: { value: new THREE.Color('#84b244') }, uDry: { value: new THREE.Color('#d2d690') } };
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aOff; attribute float aTint; attribute float bt;
uniform float uTime, uS, uFar, uH; uniform vec3 uC, uPl; uniform sampler2D uMask; uniform vec4 uMR;
varying float vT; varying float vTint;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
vec2 base = aOff.xy + uS * floor((uC.xz - aOff.xy) / uS + 0.5);
float msk = texture2D(uMask, (base - uMR.xy) / uMR.zw).r;
float hs = aOff.w * uH * smoothstep(0.2, 0.65, msk) * (1.0 - smoothstep(uFar * 0.4, uFar, distance(base, uC.xz)));
float cr = cos(aOff.z), sr = sin(aOff.z);
vec3 transformed = vec3(cr * position.x - sr * position.z, position.y * hs, sr * position.x + cr * position.z);
float y = transformed.y;
float ph = dot(base, vec2(0.11, 0.07));
float gust = 0.5 + 0.5 * sin(uTime * 0.8 - ph * 1.3) * sin(uTime * 0.37 + ph * 0.5 + 1.0);
float wv = 0.3 + 0.7 * gust + 0.16 * sin(uTime * 3.3 + ph * 7.0 + aOff.z * 3.0);
vec2 bend = vec2(0.82, 0.57) * wv * 0.75 * y * y;
vec2 dp = base - uPl.xz; float dl = length(dp);
bend += dp / max(dl, 0.05) * (1.0 - smoothstep(0.3, 1.05, dl)) * 0.85 * y * step(uPl.y, 0.8);
transformed.xz += bend; transformed.y = sqrt(max(y * y - dot(bend, bend) * 0.8, y * y * 0.12));
transformed += vec3(base.x, 0.1, base.y);
if (hs < 0.015) transformed = vec3(base.x, -20.0, base.y);
vT = bt; vTint = aTint;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uBase, uTip, uTip2, uDry; varying float vT; varying float vTint;`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec3 gc = mix(uBase, mix(uTip2, uTip, vTint), smoothstep(0.0, 1.0, vT));
gc = mix(gc, uDry, step(0.93, vTint) * vT * 0.6);
gc *= 0.9 + 0.2 * fract(vTint * 7.31);
vec4 diffuseColor = vec4(gc, opacity);`);
  };
  m.customProgramCacheKey = () => 'grass';
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
  GRASS.geo = geo; GRASS.N = N; GRASS.acc = 0; GRASS.n = 0;
}
function updateGrass(dt) {
  const u = GRASS.u; if (!u) return;
  // 重いときは 草を へらす（3秒ごとに 平均を みる）
  if (state === 'play' && dt > 0) { GRASS.acc += dt; GRASS.n++; if (GRASS.acc > 3) { const avg = GRASS.acc / GRASS.n, g = GRASS.geo; if (avg > 1 / 42 && g.instanceCount > GRASS.N * .3) g.instanceCount = Math.floor(g.instanceCount * .75); GRASS.acc = 0; GRASS.n = 0; } } const f = GRASS.S * .18;
  u.uTime.value = T; u.uC.value.set(player.x - Math.sin(cam.yaw) * f, 0, player.z - Math.cos(cam.yaw) * f); u.uPl.value.set(player.x, player.y, player.z);
}
// 木の 葉：まだらな 緑（葉の かたまり）と、風で ゆれる
const TREEU = { uTime: { value: 0 } };
function treeMat(flat) {
  const m = seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true })), see = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    see(sh); sh.uniforms.uTime = TREEU.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vLP;')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position); vLP = position;
#ifdef USE_INSTANCING
float ph = dot(instanceMatrix[3].xz, vec2(0.21, 0.17));
#else
float ph = 0.0;
#endif
float up = clamp(position.y + 0.7, 0.0, 2.0);
float sw = sin(uTime * 1.1 + ph) * 0.6 + sin(uTime * 2.3 + ph * 1.9) * 0.3;
transformed.x += sw * 0.03 * up; transformed.z += sw * 0.018 * up;
transformed += normal * sin(uTime * 4.5 + dot(position, vec3(11.0, 7.0, 9.0)) + ph * 3.0) * 0.014;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLP;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float nz = vn(vLP * ${flat ? '4.0' : '5.0'}) * 0.5 + vn(vLP * 11.0 + 3.1) * 0.32 + vn(vLP * 24.0 + 7.7) * 0.18;
diffuseColor.rgb *= 0.55 + 0.8 * nz;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.15, 1.2, 0.82), smoothstep(0.55, 0.8, nz) * clamp(vLP.y + 0.4, 0.0, 1.0));`);
  };
  m.customProgramCacheKey = () => 'tree' + (flat ? 'p' : '');
  return m;
}

// ---------------------------------------------------------------- props: fountain, hutch, vending, benches, board
const animated = [];
function buildProps() {
  const sp = n => CAMPUS.spots.find(s => s.n === n);
  const f = sp('噴水モニュメント');
  if (f) mapBoardAt = { x: f.x + 12.5, z: f.z + 9, ry: Math.atan2(1, .3) }; // guide board: plaza corner by the fountain, facing the way in from the main gate
  if (f) {
    // 晴水モニュメント：黒い 御影石の 2だんの まるい 池、上に 白い 大理石の 彫刻と 赤い 御影石（写真より）
    const G = new Geo(true, false), cyl = (rt, rb, h, n) => { const g = new THREE.CylinderGeometry(rt, rb, h, n); g.translate(0, h / 2, 0); return g; };
    G.add(cyl(4.35, 4.45, .55, 44), mat(f.x, 0, f.z), lin('#56585b')); G.add(cyl(4.42, 4.42, .06, 44), mat(f.x, .55, f.z), lin('#6a6c70'));
    G.add(cyl(2.35, 2.45, .98, 36), mat(f.x, 0, f.z), lin('#4b4d50')); G.add(cyl(2.42, 2.42, .05, 36), mat(f.x, .98, f.z), lin('#626468'));
    const wh = lin('#f3f2ee'), wh2 = lin('#e3e1db');
    G.add(UNIT_BOX, mat(f.x - .2, 1.0, f.z, .35, 1.25, 1.55, 1.05, 0, .06), wh); G.add(UNIT_BOX, mat(f.x + .45, 1.0, f.z - .15, -.25, .7, 2.15, .8, .05, -.05), wh2);
    G.add(UNIT_BOX, mat(f.x - .55, 2.45, f.z + .1, .6, .95, .55, .8, .1, .25), wh); G.add(UNIT_BOX, mat(f.x + .1, 2.9, f.z - .1, -.2, .55, .45, .6, 0, -.3), wh2);
    G.add(new THREE.SphereGeometry(.62, 14, 10), mat(f.x + 1.35, 1.25, f.z + .55, .4, 1.35, .85, .95), lin('#b65e49'));
    const fm = new THREE.Mesh(G.build(), lam({ vertexColors: true })); fm.castShadow = fm.receiveShadow = true; scene.add(fm);
    const wm = lam({ color: '#4f8ea6', emissive: '#0f3a4d', emissiveIntensity: .45, transparent: true, opacity: .88 });
    const w1 = new THREE.Mesh(new THREE.RingGeometry(2.48, 4.12, 44).rotateX(-Math.PI / 2), wm); w1.position.set(f.x, .5, f.z); scene.add(w1);
    const w2 = new THREE.Mesh(new THREE.CircleGeometry(2.3, 36).rotateX(-Math.PI / 2), wm); w2.position.set(f.x, 1.0, f.z); scene.add(w2);
    addCircle(f.x, f.z, 4.45);
    // しずかな 水面の 波紋（上の 池から あふれて 下の 池へ）
    const rM = new THREE.MeshBasicMaterial({ color: '#e6f6ff', transparent: true, opacity: .5, depthWrite: false });
    const rip = [0, 1, 2].map(k => { const m = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 48).rotateX(-Math.PI / 2), rM.clone()); scene.add(m); return m; });
    animated.push(t => rip.forEach((m, k) => { const q = (t * .22 + k / 3) % 1, r = 2.5 + q * 1.55; m.scale.setScalar(r); m.position.set(f.x, .53, f.z); m.material.opacity = .45 * (1 - q); }));
    const mon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.2, .6), lam({ color: '#8c8780' })); mon.position.set(f.x + 6.5, 1.6, f.z + 1.5); mon.rotation.y = .4; mon.castShadow = true; scene.add(mon); addCircle(f.x + 6.5, f.z + 1.5, .8);
  }
  const u = sp('うさぎ小屋');
  if (u) {
    let ux = u.x, uz = u.z; for (let t = 0; t < 30 && (BLD.near(ux, uz, 2.5)); t++) { ux = u.x + R(-6, 6); uz = u.z + R(-6, 6); }
    const hut = new THREE.Group(); hut.position.set(ux, 0, uz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, .4, 2.2), lam({ color: '#a7835e' })); base.position.y = .3; hut.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, .12), lam({ color: '#b98c5f' })); back.position.set(0, 1.2, -1.05); hut.add(back);
    const ht = TX.chain.clone(); ht.repeat.set(4, 2); ht.needsUpdate = true; const cm2 = lam({ map: ht, transparent: true, alphaTest: .4, side: THREE.DoubleSide });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.6), cm2); front.position.set(0, 1.2, 1.1); hut.add(front);
    for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), cm2); side.rotation.y = Math.PI / 2; side.position.set(s * 1.7, 1.2, 0); hut.add(side); }
    const rf = new THREE.Mesh(new THREE.BoxGeometry(3.8, .12, 2.7), lam({ color: '#7d5b3e' })); rf.position.set(0, 2.08, 0); rf.rotation.x = .12; hut.add(rf);
    hut.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(hut); addBoxCol(ux, uz, 3.6, 2.4, 0);
    for (let k = 0; k < 2; k++) { const rb = new THREE.Group(); const m = new THREE.MeshToonMaterial({ color: k ? '#f4f1ea' : '#a77b55', gradientMap: GRAD }); const body = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), m); body.scale.set(1, .85, 1.3); body.position.y = .2; const head = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), m); head.position.set(0, .34, .2); const e1 = new THREE.Mesh(new THREE.CapsuleGeometry(.03, .16, 3, 6), m); e1.position.set(-.05, .52, .17); e1.rotation.x = -.2; const e2 = e1.clone(); e2.position.x = .05; rb.add(body, head, e1, e2); rb.position.set(ux + (k ? .6 : -.7), .5, uz + .2); hut.parent.add(rb); const ph = R(0, 5); animated.push(t => { const k2 = (t + ph) % 3.2; rb.position.y = .5 + (k2 < .35 ? Math.sin(k2 / .35 * Math.PI) * .12 : 0); rb.rotation.y = Math.sin((t + ph) * .4) * 1.2; }); }
  }
  // vending machines + benches near popular buildings
  const vmT = (() => { const [c, g] = mk(128, 256); g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#20232a'; g.fillRect(8, 10, 112, 120); const cols = ['#e53935', '#43a047', '#1e88e5', '#fdd835', '#fb8c00', '#8e24aa', '#6d4c41', '#00acc1']; for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { g.fillStyle = pick(cols); g.fillRect(14 + k * 17, 18 + r * 28, 10, 20); g.fillStyle = '#ff5a3c'; g.fillRect(15 + k * 17, 40 + r * 28, 8, 3); } g.fillStyle = '#c9ccd2'; g.fillRect(20, 150, 88, 40); g.fillStyle = '#2b2b2b'; g.fillRect(30, 210, 68, 24); return tex(c, 1, 1, false); })();
  const vmMats = [lam({ color: '#d63a2f' }), lam({ color: '#d63a2f' }), lam({ color: '#e8e8e8' }), lam({ color: '#d63a2f' }), lam({ map: vmT, emissive: '#333333', emissiveMap: vmT, emissiveIntensity: .5 }), lam({ color: '#d63a2f' })];
  const vmMats2 = vmMats.map((m, i) => i === 4 ? m : lam({ color: '#2f6fb0' }));
  const near = ['生協ショップ', '図書館', '工学部本館', '法文学部本館', '共通講義棟A', '理学部本館', '教育学部本館', '大学会館', '社会共創学部本館・総合研究棟2'];
  let vi = 0;
  for (const nm of near) {
    const b = CAMPUS.buildings.find(x => x.n === nm); if (!b) continue; const p = b.p;
    // choose an edge whose outside is open pavement
    let done = false;
    for (let tries = 0; tries < 30 && !done; tries++) {
      const i = Math.floor(rand() * p.length), a = p[i], c = p[(i + 1) % p.length], Ln = Math.hypot(c[0] - a[0], c[1] - a[1]); if (Ln < 4) continue;
      let nx = -(c[1] - a[1]) / Ln, nz = (c[0] - a[0]) / Ln; const mx = lerp(a[0], c[0], R(.25, .75)), mz = lerp(a[1], c[1], R(.25, .75)); if (pip(mx + nx * .2, mz + nz * .2, p)) { nx = -nx; nz = -nz; }
      const X = mx + nx * .9, Z = mz + nz * .9; if (!inCampus(X, Z) || BLOCK.near(X + nx * 1.2, Z + nz * 1.2, 1.3) || lawn(X, Z) || DOORS.some(d => Math.hypot(d.x - X, d.z - Z) < 4)) continue;
      const ry = Math.atan2(nx, nz);
      for (let k = 0; k < 2; k++) { const ox = -nz * k * 1.1, oz = nx * k * 1.1; const vm = new THREE.Mesh(new THREE.BoxGeometry(1, 1.85, .75), (vi + k) % 3 === 2 ? vmMats2 : vmMats); vm.position.set(X + ox, .95, Z + oz); vm.rotation.y = ry; vm.castShadow = true; scene.add(vm); addBoxCol(X + ox, Z + oz, 1.05, .8, -ry); }
      vi++; done = true;
    }
  }
  // benches along the promenade and plazas
  const bench = new Geo(true, false); const wood = lin('#a8784f'), iron = lin('#4a4d52');
  for (const s of CAMPUS.spots) { for (let k = 0; k < 4; k++) { const X = s.x + R(-14, 14), Z = s.z + R(-14, 14); if (!inCampus(X, Z) || BLOCK.near(X, Z, 1.5) || nearTrees(X, Z).some(t => Math.hypot(t.x - X, t.z - Z) < 1.2) || Math.hypot(X - s.x, Z - s.z) < 5 || (mapBoardAt && Math.hypot(X - mapBoardAt.x, Z - mapBoardAt.z) < 3)) continue; const a = R(0, TAU); bench.add(UNIT_BOX, mat(X, .42, Z, a, 1.7, .08, .5), wood); bench.add(UNIT_BOX, mat(X, 0, Z, a, 1.5, .42, .08), iron); addBoxCol(X, Z, 1.8, .6, -a); } }
  const bm = new THREE.Mesh(bench.build(), lam({ vertexColors: true })); bm.castShadow = true; scene.add(bm);
  // stone lanterns at history garden
  // guide map board (fountain plaza)
  if (mapBoardAt) { const b = mapBoardAt; const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2, .15), [lam({ color: '#2f6a4e' }), lam({ color: '#2f6a4e' }), lam({ color: '#2f6a4e' }), lam({ color: '#2f6a4e' }), lam({ map: tex(MAPC, 1, 1, false) }), lam({ color: '#3b4a5e' })]); board.position.set(b.x, 1.6, b.z); board.rotation.y = b.ry; board.castShadow = true; scene.add(board); for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.12, 1, .12), lam({ color: '#3b4a5e' })); leg.position.set(b.x + Math.cos(b.ry) * 1.3 * s, .5, b.z - Math.sin(b.ry) * 1.3 * s); scene.add(leg); } addBoxCol(b.x, b.z, 3.3, .4, -b.ry); }
  if (postGeo.p.length) { scene.add(new THREE.Mesh(postGeo.build(), lam({ color: '#5d6a64' }))); const fm = new THREE.Mesh(fenceGeo.build(), lam({ map: TX.chain, transparent: true, alphaTest: .35, side: THREE.DoubleSide })); TX.chain.repeat.set(1 / .8, 1 / .8); scene.add(fm); }
}

// ---------------------------------------------------------------- town around the campus
function buildTown() {
  // neighbouring institutions (generic)
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const zones = [];
  const inst = [
    { p: rect(140, -40, 230, -22), f: 4, s: 'school' }, { p: rect(140, 0, 175, 30), f: 0, s: 'gym' }, // east junior high
    { p: rect(130, 120, 205, 160), f: 8, s: 'hospital' }, { p: rect(130, 160, 230, 205), f: 3, s: 'hospital' }, { p: rect(205, 110, 240, 150), f: 5, s: 'hospital' },
    { p: rect(-430, 10, -405, 120), f: 4, s: 'school' }, { p: rect(-400, 130, -360, 160), f: 0, s: 'gym' },
    { p: rect(-420, -205, -360, -180), f: 6, s: 'white' }, { p: rect(-420, -160, -375, -120), f: 5, s: 'tile' }, { p: rect(-410, -100, -360, -80), f: 6, s: 'band' },
  ];
  inst.forEach(b => extraBuildings.push({ ...b, noCol: true, hideName: true }));
  zones.push(rect(120, -60, 260, 105), rect(115, 105, 260, 215), rect(-440, 0, -340, 175), rect(-440, -215, -340, -60));
  const yards = [rect(180, -10, 255, 95), rect(-395, 10, -345, 120)]; // school grounds
  { const [c, g] = mk(128, 128); g.fillStyle = '#d9c59f'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 1500, () => `rgba(120,90,60,${R(.05, .15)})`); const m = new THREE.Mesh(flat(yards, 0.02), groundMat(tex(c, 1 / 6, 1 / 6), 1)); m.receiveShadow = true; scene.add(m); }
  // houses
  const G = new Geo(true);
  const WALLS = ['#f3efe6', '#e9dfcc', '#ddd5c6', '#f6f2ec', '#d2c4aa', '#e8e2d6', '#c9cfd2', '#efe3d0'], ROOFS = ['#4b5563', '#3d4a5c', '#5b4c44', '#2f3b4a', '#7a3e2e', '#56616c', '#6a5a4a', '#405a6a'];
  const H = CASTLE;
  for (let x = -560; x <= 560; x += 13.5) for (let z = -470; z <= 450; z += 13) {
    const X = x + R(-2, 2), Z = z + R(-2, 2);
    if (Math.hypot(X - H.x, Z - H.z) < H.r * 0.95) continue;
    if (Z > SOUTH.z0 - 6 && Z < SOUTH.z1 + 6) continue;
    if (zones.some(p => pip(X, Z, p))) continue;
    if (pip(X, Z, ROADP) || edgeDist(X, Z, ROADP) < 9) continue;
    if (X > HIM_BB.x0 && X < HIM_BB.x1 && Z > HIM_BB.z0 && Z < HIM_BB.z1) continue;
    const apt = rand() < .12, w = apt ? R(14, 20) : R(7.5, 10.5), d = apt ? R(9, 11) : R(7, 9.5), fl = apt ? (rand() < .5 ? 3 : 4) : (rand() < .7 ? 2 : 1), h = fl * 3, a = R(-.06, .06) + (rand() < .5 ? 0 : Math.PI / 2);
    const wc = lin(pick(WALLS)), rc = lin(pick(ROOFS));
    const u0 = apt ? .5 : 0;
    G.add(UNIT_BOX, mat(X, -.2, Z, a, w, h + .2, d), wc, (u, v, i) => (i >= 12 && i < 24) ? [.5 + u * .5, v * .5] : [u0 + u * .5, .5 + v * .5]);
    if (apt) { G.add(UNIT_BOX, mat(X, h, Z, a, w + .2, .5, d + .2), wc, (u, v) => [.5 + u * .5, v * .5]); }
    else { G.add(rand() < .55 ? GABLE : HIP, mat(X, h, Z, a, w + 1.1, R(1.8, 2.6), d + 1.1), rc, (u, v) => [u * .5, v * .5]); }
  }
  // the region beyond flattened mountains provides horizon
  const m = new THREE.Mesh(G.build(), lam({ vertexColors: true, map: atlasTex(), side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; scene.add(m);
}

// ---------------------------------------------------------------- distant scenery: castle hill, mountains, sky, clouds
const CASTLE = { x: -640, z: 520, r: 230 };
function buildScenery() {
  // castle hill
  const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16; prof.push(new THREE.Vector2(CASTLE.r * (1 - t) + 4, 112 * Math.pow(Math.sin(t * Math.PI / 2), 1.6))); }
  const hg = new THREE.LatheGeometry(prof, 40); { const pos = hg.attributes.position, colA = []; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const n = Math.sin(x * .05) * Math.cos(z * .045) * 6 + Math.sin(x * .13 + z * .11) * 3; pos.setY(i, Math.max(0, y + (y > 2 ? n : 0))); const k = R(.85, 1.08); colA.push(.2 * k, .38 * k, .17 * k); } hg.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); hg.computeVertexNormals(); }
  const hill = new THREE.Mesh(hg, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD, side: THREE.DoubleSide })); hill.position.set(CASTLE.x, -1, CASTLE.z); scene.add(hill);
  // forest bumps
  const bump = new THREE.IcosahedronGeometry(1, 1); const bumps = new THREE.InstancedMesh(bump, new THREE.MeshToonMaterial({ gradientMap: GRAD }), 260); const col = new THREE.Color();
  for (let i = 0; i < 260; i++) { const a = R(0, TAU), rr = Math.sqrt(R(0.02, 1)) * CASTLE.r * .92; const x = CASTLE.x + Math.cos(a) * rr, z = CASTLE.z + Math.sin(a) * rr; const t = 1 - (rr - 4) / CASTLE.r; const y = 112 * Math.pow(Math.sin(clamp(t, 0, 1) * Math.PI / 2), 1.6) - 1; const s = R(9, 16); bumps.setMatrixAt(i, mat(x, y, z, 0, s, s * .7, s)); bumps.setColorAt(i, col.set(pick(['#3b6a33', '#46773a', '#355f2e', '#5a7d3a']))); }
  scene.add(bumps);
  // castle (generic tenshu)
  const cg = new Geo(true, false), stone = lin('#9a958a'), white = lin('#f3f1ea'), roof = lin('#3e444c');
  const top = 109, cx = CASTLE.x, cz = CASTLE.z;
  cg.add(new THREE.CylinderGeometry(26, 34, 10, 4, 1), mat(cx, top + 5, cz, Math.PI / 4), stone);
  const tiers = [[30, 7], [22, 6], [15, 6]]; let y = top + 10;
  for (const [w, h] of tiers) { cg.add(UNIT_BOX, mat(cx, y, cz, 0, w * .8, h, w * .7), white); y += h; cg.add(new THREE.CylinderGeometry(w * .35, w * .68, 3.4, 4, 1), mat(cx, y + 1.5, cz, Math.PI / 4, 1, 1, .88), roof); y += 2.6; }
  cg.add(GABLE, mat(cx, y + .5, cz, 0, 10, 4, 8), roof);
  cg.add(UNIT_BOX, mat(cx + 30, top + 10, cz + 10, 0, 18, 6, 8), white); cg.add(new THREE.CylinderGeometry(6, 12, 3, 4, 1), mat(cx + 30, top + 17, cz + 10, Math.PI / 4, 1, 1, .5), roof);
  const castle = new THREE.Mesh(cg.build(), lam({ vertexColors: true, side: THREE.DoubleSide })); scene.add(castle);
  // mountains ring (pre-hazed)
  const mg = new Geo(true, false), near = new THREE.Color('#5f7d68'), far = new THREE.Color('#9fbacb'); const MBLOB = smoothBlob(2, .16).toNonIndexed(); MBLOB.deleteAttribute('color');
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + R(-.05, .05); const dist = R(2100, 3200); const hgt = (Math.cos(a - 1.2) * .5 + .5) * R(150, 420) + R(60, 140); const rr = R(500, 1000); const c = near.clone().lerp(far, clamp((dist - 2000) / 1400 + .35, 0, 1)); mg.add(MBLOB, mat(Math.cos(a) * dist, -hgt * .25, Math.sin(a) * dist, R(0, TAU), rr, hgt * 1.25, rr * R(.7, 1.2)), [c.r, c.g, c.b]); }
  scene.add(new THREE.Mesh(mg.build(), lam({ vertexColors: true, fog: false })));
  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color('#3f86d4') }, hor: { value: HORIZON.clone() }, sunD: { value: SUN_DIR } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunD; varying vec3 vD; void main(){ float h = clamp(vD.y,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.5)); float s = max(dot(normalize(vD), sunD),0.0); c += vec3(1.0,0.85,0.6)*pow(s,300.0)*2.0 + vec3(1.0,0.9,0.75)*pow(s,8.0)*0.18; gl_FragColor = vec4(c,1.0);\n#include <colorspace_fragment>\n}' }));
  sky.renderOrder = -1; scene.add(sky); SKY = sky;
  // clouds
  const [c, g] = mk(256, 128); for (let k = 0; k < 16; k++) { const x = R(40, 216), yy = R(50, 90), r = R(18, 36); const gr = g.createRadialGradient(x, yy - r * .3, r * .2, x, yy, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.7, 'rgba(240,244,250,.95)'); gr.addColorStop(1, 'rgba(225,232,242,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, yy, r, 0, TAU); g.fill(); }
  const ct = tex(c, 1, 1, false);
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, fog: false, transparent: true, depthWrite: false, opacity: R(.75, .95) })); const a = R(0, TAU), d = R(1700, 3000); s.position.set(Math.cos(a) * d, R(380, 820), Math.sin(a) * d); const w = R(550, 1100); s.scale.set(w, w * .5, 1); scene.add(s); clouds.push(s); }
}
let SKY = null; const clouds = [];

// ---------------------------------------------------------------- tram
let tram = null;
function buildTram() {
  const g = new Geo(true, false);
  g.add(UNIT_BOX, mat(0, .45, 0, 0, 12.5, 1.25, 2.3), lin('#f07f1e')); g.add(UNIT_BOX, mat(0, 1.7, 0, 0, 12.3, 1.05, 2.24), lin('#26303a')); g.add(UNIT_BOX, mat(0, 2.75, 0, 0, 12.5, .5, 2.3), lin('#f5efe2'));
  for (let k = -5; k <= 5; k += 1.6) g.add(UNIT_BOX, mat(k, 1.7, 0, 0, .16, 1.05, 2.32), lin('#f5efe2'));
  g.add(UNIT_BOX, mat(0, 3.25, 0, 0, 4, .2, 1.2), lin('#80868d')); g.add(UNIT_BOX, mat(.6, 3.45, 0, 0, .1, .9, .1, 0, .6), lin('#3b3f45')); g.add(UNIT_BOX, mat(0, 3.9, 0, 0, .2, .08, 1.6), lin('#3b3f45'));
  g.add(UNIT_BOX, mat(0, .15, 0, 0, 11, .3, 2), lin('#2a2c30'));
  tram = new THREE.Mesh(g.build(), lam({ vertexColors: true })); tram.castShadow = true; tram.position.set(-300, 0.05, TRAM_Z); scene.add(tram);
  tram.userData = { x: -300, dir: 1, wait: 0 };
}

// ---------------------------------------------------------------- characters
const OUTLINE = new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color('#2a1e19') }, th: { value: .014 } }, side: THREE.BackSide, vertexShader: 'uniform float th; void main(){ vec3 p = position + normal * th; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }', fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor = vec4(color,1.0); }' });
const TOONV = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD });
const SPH = new THREE.SphereGeometry(1, 16, 12);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
function part(list, outlined) { // list: [geo, matrix, color]
  const G = new Geo(true, false), O = new Geo(false, false);
  for (const [geo, m, c, ol = true] of list) { G.add(geo, m, lin(c)); if (ol && outlined) O.add(geo, m); }
  const g = new THREE.Group(); const mesh = new THREE.Mesh(G.build(), TOONV); mesh.castShadow = true; g.add(mesh);
  if (outlined && O.p.length) { const om = new THREE.Mesh(O.build(), OUTLINE); g.add(om); }
  return g;
}
// 顔：目・まゆ・鼻・口・ほおを キャンバスに 描いて、頭の 前に はる（人ごとに 少しずつ ちがう）
const FACE_P = { p0: Math.PI / 2 - .9, pl: 1.8, t0: .85, tl: 1.5 }, FACE_RX = .155, FACE_RY = .16;
const FACE_G = new THREE.SphereGeometry(1, 22, 18, FACE_P.p0, FACE_P.pl, FACE_P.t0, FACE_P.tl);
const faceCache = new Map();
function facePt(xw, yw) { // 頭の 中の 位置（m）→ 顔テクスチャの 位置（0〜1）
  const th = Math.acos(clamp((yw - .15) / FACE_RY, -1, 1)), st = Math.max(.05, Math.sin(th));
  const ph = Math.acos(clamp(-xw / (FACE_RX * st), -1, 1));
  return [(ph - FACE_P.p0) / FACE_P.pl, (th - FACE_P.t0) / FACE_P.tl];
}
const darken = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
function faceOf(o) {
  let h = 7; for (const ch of JSON.stringify(o)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const r = k => ((h >>> (k * 3)) & 7) / 7, a = Math.abs(h);
  const IR = [['#3b2416', '#8a5a34'], ['#2a1b13', '#6e4a2c'], ['#40291b', '#9b7245'], ['#253141', '#68819c'], ['#2f3a24', '#7a8f52']];
  const [iris, iris2] = IR[a % 7 < 5 ? a % 3 : 3 + (a % 2)];
  return { ex: .054 + r(1) * .006, ey: .128, ew: .0235 + r(2) * .003, eh: .019 + r(3) * .003 + (o.long ? .0025 : 0), iris, iris2, lash: !!o.long,
    brow: darken(o.hair || '#2a211d', .85), by: .178 + r(4) * .005, bt: (r(5) - .45) * .006, mw: .012 + r(6) * .006, smile: r(7) > .25 ? 1 : .3, open: r(8) > .82 };
}
function faceMat(o) {
  const f = faceOf(o), key = JSON.stringify(f); let m = faceCache.get(key); if (m) return m;
  const S = 256, [c, g] = mk(S, S);
  const at = (xw, yw, fn) => { const [u, v] = facePt(xw, yw), [u2] = facePt(xw + .001, yw), [, v2] = facePt(xw, yw - .001); g.save(); g.setTransform((u2 - u) * S / .001, 0, 0, (v2 - v) * S / .001, u * S, v * S); fn(); g.restore(); };
  g.lineCap = g.lineJoin = 'round';
  // ほお
  for (const s of [-1, 1]) at(s * .078, .097, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, .024); gr.addColorStop(0, 'rgba(236,128,112,.32)'); gr.addColorStop(1, 'rgba(236,128,112,0)'); g.fillStyle = gr; g.fillRect(-.03, -.03, .06, .06); });
  // 目
  for (const s of [-1, 1]) at(s * f.ex, f.ey, () => {
    const w = f.ew, h = f.eh;
    const lidTop = () => { g.moveTo(-s * w, h * .2); g.bezierCurveTo(-s * w * .55, -h * 1.2, s * w * .6, -h * 1.2, s * w * 1.04, -h * .12); };
    const almond = () => { g.beginPath(); lidTop(); g.bezierCurveTo(s * w * .55, h * .95, -s * w * .45, h * 1.05, -s * w, h * .2); g.closePath(); };
    almond(); g.fillStyle = '#f7f2ec'; g.fill();
    g.save(); almond(); g.clip();
    const ir = h * 1.0, ix = s * w * .06, iy = h * .12;
    const gr = g.createRadialGradient(ix, iy + ir * .35, ir * .05, ix, iy, ir); gr.addColorStop(0, f.iris2); gr.addColorStop(.75, f.iris); gr.addColorStop(1, '#1a0f0a'); g.fillStyle = gr; g.beginPath(); g.arc(ix, iy, ir, 0, TAU); g.fill();
    g.fillStyle = '#100906'; g.beginPath(); g.arc(ix, iy, ir * .42, 0, TAU); g.fill();
    const sh = g.createLinearGradient(0, -h, 0, h * .1); sh.addColorStop(0, 'rgba(70,35,25,.55)'); sh.addColorStop(1, 'rgba(70,35,25,0)'); g.fillStyle = sh; g.fillRect(-w * 1.3, -h * 1.4, w * 2.6, h * 1.5);
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(ix - ir * .32, iy - ir * .38, ir * .24, ir * .2, -.4, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(ix + ir * .34, iy + ir * .36, ir * .1, 0, TAU); g.fill();
    g.restore();
    g.strokeStyle = '#2a1812'; g.lineWidth = h * .3; g.beginPath(); lidTop(); g.stroke();
    if (f.lash) { g.lineWidth = h * .15; for (let k = 0; k < 3; k++) { const x0 = s * w * (.5 + k * .24), y0 = -h * (.82 - k * .3); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + s * w * .3, y0 - h * .3); g.stroke(); } }
    g.strokeStyle = 'rgba(120,60,45,.35)'; g.lineWidth = h * .11; g.beginPath(); g.moveTo(-s * w * .55, h * .8); g.quadraticCurveTo(s * w * .2, h * 1.08, s * w * .85, h * .42); g.stroke();
  });
  // まゆ
  for (const s of [-1, 1]) at(s * (f.ex + .003), f.by, () => {
    const w = f.ew * 1.2, d = f.bt; g.fillStyle = f.brow; g.beginPath();
    g.moveTo(-s * w, -.003 + d); g.quadraticCurveTo(-s * w * .1, -.0082, s * w * 1.05, -.0016 - d * .4); g.quadraticCurveTo(-s * w * .05, -.0012, -s * w, .0034 + d); g.closePath(); g.fill();
  });
  // 鼻
  at(0, .101, () => { g.strokeStyle = 'rgba(165,90,64,.42)'; g.lineWidth = .0028; g.beginPath(); g.moveTo(-.004, .0015); g.quadraticCurveTo(0, .004, .0045, .001); g.stroke(); });
  // 口
  at(0, .071, () => {
    const w = f.mw;
    if (f.open) { g.fillStyle = '#7a2f2a'; g.beginPath(); g.moveTo(-w * .8, -.0015); g.quadraticCurveTo(0, -.002, w * .8, -.0015); g.quadraticCurveTo(0, .011, -w * .8, -.0015); g.fill(); g.fillStyle = '#e07b72'; g.beginPath(); g.ellipse(0, .0045, w * .38, .0022, 0, 0, TAU); g.fill(); }
    else { g.strokeStyle = '#9a4a40'; g.lineWidth = .0034; g.beginPath(); g.moveTo(-w, -.001 * f.smile); g.quadraticCurveTo(0, .0055 * f.smile, w, -.001 * f.smile); g.stroke(); }
  });
  const t = tex(c, 1, 1, false);
  m = new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  faceCache.set(key, m); return m;
}
function makeChar(o) {
  if (o.d) return makeHi(o.d, o.wear); // イラストの デザイン（chars.js）
  const ol = o.outline !== false;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = o.skin || '#f5d2b3', hair = o.hair, shirt = o.shirt, pants = o.pants, shoe = o.shoe || '#f4f4f4';
  const hips = part([[SPH, mat(0, 0, 0, 0, .16, .12, .12), pants]], ol); hips.position.y = .86; body.add(hips);
  const torso = new THREE.Group(); torso.position.y = .9; body.add(torso);
  const tl = [[cap(.15, .26), mat(0, .26, 0, 0, 1.12, 1, .78), shirt], [new THREE.CylinderGeometry(.055, .06, .12, 8), mat(0, .5, 0), skin, false]];
  if (o.collar) tl.push([new THREE.TorusGeometry(.085, .022, 6, 14), mat(0, .47, .0, 0, 1, 1, 1, Math.PI / 2), o.collar, false]);
  if (o.stripe) tl.push([cap(.152, .02), mat(0, .2, 0, 0, 1.13, 1, .79), o.stripe, false]);
  if (o.pack) tl.push([cap(.12, .14), mat(0, .28, -.16, 0, 1.15, 1, .62), o.pack], [UNIT_BOX, mat(-.09, .14, 0, 0, .035, .32, .26), o.pack, false], [UNIT_BOX, mat(.09, .14, 0, 0, .035, .32, .26), o.pack, false]);
  torso.add(part(tl, ol));
  const head = new THREE.Group(); head.position.y = .5; head.scale.setScalar(1.14); torso.add(head);
  const hl = [[SPH, mat(0, .15, 0, 0, .155, .16, .15), skin], [SPH, mat(-.15, .14, -.005, 0, .03, .045, .03), skin, false], [SPH, mat(.15, .14, -.005, 0, .03, .045, .03), skin, false]];
  const capG = new THREE.SphereGeometry(1, 18, 12, 0, TAU, 0, 1.32), backG = new THREE.SphereGeometry(1, 16, 10, Math.PI, Math.PI, .9, 1.25);
  hl.push([capG, mat(0, .165, -.008, 0, .168, .17, .166), hair], [backG, mat(0, .16, -.004, 0, .164, .17, .158), hair, false]);
  for (let k = 0; k < (o.long ? 0 : 7); k++) { const a = -1.2 + k * .4; hl.push([new THREE.ConeGeometry(.045, .12, 6), mat(Math.sin(a) * .1, .3 + Math.cos(a) * .015, -.02 + Math.cos(a) * .02, 0, 1, 1, 1, -.7 + k * .03, a * .8), hair, false]); }
  for (let k = 0; k < 5; k++) { const x = -.09 + k * .045; hl.push([new THREE.ConeGeometry(.036, .1, 5), mat(x, .225, .13, 0, 1, 1, .7, 2.6, x * 2), hair, false]); }
  if (o.long) { hl.push([cap(.12, .16), mat(0, .1, -.06, 0, 1.2, 1, .8), hair], [cap(.05, .14), mat(-.13, .08, .02), hair, false], [cap(.05, .14), mat(.13, .08, .02), hair, false]); }
  if (o.cap) hl.push([new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, 1.45), mat(0, .17, 0, 0, .175, .16, .175), o.cap], [new THREE.CylinderGeometry(.13, .13, .015, 14, 1, false, -Math.PI / 2, Math.PI), mat(0, .2, .1, 0, 1, 1, .9), o.cap, false]);
  head.add(part(hl, ol));
  { const fm = new THREE.Mesh(FACE_G, faceMat(o)); fm.position.y = .15; fm.scale.set(FACE_RX * 1.012, FACE_RY * 1.012, .15 * 1.012); fm.renderOrder = 1; head.add(fm); }
  const limb = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * .205, .42, 0); torso.add(sh);
    sh.add(part([[cap(.052, .17), mat(0, -.13, 0), skin], [cap(.066, .06), mat(0, -.05, 0, 0, 1, 1, 1, 0, side * .15), o.sleeve || shirt]], ol));
    const el = new THREE.Group(); el.position.y = -.27; sh.add(el);
    el.add(part([[cap(.046, .16), mat(0, -.11, 0), o.longSleeve ? shirt : skin], [SPH, mat(0, -.25, .01, 0, .05, .058, .045), skin]], ol));
    const hp = new THREE.Group(); hp.position.set(side * .09, 0, 0); hips.add(hp);
    hp.add(part([[cap(.074, .25), mat(0, -.19, 0), o.longPants ? pants : skin], [cap(.084, .1), mat(0, -.08, 0), pants]], ol));
    const kn = new THREE.Group(); kn.position.y = -.4; hp.add(kn);
    kn.add(part([[cap(.06, .27), mat(0, -.18, 0), o.longPants ? pants : skin], [cap(.063, .05), mat(0, -.31, 0), o.sock || '#ffffff', false], [cap(.062, .13), mat(0, -.4, .045, 0, 1.05, .85, 1, Math.PI / 2), shoe], [cap(.064, .13), mat(0, -.432, .045, 0, 1.08, .5, 1.02, Math.PI / 2), o.sole || '#3a3a3a', false]], ol));
    return { sh, el, hp, kn };
  };
  const L = limb(1), Rr = limb(-1);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.4, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .22, depthWrite: false })); shadow.position.y = .02; root.add(shadow);
  return { root, body, torso, head, hips, L, R: Rr, phase: R(0, TAU), shadow };
}
function animChar(c, dt, speed, air, t) {
  const k = clamp(speed / 6.5, 0, 1.5), run = speed > .3;
  c.phase += dt * (run ? 4.2 + speed * 1.05 : 0);
  const s = Math.sin(c.phase), co = Math.cos(c.phase);
  if (c.tail) { c.tail.rotation.x = run ? -.35 * Math.min(1, k) + Math.cos(c.phase * 2) * .16 * Math.min(1, k + .3) : Math.sin(t * 1.7) * .04; c.tail.rotation.z = run ? s * .12 * Math.min(1, k) : 0; }
  const a = c.L, b = c.R;
  if (air) {
    a.hp.rotation.x = -.9; a.kn.rotation.x = 1.3; b.hp.rotation.x = .35; b.kn.rotation.x = .9;
    a.sh.rotation.set(-2.2, 0, .4); b.sh.rotation.set(-1.4, 0, -.4); a.el.rotation.x = -.3; b.el.rotation.x = -.5;
    c.torso.rotation.x = .1; c.body.position.y = 0;
  } else if (run) {
    const w = speed < 3 ? .55 : 1; // walk vs run
    a.hp.rotation.x = -s * .95 * Math.min(k, 1.15) * w; b.hp.rotation.x = s * .95 * Math.min(k, 1.15) * w;
    a.kn.rotation.x = (.15 + 1.35 * Math.max(0, co) * w) * Math.min(1, k + .3); b.kn.rotation.x = (.15 + 1.35 * Math.max(0, -co) * w) * Math.min(1, k + .3);
    a.sh.rotation.set(s * .85 * Math.min(k, 1.2) * w, 0, .12); b.sh.rotation.set(-s * .85 * Math.min(k, 1.2) * w, 0, -.12);
    a.el.rotation.x = -.35 - 1.1 * w * Math.min(1, k); b.el.rotation.x = -.35 - 1.1 * w * Math.min(1, k);
    c.torso.rotation.x = .08 + .14 * k * w; c.torso.rotation.y = s * .13 * k; c.head.rotation.y = -s * .1 * k; c.head.rotation.x = -.06 * k;
    c.body.position.y = Math.abs(co) * .07 * k * w - .02 * k;
  } else {
    const br = Math.sin(t * 2.2);
    for (const [l, sg] of [[a, 1], [b, -1]]) { l.hp.rotation.x *= .8; l.kn.rotation.x = l.kn.rotation.x * .8 + .02; l.sh.rotation.set(l.sh.rotation.x * .8 + .02 * br, 0, sg * (.1 + br * .01)); l.el.rotation.x = l.el.rotation.x * .8 - .15 * .2; }
    c.torso.rotation.x *= .85; c.torso.rotation.y *= .85; c.head.rotation.x = br * .02; c.head.rotation.y *= .9;
    c.body.position.y = br * .006;
  }
}

// ---------------------------------------------------------------- player, npcs
// キャンパスの人たち（チュートリアルのあと かけっこバトルができる）
// 能力（スピード・スタミナ・リズム）から レベル（1〜10）が きまる。キャンパスに 出てくる レベルは 主人公の ランクで かわる（Lv1〜上限）
const MOBN = [['ソウタ', '工学部1年'], ['ミサキ', '教育学部2年', 1], ['リク', '理学部1年'], ['アオイ', '法文学部3年', 1], ['ダイキ', '農学部2年'], ['ユイ', '社会共創学部2年', 1], ['ハヤト', '工学部4年'], ['ナツキ', '法文学部2年', 1],
  ['レン', '理学部3年'], ['コウキ', '理学部2年'], ['ヒナタ', '教育学部4年', 1], ['タクミ', '法文学部1年'], ['カイ', '工学部3年'], ['メイ', '法文学部2年', 1], ['ユウト', '農学部1年'], ['シオリ', '理学部4年', 1]];
const TIER = lv => lv <= 2 ? 0 : lv <= 4 ? 1 : lv <= 6 ? 2 : lv - 4; // 0 ふだん着 / 1 スポーツウェア / 2 陸上部 / 3 県代表 / 4 日本代表 / 5 世界代表 / 6 宇宙代表
const TIER_SUB = [null, null, '陸上部', '愛媛県代表', '日本代表', '世界代表', '宇宙代表'], TIER_TAG = ['#7a8699', '#2f9d5c', '#e5484d', '#2f74c0', '#d62f2f', '#c99a1a', '#3a2f7a'];
const mobLv = s => clamp(Math.round((s.spd + s.sta + s.rhy) / 30), 1, 10);
const mobKmh = s => Math.round(16 + .35 * s.spd + .12 * s.sta + .13 * s.rhy);
const mobGoal = lv => lv <= 1 ? 50 : lv <= 4 ? 100 : lv <= 6 ? 200 : lv <= 8 ? 300 : 400;
const mobPay = lv => ({ ec: Math.round(12 + lv * 8 + lv * lv * 3), ep: Math.round(6 + lv * 4 + lv * lv * 1.5) });
function mobStats(lv) { // だいたい lv×10 の 能力（ばらつきあり）。レベルが ずれたら そろえる
  const s = {}; for (const k of ['spd', 'sta', 'rhy']) s[k] = clamp(Math.round(lv * 10 - 5 + R(-7, 7)), 1, 100);
  for (let t = 0; t < 40 && mobLv(s) !== lv; t++) { const d = mobLv(s) < lv ? 1 : -1; for (const k of ['spd', 'sta', 'rhy']) s[k] = clamp(s[k] + d, 1, 100); }
  return s;
}
const CASUAL = [
  { hair: '#2a211d', shirt: '#3d6fb6', pants: '#2b2f3a', longPants: true, longSleeve: true, pack: '#d9d4c6' },
  { hair: '#5a3a28', shirt: '#f4f1ea', pants: '#6b7f9a', longPants: true, long: true, collar: '#d9c9a8', longSleeve: true },
  { hair: '#1f1a18', shirt: '#4b7a4d', pants: '#d8cdb5', longPants: true, longSleeve: true, cap: '#2b3a55' },
  { hair: '#3b2a22', shirt: '#c94b4b', pants: '#2c2c34', longPants: true, long: true, longSleeve: true, pack: '#2c2c34' },
  { hair: '#2b2420', shirt: '#e8d9b0', pants: '#3b4a5e', longPants: true, longSleeve: true },
  { hair: '#6a4630', shirt: '#7c6aa6', pants: '#e9e5dc', longPants: true, long: true, longSleeve: true },
  { hair: '#1c1a1a', shirt: '#2e3440', pants: '#5d6b7a', longPants: true, longSleeve: true, pack: '#b03a2e' },
  { hair: '#4a3426', shirt: '#f2b544', pants: '#3a3f4a', longPants: true, long: true, longSleeve: true },
];
// レベルに あった 見た目（3Dの 服と、かけっこの 絵の 色）
function mobLook(lv, i, fem) {
  const hair = ['#2a211d', '#4a3426', '#1c1a1a', '#5a3a28', '#3b2a22'][i % 5], t = TIER(lv);
  let L;
  if (t === 0) { L = { ...CASUAL.filter(c => !!c.long === !!fem)[i % 4] }; }
  else if (t === 1) { const c = ['#2f9d5c', '#e5484d', '#2f7fd6', '#f2b544', '#7c4dff'][i % 5]; L = { hair, shirt: c, sleeve: c, stripe: '#ffffff', pants: '#1b2847', shoe: ['#ffffff', '#f7931e', '#2f7fd6'][i % 3], sole: c, sock: '#ffffff' }; }
  else if (t === 2) L = i % 2 ? { hair, shirt: '#1b2847', sleeve: '#1b2847', stripe: '#f7931e', pants: '#1b2847', shoe: '#f7931e', sole: '#1b2847' } : { hair, shirt: '#e5484d', sleeve: '#e5484d', stripe: '#ffffff', pants: '#1b2847', shoe: '#ffffff', sole: '#e5484d', cap: '#ffffff' };
  else if (t === 3) L = { hair, shirt: '#2f74c0', sleeve: '#2f74c0', stripe: '#ffd23f', pants: '#1b2847', shoe: '#ffd23f', sole: '#1b2847', collar: '#ffd23f' };
  else if (t === 4) L = { hair, shirt: '#ffffff', sleeve: '#d62f2f', stripe: '#d62f2f', pants: '#d62f2f', shoe: '#d62f2f', sole: '#ffffff', collar: '#d62f2f' };
  else if (t === 5) L = { hair, shirt: '#1b1b1b', sleeve: '#e8b83a', stripe: '#e8b83a', pants: '#1b1b1b', shoe: '#e8b83a', sole: '#1b1b1b', cap: '#e8b83a', collar: '#e8b83a' };
  else L = { hair: '#d8dee8', shirt: '#e3e9f0', sleeve: '#e3e9f0', stripe: '#3cc8ff', pants: '#c3ccd6', longPants: true, longSleeve: true, shoe: '#3cc8ff', sole: '#1b2847', cap: '#ffffff', collar: '#3cc8ff' };
  if (t > 0) L.long = !!fem;
  L.d = designFor(t, fem, i >> 1); // もらった イラストの デザイン（designs.js）
  return L;
}
const rLook = (L, lv) => ({ d: L.d, shirt: L.shirt, shorts: L.pants, hair: L.hair, shoe: L.shoe || '#ffffff', trim: TIER(lv) >= 1 ? (L.stripe || null) : null, cap: L.cap || null, tag: TIER_TAG[TIER(lv)] });
const subOf = (lv, L, sub0) => TIER(lv) === 3 ? (L.d === 'p1' ? '京都府代表' : '神奈川県代表') : TIER_SUB[TIER(lv)] || sub0;
// Lv9 以上は 足もとが 光る
function auraRing(c, lv) { if (lv < 9) return; const m = new THREE.Mesh(new THREE.RingGeometry(.42, .55, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: lv >= 10 ? '#3cc8ff' : '#ffcc33', transparent: true, opacity: .75, depthWrite: false })); m.position.y = .04; c.root.add(m); c.aura = m; }
function makeMob(i, lv0) {
  const [name, sub0, fem] = MOBN[i % MOBN.length], st = mobStats(lv0), lv = mobLv(st), L = mobLook(lv, i, fem);
  return { key: name, name, sub: subOf(lv, L, sub0), lv, st, kmh: mobKmh(st), goal: mobGoal(lv), ...mobPay(lv), fem: !!fem, look: L, rlook: rLook(L, lv) };
}
const player = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, ry: 0, speed: 0, air: false, dist: 0, time: 0 };
let hero = null; const npcs = [];
function spawnNPCs() {
  for (const n of npcs) if (n.c.root.parent) n.c.root.parent.remove(n.c.root);
  npcs.length = 0;
  const max = prank().max, n = isTouch ? 9 : 16, lvs = [];
  for (let i = 0; i < n; i++) lvs.push(1 + (i % max));
  for (let i = lvs.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [lvs[i], lvs[j]] = [lvs[j], lvs[i]]; }
  for (let i = 0; i < n; i++) {
    const mob = makeMob(i, lvs[i]);
    const c = makeChar({ ...mob.look, outline: true }); c.root.scale.setScalar(R(.96, 1.03)); auraRing(c, mob.lv);
    let x, z, t = 0; do { x = R(-250, 120); z = R(-200, 200); t++; } while (t < 200 && !(inCampus(x, z) && !BLOCK.near(x, z, 1) && !lawn(x, z)));
    c.root.position.set(x, .1, z); scene.add(c.root);
    npcs.push({ c, x, z, tx: x, tz: z, wait: R(0, 3), speed: 0, ry: R(0, TAU), sp: R(1.1, 1.5) * (1 + mob.lv * .03), mob });
  }
}
function npcTarget(n) {
  for (let t = 0; t < 14; t++) {
    const a = R(0, TAU), d = R(10, 45), x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d;
    if (!inCampus(x, z)) continue; let ok = true;
    for (let s = 1.5; s < d; s += 1.5) { const px = n.x + Math.cos(a) * s, pz = n.z + Math.sin(a) * s; if (BLOCK.near(px, pz, .8) || !inCampus(px, pz)) { ok = false; break; } }
    if (ok) { n.tx = x; n.tz = z; return; }
  }
  n.wait = R(1, 3);
}

// ---------------------------------------------------------------- tutorial: ハルト（中学2年・陸上部）とかけっこ
const KID = { x: 52.5, z: 68.5, ry: Math.PI / 2, near: false, talked: P.kidPlays > 0, yaw: 0 };
const TALK = { x: 0, z: 0, yaw: 0, n: null }; // いま話している相手（ハルトか、キャンパスの人）
let lastRes = null, justCleared = false;
const RACE1 = { goal: 100, kidKmh: 10 };
let kid = null;
function spawnKid() {
  kid = makeChar({ d: 'haruto', outline: true });
  kid.root.scale.setScalar(.9); kid.root.position.set(KID.x, .1, KID.z); kid.root.rotation.y = KID.ry; scene.add(kid.root);
  addCircle(KID.x, KID.z, .3);
  const s = .9; BLOCK.add([[KID.x - s, KID.z - s], [KID.x + s, KID.z - s], [KID.x + s, KID.z + s], [KID.x - s, KID.z + s]], { kid: true });
}
function updateKid(dt) {
  if (!kid) return;
  const dx = player.x - KID.x, dz = player.z - KID.z, d = Math.hypot(dx, dz), talk = state === 'talk' && !TALK.n, look = talk || d < 10;
  const want = look ? Math.atan2(dx, dz) : KID.ry; let da = want - kid.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
  kid.root.rotation.y += da * Math.min(1, dt * 5);
  animChar(kid, dt, look ? 0 : 2.6, false, T + 3); // 待っているあいだは その場で足ぶみ
  if (!talk && d < 12 && d > 3.4) { kid.R.sh.rotation.set(-.2, 0, -2.55 + Math.sin(T * 9) * .32); kid.R.el.rotation.x = -.25; } // 手をふる
  if (talk && dlg.shown < dlg.full.length) kid.head.rotation.x = Math.sin(T * 14) * .06; // しゃべっている
}
// 頭の上に出る「話しかける」「入る」などの札（いちばん近いものを1つだけ）
const kidTag = $('#kidTag'); let ACT = null, actKey = '';
function actList() {
  const c = [];
  if (room) {
    const fl = room.flOf ? room.flOf(player.y) : 0, fy = fl * (room.FH || 0);
    if (room.talks) { for (const q of room.talks) if (q.fl === fl) { const sp = q.id && SPECIAL[q.id]; if (sp && sp.hide && sp.hide()) continue; const nm = sp && sp.name ? sp.name() : q.name; c.push({ k: 'npc' + nm, x: q.tx, z: q.tz, y: fy + 2.6, px: q.x, pz: q.z, far: sp ? sp.far : 12, near: q.r, name: nm, act: sp ? sp.act() : q.act, icon: q.icon, cls: 'door', go: sp ? () => sp.go(q) : () => roomTalk(q) }); } }
    else { const t = room.talk; c.push({ k: 'npc', x: t.x, z: t.z, y: 2.6, px: room.npc.x, pz: room.npc.z, far: 14, near: t.r, name: room.npc.name, act: t.act, icon: t.icon, cls: 'door', go: openRoomMenu }); }
    if (room.id === 'cafe' && MEAL && MEAL.stage === 'tray') { const s = freeSeat(); if (s) c.push({ k: 'seat' + s.i, x: s.tx, z: s.tz, y: 1.9, px: s.x, pz: s.z, far: 3.5, near: 1.0, name: 'あいている 席', act: 'すわって食べる', icon: '🍽', cls: 'door', go: () => sitEat(s.i), pri: 1 }); }
    if (room.elev) c.push({ k: 'elev' + fl, x: room.elev.x, z: room.elev.zOut, y: fy + 2.75, far: 7, near: 1.55, name: 'エレベーター', act: '乗る', icon: '↕', cls: 'door', go: openElev });
    if (fl === 0) room.doors.forEach((_, i) => { const q = room.doorTag(i); c.push({ k: 'exit' + i, x: q.x, z: q.z, y: 2.4, far: 3, near: 1.5, name: '出口', act: '外に出る', icon: '出', cls: 'door', go: () => exitRoom(i) }); });
    for (const a of room.animals || []) c.push({ k: 'a' + a.id, x: a.tx, z: a.tz, y: 3.45, px: a.cx, pz: -6.3, far: 7, near: 1.9, name: a.name, lv: a.lv, act: P.tut ? '勝負する' : '見る', icon: '!', cls: 'mob', go: () => animalTalk(a), pri: 1 });
    return c;
  }
  if (kid) c.push({ k: 'kid', x: KID.x, z: KID.z, y: 2.05, far: P.tut ? 18 : 45, near: 3.4, name: 'ハルト（中2）', act: '話しかける', icon: '!', cls: '', go: talkStart, pri: P.tut ? 0 : 2 });
  for (const d of enterables()) c.push({ k: d.room + (d.rdoor || ''), x: d.x + d.nx * .8, z: d.z + d.nz * .8, y: 3.4, far: 24, near: 2.8, name: d.label, act: '中に入る', icon: d.icon, cls: 'door', go: () => enterRoom(d) });
  if (P.tut) for (const n of npcs) c.push({ k: 'm' + n.mob.name, x: n.x, z: n.z, y: 2.15, far: 10, near: 2.8, name: n.mob.name, lv: n.mob.lv, act: '勝負する', icon: '!', cls: 'mob', go: () => mobTalk(n), pri: 1 });
  return c;
}
function updateKidTag() {
  let best = null;
  if (state === 'play') {
    let bn = null, bf = null;
    for (const c of actList()) {
      const d = Math.hypot(player.x - c.x, player.z - c.z); c.d = d;
      if (d < c.near) { if (!bn || d < bn.d) bn = c; }
      else if (d < c.far && (!bf || (c.pri || 0) > (bf.pri || 0) || ((c.pri || 0) === (bf.pri || 0) && d < bf.d))) bf = c;
    }
    best = bn ? { ...bn, isNear: true } : bf;
  }
  let vis = false;
  if (best) {
    PV.set(best.px ?? best.x, best.y, best.pz ?? best.z).project(camera);
    if (PV.z < 1 && Math.abs(PV.x) < 1.05 && PV.y < 1.05 && PV.y > -1.05) {
      vis = true; const key = best.k + (best.isNear ? '!' : '') + best.act;
      if (key !== actKey) {
        actKey = key; kidTag.className = 'kidTag' + (best.cls ? ' ' + best.cls : '') + (best.isNear ? ' near' : '');
        kidTag.querySelector('.ic1').textContent = best.icon; kidTag.querySelector('.nmT').textContent = best.name; kidTag.querySelector('.tkT').textContent = best.act;
        const lv = kidTag.querySelector('.lv'); lv.textContent = best.lv ? 'Lv' + best.lv : ''; lv.classList.toggle('hide', !best.lv);
        kidTag.classList.remove('hide'); kidTag.dataset.w = kidTag.offsetWidth;
      }
      const hw = (+kidTag.dataset.w || 120) / 2 + 8; // 画面のはしで 切れないように
      kidTag.style.transform = `translate(${clamp((PV.x * .5 + .5) * innerWidth, hw, innerWidth - hw)}px,${Math.max(70, (-PV.y * .5 + .5) * innerHeight)}px) translate(-50%,-100%)`;
    }
  }
  ACT = vis && best.isNear ? best : null; KID.near = !!ACT && ACT.k === 'kid';
  kidTag.classList.toggle('hide', !vis); if (!vis) actKey = '';
}
kidTag.addEventListener('click', () => { if (ACT) ACT.go(); });

// 会話ウィンドウ（文字は少しずつ出る。クリック / Enter / Space で次へ）
const dlg = { lines: [], i: -1, full: '', shown: 0, ask: false, then: null, onYes: null, onNo: null };
// 話している 人の 立ち絵（イラスト）。d = デザインの 名前
function dlgPic(d) { const el = $('#dlgPic'), src = d && portrait(d); if (!src) { el.classList.add('hide'); el.removeAttribute('src'); el.dataset.d = ''; return; } if (el.dataset.d !== d) { el.dataset.d = d; el.src = src; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } el.classList.remove('hide'); }
function speaker(who, sub, col = '#2a5bbf', d = null) { dlgPic(d); $('#dlgWho').textContent = who; $('#dlgSub').textContent = sub; const n = $('#dlgName'); n.style.background = col; n.style.boxShadow = `0 3px 0 ${col === '#2a5bbf' ? '#1b3a80' : 'rgba(0,0,0,.3)'}`; }
const freeze = () => { keys.clear(); input.mx = input.mz = 0; input.jump = false; player.vx = player.vz = 0; player.speed = 0; toastT = 0; $('#toast').classList.remove('on'); hintTimer = 0; $('#hint').style.opacity = '0'; kidTag.classList.add('hide'); actKey = ''; };
function say(lines, then) { dlg.lines = lines; dlg.i = -1; dlg.full = ''; dlg.shown = 0; dlg.then = then || null; show('#dlg', true); show('#touch', false); nextLine(); }
function nextLine() {
  if (dlg.shown < dlg.full.length) { dlg.shown = dlg.full.length; $('#dlgText').textContent = dlg.full; lineDone(); return; }
  if (dlg.ask) return;
  dlg.i++;
  if (dlg.i >= dlg.lines.length) { const f = dlg.then; endTalk(); if (f) f(); return; }
  const L = dlg.lines[dlg.i]; dlg.full = L.t; dlg.shown = 0; dlg.ask = false; $('#dlgText').textContent = '';
  show('#dlgKeys', !!L.keys); show('#dlgChoices', false); show('#dlgNext', false); dlg.pendingAsk = !!L.ask;
  if (L.ask) { $('#dlgYes').textContent = L.yes || '勝負する！'; $('#dlgNo').textContent = L.no || 'またあとで'; }
}
function lineDone() { if (dlg.pendingAsk) { dlg.ask = true; show('#dlgChoices', true); show('#dlgNext', false); $('#dlgYes').focus(); } else show('#dlgNext', true); }
function talkStart() {
  if (state !== 'play' || !kid) return;
  state = 'talk'; freeze();
  TALK.n = null; TALK.x = KID.x; TALK.z = KID.z; TALK.yaw = KID.yaw = Math.atan2(player.x - KID.x, player.z - KID.z) + .6;
  speaker('ハルト', '中学2年・陸上部', undefined, 'haruto');
  dlg.onYes = startRace; dlg.onNo = () => say([{ t: 'そっか。\nいつでも 声をかけてね！' }]);
  const ask = { t: P.tut ? `ぼくは 時速${RACE1.kidKmh}キロで 走るよ。${RACE1.goal}mで 勝負！\n勝ったら コイン10と ポイント5 あげる！` : `ぼくは 時速${RACE1.kidKmh}キロくらいで 走るね。\nまずは ${RACE1.goal}m、ゴールまで 競走だ！ やる？`, ask: true };
  if (!KID.talked) say([
    { t: 'あっ、こんにちは！\nねえねえ、ちょっといい？' },
    { t: 'ぼく、ハルト。中学2年で 陸上部なんだ。\nいっしょに かけっこしようよ！' },
    { t: '走りかたは かんたん！\n左足と右足を こうごに ふむだけ。', keys: true },
    { t: '同じ足ばっかりだと スピードが出ないよ。\n左・右・左・右って、リズムよくね！', keys: true },
    ask]);
  else if (!P.kidPlays) say([{ t: 'あ、さっきの！ やっぱり かけっこする？\n左足と右足を こうごに ふむだけだよ。', keys: true }, ask]);
  else if (!P.tut) say([{ t: 'もう一回 やる？\n左・右・左・右って、こうごに ふむのが コツだよ！', keys: true }, ask]);
  else say([{ t: P.kidWins > 1 ? 'あ、また来てくれた！\nキャンパスの人たちとは もう勝負した？' : 'さっきは 負けちゃった〜。\nもう一回 勝負する？' }, ask]);
  KID.talked = true;
}
function endTalk() { show('#dlg', false); dlg.ask = false; if (isTouch) show('#touch', true); keys.clear(); input.jump = false; if (state === 'talk') state = 'play'; canvas.focus(); }
function fadeTo(fn) { const f = $('#fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 60); }, 380); }
// かけっこの設定（自分の強さ・もちもの・服をのせる）
function raceCfg(base) {
  const w = wearLook(), me = { d: 'hero', wear: w }; if (w.shirt) me.shirt = w.shirt; if (w.cap) me.cap = w.cap;
  const items = ITEMS.filter(i => i.kind === 'use' && P.inv[i.id]).map(i => ({ id: i.id, name: i.name, icon: i.icon, desc: i.desc, n: P.inv[i.id] }));
  // ready：もちもの画面で「使う」にしたもの／modsFor：のみものを 使ったあとの 能力で 計算しなおす
  return { mods: raceMods(), modsFor: ids => raceMods(ids), ready: () => P.ready, onPick: (id, on) => setReady(id, on), items, icons: ICON, me, onStart: ids => ids.filter(id => useItem(id)), ...base };
}
function battle(cfg, after) {
  dlg.ask = false; show('#dlg', false); state = 'race'; lastRes = null; justCleared = false;
  fadeTo(() => { show('#hud', false); show('#touch', false); openRace(cfg, after); });
}
function startRace() {
  const rw = P.tut ? { ec: 10, ep: 5 } : { ec: 50, ep: 30 };
  battle(raceCfg({ ...RACE1, name: 'ハルト', look: { d: 'haruto' }, sub: P.tut ? 'かけっこ' : 'チュートリアル', badgeWin: P.tut ? 'かけっこ 勝利！' : 'チュートリアル クリア！', reward: rw,
    onResult: r => {
      P.kidPlays++; P.races++; lastRes = r;
      if (!r.won) { save(); return null; }
      const g = { ...rw }; P.kidWins++; P.wins++;
      if (!P.tut) { P.tut = true; justCleared = true; rw.ec = 10; rw.ep = 5; }
      reward(g.ec, g.ep); return g;
    } }), onRaceExit);
}
// 勝ったときの おしらせ
function rewardToast(ec, ep) { setTimeout(() => toast(`ごほうび コイン+${ec}　ポイント+${ep}`), 300); }
function onRaceExit(res, hideRace) {
  $('#fade').classList.add('on');
  setTimeout(() => {
    hideRace(); show('#hud', true); keys.clear(); input.jump = false;
    // ハルトの前に立って、向かい合う
    player.x = KID.x + Math.sin(KID.ry) * 2.2; player.z = KID.z + Math.cos(KID.ry) * 2.2; player.y = 0; player.vx = player.vz = player.vy = 0; player.air = false;
    player.ry = KID.ry + Math.PI; kid.root.rotation.y = KID.ry; cam.yaw = player.ry + Math.PI; cam.tx = player.x; cam.tz = player.z; cam.cur = cam.distT;
    hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    const first = justCleared, won = lastRes ? lastRes.won : false; justCleared = false;
    state = 'talk'; KID.talked = true; speaker('ハルト', '中学2年・陸上部', undefined, 'haruto');
    TALK.n = null; TALK.x = KID.x; TALK.z = KID.z; TALK.yaw = KID.yaw = Math.atan2(player.x - KID.x, player.z - KID.z) + .6;
    const lines = !lastRes ? [{ t: 'あれ、やめちゃうの？\nまた いつでも 声をかけてね！' }]
      : first ? [{ t: 'はやっ！ ぼくの負けだ〜！\nもう 走りかたは バッチリだね。' },
        { t: '勝つと「エレクトロコイン」と「電気ポイント」が もらえるんだ。\nほら、左上に ふえてるでしょ？' },
        { t: 'コインは 愛大ショップで お買い物、\nポイントは 第1体育館で トレーニングに 使えるよ。' },
        { t: '左上の「スピード」「スタミナ」「リズム」が きみの能力。\nきたえると ランクが G→F→…→S と 上がっていくよ。' },
        { t: 'キャンパスにいる 大学生たちも、\n話しかければ 勝負してくれるよ。がんばってね！' }]
      : won ? [{ t: 'また負けた〜！\n次は もっと速くなっておくからね！' }]
      : [{ t: 'へへっ、ぼくの勝ち！\n左・右・左・右って、こうごにふむのが コツだよ。' }, { t: 'また 話しかけてくれたら、\n何回でも 勝負するよ！' }];
    say(lines, first ? () => { toast('チュートリアル クリア！'); setTimeout(() => hint('キャンパスの人に近づいて Enter（タップ）で バトル！ 地図の 店・練 マークにも 行ってみよう', 9), 2400); } : null);
    setTimeout(() => $('#fade').classList.remove('on'), 60);
  }, 380);
}
$('#dlgBox').addEventListener('click', e => { if (e.target.closest('#dlgChoices')) return; nextLine(); });
$('#dlgYes').onclick = e => { e.stopPropagation(); if (dlg.ask && dlg.onYes) dlg.onYes(); };
$('#dlgNo').onclick = e => { e.stopPropagation(); if (!dlg.ask) return; dlg.ask = false; if (dlg.onNo) dlg.onNo(); else endTalk(); };

// ---------------------------------------------------------------- キャンパスの人との かけっこバトル
const MOB_TALK = (I) => ({ go: 'よーい、どん！', same: '同じ足ばっかりだよ？', combo: 'くっ、いいリズムだね…', pass: 'えっ、ぬかれた！？', passFin: 'まだまだ いけるよ！', behind: 'おさきに〜！', last: 'ラストスパート！', kidfin: `ゴール！ ${I}の勝ちかな？`, lose: 'うそっ… まけた！' });
function mobTalk(n) {
  if (state !== 'play') return;
  const m = n.mob, I = m.fem ? 'わたし' : 'ぼく';
  state = 'talk'; freeze(); n.talking = true;
  TALK.n = n; TALK.x = n.x; TALK.z = n.z; TALK.yaw = Math.atan2(player.x - n.x, player.z - n.z) + .6;
  speaker(m.name, `${m.sub}・Lv${m.lv}`, '#e5484d', m.look.d);
  const greet = P.beat[m.key] ? 'また来たね！\nこんどは 負けないよ。' : ['ん？ かけっこ？\nいいよ、ちょっとだけね！', 'お、勝負か。\n受けて立つよ！', '陸上部を なめないでね。\n本気で いくよ！', `${m.sub}の 走り、\n見せてあげる。`, '日本代表として、\n負けるわけには いかないな。', '世界の スピード、\n体感してみる？', `${I}は 宇宙代表。\n光よりは おそいけど…… かなり 速いよ。`][TIER(m.lv)];
  say([{ t: greet }, { t: `（${m.name}の 能力：スピード ${m.st.spd}・スタミナ ${m.st.sta}・リズム ${m.st.rhy} → Lv${m.lv}）` }, { t: `${m.goal}mで 勝負！ ${I}は 時速${m.kmh}キロで 走るよ。\n勝ったら コイン${m.ec}と ポイント${m.ep}を あげる！`, ask: true }], () => { n.talking = false; n.wait = R(1, 3); });
  dlg.onYes = () => battle(raceCfg({ goal: m.goal, kidKmh: m.kmh, name: m.name, sub: `バトル Lv${m.lv}`, title: `${m.name}と バトル`, badgeWin: `バトル Lv${m.lv} 勝利！`, look: m.rlook, reward: { ec: m.ec, ep: m.ep }, talk: MOB_TALK(I),
    say: { winGood: '「まいった！ 完ぺきな走りだったよ。」', win: '「くっ… 負けたよ。次は 負けないからね！」', lose: `「へへ、まだまだだね！ 第1体育館で きたえてきなよ。」` },
    onResult: r => { P.races++; lastRes = r; if (!r.won) { save(); return null; } P.wins++; P.beat[m.key] = (P.beat[m.key] || 0) + 1; reward(m.ec, m.ep); return { ec: m.ec, ep: m.ep }; } }), (res, hide) => afterMob(n, res, hide));
  dlg.onNo = () => say([{ t: 'そっか、またね！' }], () => { n.talking = false; n.wait = R(1, 3); });
}
function afterMob(n, res, hideRace) {
  const m = n.mob, I = m.fem ? 'わたし' : 'ぼく';
  $('#fade').classList.add('on');
  setTimeout(() => {
    hideRace(); show('#hud', true); keys.clear(); input.jump = false;
    const a = n.ry; player.x = n.x + Math.sin(a) * 2.2; player.z = n.z + Math.cos(a) * 2.2; const p = { x: player.x, z: player.z }; collide(p, .38); if (walkable(p.x, p.z) && !solidAt(p.x, p.z)) { player.x = p.x; player.z = p.z; } else { player.x = n.x + .9; player.z = n.z; }
    player.y = 0; player.vx = player.vz = player.vy = 0; player.air = false; player.ry = Math.atan2(n.x - player.x, n.z - player.z);
    cam.yaw = player.ry + Math.PI; cam.tx = player.x; cam.tz = player.z; cam.cur = cam.distT; hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    state = 'talk'; speaker(m.name, `${m.sub}・Lv${m.lv}`, '#e5484d', m.look.d);
    TALK.n = n; TALK.x = n.x; TALK.z = n.z; TALK.yaw = Math.atan2(player.x - n.x, player.z - n.z) + .6;
    const won = lastRes && lastRes.won;
    const lines = !lastRes ? [{ t: 'あれ、やめるの？\nまた いつでも どうぞ！' }]
      : won ? [{ t: m.lv >= 5 ? `すごい… ${I}が 負けるなんて！\n陸上部に 入らない？` : 'まいった！ はやいね〜。' }, { t: `やくそくの ごほうび！\nコイン${m.ec}と ポイント${m.ep}、どうぞ！` }]
      : [{ t: m.lv >= 4 ? 'まだまだ だね。\n第1体育館で きたえてから おいでよ。' : 'へへ、' + I + 'の勝ち！\nまた 勝負しようね。' }];
    say(lines, () => { n.talking = false; n.wait = R(1, 3); if (won) rewardToast(m.ec, m.ep); });
    setTimeout(() => $('#fade').classList.remove('on'), 60);
  }, 380);
}

// ---------------------------------------------------------------- 愛大ミュージアム：学芸員さんと どうぶつとの かけっこ
const beatAnimals = () => ANIMALS.filter(a => P.beat['a_' + a.id]).length;
function museumTalk() {
  const n = room.npc; state = 'talk'; freeze(); TALK.n = null; TALK.x = n.x; TALK.z = n.z;
  speaker('ミナミさん', '愛大ミュージアムの 学芸員', '#5b4a9a');
  const b = beatAnimals();
  say([
    { t: 'ようこそ、愛大ミュージアムへ！\nここは どうぶつ館。ちょっと かわった ミュージアムなの。' },
    { t: '奥の おりにいる どうぶつたちは、みんな かけっこが 大好き。\nおりの前で 話しかけると 勝負してくれるわ。' },
    { t: !P.tut ? 'でも まずは 正門前の ハルトくんに、\nかけっこの やりかたを 教えてもらってね。'
      : b >= ANIMALS.length ? 'まあ！ 5ひき ぜんぶに 勝ったのね！\nあなたは キャンパスいちばんの ランナーよ！'
      : `カメから チーターまで 5ひき。いままでに ${b}ひきに 勝っているわね。\n右のかべの「はやさくらべ」も 見てみてね。` }]);
}
function animalTalk(a) {
  if (state !== 'play') return;
  state = 'talk'; freeze(); TALK.n = null; TALK.x = a.A.root.position.x; TALK.z = a.A.root.position.z;
  speaker(a.name, `どうぶつ・Lv${a.lv}`, a.col);
  if (!P.tut) { say([{ t: a.hello }, { t: '（まだ かけっこの やりかたを 知らないみたい…）\n正門前の ハルトに 教えてもらってから 来よう。' }]); return; }
  const key = 'a_' + a.id;
  say([{ t: P.beat[key] ? a.again : a.hello }, { t: `（${a.goal}mで 勝負！ ${a.name}は 時速${a.kmh}キロで 走るよ）\n勝ったら コイン${a.ec}と ポイント${a.ep}！`, ask: true }]);
  dlg.onYes = () => battle(raceCfg({ goal: a.goal, kidKmh: a.kmh, name: a.name, sub: `どうぶつバトル Lv${a.lv}`, title: `${a.name}と かけっこ`, badgeWin: `${a.name}に 勝利！`, animal: a.kind, look: { tag: a.col }, reward: { ec: a.ec, ep: a.ep }, talk: a.talk, say: a.say,
    onResult: r => { P.races++; lastRes = r; if (!r.won) { save(); return null; } P.wins++; P.beat[key] = (P.beat[key] || 0) + 1; reward(a.ec, a.ep); return { ec: a.ec, ep: a.ep }; } }), (res, hide) => afterAnimal(a, res, hide));
  dlg.onNo = () => say([{ t: a.bye }]);
}
function afterAnimal(a, res, hideRace) {
  $('#fade').classList.add('on');
  setTimeout(() => {
    hideRace(); show('#hud', true); keys.clear(); input.jump = false;
    player.x = a.tx; player.z = a.tz + .4; player.y = 0; player.vx = player.vz = player.vy = 0; player.air = false; player.ry = Math.PI;
    cam.yaw = 0; cam.tx = player.x; cam.tz = player.z; hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    state = 'talk'; speaker(a.name, `どうぶつ・Lv${a.lv}`, a.col); TALK.n = null; TALK.x = a.A.root.position.x; TALK.z = a.A.root.position.z;
    const won = lastRes && lastRes.won, all = won && beatAnimals() >= ANIMALS.length && P.beat['a_' + a.id] === 1;
    const lines = !lastRes ? [{ t: a.bye }]
      : won ? [{ t: `${a.talk.lose}\n（${a.name}に 勝った！）` }, { t: `ごほうびに コイン${a.ec}と ポイント${a.ep}を もらった！` }]
      : [{ t: `${a.talk.behind}\n（${a.name}の 勝ち。トレーニングして また 来よう）` }];
    say(lines, () => { if (won) rewardToast(a.ec, a.ep); if (all) setTimeout(() => toast('どうぶつ館 ぜんぶ クリア！'), 2600); });
    setTimeout(() => $('#fade').classList.remove('on'), 60);
  }, 380);
}

// ---------------------------------------------------------------- 愛大ミューズの 東がわ（プロムナード側）の入口と、そこへの道
// 東のかべの へこみ（入口に ちょうどいい）に ドアをつける。もう1つの入口は 中庭がわの 今あるドア
const MUSE_E = { x: -66.22, z: -19.9, nx: .9992, nz: .04 }, MUSE_PATH = { x0: -66.1, x1: -53.6, z0: -21.6, z1: -18.2 };
const MUSE_KUSU = { x: -99, z: 2, rx: 6, rz: 5, h: 1.3 }; // 中庭の 築山
const GP_DECKS = [[-252, 22], [-205, 8], [-182, 33], [-228, 30]]; // グリーンプラザの 丸い ウッドデッキ（木の まわり）
// 生協ショップの 西がわ（生協前広場）の かべに もう1つの 入口 → 生協食堂
function addCoopWestDoor() {
  const b = CAMPUS.buildings.findIndex(q => q.n === '生協ショップ'); if (b < 0) return;
  const P = CAMPUS.buildings[b].p, Z = -130;
  for (let i = 0; i < P.length; i++) {
    const A = P[i], B = P[(i + 1) % P.length]; if ((A[1] - Z) * (B[1] - Z) > 0 || A[1] === B[1] || Math.max(A[0], B[0]) > 75) continue;
    const x = A[0] + (B[0] - A[0]) * (Z - A[1]) / (B[1] - A[1]), L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    let nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L; if (pip(x + nx * .3, Z + nz * .3, P)) { nx = -nx; nz = -nz; }
    CAMPUS.doors.push({ x, z: Z, nx, nz, b, extra: 'coopW' }); return;
  }
}
function addMuseumDoor() {
  const b = CAMPUS.buildings.findIndex(q => q.n === '愛大ミューズ'); if (b < 0) return;
  CAMPUS.doors = CAMPUS.doors || []; CAMPUS.doors.push({ ...MUSE_E, b, extra: 'museumE' });
}
function buildMuseumPath() {
  const p = MUSE_PATH, poly = [[p.x0, p.z0], [p.x1, p.z0], [p.x1, p.z1], [p.x0, p.z1]];
  TOP.add(poly, { k: 'door' });
  const m = new THREE.Mesh(flat([poly], 0.15), groundMat(TX.pave, 4)); m.receiveShadow = true; scene.add(m);
  // ふちいし と 足もとの あかり
  const curbM = lam({ color: '#bdb5a6' }), lampM = lam({ color: '#2c2e35' }), glowM = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  for (const z of [p.z0, p.z1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(p.x1 - p.x0 - 2.6, .14, .18), curbM); c.position.set((p.x0 + 2.6 + p.x1) / 2, .2, z); c.receiveShadow = true; scene.add(c); }
  for (const x of [-61.2, -56.4]) for (const z of [p.z0 - .45, p.z1 + .45]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .85, 8), lampM); post.position.set(x, .55, z); post.castShadow = true; scene.add(post); const g = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .14, 8), glowM); g.position.set(x, 1.0, z); scene.add(g); addCircle(x, z, .15); }
}

// ---------------------------------------------------------------- 工学部本館：2つの たてものの あいだを 吹き抜けに（ガラス屋根＋各階の 渡りろうか）
// もとの地図では 東がわの へこみの おくが つなぎの建物だった。そこを ぬいて、東の通りから 中庭まで 通りぬけられるようにする。
const KOG = { x0: -188.5, x1: -175.7, z0: 77.65, z1: 91.55, zc: 84.6 };
let KOGI = -1, KOGS = -1;
function splitKogaku() {
  const i = CAMPUS.buildings.findIndex(b => b.n === '工学部本館'); if (i < 0) return;
  const b = CAMPUS.buildings[i], p = b.p, at = (x, z) => p.findIndex(q => Math.abs(q[0] - x) < .06 && Math.abs(q[1] - z) < .06);
  const a = at(-188.51, 77.54), c = at(-188.49, 91.41), d = at(-183.58, 91.59), e = at(-183.59, 77.69);
  if (a < 0 || c < 0 || d < 0 || e < 0 || !(a < c && c < d && d < e)) return;
  b.p = [...p.slice(e), ...p.slice(0, a + 1)]; // 北の たてもの
  KOGI = i; KOGS = CAMPUS.buildings.push({ ...b, p: p.slice(c, d + 1) }) - 1; // 南の たてもの（工学部本館）
  b.n = '工学部1号館'; // 北の たてもの（公式マップ 2026 より）
}
// 吹き抜けの 北と南の かべに ガラスの入口（中は 3階建ての 工学部本館）
function addKogakuDoors() {
  if (KOGI < 0) return;
  const onEdge = (P, x, zRef) => {
    let best = null;
    for (let i = 0; i < P.length; i++) {
      const A = P[i], B = P[(i + 1) % P.length]; if ((A[0] - x) * (B[0] - x) > 0 || A[0] === B[0]) continue;
      const z = A[1] + (B[1] - A[1]) * (x - A[0]) / (B[0] - A[0]); if (best && Math.abs(z - zRef) >= Math.abs(best.z - zRef)) continue;
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]); let nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L; if ((KOG.zc - z) * nz < 0) { nx = -nx; nz = -nz; }
      best = { x, z, nx, nz };
    }
    return best;
  };
  const dn = onEdge(CAMPUS.buildings[KOGI].p, -185.6, 77.6), ds = onEdge(CAMPUS.buildings[KOGS].p, -185.6, 91.5);
  if (dn) CAMPUS.doors.push({ ...dn, b: KOGI, extra: 'kogaku0' });
  if (ds) CAMPUS.doors.push({ ...ds, b: KOGS, extra: 'kogaku1' });
}
function buildKogakuAtrium() {
  if (KOGI < 0) return;
  const { x0, x1, z0, z1, zc } = KOG, B = CAMPUS.buildings[KOGI], top = B.f * FLOOR + .5;
  // 吹き抜けの 床
  const fl = [[x0 - .2, z0], [x1 + .4, z0], [x1 + .4, z1], [x0 - .2, z1]];
  TOP.add(fl, { k: 'top' }); CAMPUS.layers.paveTop.push(fl);
  const fm = new THREE.Mesh(flat([fl], .145), groundMat(TX.pave, 4, { color: '#ece8e0' })); fm.receiveShadow = true; scene.add(fm);
  // 渡りろうか（2F〜5F）：白い床と トラスの手すり
  const CBX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const G = new Geo(true, false), white = lin('#efede8'), under = lin('#cfcbc3'), rail = lin('#ffffff');
  const bx0 = -183.6, bx1 = -179.4, bz0 = z0 - .15, bz1 = z1 + .15, BL = bz1 - bz0, bm = (bz0 + bz1) / 2;
  const [tc, tg] = mk(256, 96); tg.fillStyle = 'rgba(196,224,246,.42)'; tg.fillRect(0, 0, 256, 96); tg.strokeStyle = '#ffffff'; tg.lineWidth = 9; tg.strokeRect(4, 4, 248, 88); tg.lineWidth = 7; tg.beginPath(); for (let i = 0; i < 4; i++) { tg.moveTo(i * 64 + 3, 90); tg.lineTo(i * 64 + 32, 6); tg.lineTo(i * 64 + 61, 90); } tg.stroke();
  const trussM = seeThrough(lam({ map: tex(tc, BL / 2.3, 1), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  const pg = new THREE.PlaneGeometry(BL, 1.15).rotateY(Math.PI / 2);
  for (let k = 1; k < B.f; k++) {
    const y = k * FLOOR;
    G.add(UNIT_BOX, mat((bx0 + bx1) / 2, y - .55, bm, 0, bx1 - bx0, .55, BL), white);
    G.add(UNIT_BOX, mat((bx0 + bx1) / 2, y - .75, bm, 0, bx1 - bx0 - .6, .2, BL), under);
    for (const x of [bx0 + .06, bx1 - .06]) {
      G.add(UNIT_BOX, mat(x, y + 1.12, bm, 0, .12, .1, BL), rail);
      const pl = new THREE.Mesh(pg, trussM); pl.position.set(x, y + .58, bm); scene.add(pl);
    }
  }
  // ガラス屋根（切妻）：ふちは 2つの たてものの 屋上、むねは まん中
  const ex = top + .95, rid = top + 3.6, ra = x0 - .4, rb = x1 + 2.4, ea = z0 - .5, eb = z1 + .5;
  const [gc, gg] = mk(256, 256); gg.fillStyle = 'rgba(190,222,245,.34)'; gg.fillRect(0, 0, 256, 256); gg.strokeStyle = 'rgba(255,255,255,.95)'; gg.lineWidth = 7; gg.strokeRect(3, 3, 250, 250); gg.lineWidth = 3; gg.beginPath(); gg.moveTo(128, 0); gg.lineTo(128, 256); gg.moveTo(0, 128); gg.lineTo(256, 128); gg.stroke();
  gg.strokeStyle = 'rgba(255,255,255,.7)'; gg.lineWidth = 2; gg.beginPath(); for (const o of [0, 128]) { gg.moveTo(o, 0); gg.lineTo(o + 128, 128); gg.moveTo(o + 128, 0); gg.lineTo(o, 128); gg.moveTo(o, 128); gg.lineTo(o + 128, 256); gg.moveTo(o + 128, 128); gg.lineTo(o, 256); } gg.stroke(); // 立体トラスの ななめの ほね
  const glassM = seeThrough(lam({ map: tex(gc, 1, 1), transparent: true, side: THREE.DoubleSide, depthWrite: false, emissive: '#5d8fb8', emissiveIntensity: .12 }));
  const roofG = new THREE.BufferGeometry(), slope = Math.hypot(rid - ex, zc - ea), U = 1 / 2.4;
  const P = [], UV = [];
  const quadR = (a, b, c, d, ua, ub, uc, ud) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); UV.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
  quadR([ra, ex, ea], [rb, ex, ea], [rb, rid, zc], [ra, rid, zc], [ra * U, 0], [rb * U, 0], [rb * U, slope * U], [ra * U, slope * U]);
  quadR([ra, ex, eb], [ra, rid, zc], [rb, rid, zc], [rb, ex, eb], [ra * U, 0], [ra * U, slope * U], [rb * U, slope * U], [rb * U, 0]);
  for (const x of [ra, rb]) { P.push(x, ex, ea, x, ex, eb, x, rid, zc); UV.push(ea * U, 0, eb * U, 0, zc * U, (rid - ex) * U); }
  roofG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); roofG.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); roofG.computeVertexNormals();
  scene.add(new THREE.Mesh(roofG, glassM));
  // 屋根の ほね組み（白）
  const ang = Math.atan2(rid - ex, zc - ea);
  for (let x = ra; x <= rb + .01; x += (rb - ra) / 8) for (const s of [1, -1]) G.add(CBX, mat(x, (ex + rid) / 2, zc - s * (zc - ea) / 2, 0, .16, .16, slope, -s * ang), rail);
  G.add(CBX, mat((ra + rb) / 2, rid, zc, 0, rb - ra, .22, .22), rail);
  for (const z of [ea, eb]) G.add(CBX, mat((ra + rb) / 2, ex, z, 0, rb - ra, .2, .3), rail);
  // 黒い 丸柱（2階の 渡りろうかまで）と、南の かべの 前の 黒い ガラスの エレベーター塔（3階ぶん）
  G.add(new THREE.CylinderGeometry(.3, .3, 2 * FLOOR, 16).translate(0, FLOOR, 0), mat(-184.3, 0, 83.0), lin('#1f2124')); addCircle(-184.3, 83.0, .36);
  { const ex0 = -179.4, ex1 = -176.0, ez0 = 88.4, ez1 = KOG.z1 + .05, eh = 3 * FLOOR + .6, dk = lin('#17191c');
    const [ec, eg] = mk(64, 128); eg.fillStyle = '#20262c'; eg.fillRect(0, 0, 64, 128); const g2 = eg.createLinearGradient(0, 0, 64, 128); g2.addColorStop(0, 'rgba(120,140,155,.35)'); g2.addColorStop(.5, 'rgba(40,50,60,0)'); g2.addColorStop(1, 'rgba(150,165,175,.25)'); eg.fillStyle = g2; eg.fillRect(0, 0, 64, 128);
    eg.fillStyle = '#0e0f11'; eg.fillRect(0, 0, 4, 128); eg.fillRect(0, 0, 64, 4); eg.fillRect(0, 62, 64, 3);
    const EG = new Geo(), ep = [[ex0, ez0], [ex1, ez0], [ex1, ez1], [ex0, ez1]]; walls(EG, ep, 0, eh);
    const em = new THREE.Mesh(EG.build(), lam({ map: tex(ec, 1 / 1.1, 1 / 1.9) })); em.castShadow = true; scene.add(em);
    G.add(UNIT_BOX, mat((ex0 + ex1) / 2, eh, (ez0 + ez1) / 2, 0, ex1 - ex0 + .2, .35, ez1 - ez0 + .1), dk);
    addBoxCol((ex0 + ex1) / 2, (ez0 + ez1) / 2, ex1 - ex0, ez1 - ez0, 0); BLD.add(ep, { h: eh }); BLOCK.add(ep, { k: 'b' }); }
  const gm = new THREE.Mesh(G.build(), seeThrough(lam({ vertexColors: true }))); gm.castShadow = gm.receiveShadow = true; scene.add(gm);
  // 「工学部」の 文字（北の たてものの 東の かべ、上のほう）と 1階の プレート
  const [sc, sg] = mk(512, 170); sg.font = '400 128px "Dela Gothic One","M PLUS Rounded 1c",sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.lineWidth = 14; sg.strokeStyle = 'rgba(40,46,56,.55)'; sg.strokeText('工学部', 256, 90); sg.fillStyle = '#ffffff'; sg.fillText('工学部', 256, 90);
  const s1 = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.1), lam({ map: tex(sc, 1, 1, false), transparent: true, depthWrite: false })); s1.position.set(-175.32, top - 4.2, 73.2); s1.rotation.y = Math.PI / 2; scene.add(s1);
  const [pc, pg2] = mk(256, 64); pg2.fillStyle = '#f2b705'; pg2.fillRect(0, 0, 256, 64); pg2.fillStyle = '#2b2f3a'; pg2.font = '800 34px "M PLUS Rounded 1c",sans-serif'; pg2.textAlign = 'center'; pg2.textBaseline = 'middle'; pg2.fillText('工学部本館', 128, 34);
  const s2 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .48), lam({ map: tex(pc, 1, 1, false) })); s2.position.set(-175.4, 1.9, 75.6); s2.rotation.y = Math.PI / 2; scene.add(s2);
}

// ---------------------------------------------------------------- 道の整備：芝生を ぬける 歩道
// 工学部本館のまわり（東の通り → 吹き抜け → 中庭 → 北の 駐車場・グリーンプラザ）と、芝生に 面した 入口から いちばん近い 道まで
const PATHS = [
  { w: 5.0, p: [[-176.2, 84.6], [-148.5, 84.6]] },                        // 東の通り → 吹き抜け
  { w: 4.2, p: [[-246.6, 88.8], [-188, 88.8]] },                          // 中庭（西の入口 → 吹き抜け）
  { w: 4.0, p: [[-234, 88.8], [-234, 43.4]] },                            // 中庭 → 北（駐車場の よこ → グリーンプラザの こみち）
  { w: 5.0, p: [[-299.8, 58.75], [-291, 58.75]] },                        // 西通用門 → 駐車場
  { w: 5.0, p: [[-291, 52.6], [-291, 69.6], [-234, 69.6]] },              // 駐車場の 通路（西・南）
  { w: 4.6, p: [[-291, 52.6], [-234, 52.6]] },                            // 駐車場の 通路（北）
  { w: 3.4, p: [[-269.3, 69.6], [-269.3, 116.2], [-232, 117.6], [-176.5, 119.4], [-148.5, 120.4]] }, // 工学部本館の 西・南の 回りみち
];
function pathPolys(pts, w) {
  const out = [], h = w / 2;
  for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L * h, nz = (bx - ax) / L * h; out.push([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]); }
  for (let i = 1; i < pts.length - 1; i++) { const [x, z] = pts[i], c = []; for (let k = 0; k < 12; k++) c.push([x + Math.cos(k / 12 * TAU) * h, z + Math.sin(k / 12 * TAU) * h]); out.push(c); }
  return out;
}
const NEWPATHS = [];
// ---------------------------------------------------------------- 本物の 城北キャンパスに よせる こまかい つくり（写真・公式マップ・施設資料より）
// 外かべの 一部に はる「皮」（緑青の パネル・ガラスの かべ など）。u は メートル、v は 高さ
function skinEdge(G, p, a, b, off, y0, y1, t0 = 0, t1 = 1) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); let nx = -dz / L, nz = dx / L;
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (pip(mx + nx * .06, mz + nz * .06, p)) { nx = -nx; nz = -nz; }
  const A = [lerp(a[0], b[0], t0) + nx * off, lerp(a[1], b[1], t0) + nz * off], B = [lerp(a[0], b[0], t1) + nx * off, lerp(a[1], b[1], t1) + nz * off];
  // 外から 見て 左→右 に u が ふえるように
  const flip = (B[0] - A[0]) * nz - (B[1] - A[1]) * nx < 0; const P0 = flip ? B : A, P1 = flip ? A : B, Ls = L * (t1 - t0), N = [nx, 0, nz];
  G.tri([P0[0], y0, P0[1]], [P1[0], y0, P1[1]], [P1[0], y1, P1[1]], N, [0, y0], [Ls, y0], [Ls, y1]);
  G.tri([P0[0], y0, P0[1]], [P1[0], y1, P1[1]], [P0[0], y1, P0[1]], N, [0, y0], [Ls, y1], [0, y1]);
  return { nx, nz, A: P0, B: P1, L: Ls };
}
function edgesOf(p, test) { const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue; let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (pip(mx + nx * .06, mz + nz * .06, p)) { nx = -nx; nz = -nz; } if (test({ a, b, L, nx, nz, mx, mz })) out.push({ a, b, L, nx, nz, mx, mz }); } return out; }
function signTex(w, h, draw) { const [c, g] = mk(w, h); draw(g, w, h); return tex(c, 1, 1, false); }
function patinaTex() { // 緑青（ろくしょう）の 銅板。1まい = よこ 6m × たて 2階ぶん（7.6m）
  const [c, g] = mk(256, 320); g.fillStyle = '#86c9c4'; g.fillRect(0, 0, 256, 320);
  for (let x = 0; x < 256; x += 4) { g.fillStyle = `rgba(${rand() < .5 ? '60,140,140' : '190,235,228'},${R(.05, .22)})`; g.fillRect(x, 0, R(2, 4), 320); } // たての すじ
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(70,120,118,${R(.04, .12)})`; g.fillRect(R(0, 256), R(0, 320), R(1, 3), R(20, 90)); }
  for (const [y0, y1] of [[22, 150], [182, 300]]) { // 各階の 大きな 四角い 開口（おくまった 灰色の かべ＋窓）
    const x0 = 30, x1 = 226; g.fillStyle = '#8c8f90'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#6b7a84'; g.fillRect(x0 + 26, y0 + 26, x1 - x0 - 52, y1 - y0 - 44); const gg = g.createLinearGradient(0, y0 + 28, 0, y1 - 20); gg.addColorStop(0, '#46606f'); gg.addColorStop(1, '#9db6c3'); g.fillStyle = gg; g.fillRect(x0 + 30, y0 + 30, x1 - x0 - 60, y1 - y0 - 52);
    g.fillStyle = '#c9cccc'; for (const k of [1, 2]) g.fillRect(x0 + 30 + (x1 - x0 - 60) * k / 3 - 2, y0 + 30, 4, y1 - y0 - 52);
    const sh = g.createLinearGradient(0, y0, 0, y0 + 26); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(x0, y0, x1 - x0, 26);
    const sl = g.createLinearGradient(x0, 0, x0 + 16, 0); sl.addColorStop(0, 'rgba(0,0,0,.3)'); sl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sl; g.fillRect(x0, y0, 16, y1 - y0);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x1 - 3, y0, 3, y1 - y0); g.fillRect(x0, y1 - 3, x1 - x0, 3);
  }
  return tex(c, 1 / 6, 1 / 7.6);
}
function curtainTex() { // ガラスの カーテンウォール（1まい = 1.8m × 1階）
  const [c, g] = mk(64, 128); const gg = g.createLinearGradient(0, 0, 0, 128); gg.addColorStop(0, '#3d5d76'); gg.addColorStop(.6, '#9fc0d6'); gg.addColorStop(1, '#55768f'); g.fillStyle = gg; g.fillRect(0, 0, 64, 128);
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(10, 0); g.lineTo(26, 0); g.lineTo(6, 128); g.lineTo(0, 128); g.lineTo(0, 60); g.fill();
  g.fillStyle = '#d7dbde'; g.fillRect(0, 0, 3, 128); g.fillRect(0, 0, 64, 4); g.fillStyle = '#e9ebec'; g.fillRect(0, 104, 64, 24); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, 104, 64, 2);
  return tex(c, 1 / 1.8, 1 / FLOOR);
}
function buildFidelity() {
  const byName = n => CAMPUS.buildings.find(b => b.n === n), sp = n => CAMPUS.spots.find(s => s.n === n);
  const deco = new Geo(true, false), decoSee = new Geo(true, false); // 色つきの 小物（ふつう／カメラで すける）
  const C = (geo, m, col, G = deco) => G.add(geo, m, lin(col));
  const CYL = (rt, rb, h, n = 14) => { const g = new THREE.CylinderGeometry(rt, rb, h, n); g.translate(0, h / 2, 0); return g; };
  const free = (x, z, r) => inCampus(x, z) && !BLOCK.near(x, z, r) && !BLD.near(x, z, r);
  const disc = (x, z, r, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, z + Math.sin(i / n * TAU) * r]);

  // ---- 図書館：各階の うす緑の ひさし（長い かべだけ）
  const lib = byName('図書館');
  if (lib) for (const e of edgesOf(lib.p, e => e.L > 3.5)) for (let k = 1; k <= lib.f; k++) {
    const x = e.mx + e.nx * .38, z = e.mz + e.nz * .38;
    decoSee.add(UNIT_BOX, mat(x, k * FLOOR - .32, z, -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]), e.L + .5, .24, .78), lin(k === lib.f ? '#9ccfb6' : '#a9d6c0'));
  }

  // ---- 愛大ミューズ（外かべ・入口・中庭・テラスは buildMuse）と 南の 芝生の 丸い ベンチ
  const mus = CAMPUS.buildings.find(b => b.n === '愛大ミューズ' && bbox(b.p).z1 > 25);
  if (mus) {
    buildMuse({ C, CYL, deco, decoSee });
    // 芝生の 丸い ベンチ（木の 輪 ＋ 石の テーブルと いす）
    for (const [cx, cz] of [[-104, 37.6], [-136, 37.2]]) {
      if (BLD.near(cx, cz, 3.8)) continue;
      const r = 3.6, gap = .95, a0 = Math.PI / 2 + gap / 2, a1 = Math.PI / 2 + TAU - gap / 2, n = 28; let prev = null;
      for (let k = 0; k <= n; k++) { const a = lerp(a0, a1, k / n), q = [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; if (prev) { const L = Math.hypot(q[0] - prev[0], q[1] - prev[1]) + .06, ang = -Math.atan2(q[1] - prev[1], q[0] - prev[0]), mx = (q[0] + prev[0]) / 2, mz = (q[1] + prev[1]) / 2; C(UNIT_BOX, mat(mx, 0, mz, ang, L, .36, .5), '#8d8a84'); C(UNIT_BOX, mat(mx, .36, mz, ang, L, .09, .62), '#5b4636'); addSeg(prev[0], prev[1], q[0], q[1], .32); } prev = q; }
      for (const s of [-1, 1]) { const tx = cx + s * 1.25, tz = cz - .2; C(CYL(.3, .36, .66), mat(tx, 0, tz), '#c9c4ba'); C(CYL(.78, .78, .09, 20), mat(tx, .66, tz), '#4f5053'); addCircle(tx, tz, .8);
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + s * .4, ux = tx + Math.cos(a) * 1.18, uz = tz + Math.sin(a) * 1.18; C(CYL(.2, .22, .4, 10), mat(ux, 0, uz), '#d3cec5'); C(CYL(.22, .22, .05, 10), mat(ux, .4, uz), '#55565a'); } }
      const fl = disc(cx, cz, r - .2, 24); TOP.add(fl, { k: 'top' }); BLOCK.add(disc(cx, cz, r + .6, 16), { k: 'deco' });
      const fm = new THREE.Mesh(flat([fl], .03), groundMat(null, 3, { color: '#a58f6f' })); fm.receiveShadow = true; scene.add(fm);
    }
  }

  // ---- 法文学部本館（写真より）：8階＋屋上の 機械室。灰色の コンクリート、各階に 深い ひさし（手すりかべ つき）、
  //      東の はしの かべは のっぺり（よこの 目地）で、まん中より 南に 小さい バルコニーが たてに ならぶ。北の 入口に 大きな ひさし
  const hb = byName('法文学部本館');
  if (hb) {
    const p = hb.p, h = hb.f * FLOOR + .5, n = p.length;
    let mx = 0, mz = 0; for (const [x, z] of p) { mx += x / n; mz += z / n; }
    let sxx = 0, szz = 0, sxz = 0; for (const [x, z] of p) { sxx += (x - mx) ** 2; szz += (z - mz) ** 2; sxz += (x - mx) * (z - mz); }
    let a = .5 * Math.atan2(2 * sxz, sxx - szz); if (Math.cos(a) < 0) a += Math.PI; // 長い むき（東 ＝ +u）
    const c = Math.cos(a), s = Math.sin(a), U = (x, z) => x * c + z * s, V = (x, z) => -x * s + z * c, Pt = (u, v) => [u * c - v * s, u * s + v * c];
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of p) { u0 = Math.min(u0, U(x, z)); u1 = Math.max(u1, U(x, z)); v0 = Math.min(v0, V(x, z)); v1 = Math.max(v1, V(x, z)); }
    const wN = v0 + .82, wS = v1 - .78; // 北・南の かべの 面（はしらの でっぱりより 内がわ）
    const CON = '#cdc7c3', BAND = '#d2ccc8', JOINT = '#b5afab';
    // した向きの 面は 芝生の 照りかえし（緑）で にごるので、灰色の かげに 見えるよう 色を ずらす
    const UNDER = lin('#a596d0'), Bx = (ua, ub, va, vb, ya, yb, col, G = decoSee) => { const q = Pt((ua + ub) / 2, (va + vb) / 2), k = lin(col), cf = col === BAND || col === CON ? (i, nn) => nn.y < -.5 ? UNDER : k : k; G.add(UNIT_BOX, mat(q[0], ya, q[1], -a, ub - ua, yb - ya, vb - va), cf); };
    // 東西の はしの かべ（ひさしの 先まで ふさぐ）
    for (const [ua, ub, out] of [[u1 - 1.6, u1 + .12, 1], [u0 - .12, u0 + 1.6, -1]]) {
      Bx(ua, ub, v0 - .5, v1 + .5, 0, hb.h + .15, CON);
      const ue = out > 0 ? ub : ua; for (let k = 1; k <= hb.f; k++) Bx(ue - .03, ue + .03, v0 - .5, v1 + .5, k * FLOOR - .03, k * FLOOR + .03, JOINT);
      for (const vv of [v0 + 2.2, v1 - 2.2]) Bx(ue - .03, ue + .03, vv - .03, vv + .03, 0, hb.h + .15, JOINT);
      addPolySegs([Pt(ua, v0 - .5), Pt(ub, v0 - .5), Pt(ub, v1 + .5), Pt(ua, v1 + .5)]);
    }
    // 各階の 深い ひさし（バルコニーの 手すりかべ）。いちばん上は 屋上の ふち
    for (let k = 1; k <= hb.f; k++) {
      const ya = k * FLOOR - .25, yb = k === hb.f ? hb.h + .05 : k * FLOOR + .7;
      Bx(u0 + 1, u1 - 1, v0 - .45, wN + .1, ya, yb, BAND); Bx(u0 + 1, u1 - 1, wS - .1, v1 + .45, ya, yb, BAND);
      Bx(u0 + 1, u1 - 1, v0 - .47, v0 - .43, ya + .02, ya + .06, JOINT); Bx(u0 + 1, u1 - 1, v1 + .43, v1 + .47, ya + .02, ya + .06, JOINT); // 下の 水きりの すじ
    }
    // 北の 入口の くぼみ：2階から上は ほかと おなじ 面に そろえる
    const ra = U(-75.75, 79.14), rb = U(-82.86, 78.96), rv = Math.max(V(-75.75, 79.14), V(-82.86, 78.96)) + .1, rua = Math.min(ra, rb) - .1, rub = Math.max(ra, rb) + .1;
    Bx(rua, rub, wN - .05, rv, FLOOR - .25, h, CON);
    { const G = new Geo(), A = Pt(rua, wN - .07), B = Pt(rub, wN - .07), N = [s, 0, -c], L = rub - rua;
      G.tri([B[0], FLOOR, B[1]], [A[0], FLOOR, A[1]], [A[0], h, A[1]], N, [0, FLOOR], [L, FLOOR], [L, h]); G.tri([B[0], FLOOR, B[1]], [A[0], h, A[1]], [B[0], h, B[1]], N, [0, FLOOR], [L, h], [0, h]);
      const m = new THREE.Mesh(G.build(), seeThrough(lam({ map: facadeTex('hobun') }))); m.receiveShadow = true; scene.add(m); }
    // 入口の ひさし（下は こい 灰色）、みかげ石の 段
    const pu = U(-80, 79.03);
    Bx(pu - 5, pu + 5, wN - 3, rv, 2.62, 3.25, BAND); Bx(pu - 4.7, pu + 4.7, wN - 2.75, rv, 2.56, 2.62, '#4b4c50');
    for (let k = 0; k < 4; k++) { const q = Pt(pu - 3 + k * 2, wN - 1.5); C(CYL(.13, .13, .02, 10), mat(q[0], 2.535, q[1]), '#f3efe2'); }
    Bx(pu - 4.3, pu + 4.3, wN - 2.6, rv, 0, .05, '#bdbab4'); Bx(pu - 3.6, pu + 3.6, wN - 1.7, rv, .05, .09, '#c6c3bd'); Bx(pu - 3.6, pu + 3.6, wN - 1.72, wN - 1.68, .09, .1, '#9f9c96');
    // 東の かべの 小さい バルコニー（2〜8階）と ドア
    const bv = v1 - .43 * (v1 - v0);
    for (let k = 0; k < hb.f; k++) {
      const y = k * FLOOR;
      if (k > 0) { Bx(u1 + .1, u1 + 1.25, bv - 1.6, bv + 1.6, y - .22, y + .05, BAND); Bx(u1 + 1.1, u1 + 1.25, bv - 1.6, bv + 1.6, y + .05, y + .95, BAND); for (const sg of [-1, 1]) Bx(u1 + .1, u1 + 1.25, bv + sg * 1.6 - .08, bv + sg * 1.6 + .08, y + .05, y + .95, BAND); Bx(u1 + .3, u1 + 1.05, bv + 1.2, bv + 1.24, y - .6, y - .2, '#8e8c88'); }
      Bx(u1 + .12, u1 + .16, bv - .78, bv + .78, y + .02, y + 2.32, k ? '#eceded' : '#d8d6d1');
      Bx(u1 + .16, u1 + .19, bv - .64, bv + .64, y + .14, y + 2.2, k ? '#4c5d6a' : '#6a5a4b');
      if (k) Bx(u1 + .19, u1 + .2, bv - .02, bv + .02, y + .14, y + 2.2, '#eceded');
    }
    addPolySegs([Pt(u1 + .1, bv - 1.7), Pt(u1 + .5, bv - 1.7), Pt(u1 + .5, bv + 1.7), Pt(u1 + .1, bv + 1.7)]);
    // 屋上の 機械室（コンクリートの 台 ＋ こい 灰色の 金属パネル）とアンテナ
    const pa = u1 - 17, pb = u1 - 5, pva = v0 + 4.6, pvb = v1 - 4.6;
    Bx(pa, pb, pva, pvb, h, h + 1.1, CON);
    { const [cc, g] = mk(64, 64); g.fillStyle = '#5c6169'; g.fillRect(0, 0, 64, 64); for (let x = 0; x < 64; x += 8) { g.fillStyle = 'rgba(25,28,34,.45)'; g.fillRect(x, 0, 2, 64); g.fillStyle = 'rgba(200,205,212,.18)'; g.fillRect(x + 2, 0, 1, 64); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, 64, 3);
      const t = tex(cc, Math.round((pb - pa) / .6), 1);
      const q = Pt((pa + pb) / 2, (pva + pvb) / 2), m = new THREE.Mesh(new THREE.BoxGeometry(pb - pa - .3, 3.8, pvb - pva - .3), seeThrough(lam({ map: t }))); m.position.set(q[0], h + 1.1 + 1.9, q[1]); m.rotation.y = -a; m.castShadow = m.receiveShadow = true; scene.add(m);
      Bx(pa + .1, pb - .1, pva + .1, pvb - .1, h + 4.9, h + 5.05, '#4f545b'); }
    { const q = Pt(pb - .6, pva + .6); C(CYL(.06, .08, 4.2, 8), mat(q[0], h + 5, q[1]), '#9aa0a6'); for (const [yy, rr] of [[h + 7.6, 0], [h + 8.4, Math.PI / 2]]) C(UNIT_BOX, mat(q[0], yy, q[1], -a + rr, .22, .7, .12), '#d8dbde'); }
    // 前の 小物：緑の 案内柱（法文学部本館）、時計の 柱、けいじ板
    const at = (u, v) => Pt(u, v);
    { const q = at(pu + 4.6, wN - 3.3); if (free(q[0], q[1], .5)) {
      C(UNIT_BOX, mat(q[0], 0, q[1], -a, .14, 2.15, .42), '#6f6a62');
      const st = signTex(64, 256, (g, w, hh) => { g.fillStyle = '#4f9a78'; g.fillRect(0, 0, w, hh); g.fillStyle = '#fff'; g.font = '700 26px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; [...'法文学部本館'].forEach((ch, i) => g.fillText(ch, w / 2, 36 + i * 34)); });
      for (const sg of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.38, 1.5), lam({ map: st })); m.position.set(q[0] + sg * c * .075, 1.35, q[1] + sg * s * .075); m.rotation.y = -a + sg * Math.PI / 2; scene.add(m); }
      addCircle(q[0], q[1], .3); BLOCK.add(disc(q[0], q[1], .5, 8), { k: 'deco' }); } }
    { const q = at(u1 - 4.5, wN - 4.6); if (free(q[0], q[1], .6)) {
      C(CYL(.06, .07, 3.25, 10), mat(q[0], 0, q[1]), '#cfd2d4'); C(CYL(.44, .44, .16, 24), mat(q[0] - c * .08, 3.69, q[1] - s * .08, -a, 1, 1, 1, 0, -Math.PI / 2), '#e3e5e6');
      const ck = signTex(128, 128, (g, w) => { g.fillStyle = '#fbfbf8'; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill(); g.strokeStyle = '#30343a'; g.lineCap = 'round'; for (let k = 0; k < 12; k++) { const an = k / 12 * TAU; g.lineWidth = k % 3 ? 3 : 6; g.beginPath(); g.moveTo(64 + Math.sin(an) * 48, 64 - Math.cos(an) * 48); g.lineTo(64 + Math.sin(an) * 57, 64 - Math.cos(an) * 57); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + 24, 64 + 14); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 - 8, 64 - 42); g.stroke(); });
      for (const sg of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(.4, 24), lam({ map: ck })); m.position.set(q[0], 3.69, q[1]); m.rotation.y = sg > 0 ? -a + Math.PI / 2 : -a - Math.PI / 2; m.translateZ(.085); scene.add(m); }
      addCircle(q[0], q[1], .2); } }
    { const q = at(pu - 7, wN - 2.3); if (free(q[0], q[1], .9)) {
      for (const sg of [-1, 1]) { const r = at(pu - 7 + sg * .75, wN - 2.3); C(UNIT_BOX, mat(r[0], 0, r[1], -a, .1, 1.9, .1), '#55585c'); }
      C(UNIT_BOX, mat(q[0], 1.0, q[1], -a, 1.75, 1.0, .16), '#6b6e72'); C(UNIT_BOX, mat(q[0] + s * .09, 1.08, q[1] - c * .09, -a, 1.6, .84, .02), '#e8e4da');
      for (let k = 0; k < 3; k++) C(UNIT_BOX, mat(q[0] + s * .1 + c * (k - 1) * .5, 1.25, q[1] - c * .1 + s * (k - 1) * .5, -a, .36, .5, .01), ['#f3f1ec', '#dfe7ef', '#f2e6d6'][k]);
      addBoxCol(q[0], q[1], 1.8, .3, a); BLOCK.add([at(pu - 8, wN - 2.6), at(pu - 6, wN - 2.6), at(pu - 6, wN - 2), at(pu - 8, wN - 2)], { k: 'deco' }); } }
  }

  // ---- 総合教育棟1 と 共通講義棟B（写真より）：どちらも 4階。さかいめに 背の高い 階段の 塔（うすい ピンクがかった 白）。
  //      総合教育棟1 は 灰色で 丸い 換気口、西の はしに ルーバーの 外階段。共通講義棟B は グレージュの かべに こげ茶の はしら・
  //      各階の ひさし・深い のき。入口に ピンクの 門（2階ぶん、「共通講義棟B」の 文字）と ヤシの 木
  const kb = byName('共通講義棟B'), sg = byName('総合教育棟1');
  if (kb && sg) {
    const NA = [-20.9, 78.29], NB = [37.46, 79.36], Lw = Math.hypot(NB[0] - NA[0], NB[1] - NA[1]), ux = (NB[0] - NA[0]) / Lw, uz = (NB[1] - NA[1]) / Lw, nx = uz, nz = -ux, ang = Math.atan2(uz, ux);
    const Q = (t, d) => [NA[0] + ux * t + nx * d, NA[1] + uz * t + nz * d], T = (x, z) => (x - NA[0]) * ux + (z - NA[1]) * uz, D = (x, z) => (x - NA[0]) * nx + (z - NA[1]) * nz;
    const UND = lin('#a596d0'), UNDP = lin('#b49ac0');
    const B2 = (t0, t1, d0, d1, ya, yb, col, und = null, G = decoSee) => { const q = Q((t0 + t1) / 2, (d0 + d1) / 2), k = lin(col), cf = und ? (i, nn) => nn.y < -.5 ? und : k : k; G.add(UNIT_BOX, mat(q[0], ya, q[1], -ang, t1 - t0, yb - ya, d1 - d0), cf); };
    const rod = (p0, p1, r, col) => { const v = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), L = v.length(); v.normalize(); const m = new THREE.Matrix4().compose(new THREE.Vector3(...p0), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v), new THREE.Vector3(1, 1, 1)); deco.add(CYL(r, r, L, 6), m, lin(col)); };
    const P3 = (t, d, y) => { const q = Q(t, d); return [q[0], y, q[1]]; };
    const h4 = kb.f * FLOOR + .5, GRG = '#e8e3da', TAUPE = '#b9ada1', PINK = '#efaca2';
    // 共通講義棟B：各階の ひさし、こげ茶の はしら、深い のき（北の 面）
    for (let k = 1; k < kb.f; k++) B2(-.1, Lw + .9, -.1, .75, k * FLOOR - .15, k * FLOOR + .95, GRG, UND);
    // 北の かべの 小さな でっぱり（はしら）の まん中
    const pc = []; kb.p.forEach(([x, z], i) => { const q = kb.p[(i + 1) % kb.p.length], c = (x + q[0]) / 2; if (Math.abs(q[0] - x) > .7 && Math.abs(q[0] - x) < 1.2 && Math.abs(q[1] - z) < .2 && z < 80 && c > -14 && c < 36 && !pc.some(o => Math.abs(o - c) < 2)) pc.push(c); }); pc.sort((p, q) => p - q);
    for (const x of pc) B2(T(x, 78.9) - .5, T(x, 78.9) + .5, -.1, 1.0, 0, h4 + .9, TAUPE);
    B2(Lw + .05, Lw + 1.0, -.1, 1.0, 0, h4 + .9, TAUPE); // 東の かど
    B2(-.4, Lw + 1.6, -.2, 1.45, h4 - .05, h4 + .6, '#d0cac1', UND); // のき
    for (let t = 1.2; t < Lw; t += 2.1) B2(t - .12, t + .12, .1, 1.35, h4 - .45, h4 - .05, '#bdb6ac');
    { const e = edgesOf(kb.p, e => e.nx > .9 && e.L > 10)[0]; if (e) { const L = e.L, mx = e.mx + e.nx * .7, mz = e.mz + e.nz * .7; decoSee.add(UNIT_BOX, mat(mx, h4 - .05, mz, -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]), L + 1, .65, 1.6), (i, nn) => nn.y < -.5 ? UND : lin('#d0cac1')); } }
    // ピンクの 門：はしら 4本（2階の 上まで）、2階の おび（文字）、上の はり
    const gt = pc.filter(x => x > 3 && x < 31).slice(0, 4).map(x => T(x, 78.9));
    if (gt.length === 4) {
      const [t0, , , t3] = gt;
      for (const t of gt) { B2(t - .65, t + .65, 1.8, 3.05, 0, 8.4, PINK, UNDP); for (let y = 1.1; y < 8; y += 1.25) B2(t - .66, t + .66, 3.05, 3.07, y, y + .03, '#c99c95'); const q = Q(t, 2.42); addBoxCol(q[0], q[1], 1.35, 1.3, ang); }
      for (const [ya, yb] of [[3.55, 4.95], [7.3, 8.4]]) { B2(t0 - .65, t3 + .65, 2.3, 3.05, ya, yb, PINK, UNDP); for (const t of [t0, t3]) B2(t - .65, t + .65, -.1, 3.05, ya, yb, PINK, UNDP); }
      B2(t0, t3, -.1, 2.35, 3.55, 3.85, '#f0b9b0', UNDP); B2(t0, t3, -.1, 2.35, 7.3, 7.6, '#f0b9b0', UNDP);
      const lt = signTex(512, 80, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.font = '800 58px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(90,60,55,.55)'; g.fillText('共通講義棟B', w / 2 + 3, hh / 2 + 4); g.fillStyle = '#fbf8f4'; g.fillText('共通講義棟B', w / 2, hh / 2 + 1); });
      const tm = (gt[1] + gt[2]) / 2, q = Q(tm, 3.08), m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, .82), new THREE.MeshBasicMaterial({ map: lt, transparent: true, color: '#e9e4df' })); m.position.set(q[0], 4.25, q[1]); m.rotation.y = Math.atan2(nx, nz); scene.add(m);
      // ヤシの 木（門の 西から 2本目の はしらの 前）
      const pq = Q(gt[1] - 1.4, 5.0);
      if (free(pq[0], pq[1], .5)) {
        const H = 6.4; C(CYL(.24, .32, H, 10), mat(pq[0], 0, pq[1]), '#74685a'); for (let y = .4; y < H - .3; y += .38) C(CYL(.3, .3, .1, 10), mat(pq[0], y, pq[1]), '#62574b');
        const LEAF = new THREE.BoxGeometry(1, .05, .62); LEAF.translate(.5, 0, 0);
        for (let i = 0; i < 34; i++) { const yaw = i / 34 * TAU + (i % 2) * .09, pit = [-.15, .2, .5, .85][i % 4], L = 2.5 + (i % 3) * .35; C(LEAF, mat(pq[0], H - .1, pq[1], yaw, L, 1, 1, 0, -pit), i % 5 === 0 ? '#adc4b9' : '#97b2a6'); }
        for (let i = 0; i < 8; i++) C(LEAF, mat(pq[0], H - .3, pq[1], i / 8 * TAU, 1.6, 1, 1, 0, -1.35), '#8d7a5c');
        addCircle(pq[0], pq[1], .4); BLOCK.add(disc(pq[0], pq[1], 1.2, 10), { k: 'deco' });
      }
    }
    // さかいめの 階段の 塔（総合教育棟1 の 入口）
    const tw0 = T(-26.95, 75), tw1 = T(-21.0, 75), TH = h4 + 4.4, TW = '#eee6e1';
    B2(tw0, tw1, -.2, 6.15, 0, TH, TW); B2(tw0 - .05, tw1 + .05, -.25, 6.2, TH - .3, TH + .05, '#d4c9c2'); B2(tw0 - .02, tw1 + .02, -.2, 6.17, 0, .55, '#b9b6b0');
    for (let t = tw0 + .9; t < tw1 - .3; t += .9) B2(t - .02, t + .02, 6.15, 6.18, .55, TH - .3, '#cfc3bc');
    for (let d = .7; d < 6; d += .9) B2(tw0 - .03, tw0, d - .02, d + .02, .55, TH - .3, '#cfc3bc');
    for (const y of [4.6, 8.4, 12.2]) { B2(tw0 - .06, tw0, 1.9, 3.1, y, y + 1.7, '#3d434a'); B2(tw0 - .08, tw0 - .05, 2.0, 3.0, y + .1, y + 1.6, '#5d7486'); }
    B2(tw0 + 2.4, tw0 + 3.6, 6.15, 6.22, TH - 2.4, TH - 1.4, '#9c958f');
    // 入口：塔の 西がわ。うすい 金属の ひさし（つり棒 3本）、ドア、スロープと 手すり
    B2(tw0 - 2.8, tw0, .3, 3.7, 3.0, 3.12, '#5a5e63', lin('#4a4d55'));
    for (const d of [.7, 2.0, 3.3]) rod(P3(tw0 - 2.6, d, 3.12), P3(tw0, d, 4.7), .03, '#4a4e54');
    B2(tw0 - .06, tw0, 1.0, 3.0, 0, 2.5, '#3a4048'); B2(tw0 - .08, tw0 - .05, 1.15, 2.85, .1, 2.4, '#6c7f8d');
    const sw = sg.p, dW = (D(-27.27, 78.11) + D(-44.2, 77.44)) / 2, tR0 = T(-42.6, 77.6), tR1 = tw0 - 2.8;
    B2(tR0, tw0, dW - .1, dW + 1.7, 0, .06, '#c8c4bc'); B2(tR0, tw0, dW + 1.6, dW + 1.78, 0, .32, '#b5b1aa');
    for (let t = tR0 + .6; t <= tR1 + .01; t += 1.4) { const q = Q(t, dW + 1.69); C(CYL(.025, .025, .9, 6), mat(q[0], .3, q[1]), '#c9ccce'); }
    rod(P3(tR0 + .6, dW + 1.69, 1.2), P3(tR1, dW + 1.69, 1.2), .03, '#d5d8da'); rod(P3(tR0 + .6, dW + 1.69, .75), P3(tR1, dW + 1.69, .75), .02, '#d5d8da');
    { const a0 = Q(tR0 + 1.2, dW + 1.7), a1 = Q(tR1, dW + 1.7); addSeg(a0[0], a0[1], a1[0], a1[1], .12); }
    // 総合教育棟1 の 西の はし：ルーバーの 外階段（2階から上）
    const tW = T(-44.4, 79), yT = h4 + .6, SL = '#cbc8c2';
    B2(tW - 2.75, tW, dW - 4.3, dW - .25, 3.75, yT - .1, '#5c5e62'); B2(tW - 3.0, tW, dW - 4.55, dW, 3.55, 3.8, '#bdbab4', UND); B2(tW - 3.0, tW, dW - 4.55, dW, yT - .1, yT + .05, '#bdbab4');
    for (let y = 3.95; y < yT - .15; y += .3) { B2(tW - 3.0, tW - 2.86, dW - 4.55, dW, y, y + .13, SL); B2(tW - 3.0, tW, dW - .14, dW, y, y + .13, SL); B2(tW - 3.0, tW, dW - 4.55, dW - 4.41, y, y + .13, SL); }
    for (const d of [dW - .1, dW - 4.45]) { B2(tW - 2.98, tW - 2.84, d - .07, d + .07, 0, yT, '#b3b0aa'); const q = Q(tW - 2.9, d); addCircle(q[0], q[1], .15); }
    rod(P3(tW - 1.4, dW - 4.1, 0), P3(tW - 1.4, dW - .6, 3.6), .08, '#8f8c87');
    // 緑の 案内柱「総合教育棟1」（写真では 共通講義棟B の 西の 前）
    { const q = Q(T(0, 74), 4.6); if (free(q[0], q[1], .5)) {
      C(UNIT_BOX, mat(q[0], 0, q[1], -ang, .14, 2.15, .42), '#6f6a62');
      const st = signTex(64, 256, (g, w, hh) => { g.fillStyle = '#4f9a78'; g.fillRect(0, 0, w, hh); g.fillStyle = '#fff'; g.font = '700 25px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; [...'総合教育棟1'].forEach((ch, i) => g.fillText(ch, w / 2, 34 + i * 33)); });
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.38, 1.5), lam({ map: st })); m.position.set(q[0] + s * ux * .075, 1.35, q[1] + s * uz * .075); m.rotation.y = -ang + s * Math.PI / 2; scene.add(m); }
      addCircle(q[0], q[1], .3); BLOCK.add(disc(q[0], q[1], .5, 8), { k: 'deco' }); } }
  }

  // 広場の 舗装：白・灰・こげ灰の 細長い レンガを ランダムに（正門の 中 と 晴水モニュメントの まわり）
  const PLAZA_T = (() => { const [c, g] = mk(512, 512); g.fillStyle = '#8a8883'; g.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 32; r++) { const y = r * 16, off = (r & 1) * 16; for (let k = -1; k < 16; k++) { const x = k * 32 + off, band = Math.sin((x + y) / 512 * TAU * 2) * .55 + Math.sin((x - 2 * y) / 512 * TAU) * .35, t = rand() + band * .3, v = (t > .8 ? R(100, 122) : t > .52 ? R(152, 174) : R(200, 224)) | 0;
      g.fillStyle = `rgb(${v},${v},${v - 3})`; for (const ox of [0, 512]) g.fillRect(x + ox + 1, y + 1, 30, 14); } }
    speckle(g, 512, 512, 9000, () => rand() < .5 ? `rgba(40,40,40,${R(.12, .3)})` : `rgba(255,255,255,${R(.15, .35)})`); return tex(c, 1 / 4, 1 / 4); })();
  let SETT_T = null;
  // ---- 図書館の 南：晴水モニュメントから 西へ ながれる せせらぎ、石だたみの 小道、まるい ベンチ広場、立方体もようの 広場（写真より）
  const SE = CAMPUS.sese;
  if (SE) {
    const GY = .17, SW = SE.sw, WW = SW - .4, cross = SE.cross[0];
    const ground = (polys, y, map, order) => { const m = new THREE.Mesh(flat(polys, y), groundMat(map, order)); m.receiveShadow = true; scene.add(m); return m; };
    const wrapX = (w, x, f) => { f(x); if (x < 0) f(x + w); if (x + 1 > w - 40) f(x - w); };
    // 小さい 御影石の ピンコロ（目地に こけ）
    const settT = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#4e5244'; g.fillRect(0, 0, 256, 256); blobs(g, 256, 256, 26, [10, 34], () => `rgba(${R(80, 110)},${R(110, 135)},${R(45, 65)},.55)`);
      for (let r = 0; r < 20; r++) { const y = r * 12.8; let x = R(-12, 0); while (x < 256) { const w = R(10.5, 14.5), v = R(122, 170) | 0, cc = `rgb(${v},${v - 1},${v - 5})`; wrapX(256, x, X => { g.fillStyle = cc; g.fillRect(X + 1.2, y + 1.2, w - 2.4, 12.8 - 2.4); }); x += w; } }
      speckle(g, 256, 256, 2600, () => rand() < .5 ? `rgba(40,40,40,${R(.12, .3)})` : `rgba(235,235,230,${R(.12, .3)})`); return tex(c, 1 / 2.4, 1 / 2.4); })();
    // まるい 広場の 床：同心円に ならべた ピンコロ（こけが 多い）
    const ringT = (() => { const N = 1024, h = N / 2, s = 15, [c, g] = mk(N, N); g.fillStyle = '#5b6f37'; g.fillRect(0, 0, N, N); blobs(g, N, N, 60, [20, 70], () => `rgba(${R(60, 90)},${R(80, 105)},${R(40, 55)},.5)`);
      for (let rr = 4; rr < h; rr += s) { const n = Math.max(5, Math.floor(TAU * (rr + s / 2) / s)), a0 = R(0, TAU), L = TAU * (rr + s / 2) / n; for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU, v = R(105, 150) | 0; g.save(); g.translate(h + Math.cos(a) * (rr + s / 2), h + Math.sin(a) * (rr + s / 2)); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v - 6})`; g.fillRect(-s / 2 + 1.8, -L / 2 + 1.8, s - 3.6, L - 3.6); g.restore(); } }
      speckle(g, N, N, 9000, () => rand() < .5 ? `rgba(40,40,40,${R(.1, .25)})` : `rgba(230,230,225,${R(.1, .25)})`); return tex(c, 1, 1, false); })();
    // 立方体に 見える ひしがた もよう（白・灰・黒の 御影石）
    const cubeT = (() => { const s = 56, w = s * Math.sqrt(3) / 2, [c, g] = mk(194, 336); g.fillStyle = '#45443f'; g.fillRect(0, 0, 194, 336);
      const q = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); g.strokeStyle = '#4a4945'; g.lineWidth = 2.2; g.stroke(); };
      for (let row = -1; row < 6; row++) for (let col = -1; col < 4; col++) { const x = col * 2 * w + (row & 1 ? w : 0), y = row * 1.5 * s, T = [x, y - s], UR = [x + w, y - s / 2], LR = [x + w, y + s / 2], B = [x, y + s], LL = [x - w, y + s / 2], UL = [x - w, y - s / 2], O = [x, y];
        q([T, UR, O, UL], '#d6d5d1'); q([UL, O, B, LL], '#a3a19c'); q([O, UR, LR, B], '#64625e'); }
      speckle(g, 194, 336, 2400, () => rand() < .5 ? `rgba(30,30,30,${R(.1, .25)})` : `rgba(245,245,240,${R(.1, .3)})`); return tex(c, 1 / (2 * Math.sqrt(3) * .55), 1 / (6 * .55)); })();
    // 図書館前の 南北の 道：にぶい 赤灰色の レンガを ヘリンボーンに
    const herT = (() => { const u = 32, [c, g] = mk(128, 128); g.fillStyle = '#5c524c'; g.fillRect(0, 0, 128, 128); const cols = ['#8a7c76', '#7b6f6a', '#978a83', '#85776f', '#8f817a', '#746964'];
      const br = (x, y, w, h) => { g.fillStyle = pick(cols); for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) g.fillRect(x * u + ox + 1.4, y * u + oy + 1.4, w * u - 2.8, h * u - 2.8); };
      for (let s = -3; s <= 3; s++) for (let n = -6; n <= 8; n++) { br(n + 2 * s, n - 2 * s, 2, 1); br(n + 2 * s, n - 2 * s + 1, 1, 2); }
      speckle(g, 128, 128, 700, () => `rgba(40,30,30,${R(.08, .2)})`); return tex(c, 1 / .55, 1 / .55); })();
    // モニュメント広場：明るい 灰色の 大きな 石板
    const slabT = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#9d9b96'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = R(196, 216) | 0; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(x * 64 + 1.5, y * 64 + 1.5, 61, 61); }
      speckle(g, 256, 256, 2200, () => rand() < .5 ? `rgba(60,60,60,${R(.08, .2)})` : `rgba(255,255,255,${R(.1, .3)})`); return tex(c, 1 / 2.6, 1 / 2.6); })();
    // 水面：空を うつす 青灰色に、ながれの すじ
    const waterT = (() => { const [c, g] = mk(256, 64); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#3d5a68'); gr.addColorStop(.5, '#6b909f'); gr.addColorStop(1, '#3d5a68'); g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
      for (let i = 0; i < 70; i++) { const y = R(3, 61), x0 = R(0, 256), L = R(18, 70), a = R(.15, .5), lw = R(.8, 2.2); for (const ox of [0, -256]) { g.strokeStyle = `rgba(220,238,246,${a})`; g.lineWidth = lw; g.beginPath(); for (let k = 0; k <= 10; k++) { const X = x0 + ox + L * k / 10, Y = y + Math.sin(k * .8 + i) * 1.4; k ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); } }
      return tex(c, 1, 1); })();

    // 舗装（もとの 茶色の 小道の 上に かさねる）
    SETT_T = settT; ground(SE.path, GY, settT, 7); ground(SE.plazaW, GY, cubeT, 7); ground(SE.plazaE, GY + .004, PLAZA_T, 7); ground(SE.cross, GY + .012, herT, 8);
    // 立方体もようの 広場の ふち（黒い 御影石）
    for (const p of SE.plazaW) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05 || Math.max(a[0], b[0]) < -59.3) continue; C(UNIT_BOX, mat((a[0] + b[0]) / 2, GY - .05, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), L + .06, .07, .3), '#5f5d59'); }

    // せせらぎ：中心線に そって 水面・両がわの 縁石・飛び石
    const st = SE.stream, n = st.length, tg = [], sAt = [0];
    for (let i = 0; i < n; i++) { const a = st[Math.max(0, i - 1)], b = st[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); tg.push([(b[0] - a[0]) / L, (b[1] - a[1]) / L]); if (i) sAt.push(sAt[i - 1] + Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1])); }
    const P = (i, o) => [st[i][0] - tg[i][1] * o, st[i][1] + tg[i][0] * o]; // o > 0 は 南がわ（東へ すすむ とき）
    { const pos = [], uv = [], idx = [];
      for (let i = 0; i < n; i++) { for (const o of [-WW / 2 - .02, WW / 2 + .02]) { const q = P(i, o); pos.push(q[0], .13, q[1]); uv.push(sAt[i] / 2.6, o < 0 ? 0 : 1); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const wm = new THREE.Mesh(g, lam({ map: waterT, emissive: '#1e3d4b', emissiveIntensity: .55, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 })); wm.receiveShadow = true; scene.add(wm);
      animated.push(t => { waterT.offset.x = t * .32; }); }
    const inX = (x, z) => cross && pip(x, z, cross);
    const strip = (pts, i0, i1, o0, o1, y0, y1, col) => { // 中心線の i0..i1 に そった 角材（上面と 両がわ）
      for (let i = i0; i < i1; i++) { const a0 = P(i, o0), a1 = P(i, o1), b0 = P(i + 1, o0), b1 = P(i + 1, o1), nx = -tg[i][1], nz = tg[i][0], c = lin(typeof col === 'function' ? col(i) : col);
        deco.tri([a0[0], y1, a0[1]], [b0[0], y1, b0[1]], [b1[0], y1, b1[1]], [0, 1, 0], 0, 0, 0, c); deco.tri([a0[0], y1, a0[1]], [b1[0], y1, b1[1]], [a1[0], y1, a1[1]], [0, 1, 0], 0, 0, 0, c);
        for (const [A, B, s] of [[a0, b0, -1], [a1, b1, 1]]) { const N = [nx * s, 0, nz * s]; deco.tri([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], N, 0, 0, 0, c); deco.tri([A[0], y0, A[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], N, 0, 0, 0, c); } } };
    // 縁石（レンガの 道の 下は 暗きょ）
    let run = -1;
    for (let i = 0; i <= n - 1; i++) { const inside = i < n - 1 && inX((st[i][0] + st[i + 1][0]) / 2, (st[i][1] + st[i + 1][1]) / 2);
      if (!inside && run < 0 && i < n - 1) run = i;
      if ((inside || i === n - 1) && run >= 0) { for (const s of [-1, 1]) strip(st, run, i, s * WW / 2, s * SW / 2, 0, .24, '#a3a19b'); run = -1; } }
    // 暗きょの 口（レンガの 道の ふち）と 西の はしの とめ
    for (let i = 1; i < n; i++) if (inX(st[i][0], st[i][1]) !== inX(st[i - 1][0], st[i - 1][1])) { const j = inX(st[i][0], st[i][1]) ? i - 1 : i; C(UNIT_BOX, mat(st[j][0], 0, st[j][1], -Math.atan2(tg[j][1], tg[j][0]), .3, .21, SW), '#96948e'); }
    C(UNIT_BOX, mat(st[0][0], 0, st[0][1], -Math.atan2(tg[0][1], tg[0][0]), .3, .24, SW), '#a3a19b');
    // 飛び石（平たい 灰色の 御影石）
    for (let s = 1.6; s < sAt[n - 1] - 2.2; s += R(2.2, 3.4)) { let i = 0; while (i < n - 1 && sAt[i] < s) i++; if (inX(st[i][0], st[i][1]) || inX(st[Math.max(0, i - 3)][0], st[Math.max(0, i - 3)][1]) || inX(st[Math.min(n - 1, i + 3)][0], st[Math.min(n - 1, i + 3)][1])) continue;
      const k = rand() < .45 ? 2 : 1; for (let j = 0; j < k; j++) { const o = k === 2 ? (j ? .32 : -.32) + R(-.08, .08) : R(-.3, .3), q = P(i, o), v = R(138, 168) | 0; C(CYL(.3, .34, .11, 7), mat(q[0] + tg[i][0] * R(-.2, .2), .1, q[1] + tg[i][1] * R(-.2, .2), R(0, TAU), R(1.05, 1.45), 1, R(.8, 1.05)), `rgb(${v},${v - 1},${v - 5})`); } }
    // モニュメントの 池から おちる 小さな 段（東の はし）
    { const i = n - 1, a = -Math.atan2(tg[i][1], tg[i][0]); for (let k = 0; k < 3; k++) { const d = .25 + k * .38, x = st[i][0] - tg[i][0] * (1.2 - d), z = st[i][1] - tg[i][1] * (1.2 - d), y = .15 + k * .12;
      C(UNIT_BOX, mat(x, 0, z, a, .4, y, WW + .05), '#5a5c5f'); C(UNIT_BOX, mat(x, y, z, a, .4, .02, WW - .1), '#8fb9c9'); C(UNIT_BOX, mat(x - tg[i][0] * .2, y - .1, z - tg[i][1] * .2, a, .02, .11, WW - .1), '#d6eaf1'); } }
    SE.water.forEach(p => { TOP.add(p, { k: 'top' }); BLOCK.add(p, { k: 'deco' }); });

    // まるい ベンチ広場：同心円の 石だたみ、まん中に 木の まるい 台、南がわに 2だんの 弧の ベンチ
    const rg = SE.ring, cx = rg.x, cz = rg.z;
    { const m = new THREE.Mesh(new THREE.CircleGeometry(rg.r, 72).rotateX(-Math.PI / 2), lam({ map: ringT, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 })); m.position.set(cx, GY + .006, cz); m.receiveShadow = true; scene.add(m); }
    for (let k = 0; k < 64; k++) { const a = k / 64 * TAU, b = (k + 1) / 64 * TAU, am = (a + b) / 2; if (Math.sin(am) < -.78) continue; C(UNIT_BOX, mat(cx + Math.cos(am) * (rg.r + .08), 0, cz + Math.sin(am) * (rg.r + .08), -am, .2, .2, rg.r * TAU / 64 + .04), '#9a9893'); }
    C(CYL(1.6, 1.64, .38, 40), mat(cx, 0, cz), '#aeaca6'); C(CYL(1.76, 1.76, .1, 40), mat(cx, .37, cz), '#6f5545');
    { const [c, g] = mk(256, 256); g.fillStyle = '#4a382d'; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 16; k++) { const v = R(0, 1); g.fillStyle = `rgb(${130 + v * 22 | 0},${102 + v * 16 | 0},${82 + v * 12 | 0})`; g.fillRect(k * 16 + 1, 0, 14, 256); for (let j = 0; j < 30; j++) { g.fillStyle = `rgba(70,50,40,${R(.05, .16)})`; g.fillRect(k * 16 + 1 + R(0, 12), R(0, 256), R(.6, 1.4), R(14, 60)); } }
      const top = new THREE.Mesh(new THREE.CircleGeometry(1.75, 48).rotateX(-Math.PI / 2), lam({ map: tex(c, 1, 1, false) })); top.position.set(cx, .472, cz); top.receiveShadow = true; scene.add(top); }
    addCircle(cx, cz, 1.75); BLOCK.add(disc(cx, cz, rg.r + .3, 24), { k: 'deco' });
    const arcB = (r, h, a0, a1) => { const N = Math.ceil((a1 - a0) * r / .35), pts = Array.from({ length: N + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / N; return [a, cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
      for (let k = 0; k < N; k++) { const [aa, x0, z0] = pts[k], [ab, x1, z1] = pts[k + 1]; for (let j = 0; j < 3; j++) { const o0 = -.24 + j * .16, o1 = o0 + .145, c = lin(['#8a6c58', '#7d604d', '#957560'][j]), Q = (a, o) => [cx + Math.cos(a) * (r + o), cz + Math.sin(a) * (r + o)];
        const A0 = Q(aa, o0), A1 = Q(aa, o1), B0 = Q(ab, o0), B1 = Q(ab, o1); deco.tri([A0[0], h, A0[1]], [B0[0], h, B0[1]], [B1[0], h, B1[1]], [0, 1, 0], 0, 0, 0, c); deco.tri([A0[0], h, A0[1]], [B1[0], h, B1[1]], [A1[0], h, A1[1]], [0, 1, 0], 0, 0, 0, c);
        for (const [A, B, o] of [[A0, B0, -1], [A1, B1, 1]]) { const am = (aa + ab) / 2, N2 = [Math.cos(am) * o, 0, Math.sin(am) * o]; deco.tri([A[0], h - .07, A[1]], [B[0], h - .07, B[1]], [B[0], h, B[1]], N2, 0, 0, 0, c); deco.tri([A[0], h - .07, A[1]], [B[0], h, B[1]], [A[0], h, A[1]], N2, 0, 0, 0, c); } } }
      const nl = Math.max(2, Math.round((a1 - a0) * r / 1.7)); for (let k = 0; k <= nl; k++) { const a = a0 + (a1 - a0) * (k === 0 ? .02 : k === nl ? .98 : k / nl); C(UNIT_BOX, mat(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r, -a, .42, h - .07, .34), '#b4b2ac'); }
      for (let k = 0; k < 12; k++) { const a = a0 + (a1 - a0) * k / 12, b = a0 + (a1 - a0) * (k + 1) / 12; addSeg(cx + Math.cos(a) * r, cz + Math.sin(a) * r, cx + Math.cos(b) * r, cz + Math.sin(b) * r, .28); } };
    arcB(3.45, .44, .2, Math.PI - .2); arcB(4.18, .78, .14, Math.PI - .14);

    // 赤茶色の 公園ベンチ（レンガの 道の 東の ふち）
    const parkBench = (x, z, ry) => { const M = (u, y, v, sx, sy, sz, rx = 0) => mat(x + u * Math.cos(ry) + v * Math.sin(ry), y, z - u * Math.sin(ry) + v * Math.cos(ry), ry, sx, sy, sz, rx);
      for (let j = 0; j < 3; j++) C(UNIT_BOX, M(0, .42, -.12 + j * .14, 1.7, .045, .12), '#a2513a');
      for (let j = 0; j < 3; j++) C(UNIT_BOX, M(0, .56 + j * .13, -.3, 1.7, .1, .035), '#a2513a');
      for (const u of [-.72, .72]) { C(UNIT_BOX, M(u, 0, .05, .05, .42, .05), '#35373a'); C(UNIT_BOX, M(u, 0, -.3, .05, .92, .05), '#35373a'); C(UNIT_BOX, M(u, .6, -.02, .05, .04, .5), '#35373a'); }
      addBoxCol(x, z, 1.75, .62, -ry); BLOCK.add([[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], { k: 'deco' }); };
    if (cross) { const a = Math.atan2(9.2 - 7.4, 64.2 - 55.8); parkBench(7.05, 57.7, -Math.PI / 2 + a); parkBench(7.6, 60.4, -Math.PI / 2 + a); }

    // 小道の 北がわ：細い 街灯と 並木。西がわの 一部は 低い 石垣で 芝生が 一段 高い
    const wl = SE.wall, wN = wl.length;
    if (wN > 2) { const tw = wl.map((p, i) => { const a = wl[Math.max(0, i - 1)], b = wl[Math.min(wN - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; });
      const O = (i, o) => [wl[i][0] + tw[i][1] * o, wl[i][1] - tw[i][0] * o]; // o > 0 は 北（図書館がわ）
      const sh = ['#7f7b74', '#8b867e', '#74716b', '#959087', '#6d6a64'];
      for (let i = 0; i < wN - 1; i++) { const e0 = Math.min(1, i / 3, (wN - 1 - i) / 3), e1 = Math.min(1, (i + 1) / 3, (wN - 2 - i) / 3), h0 = .12 + .43 * e0, h1 = .12 + .43 * e1, c = lin(sh[(i * 7 + (i >> 2)) % 5]), ct = lin('#9a968e');
        const a0 = O(i, 0), a1 = O(i, .45), b0 = O(i + 1, 0), b1 = O(i + 1, .45), N = [-tw[i][1], 0, tw[i][0]];
        deco.tri([a0[0], 0, a0[1]], [b0[0], 0, b0[1]], [b0[0], h1, b0[1]], N, 0, 0, 0, c); deco.tri([a0[0], 0, a0[1]], [b0[0], h1, b0[1]], [a0[0], h0, a0[1]], N, 0, 0, 0, c);
        deco.tri([a0[0], h0, a0[1]], [b0[0], h1, b0[1]], [b1[0], h1, b1[1]], [0, 1, 0], 0, 0, 0, ct); deco.tri([a0[0], h0, a0[1]], [b1[0], h1, b1[1]], [a1[0], h0, a1[1]], [0, 1, 0], 0, 0, 0, ct); }
      // 石垣の うしろの 一段 高い 芝生（ゆるい 坂で もとの 高さへ）
      const gG = new Geo(false, true), gy = (i, o) => { const e = Math.min(1, i / 3, (wN - 1 - i) / 3), h = .12 + .43 * e; return o <= 1.5 ? h : h + (.11 - h) * Math.min(1, (o - 1.5) / 1.4); };
      for (let i = 0; i < wN - 1; i++) for (const [o0, o1] of [[.45, 1.5], [1.5, 2.9]]) { const A = O(i, o0), B = O(i + 1, o0), Cc = O(i + 1, o1), D = O(i, o1), ya = gy(i, o0), yb = gy(i + 1, o0), yc = gy(i + 1, o1), yd = gy(i, o1), U = q => [q[0], -q[1]];
        gG.tri([A[0], ya, A[1]], [B[0], yb, B[1]], [Cc[0], yc, Cc[1]], [0, 1, 0], U(A), U(B), U(Cc)); gG.tri([A[0], ya, A[1]], [Cc[0], yc, Cc[1]], [D[0], yd, D[1]], [0, 1, 0], U(A), U(Cc), U(D)); }
      const gm = new THREE.Mesh(gG.build(), lam({ map: TX.grass, side: THREE.DoubleSide })); gm.geometry.computeVertexNormals(); gm.receiveShadow = true; scene.add(gm);
      const outline = [...wl.map((p, i) => O(i, -.02)), ...wl.map((p, i) => O(i, 2.9)).reverse()]; addPolySegs(outline); BLOCK.add(outline, { k: 'deco' }); }
    const lampAt = (x, z) => { C(CYL(.055, .075, 4.3, 8), mat(x, 0, z), '#666a6e'); C(CYL(.17, .13, .42, 10), mat(x, 4.25, z), '#e4e3de'); C(CYL(.2, .2, .06, 10), mat(x, 4.67, z), '#55585c'); addCircle(x, z, .14); BLOCK.add(disc(x, z, .4, 6), { k: 'deco' }); };
    for (const line of [SE.pathW, SE.pathE]) { let acc = 4; for (let i = 1; i < line.length - 1; i++) { const a = line[i - 1], b = line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; acc += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      const x = line[i][0], z = line[i][1]; if (x > -38.5 && x < -20.5) continue; if (x < -43 || x > 31 || (x > -3 && x < 10)) continue;
      if (acc > 13) { acc = 0; lampAt(x + nx * (SE.pw / 2 + .35), z + nz * (SE.pw / 2 + .35)); }
      if (acc > 5.5 && acc < 6.2) { const X = x + nx * (SE.pw / 2 + 2.3), Z = z + nz * (SE.pw / 2 + 2.3); if (lawn(X, Z) && !BLOCK.near(X, Z, 1.2) && !nearTrees(X, Z).some(t => Math.hypot(t.x - X, t.z - Z) < 5)) addTree({ x: X, z: Z, r: R(2.3, 2.8), sp: rand() < .6 ? 'maple' : 'kusu' }); } } }
  }

  // ---- 正門（写真より）：御影石の 門柱（「愛媛大學」の 銘板）、歩道の 御影石タイル、石づみの 植え込み、
  //      こげ茶の 2階建ての 守衛室（外階段・横ルーバー・「愛媛大学」の 看板）、御影石の 車止め、白・灰・黒の レンガの 広場
  const MG = (CAMPUS.gatesB || []).find(g => g.n === '正門');
  if (MG && CAMPUS.gate && MG.inx !== undefined) {
    const ex = MG.ex, ez = MG.ez, ix = MG.inx, iz = MG.inz, bx = MG.bx, bz = MG.bz;
    const W = (u, v) => [bx + ix * u + ex * v, bz + iz * u + ez * v]; // u：門から 中へ、v：道ぞいに 北へ
    const RY = Math.atan2(-iz, ix), A = -RY;
    const GB = (u0, u1, v0, v1, y0, y1, col, G = deco) => { const q = W((u0 + u1) / 2, (v0 + v1) / 2); G.add(UNIT_BOX, mat(q[0], y0, q[1], RY, Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0)), typeof col === 'string' ? lin(col) : col); };
    const P3 = (u, y, v) => { const q = W(u, v); return [q[0], y, q[1]]; };
    const quad = (a, b, c, d, col) => { const k = lin(col), n = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c), new THREE.Vector3(...a))).normalize().toArray(); deco.tri(a, b, c, n, 0, 0, 0, k); deco.tri(a, c, d, n, 0, 0, 0, k); };
    const poly = pts => pts.map(([u, v]) => W(u, v));
    const ground = (polys, y, map, order) => { const m = new THREE.Mesh(flat(polys, y), groundMat(map, order)); m.receiveShadow = true; scene.add(m); };
    // 歩道：30cm 角の 明るい 御影石タイル
    const tileT = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#8e8c87'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = R(196, 214) | 0; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); }
      speckle(g, 256, 256, 5200, () => rand() < .55 ? `rgba(60,60,60,${R(.15, .35)})` : `rgba(255,255,255,${R(.2, .4)})`); return tex(c, 1 / 3, 1 / 3); })();
    ground(CAMPUS.gate.walk, .15, tileT, 8); CAMPUS.gate.walk.forEach(p => TOP.add(p, { k: 'top' }));
    // 門の 中の 広場：白・灰・こげ灰の 細長い レンガを ランダムに（ななめの すじが うっすら）
    ground(CAMPUS.gate.plaza, .145, PLAZA_T, 7); CAMPUS.gate.plaza.forEach(p => TOP.add(p, { k: 'top' }));
    GB(0, .28, -24, 24, 0, .2, '#bdbab3'); // 車道との さかいの 縁石
    // 点字ブロック（歩道ぞい と 門から 中へ）
    GB(1.0, 1.32, -24, 24, .15, .168, '#d9b03a'); GB(1.0, 24, -3.36, -3.04, .15, .168, '#d9b03a');
    // 門柱：御影石の ブロック づみ（よこ 2 × たて 4）
    const pilT = (() => { const [c, g] = mk(256, 512); g.fillStyle = '#b9b8b3'; g.fillRect(0, 0, 256, 512); speckle(g, 256, 512, 9000, () => rand() < .5 ? `rgba(40,40,40,${R(.2, .45)})` : `rgba(255,255,255,${R(.2, .45)})`); blobs(g, 256, 512, 10, [30, 90], () => 'rgba(90,90,85,.08)');
      g.fillStyle = 'rgba(95,94,90,.9)'; for (const y of [128, 256, 384]) g.fillRect(0, y - 2, 256, 4); g.fillRect(126, 0, 4, 512); g.fillRect(0, 0, 256, 3); return tex(c, 1, 1, false); })();
    const pm = lam({ map: pilT });
    for (const s of [-1, 1]) { const q = W(5.3, s * 5.05), m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.9, 1.7), pm); m.position.set(q[0], 1.45, q[1]); m.rotation.y = RY; m.castShadow = m.receiveShadow = true; scene.add(m); addBoxCol(q[0], q[1], 1.65, 1.75, A); BLOCK.add(poly([[4.4, s * 4.1], [6.2, s * 4.1], [6.2, s * 6], [4.4, s * 6]]), { k: 'deco' }); }
    { const t = signTex(128, 320, (g, w, h) => { g.fillStyle = '#f3f2ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d2d0ca'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#1d1c1b'; g.font = '900 64px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho","IPAexMincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...'愛媛大學'].forEach((ch, i) => g.fillText(ch, w / 2, 44 + i * 77)); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.48, 1.2), lam({ map: t })); const q = W(4.49, -5.05); m.position.set(q[0], 1.75, q[1]); m.rotation.y = Math.atan2(-ix, -iz); scene.add(m); }
    // 石づみの 植え込み（歩道の うしろ）：あらい 御影石の 低い かべ、つつじの 生け垣
    const hedgeG = new Geo(true, false);
    const planter = (v0, v1) => { const lo = Math.min(v0, v1), hi = Math.max(v0, v1);
      for (const [y0, y1] of [[0, .3], [.3, .6]]) { let v = lo + (y0 ? R(0, .4) : 0); while (v < hi - .05) { const L = Math.min(hi - v, R(.45, 1.1)), k = R(150, 178) | 0; GB(4.5, 4.86, v + .02, v + L - .02, y0 + .015, y1 - .015, `rgb(${k},${k - 1},${k - 5})`); v += L; } }
      GB(4.52, 4.84, lo, hi, 0, .59, '#7d7b76'); // 目地
      for (const vv of [lo, hi]) GB(4.5, 6.45, vv - .18, vv + .18, 0, .6, '#a9a7a1');
      GB(4.86, 6.4, lo + .18, hi - .18, 0, .55, '#4f4234');
      for (let v = lo + .25; v < hi - .3; v += .9) { const sh = R(.8, 1); const q = W(5.62, v + .45); hedgeG.add(UNIT_BOX, mat(q[0], .5, q[1], RY, 1.45, R(.55, .8), 1.0), [.2 * sh, .38 * sh, .13 * sh]); }
      addPolySegs(poly([[4.45, lo - .2], [6.45, lo - .2], [6.45, hi + .2], [4.45, hi + .2]])); BLOCK.add(poly([[4.4, lo - .3], [6.6, lo - .3], [6.6, hi + .3], [4.4, hi + .3]]), { k: 'deco' }); };
    planter(6.0, 17.5); planter(-6.0, -15.5);
    { const hm = new THREE.Mesh(hedgeG.build(), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD })); hm.castShadow = hm.receiveShadow = true; scene.add(hm); }
    // 北がわ：よこ じまの 黒い 石の かべ と こげ茶の フェンス、放送大学の 看板、「お願い」、駐車禁止の コーン
    for (let y = 0, k = 0; y < 1.7; y += .13, k++) GB(6.45, 6.85, 6.0, 10.6, y, Math.min(1.7, y + .13), k % 2 ? '#4c4a47' : '#6d6a66');
    for (let v = 10.6; v <= 17.5; v += .14) GB(6.6, 6.66, v, v + .035, 0, 1.3, '#57443b');
    for (const y of [.12, 1.22]) GB(6.57, 6.69, 10.6, 17.5, y, y + .06, '#57443b');
    for (let v = 10.6; v <= 17.6; v += 2.3) GB(6.55, 6.71, v, v + .08, 0, 1.36, '#4a3a33');
    { const t = signTex(256, 384, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#9fa3a6'); gr.addColorStop(.5, '#e3e5e6'); gr.addColorStop(1, '#a7abae'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#3d7fbf'; g.lineWidth = 5; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(60 + k * 8, 120 - k * 4); g.quadraticCurveTo(128, 40 + k * 6, 200, 50 - k * 2); g.stroke(); }
        g.fillStyle = '#26364a'; g.textAlign = 'center'; g.font = '700 50px "M PLUS Rounded 1c",sans-serif'; g.fillText('放送大学', w / 2, 200); g.font = '700 24px "M PLUS Rounded 1c",sans-serif'; g.fillText('愛媛学習センター', w / 2, 240); g.fillStyle = '#3d7fbf'; g.fillRect(40, 300, 176, 4); });
      const q = W(5.55, 9.4); GB(5.4, 5.7, 8.95, 9.85, .55, 1.95, '#a6aaad'); const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.35), lam({ map: t })); const f = W(5.39, 9.4); m.position.set(f[0], 1.27, f[1]); m.rotation.y = Math.atan2(-ix, -iz); scene.add(m); }
    { const t = signTex(256, 200, (g, w, h) => { g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.textAlign = 'center'; g.font = '700 34px "M PLUS Rounded 1c",sans-serif'; g.fillText('お 願 い', w / 2, 44); g.font = '500 15px "M PLUS Rounded 1c",sans-serif'; ['正門前につき、またバイク等の', '進入口となっておりますので、', '事故防止の為車両の駐・停車は、', 'ご遠慮願います。'].forEach((l, i) => g.fillText(l, w / 2, 86 + i * 26)); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.95, .74), lam({ map: t, side: THREE.DoubleSide })); const f = W(6.56, 12.2); m.position.set(f[0], .95, f[1]); m.rotation.y = Math.atan2(-ix, -iz); scene.add(m); }
    for (const v of [7.8, 11.6]) { const q = W(4.05, v); C(CYL(.2, .2, .05, 10), mat(q[0], 0, q[1]), '#222'); C(CYL(.03, .16, .72, 12), mat(q[0], .05, q[1]), '#3cc27c'); addCircle(q[0], q[1], .22); }
    for (let k = 0; k < 6; k++) GB(4.03, 4.09, 7.8 + k * .633, 7.8 + (k + 1) * .633, .66, .72, k % 2 ? '#f4f2ee' : '#d8423a');
    { const q = W(9.6, 12.6); if (free(q[0], q[1], 1.2)) addTree({ x: q[0], z: q[1], r: 2.7, sp: 'sakura' }); }
    // 南がわの 植え込みの 緑の 掲示板
    { const t = signTex(256, 128, (g, w, h) => { g.fillStyle = '#2f7a55'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8efe9'; g.fillRect(8, 8, w - 16, h - 16); const cols = ['#f6f2df', '#e9eef8', '#f6d9cf', '#fff', '#dfe9f3']; for (let k = 0; k < 6; k++) { g.fillStyle = cols[k % 5]; g.fillRect(14 + k * 40, 16 + (k % 2) * 6, 34, 46); g.fillStyle = '#7a8a9a'; g.fillRect(18 + k * 40, 24 + (k % 2) * 6, 26, 3); } g.fillStyle = '#c7483e'; g.fillRect(180, 70, 60, 46); });
      for (const v of [-9.6, -11.6]) GB(5.5, 5.6, v - .05, v + .05, .55, 1.9, '#2a5c43'); GB(5.48, 5.62, -11.75, -9.45, .95, 1.95, '#2f7a55');
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .94), lam({ map: t })); const f = W(5.47, -10.6); m.position.set(f[0], 1.45, f[1]); m.rotation.y = Math.atan2(-ix, -iz); scene.add(m); }
    // たたんだ 引き戸の 門扉（あかがね色）
    for (let v = -6.0; v >= -8.6; v -= .16) GB(6.62, 6.68, v - .035, v, .08, 1.45, '#8c5d4f');
    for (const y of [.05, .72, 1.42]) GB(6.58, 6.72, -8.65, -5.95, y, y + .07, '#7d5145'); GB(6.5, 6.8, -8.7, -8.5, 0, 1.55, '#6f473d');
    addPolySegs(poly([[6.5, -5.9], [6.8, -5.9], [6.8, -8.7], [6.5, -8.7]]));

    // 守衛室：こげ茶の 2階建て。上に 黒い 横ルーバーの おび と「愛媛大学」、北の 面に 2階の 横長窓と 1階の 受付、西の 面に 外階段
    const WALL = '#7a6d6f', LOU = '#454142', GLS = '#5b6f7c', FR = '#c9cccf', u0 = 7.3, u1 = 12.5, vN = -8.9, vS = -16.2;
    GB(u0, u1, vS, vN, 0, 6.0, WALL);
    GB(u0 - .15, u1 + .15, vS - .15, vN + .15, 6.0, 7.3, '#2e2b2c'); GB(u0 - .25, u1 + .25, vS - .25, vN + .25, 7.3, 7.38, '#3a3637');
    for (let y = 6.04; y < 7.28; y += .2) { GB(u0 - .3, u1 + .3, vN + .15, vN + .3, y, y + .11, LOU); GB(u0 - .3, u1 + .3, vS - .3, vS - .15, y, y + .11, LOU); GB(u0 - .3, u0 - .15, vS - .3, vN + .3, y, y + .11, LOU); GB(u1 + .15, u1 + .3, vS - .3, vN + .3, y, y + .11, LOU); }
    // 2階の 横長窓（北）と 西の 小窓
    GB(7.75, 12.05, vN, vN + .04, 3.55, 5.35, GLS); for (let u = 7.75; u <= 12.1; u += .72) GB(u - .03, u + .03, vN, vN + .09, 3.55, 5.35, FR); GB(7.75, 12.05, vN, vN + .09, 3.5, 3.58, FR); GB(7.75, 12.05, vN, vN + .09, 5.32, 5.4, FR);
    GB(7.6, 12.2, vN, vN + .3, 3.32, 3.46, '#5e5254');
    GB(u1, u1 + .05, -14.6, -13.9, 4.5, 5.3, '#8d8f90'); for (let y = 4.58; y < 5.25; y += .12) GB(u1, u1 + .08, -14.6, -13.9, y, y + .04, '#b4b5b4');
    GB(7.5, 8.95, vN, vN + .04, 1.25, 2.35, GLS); GB(7.45, 9.0, vN, vN + .12, 1.18, 1.25, '#d5d4d0');
    // 1階の 受付（北の 面の 西よりに 張り出し）と 厚い ひさし、ライト
    GB(9.3, u1, vN, -7.8, 0, 2.65, WALL);
    GB(9.6, 12.1, -7.8, -7.76, .95, 2.3, GLS); for (let u = 9.6; u <= 12.15; u += .62) GB(u - .03, u + .03, -7.8, -7.72, .95, 2.3, FR); GB(9.55, 12.15, -7.8, -7.55, .88, .95, '#d5d4d0');
    GB(u1, u1 + .04, -8.9, -8.05, .95, 2.3, GLS);
    GB(9.15, u1 + .05, vN, -7.45, 2.65, 3.3, '#62555a');
    for (const u of [9.75, 11.6]) { GB(u - .1, u + .1, -7.55, -7.35, 3.3, 3.48, '#2d2b2c'); GB(u - .07, u + .07, -7.37, -7.33, 3.33, 3.45, '#fff8e2'); }
    // 外階段（西の かべぞい、北西の かどから 南へ のぼる）・おどり場・ななめの 屋根
    const s0 = -9.25, s1 = -14.6, nS = 14, rise = 3.0 / nS, run = (s0 - s1) / nS;
    for (let k = 0; k < nS; k++) { const y = (k + 1) * rise; GB(u1 + .05, u1 + 1.0, s0 - (k + 1) * run, s0 - k * run + .02, y - .07, y, '#7a6d6f'); }
    GB(u1, u1 + 1.15, vS, s1, 2.85, 3.0, WALL); GB(u1 + .9, u1 + 1.15, vS, vS + .25, 0, 2.85, WALL);
    { const ua = u1 + 1.0, ub = u1 + 1.15, a0 = P3(ua, -.05, s0 + .1), a1 = P3(ua, 2.75, s1), a2 = P3(ua, 4.0, s1), a3 = P3(ua, 1.05, s0 + .1); quad(a0, a1, a2, a3, WALL);
      const b0 = P3(ub, -.05, s0 + .1), b1 = P3(ub, 2.75, s1), b2 = P3(ub, 4.0, s1), b3 = P3(ub, 1.05, s0 + .1); quad(b0, b1, b2, b3, WALL); quad(a3, a2, b2, b3, '#62565a'); quad(a0, a3, b3, b0, WALL); }
    GB(u1 + 1.0, u1 + 1.15, vS, s1, 3.0, 4.0, WALL); GB(u1, u1 + 1.15, vS - .15, vS, 3.0, 4.0, WALL);
    GB(u1, u1 + .05, -16.0, -15.05, 3.0, 5.1, '#dcd9d3'); GB(u1, u1 + .05, -16.0, -15.05, 0, 2.15, '#e6e4df');
    { const th = .14, ua = u1 - .05, ub = u1 + 1.45, y0 = 3.2, y1 = 6.05, va = -8.95, vb = vS - .1; const t0 = P3(ua, y0, va), t1 = P3(ua, y1, vb), t2 = P3(ub, y1, vb), t3 = P3(ub, y0, va); quad(t0, t1, t2, t3, '#4a4446');
      quad(P3(ua, y0 - th, va), P3(ua, y1 - th, vb), P3(ub, y1 - th, vb), P3(ub, y0 - th, va), '#3a3537'); quad(P3(ub, y0, va), P3(ub, y1, vb), P3(ub, y1 - th, vb), P3(ub, y0 - th, va), '#3f3a3c'); }
    // 室外機
    for (const u of [7.5, 8.4]) { GB(u, u + .82, vN, vN + .42, 0, .64, '#e9e7e2'); GB(u + .12, u + .62, vN + .42, vN + .44, .1, .54, '#8a8c8d'); }
    // 「愛媛大学」の 看板（北の ルーバーの 上）
    { const t = signTex(512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#f2b51c'; g.fillStyle = '#f2b51c'; g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.arc(70, 72, 30, Math.PI * .95, Math.PI * 2.55); g.stroke(); g.beginPath(); g.moveTo(42, 70); g.lineTo(98, 66); g.stroke();
        g.beginPath(); g.ellipse(64, 22, 9, 17, -.6, 0, TAU); g.fill(); g.fillStyle = '#fafafa'; g.font = '700 78px "M PLUS Rounded 1c",sans-serif'; g.textBaseline = 'middle'; g.fillText('愛媛大学', 122, 70); });
      const sm = lam({ map: t, transparent: true, alphaTest: .3 });
      { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .85), sm), f = W(9.9, vN + .33); m.position.set(f[0], 6.67, f[1]); m.rotation.y = Math.atan2(ex, ez); scene.add(m); } }
    const foot = poly([[u0, vN], [9.3, vN], [9.3, -7.6], [u1, -7.6], [u1, -9.1], [u1 + 1.2, -9.1], [u1 + 1.2, vS - .2], [u0, vS - .2]]);
    addPolySegs(foot); BLOCK.add(foot, { k: 'deco' }); CAMPUS.gate.guard = foot;
    // 御影石の 車止め：門の 北の 柱の 内がわから 広場へ ゆるく 弧を えがいて、北の 芝生ぞいにも
    const bol = (u, v) => { const q = W(u, v); C(CYL(.24, .25, .78, 14), mat(q[0], 0, q[1]), '#aeaca7'); C(CYL(.2, .2, .03, 14), mat(q[0], .66, q[1]), '#86847f'); C(CYL(.215, .24, .08, 14), mat(q[0], .78, q[1]), '#bbb9b4'); addCircle(q[0], q[1], .27); };
    for (let k = 0; k < 9; k++) { const u = 7.4 + k * 2.3; bol(u, 3.6 + .0045 * (u - 7.4) ** 2); }
    for (let k = 1; k <= 4; k++) bol(10.4 + k * .26, 5.8 + k * 2.0);
    // 噴水の 池の まわりは こけの はえた ピンコロ
    if (SETT_T) { const fs = sp('噴水モニュメント'); if (fs) { const sh = new THREE.Shape(); sh.absarc(fs.x, -fs.z, 7.2, 0, TAU, false); const hole = new THREE.Path(); hole.absarc(fs.x, -fs.z, 4.4, 0, TAU, true); sh.holes.push(hole);
      const g = new THREE.ShapeGeometry(sh, 48); g.rotateX(-Math.PI / 2); g.translate(0, .182, 0); const m = new THREE.Mesh(g, groundMat(SETT_T, 9)); m.receiveShadow = true; scene.add(m); } }
  }

  // ---- デジタル情報人材育成機構（総合情報メディアセンター）：白い 4階建て、ガラスの かべ、文字、放送大学の 看板
  const md = byName('デジタル情報人材育成機構');
  if (md) {
    const G = new Geo(), h = md.f * FLOOR + .5;
    const east = edgesOf(md.p, e => e.nx > .9 && e.L > 12).sort((p, q) => p.mx - q.mx);
    if (east.length) { const e = east[0]; skinEdge(G, md.p, e.a, e.b, .12, 0, h - .6, .08, .92); } // おくの 東がわ：ガラス
    const m = new THREE.Mesh(G.build(), seeThrough(lam({ map: curtainTex(), emissive: '#1d3346', emissiveIntensity: .15 }))); m.castShadow = true; scene.add(m);
    const south = edgesOf(md.p, e => e.nz > .9 && e.L > 15)[0];
    if (south) {
      const E = south.a[0] > south.b[0] ? south.a : south.b, W0 = E === south.a ? south.b : south.a, ux = (W0[0] - E[0]) / south.L, uz = (W0[1] - E[1]) / south.L;
      // 右上の 角に「愛媛大学／放送大学」の 2行（写真）
      const lt = signTex(512, 256, (g, w, hh) => { g.fillStyle = '#57534d'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = '700 92px "M PLUS Rounded 1c",sans-serif'; g.fillText('愛媛大学', w - 8, 68); g.fillText('放送大学', w - 8, 188); });
      const lm = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.35), seeThrough(lam({ map: lt, transparent: true, depthWrite: false })));
      lm.position.set(E[0] + ux * 1.65 + south.nx * .07, h - .78, E[1] + uz * 1.65 + south.nz * .07); lm.rotation.y = Math.atan2(south.nx, south.nz); scene.add(lm);
      // 1・2階：茶色の わくの たて長の 窓が ならぶ（南と 西の かべ）
      const [sc2, sg2] = mk(128, 256); sg2.fillStyle = STYLES.media.wall; sg2.fillRect(0, 0, 128, 256); speckle(sg2, 128, 256, 400, () => `rgba(70,60,50,${R(.03, .08)})`);
      for (const y0 of [0, 128]) { sg2.fillStyle = 'rgba(70,65,60,.15)'; sg2.fillRect(0, y0, 128, 1.2); sg2.fillRect(0, y0 + 64, 128, 1); for (const x of [20, 84]) { sg2.fillStyle = '#4f473e'; sg2.fillRect(x - 2, y0 + 32, 31, 68); glassPane(sg2, STYLES.media, x, y0 + 34, x + 27, y0 + 98, rand() < .3); sg2.fillStyle = '#4f473e'; sg2.fillRect(x, y0 + 62, 27, 2); sg2.fillStyle = 'rgba(0,0,0,.16)'; sg2.fillRect(x - 2, y0 + 100, 31, 2.5); } }
      const LG = new Geo(); skinEdge(LG, md.p, south.a, south.b, .05, 0, 2 * FLOOR); for (const w of edgesOf(md.p, e => e.nx < -.9 && e.L > 15)) skinEdge(LG, md.p, w.a, w.b, .05, 0, 2 * FLOOR);
      const lgm = new THREE.Mesh(LG.build(), seeThrough(lam({ map: tex(sc2, 1 / 2.4, 1 / (2 * FLOOR)) }))); lgm.receiveShadow = true; scene.add(lgm);
      const cg = new Geo(); skinEdge(cg, md.p, E, [E[0] + ux * 9, E[1] + uz * 9], .1, .15, FLOOR - .15); // 1階の 角は ガラス
      const cm = new THREE.Mesh(cg.build(), seeThrough(lam({ map: curtainTex() }))); scene.add(cm);
    }
    const dr = DOORS.find(d => d.b === md);
    if (dr) for (const [o, l] of [[4.5, 3.5], [4.5, -3.5], [6, 5], [6, -5], [3, 6]]) { const x = dr.x + dr.nx * o - dr.nz * l, z = dr.z + dr.nz * o + dr.nx * l; if (!free(x, z, .9) || PASS.near(x, z, 1)) continue;
      C(CYL(.06, .07, 3.4, 8), mat(x, 0, z), '#c9ccd0');
      const bt = signTex(512, 112, (g, w, hh) => { g.fillStyle = '#1f5fb4'; g.fillRect(0, 0, w, hh); g.fillStyle = '#ffffff'; g.font = '800 50px "M PLUS Rounded 1c",sans-serif'; g.textBaseline = 'middle'; g.fillText('放送大学', 108, 46); g.font = '700 26px "M PLUS Rounded 1c",sans-serif'; g.fillText('愛媛学習センター 3階', 312, 50); g.strokeStyle = '#ffffff'; g.lineWidth = 7; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(30, 92 - k * 2, 30 + k * 14, -1.3, -.35); g.stroke(); } });
      const ry = Math.atan2(dr.nx, dr.nz) + Math.PI / 2; for (const s of [0, Math.PI]) { const pm = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .5), lam({ map: bt })); pm.position.set(x + Math.sin(ry + s) * .03, 3.05, z + Math.cos(ry + s) * .03); pm.rotation.y = ry + s; scene.add(pm); }
      addCircle(x, z, .2); break; }
  }

  // ---- 愛大ショップ emica：炭色の ひさしと 丸柱、オレンジの「えみか」の 像
  const shop = byName('愛大ショップ'), sd = shop && DOORS.find(d => d.b === shop);
  if (shop && sd) {
    const e = edgesOf(shop.p, e => e.nx * sd.nx + e.nz * sd.nz > .95 && e.L > 12).sort((p, q) => q.L - p.L)[0];
    if (e) {
      const ang = -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]), ux = (e.b[0] - e.a[0]) / e.L, uz = (e.b[1] - e.a[1]) / e.L;
      C(UNIT_BOX, mat(e.mx + e.nx * .9, 3.15, e.mz + e.nz * .9, ang, e.L + .4, 1.05, 1.9), '#4b4c4f');
      for (let s = 2.2; s < e.L - 1; s += 5.2) { const x = e.a[0] + ux * s + e.nx * 1.55, z = e.a[1] + uz * s + e.nz * 1.55; if (Math.hypot(x - sd.x, z - sd.z) < 2.2) continue; C(CYL(.28, .28, 3.15, 14), mat(x, 0, z), '#3f4043'); addCircle(x, z, .32); }
      const t = signTex(512, 96, (g, w, h) => { g.fillStyle = '#4b4c4f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = '700 64px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('e m i c a', 230, h / 2 + 2); g.fillStyle = '#f39a1e'; g.beginPath(); g.arc(440, h / 2, 34, 0, TAU); g.fill(); g.fillStyle = '#4b4c4f'; g.beginPath(); g.arc(430, h / 2 - 6, 4, 0, TAU); g.arc(450, h / 2 - 6, 4, 0, TAU); g.fill(); g.strokeStyle = '#4b4c4f'; g.lineWidth = 4; g.beginPath(); g.arc(440, h / 2 + 2, 14, .3, Math.PI - .3); g.stroke(); g.fillStyle = '#5bb84a'; g.beginPath(); g.ellipse(456, h / 2 - 32, 12, 6, -.5, 0, TAU); g.fill(); });
      const sg = (sd.x - e.a[0]) * ux + (sd.z - e.a[1]) * uz < e.L / 2 ? 1 : -1, sx = sd.x + ux * sg * 7.5 + e.nx * 1.87, sz = sd.z + uz * sg * 7.5 + e.nz * 1.87;
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .86), lam({ map: t })); sm.position.set(sx, 3.67, sz); sm.rotation.y = Math.atan2(e.nx, e.nz); scene.add(sm);
      // えみか（ステンレスの 台の 上の オレンジの まる）
      for (const l of [4.2, -4.2, 6]) { const x = sd.x + sd.nx * 3.4 - sd.nz * l, z = sd.z + sd.nz * 3.4 + sd.nx * l; if (!free(x, z, .7)) continue;
        C(UNIT_BOX, mat(x, 0, z, ang, .62, 1.05, .62), '#b9bdc2'); C(UNIT_BOX, mat(x + sd.nx * .32, .3, z + sd.nz * .32, ang, .34, .42, .02), '#5a4a3a');
        const ft = signTex(256, 128, (g, w, h) => { g.fillStyle = '#f7a21c'; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(64, 40, 4, 64, 64, 70); gr.addColorStop(0, 'rgba(255,240,190,.7)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.fillStyle = '#3b2a1e'; g.beginPath(); g.ellipse(52, 56, 5, 8, 0, 0, TAU); g.ellipse(76, 56, 5, 8, 0, 0, TAU); g.fill(); g.strokeStyle = '#3b2a1e'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(64, 66, 18, .35, Math.PI - .35); g.stroke(); });
        const head = new THREE.Mesh(new THREE.SphereGeometry(.5, 24, 16), new THREE.MeshToonMaterial({ map: ft, gradientMap: GRAD })); head.position.set(x, 1.62, z); head.rotation.y = Math.atan2(sd.nx, sd.nz); head.castShadow = true; scene.add(head);
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; C(new THREE.SphereGeometry(.2, 8, 6), mat(x + Math.cos(a) * .3, 1.12, z + Math.sin(a) * .3, -a, 1.3, .45, .8), '#58b04a'); }
        addCircle(x, z, .45); break; }
    }
  }

  // ---- 南加記念ホール（写真より）：正面（南）は 四角い 列柱の ポーチ。柱は 下が 御影石（たての みぞ）、上が 白。
  //      うすい 平らな のきが ぐるりと はりだし、その 内がわに 白い 妻かべ（ガラリ つき）の 切妻屋根。
  //      入口の 上に 茶色の 帯と「南加記念ホール」。西がわは 一段 高い 通路（手すり）、白い 両開きの 扉と 小さな ひさし
  const nk = byName('南加記念ホール');
  if (nk && nk.gab && nk.gab.V) {
    const { o, sEnd, por, h, V, y0: GY0, y1: GY1 } = nk.gab, Lh = o.L / 2, Wh = o.W / 2, ang = -o.a;
    const sv = obbPt(o, 0, 1)[0] > obbPt(o, 0, 0)[0] ? 1 : -1; // +v ＝ 東
    const F = (u, v) => obbPt(o, sEnd * u, sv * v); // u：中心から 正面（南）へ
    const NB = (u0, u1, v0, v1, y0, y1, col, G = deco) => { const q = F((u0 + u1) / 2, (v0 + v1) / 2); G.add(UNIT_BOX, mat(q[0], y0, q[1], ang, Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0)), typeof col === 'string' ? lin(col) : col); };
    const Q3 = (u, y, v) => { const q = F(u, v); return [q[0], y, q[1]]; };
    const face = (u, v) => { const a = F(u, v), b = F(u + 1, v); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    const faceV = (u, v, s) => { const a = F(u, v), b = F(u, v + s); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    const EY = h, PU = Lh + por, P0 = PU + .4;
    const STUC = '#ebe3d0', GRAN = '#c4bfb7', GRAN2 = '#b2ada5', WHITE = '#f4f3ef', TAN = '#d2b48b', CHAMP = '#c9b994', GLS = '#39434d', JNT = '#a8a39b';
    // 平らな 屋根と のき（ポーチの 屋根も いっしょ）
    NB(-Lh - .9, PU + .35, -Wh - .9, Wh + .9, EY - .08, EY + .5, '#f2f0eb');
    NB(-Lh - .86, PU + .31, -Wh - .86, Wh + .86, EY + .5, EY + .55, '#d8d5ce');
    // 妻かべの ガラリ（下に 2つずつ、まん中に 点検口、てっぺんの 下に 三角）
    { const gu = Lh + .04;
      for (const [a, b] of [[-5.1, -3.65], [-3.5, -2.05], [2.05, 3.5], [3.65, 5.1]]) { NB(gu - .02, gu + .06, a, b, GY0 + .35, GY0 + 1.25, '#a3a19c'); for (let y = GY0 + .42; y < GY0 + 1.2; y += .13) NB(gu + .06, gu + .09, a + .04, b - .04, y, y + .05, '#82807b'); }
      NB(gu - .02, gu + .06, -.42, .42, GY0 + .3, GY0 + 1.55, '#e9e7e2'); NB(gu + .06, gu + .08, -.42, .42, GY0 + .3, GY0 + .36, '#bdbab4');
      const tA = Q3(gu + .07, GY1 - 2.35, -1.25), tB = Q3(gu + .07, GY1 - 2.35, 1.25), tC = Q3(gu + .07, GY1 - .95, 0), tn = F(1, 0), t0 = F(0, 0), N = [tn[0] - t0[0], 0, tn[1] - t0[1]], k = lin('#8f8d88');
      deco.tri(tA, tB, tC, N, 0, 0, 0, k); deco.tri(tA, tC, tB, N, 0, 0, 0, k); }
    // ポーチの 床と 3だんの 階段（あがれない：まわりを かべに）
    NB(Lh - .05, P0, -Wh - .4, Wh + .4, 0, .45, '#d2cec7');
    NB(P0, P0 + .38, -Wh - .4, Wh + .4, 0, .3, '#ccc8c1'); NB(P0 + .38, P0 + .76, -Wh - .4, Wh + .4, 0, .15, '#c7c3bc');
    for (let v = -Wh; v < Wh; v += 1.5) NB(P0 - .01, P0 + .77, v - .01, v + .01, 0, .452, JNT);
    addPolySegs([F(Lh - .1, -Wh - .45), F(P0 + .8, -Wh - .45), F(P0 + .8, Wh + .45), F(Lh - .1, Wh + .45)]);
    BLOCK.add([F(Lh, -Wh - 1.2), F(P0 + 2.6, -Wh - 1.2), F(P0 + 2.6, Wh + 1.2), F(Lh, Wh + 1.2)], { k: 'deco' });
    // 四角い 柱 6本：下 4m は 御影石（台・帯・たての みぞ）、上は 白（目地）
    const pu = PU - .45;
    for (let k = 0; k < 6; k++) { const v = lerp(-Wh + .45, Wh - .45, k / 5);
      NB(pu - .5, pu + .5, v - .5, v + .5, .45, .8, GRAN2); NB(pu - .45, pu + .45, v - .45, v + .45, .8, 3.95, GRAN);
      NB(pu - .49, pu + .49, v - .49, v + .49, 3.95, 4.15, GRAN2); NB(pu - .43, pu + .43, v - .43, v + .43, 4.15, EY - .05, WHITE);
      for (const y of [5.6, 6.85]) NB(pu - .44, pu + .44, v - .44, v + .44, y, y + .025, '#d9d7d1');
      for (const [a, b, c, d] of [[pu + .45, pu + .47, v - .035, v + .035], [pu - .47, pu - .45, v - .035, v + .035], [pu - .035, pu + .035, v + .45, v + .47], [pu - .035, pu + .035, v - .47, v - .45]]) NB(a, b, c, d, .95, 3.85, '#8c8882');
      for (const y of [1.85, 2.9]) NB(pu - .455, pu + .455, v - .455, v + .455, y, y + .02, JNT); }
    // 正面の かべ（柱の おく）：上は しっくい、下は 御影石。窓の テクスチャは かくす
    const FU = Lh;
    NB(FU - .02, FU + .05, -Wh, Wh, .45, EY - .08, STUC);
    NB(FU, FU + .1, -Wh, Wh, .45, 2.05, GRAN); NB(FU + .1, FU + .11, -Wh, Wh, 1.24, 1.26, JNT);
    for (let v = -Wh + 1.2; v < Wh; v += 1.2) NB(FU + .1, FU + .11, v - .01, v + .01, .45, 2.05, JNT);
    const win = (v0, v1, y0, y1, n, du = 0) => { NB(FU + du + .02, FU + du + .1, v0 - .08, v1 + .08, y0 - .08, y1 + .08, CHAMP); NB(FU + du + .1, FU + du + .12, v0, v1, y0, y1, GLS); for (let k = 1; k < n; k++) { const v = lerp(v0, v1, k / n); NB(FU + du + .12, FU + du + .15, v - .04, v + .04, y0, y1, CHAMP); } };
    win(-7.2, -2.9, 4.6, 7.0, 5); win(2.9, 5.3, 4.6, 7.1, 3);
    NB(FU + .05, FU + .1, -7.9, -4.9, 2.2, 3.95, TAN); NB(FU + .05, FU + .1, 2.8, 6.3, 2.2, 3.85, TAN); NB(FU + .1, FU + .11, -7.9, -4.9, 3.05, 3.07, '#bf9f76'); NB(FU + .1, FU + .11, 2.8, 6.3, 3.0, 3.02, '#bf9f76');
    win(-4.7, -2.9, .5, 3.9, 2);
    NB(FU + .1, FU + .15, -8.7, -7.5, .95, 1.6, '#9a9388'); NB(FU + .15, FU + .17, -8.62, -7.58, 1.01, 1.54, '#47433e'); // 銘板
    // 入口の でっぱり：ガラスの 扉、名前の 帯、上へ 茶色の 帯 4本
    for (const [a, b] of [[-2.1, -1.72], [1.72, 2.1]]) { NB(FU, FU + .72, a, b, .45, EY - .08, STUC); NB(FU, FU + .74, a, b, .45, 2.05, GRAN); }
    NB(FU + .3, FU + .34, -1.72, 1.72, .45, 3.25, GLS);
    for (const v of [-1.72, -.86, 0, .86, 1.72]) NB(FU + .34, FU + .4, v - .04, v + .04, .45, 3.25, '#b7b9b8');
    for (const y of [2.55, 3.19]) NB(FU + .34, FU + .4, -1.72, 1.72, y, y + .06, '#b7b9b8');
    NB(FU + .3, FU + .8, -2.15, 2.15, 3.25, 3.92, TAN); NB(FU + .3, FU + .82, -2.17, 2.17, 3.22, 3.26, '#9e9a92');
    for (let k = 0; k < 4; k++) { const y = 4.05 + k * .97; NB(FU + .42, FU + .7, -1.72, 1.72, y, y + .78, k % 2 ? '#d8bb93' : '#cdac82'); NB(FU + .3, FU + .44, -1.72, 1.72, y + .78, y + .97, '#f2efe8'); }
    { const t = signTex(512, 64, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.fillStyle = '#6a4a28'; g.font = '700 46px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho","IPAexMincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('南加記念ホール', w / 2, hh / 2 + 3); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.5, .44), lam({ map: t, transparent: true, alphaTest: .3 })), q = F(FU + .815, 0); m.position.set(q[0], 3.57, q[1]); m.rotation.y = face(FU, 0); scene.add(m); }
    // ぐるりの 御影石の こしかべ（1.6m）
    { const p = nk.p, n = p.length;
      for (let i = 0; i < n; i++) { const a = p[i], c = p[(i + 1) % n], Ln = Math.hypot(c[0] - a[0], c[1] - a[1]); if (Ln < .4) continue;
        let nx = -(c[1] - a[1]) / Ln, nz = (c[0] - a[0]) / Ln; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2; if (pip(mx + nx * .1, mz + nz * .1, p)) { nx = -nx; nz = -nz; }
        const ry = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
        C(UNIT_BOX, mat(mx + nx * .05, 0, mz + nz * .05, ry, Ln + .1, 1.6, .1), GRAN); C(UNIT_BOX, mat(mx + nx * .105, .78, mz + nz * .105, ry, Ln + .1, .02, .01), JNT); } }
    // 西がわ：一段 高い 通路と 手すり、白い 両開きの 扉・らんま・小さな ひさし、たてどい
    const WV = -Wh, dU = [F(1, 0)[0] - F(0, 0)[0], F(1, 0)[1] - F(0, 0)[1]], f0 = F(0, 0);
    const nd = CAMPUS.doors.find(d => d.b === CAMPUS.buildings.indexOf(nk)), ud0 = nd ? (nd.x - f0[0]) * dU[0] + (nd.z - f0[1]) * dU[1] : 0;
    const doorsU = [ud0 - 10.4, ud0, ud0 + 10.4].filter(u => Math.abs(u) < Lh - 2.4);
    const wu0 = -Lh + .6, wu1 = Lh - .3;
    NB(wu0, wu1, WV - 1.8, WV, 0, .75, '#cdc9c2'); NB(wu0, wu1, WV - 1.82, WV - 1.62, .75, .8, '#bdb9b1');
    for (let u = wu0; u < wu1 - .5; u += 1.2) NB(u - .006, u + .006, WV - 1.81, WV - 1.79, 0, .75, JNT);
    const gaps = doorsU.map(u => [u - 1.15, u + 1.15]);
    const railRun = (a, b) => { if (b - a < .3) return; NB(a, b, WV - 1.72, WV - 1.66, 1.62, 1.68, '#c9cccd'); NB(a, b, WV - 1.71, WV - 1.67, 1.15, 1.19, '#c9cccd'); for (let u = a; u <= b + .01; u += Math.max(.6, (b - a) / Math.ceil((b - a) / 1.4))) NB(u - .025, u + .025, WV - 1.72, WV - 1.66, .8, 1.68, '#c9cccd'); };
    { let a = wu0 + .1; for (const [g0, g1] of gaps.sort((x, y) => x[0] - y[0])) { railRun(a, g0); a = g1; } railRun(a, wu1 - .1); }
    for (const ud of doorsU) {
      NB(ud - .95, ud + .95, WV - .07, WV + .01, .8, 3.0, '#ebe9e4'); NB(ud - .01, ud + .01, WV - .085, WV - .07, .8, 3.0, '#bdbab4');
      for (const s of [-1, 1]) NB(ud + s * .14 - .02, ud + s * .14 + .02, WV - .14, WV - .08, 1.3, 2.3, '#5a3a24');
      NB(ud - 1.0, ud + 1.0, WV - .08, WV, 3.05, 3.95, CHAMP); NB(ud - .94, ud + .94, WV - .1, WV - .08, 3.1, 3.9, GLS);
      NB(ud - 1.6, ud + 1.6, WV - 1.35, WV, 4.18, 4.42, '#f4f3ef'); NB(ud - 1.62, ud + 1.62, WV - 1.38, WV - 1.31, 4.36, 4.46, '#3b3632');
      for (let k = 1; k <= 4; k++) NB(ud - 1.1, ud + 1.1, WV - 1.8 - .34 * k, WV - 1.8, 0, .75 - .15 * k, k % 2 ? '#d0ccc5' : '#c9c5be');
      for (const s of [-1, 1]) NB(ud + s * 1.12 - .025, ud + s * 1.12 + .025, WV - 3.15, WV - 1.8, .3, 1.15, '#c9cccd');
      for (const s of [-2.4, 2.4]) { const q = F(ud + s, WV - .13); C(CYL(.065, .065, EY - .25, 8), mat(q[0], .8, q[1]), '#b9bcbd'); for (let y = 2; y < EY - .5; y += 1.8) C(CYL(.085, .085, .06, 8), mat(q[0], y, q[1]), '#a3a6a7'); }
    }
    { const a = F(wu0, WV - 1.9), b = F(wu1, WV - 1.9); addSeg(a[0], a[1], b[0], b[1], .12); }
    for (const ud of doorsU) addPolySegs([F(ud - 1.2, WV - 1.85), F(ud - 1.2, WV - 3.2), F(ud + 1.2, WV - 3.2), F(ud + 1.2, WV - 1.85)]);
    BLOCK.add([F(wu0, WV), F(wu0, WV - 3.4), F(wu1, WV - 3.4), F(wu1, WV)], { k: 'deco' });
    // 南の 前庭（白・灰・黒の レンガ）と 階段の 前の 植えこみ 2つ
    if (CAMPUS.nanka) {
      const gm = new THREE.Mesh(flat(CAMPUS.nanka.fore, .145), groundMat(PLAZA_T, 7)); gm.receiveShadow = true; scene.add(gm); CAMPUS.nanka.fore.forEach(q => TOP.add(q, { k: 'top' }));
      const hg = new Geo(true, false);
      for (const [a, b] of [[-Wh - .3, -4.3], [4.3, Wh + .3]]) { const u0 = P0 + 1.2, u1 = P0 + 2.5;
        NB(u0, u1, a, b, 0, .32, '#b8b4ad'); NB(u0 + .15, u1 - .15, a + .15, b - .15, .32, .36, '#4f4234');
        for (let v = a + .5; v < b - .3; v += .8) { const q = F((u0 + u1) / 2, v + R(-.1, .1)), sh = R(.8, 1); hg.add(UNIT_BOX, mat(q[0], .3, q[1], ang + R(-.1, .1), 1.05, R(.45, .62), .95), [.19 * sh, .34 * sh, .13 * sh]); }
        addPolySegs([F(u0, a), F(u1, a), F(u1, b), F(u0, b)]); }
      const hm = new THREE.Mesh(hg.build(), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD })); hm.castShadow = hm.receiveShadow = true; scene.add(hm);
      // メイプルプロムナード：灰色の レンガ。南加の 西に 四角い 植えますの 木
      const GREYP = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#6f6c68'; g.fillRect(0, 0, 256, 256);
        for (let y = 0, r = 0; y < 256; y += 16, r++) for (let x = (r % 2) * -16; x < 256; x += 32) { const l = R(46, 62), t = R(18, 30); g.fillStyle = `hsl(${t},${R(4, 9)}%,${l}%)`; g.fillRect(x + 1, y + 1, 30, 14); }
        speckle(g, 256, 256, 1400, () => `rgba(40,35,30,${R(.05, .14)})`); return tex(c, 1 / 3.2, 1 / 3.2); })();
      const wm = new THREE.Mesh(flat(CAMPUS.nanka.walk, .14), groundMat(GREYP, 6)); wm.receiveShadow = true; scene.add(wm); CAMPUS.nanka.walk.forEach(q => TOP.add(q, { k: 'top' }));
      for (let u = -Lh + 4.5; u < Lh - 2; u += 8.6) { const q = F(u, WV - 4.3); if (!inCampus(q[0], q[1]) || BLD.near(q[0], q[1], 1)) continue;
        NB(u - .8, u + .8, WV - 5.1, WV - 3.5, 0, .26, '#bcb8b1'); NB(u - .65, u + .65, WV - 4.95, WV - 3.65, .26, .29, '#4e4033');
        addTree({ x: q[0], z: q[1], r: R(2.4, 2.8), sp: 'maple' }); BLOCK.add(disc(q[0], q[1], 1.3, 8), { k: 'deco' }); }
      // 「メイプルプロムナード」の 看板（こい 灰色の まるい 柱）
      { const q = F(PU + 1.4, WV - 2.9), t = signTex(128, 512, (g, w, hh) => { g.fillStyle = '#54585b'; g.beginPath(); g.roundRect(4, 4, w - 8, hh - 8, 56); g.fill(); g.fillStyle = '#d9dcdc'; g.font = '700 46px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = 'メイプルプロムナード'; for (let i = 0; i < s.length; i++) { g.save(); g.translate(w / 2, 60 + i * 41); if (s[i] === 'ー') g.rotate(Math.PI / 2); g.fillText(s[i], 0, 0); g.restore(); } });
        C(UNIT_BOX, mat(q[0], .3, q[1], ang, .1, 2.0, .44), '#4d5154'); C(UNIT_BOX, mat(q[0], 0, q[1], ang, .5, .3, .7), '#9b9790');
        for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.46, 1.98), lam({ map: t, transparent: true, alphaTest: .3 })), r = F(PU + 1.4 + s * .056, WV - 2.9); m.position.set(r[0], 1.3, r[1]); m.rotation.y = face(0, 0) + (s > 0 ? 0 : Math.PI); scene.add(m); }
        for (const s of [-1, 1]) { const r = F(PU + 1.4, WV - 2.9 + s * .34); C(CYL(.045, .045, 3.4, 8), mat(r[0], 0, r[1]), '#24272a'); }
        addCircle(q[0], q[1], .45); }
    }
  }

  // ---- 共通講義棟A（写真より）：4階。グレージュの 柱と はり、屋上に 厚い のき。ローズガーデンがわに 白い 階段の 塔
  const KA = byName('共通講義棟A');
  if (KA && CAMPUS.kogiA) {
    const top = KA.f * FLOOR + .5, eg = new Geo(true);
    walls(eg, CAMPUS.kogiA.eave[0], top - .7, top + .95);
    const em = new THREE.Mesh(eg.build(), lam({ color: '#8c8170', side: THREE.DoubleSide })); em.castShadow = true; scene.add(em);
    for (const [y, col] of [[top + .95, '#9c917f'], [top - .7, '#7a705f']]) { const m = new THREE.Mesh(flat(CAMPUS.kogiA.eave, y), lam({ color: col, side: THREE.DoubleSide })); m.castShadow = true; scene.add(m); }
    // 白い 階段の 塔（南の でっぱり）
    const x0 = 16.45, x1 = 21.3, z0 = -52.5, z1 = -47.75, th = top + 3.2;
    C(UNIT_BOX, mat((x0 + x1) / 2, 0, (z0 + z1) / 2, 0, x1 - x0, th, z1 - z0), '#efefec');
    C(UNIT_BOX, mat((x0 + x1) / 2, th, (z0 + z1) / 2, 0, x1 - x0 + .2, .2, z1 - z0 + .2), '#dcdcd8');
    for (let k = 0; k < KA.f; k++) { const y = 1.9 + k * FLOOR; C(UNIT_BOX, mat(x0 + .8, y, z1 + .01, 0, .7, .9, .04), '#56656f'); C(UNIT_BOX, mat(x0 + .8, y - .05, z1 + .02, 0, .8, .05, .05), '#d6d6d3'); }
    C(UNIT_BOX, mat(x1 - .8, 0, z1 + .02, 0, 1.4, 2.3, .05), '#5d6c76'); C(UNIT_BOX, mat(x1 - .8, 2.3, z1 + .03, 0, 1.6, .1, .06), '#d0d0cc');
    C(UNIT_BOX, mat(x0 + .4, th - .7, z1 + .02, 0, .22, .18, .1), '#3d3f41'); // 監視カメラ
  }

  // ---- ローズガーデン（写真より）：赤い タイルの 広場に 白い ドームの パラソルと 木の 輪っかベンチ。
  //      まわりに バラ・銀葉・黄緑の 植えこみ、灰色の レンガの 小道、黒い 鉄の アーチ、図書館がわに 緑の 掲示板の 屋根
  const RG = CAMPUS.rose;
  if (RG) {
    const gnd = (polys, y, map, order, opt) => { const m = new THREE.Mesh(flat(polys, y), groundMat(map, order, opt)); m.receiveShadow = true; scene.add(m); polys.forEach(q => TOP.add(q, { k: 'top' })); };
    const TILE_T = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#9a6450'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { g.fillStyle = hsla(R(9, 15), R(42, 54), R(46, 55)); g.fillRect(x + 1.5, y + 1.5, 29, 29); }
      speckle(g, 256, 256, 900, () => `rgba(70,35,20,${R(.04, .12)})`); return tex(c, 1 / 2.4, 1 / 2.4); })();
    const GREYB = (() => { const [c, g] = mk(256, 256); g.fillStyle = '#56544f'; g.fillRect(0, 0, 256, 256);
      for (let y = 0, r = 0; y < 256; y += 16, r++) for (let x = (r % 2) * -16; x < 256; x += 32) { g.fillStyle = `hsl(${R(20, 35)},${R(3, 8)}%,${R(36, 47)}%)`; g.fillRect(x + 1, y + 1, 30, 14); }
      speckle(g, 256, 256, 1400, () => `rgba(30,28,25,${R(.06, .16)})`); return tex(c, 1 / 2.6, 1 / 2.6); })();
    gnd(RG.path, .145, GREYB, 7); gnd(RG.plaza, .15, TILE_T, 8);
    for (const q of RG.plaza) { const n = q.length; for (let i = 0; i < n; i++) { const a = q[i], c = q[(i + 1) % n], Ln = Math.hypot(c[0] - a[0], c[1] - a[1]); C(UNIT_BOX, mat((a[0] + c[0]) / 2, 0, (a[1] + c[1]) / 2, Math.atan2(-(c[1] - a[1]), c[0] - a[0]), Ln + .2, .19, .22), '#b9b5ae'); } }
    // 植えこみ：土と まるい しげみ（バラの 花も）
    gnd(RG.beds, .16, null, 9, { color: '#5b4a39' });
    const bg = new Geo(true, false), ico = new THREE.IcosahedronGeometry(1, 1), FLW = ['#e0457a', '#c8283c', '#f07aa0', '#f4f1ec'];
    const LEAF = ['#3c6a33', '#4a7a3a', '#2f5a2c', '#8f9a8c', '#a3ad9e', '#8aa33f'].map(lin);
    for (const q of RG.beds) { const b = bbox(q);
      for (let x = b.x0 + .5; x < b.x1; x += .95) for (let z = b.z0 + .5; z < b.z1; z += .95) { const X = x + R(-.3, .3), Z = z + R(-.3, .3); if (!pip(X, Z, q) || edgeDist(X, Z, q) < .35) continue;
        const r = R(.35, .62), c = pick(LEAF), sh = R(.85, 1.08); bg.add(ico, mat(X, .18 + r * .5, Z, R(0, TAU), r * R(.9, 1.25), r * R(.6, .9), r * R(.9, 1.25)), [c[0] * sh, c[1] * sh, c[2] * sh]);
        if (rand() < .35) { const fc = lin(pick(FLW)); for (let k = 0; k < 3; k++) { const a = R(0, TAU), d = r * R(.3, .8); bg.add(ico, mat(X + Math.cos(a) * d, .18 + r * 1.15 + R(-.1, .05), Z + Math.sin(a) * d, 0, .08, .08, .08), fc); } } }
      addPolySegs(q); BLOCK.add(q, { k: 'deco' }); }
    // パラソルと 木の 輪っかベンチ
    const dome = (() => { const g = new THREE.SphereGeometry(1, 8, 4, 0, TAU, 0, 1.4); g.scale(1.85, 1.1, 1.85); return g; })();
    for (const [x, z] of [[9, -41], [17.5, -33.5], [25, -41.5], [30.5, -34], [10, -32.3]]) {
      C(CYL(.06, .06, 3.15, 10), mat(x, 0, z), '#f2f2ef'); C(dome, mat(x, 2.05, z), '#f7f7f3'); C(CYL(.1, .06, .16, 8), mat(x, 3.1, z), '#e6e6e2');
      for (let k = 0; k < 8; k++) C(UNIT_BOX, mat(x, 1.8, z, k / 8 * TAU + TAU / 16, .03, 1.55, .03, 0, -.7), '#e9e9e6');
      const rt = new THREE.RingGeometry(.8, 1.34, 28); rt.rotateX(-Math.PI / 2); C(rt, mat(x, .47, z), '#a8562f');
      for (const r of [.98, 1.16]) { const rl = new THREE.RingGeometry(r - .012, r + .012, 28); rl.rotateX(-Math.PI / 2); C(rl, mat(x, .474, z), '#7a3a20'); }
      for (const r of [1.34, .8]) { const cy = new THREE.CylinderGeometry(r, r, .1, 28, 1, true); cy.translate(0, .05, 0); C(cy, mat(x, .37, z), '#8f4628'); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .2; C(CYL(.15, .15, .37, 10), mat(x + Math.cos(a) * 1.07, 0, z + Math.sin(a) * 1.07), '#cac7c0'); }
      addCircle(x, z, 1.42); BLOCK.add(disc(x, z, 2.2, 10), { k: 'deco' }); }
    for (const [x, z, r] of [[21, -38.2, 1.8], [33.2, -44.6, 2.1]]) { C(CYL(.75, .75, .02, 16), mat(x, .155, z), '#4e4034'); for (const s of [-1, 1]) C(UNIT_BOX, mat(x + s * .45, 0, z, 0, .06, 1.7, .06, 0, s * .12), '#9c7b54'); addTree({ x, z, r, sp: 'kusu' }); }
    // 黒い 鉄の アーチ（つるバラ）：小道の 南の 植えこみに
    const ironG = new Geo(true, false), IR = lin('#25282a');
    for (let x = .4; x < 39.5; x += 3.9) { for (const z of [-22.85, -23.95]) { ironG.add(UNIT_BOX, mat(x, 0, z, 0, .06, 2.4, .06), IR); for (const y of [1.25, 2.36]) ironG.add(UNIT_BOX, mat(x + 1.95, y, z, 0, 3.9, .035, .035), IR); for (const y of [.5, .95, 1.6, 2.0]) ironG.add(UNIT_BOX, mat(x, y, z, 0, .22, .03, .03), IR); }
      ironG.add(UNIT_BOX, mat(x, 2.36, -23.4, 0, .05, .05, 1.15), IR);
      if (rand() < .7) { const sh = R(.85, 1); bg.add(ico, mat(x + R(-.2, .2), R(.6, 1.6), -23.4 + R(-.5, .5), 0, R(.3, .45), R(.5, .8), R(.25, .35)), [.05 * sh, .12 * sh, .04 * sh]); bg.add(ico, mat(x + R(-.1, .3), R(1.5, 2.1), -23.4 + R(-.4, .4), 0, .08, .08, .08), lin(pick(FLW))); } }
    { const m = new THREE.Mesh(ironG.build(), lam({ vertexColors: true })); m.castShadow = true; scene.add(m); }
    { const m = new THREE.Mesh(bg.build(), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD })); m.castShadow = m.receiveShadow = true; scene.add(m); }
    // 掲示板の 屋根：銀色の 柱、ゆるく まるい 屋根、両面に 緑の ガラスの 掲示板（白い 紙）
    { const zc = -21.5, xa = 5, xb = 35;
      for (let x = xa; x <= xb + .01; x += 3) C(UNIT_BOX, mat(x, 0, zc, 0, .1, 2.6, .1), '#d5d7d7');
      const rf = new THREE.CylinderGeometry(1.6, 1.6, xb - xa + .8, 14, 1, true, Math.PI / 2 - .62, 1.24); rf.rotateZ(Math.PI / 2); C(rf, mat((xa + xb) / 2, 1.42, zc), '#cfd3d5');
      C(UNIT_BOX, mat((xa + xb) / 2, 2.5, zc, 0, xb - xa + .4, .12, .14), '#b9bdbf');
      for (let x = xa; x < xb - .1; x += 3) for (const s of [-1, 1]) { const z = zc + s * .1;
        C(UNIT_BOX, mat(x + 1.5, .85, z, 0, 2.7, 1.3, .1), '#c6c8c7'); C(UNIT_BOX, mat(x + 1.5, .92, z + s * .05, 0, 2.55, 1.16, .02), '#2f6650');
        for (let k = 0; k < 5; k++) if (rand() < .8) C(UNIT_BOX, mat(x + .35 + k * .5 + R(-.05, .05), R(1.1, 1.6), z + s * .065, 0, R(.28, .36), R(.3, .4), .01), rand() < .85 ? '#f4f3ee' : '#f6e9a8'); }
      addSeg(xa - .3, zc, xb + .3, zc, .25); BLOCK.add([[xa - 1, zc - 1.4], [xb + 1, zc - 1.4], [xb + 1, zc + 1.4], [xa - 1, zc + 1.4]], { k: 'deco' }); }
    // 就職支援課の 看板（ステンレス、オレンジの 矢印）：図書館の 北東の かど、プロムナードがわ
    { const x = 43.3, z = -17.8, t = signTex(128, 448, (g, w, hh) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#b9bcbc'); gr.addColorStop(.5, '#d9dbdb'); gr.addColorStop(1, '#aeb1b1'); g.fillStyle = gr; g.fillRect(0, 0, w, hh);
        g.fillStyle = '#4a4d4f'; g.font = '600 11px sans-serif'; g.textAlign = 'left'; for (const [i, s] of ['Job', 'Search', 'Support', 'Division'].entries()) g.fillText(s, 10, 22 + i * 12);
        g.fillStyle = '#ee8a1e'; g.beginPath(); g.arc(98, 34, 17, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(103, 25); g.lineTo(93, 34); g.lineTo(103, 43); g.stroke();
        g.fillStyle = '#2b2b2b'; g.font = '700 52px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [i, ch] of [...'就職支援課'].entries()) g.fillText(ch, w / 2, 112 + i * 64); });
      C(UNIT_BOX, mat(x, .12, z, 0, .1, 1.5, .44), '#c3c6c6'); C(UNIT_BOX, mat(x, 0, z, 0, .55, .12, .7), '#b9bcbc');
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.43, 1.5), lam({ map: t })); m.position.set(x + s * .052, .87, z); m.rotation.y = s * Math.PI / 2; scene.add(m); }
      addCircle(x, z, .4); }
  }

  // ---- グリーンプラザ：ひくい 石の 記念碑（東の れんがの 広場）。ステージ・築山・木道などは buildGreenPlaza
  buildGreenPlaza({ C, CYL, free, disc });
  // ---- 工学部（4号館の 柱の 列・3号館の 入口と 外階段・2号館の バルコニー）、e-スクエア、教育学部まわり（写真）
  buildKogakuB({ C, CYL, free, disc }); buildEsq({ C, CYL, free, disc }); buildEdu({ C, CYL, free, disc });
  const gp = sp('グリーンプラザ');
  if (gp) for (const [x, z] of [[-166, 44], [-166, 48]]) { if (!free(x, z, 2)) continue; C(UNIT_BOX, mat(x, 0, z, .2, 3.2, .25, 1.4), '#b9b4aa'); C(UNIT_BOX, mat(x, .25, z, .2, 2.6, .75, .8), '#8f8a82'); C(UNIT_BOX, mat(x + Math.sin(.2) * .41, .45, z + Math.cos(.2) * .41, .2, 1.4, .42, .02), '#3e3a35'); addBoxCol(x, z, 3.2, 1.4, -.2); BLOCK.add(disc(x, z, 2.6, 10), { k: 'deco' }); break; }

  const dm = new THREE.Mesh(deco.build(), lam({ vertexColors: true, side: THREE.DoubleSide })); dm.castShadow = dm.receiveShadow = true; scene.add(dm);
  const ds = new THREE.Mesh(decoSee.build(), seeThrough(lam({ vertexColors: true }))); ds.castShadow = ds.receiveShadow = true; scene.add(ds);
}

// ---------------------------------------------------------------- 愛大ミューズ（赤4）：外かべ・東口・ガラスの 箱・北の わく・中庭（歴史を学ぶ庭）・カフェテラス
function buildMuse(K) {
  const { C, CYL, deco, decoSee } = K, MU = CAMPUS.muse;
  const A = CAMPUS.buildings.find(b => b.n === '愛大ミューズ' && bbox(b.p).z1 > 25), N = CAMPUS.buildings.find(b => b.n === '愛大ミューズ' && bbox(b.p).z1 < -60);
  if (!MU || !A || !N) return;
  const H = A.f * FLOOR + .5;
  const edge = (p, ax, az) => edgesOf(p, e => Math.hypot(e.a[0] - ax, e.a[1] - az) < .05)[0];
  const ptT = (e, t) => [lerp(e.a[0], e.b[0], t), lerp(e.a[1], e.b[1], t)];
  const angOf = e => -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
  const tZ = (e, z) => (z - e.a[1]) / (e.b[1] - e.a[1]), tX = (e, x) => (x - e.a[0]) / (e.b[0] - e.a[0]);
  const eS = edge(A.p, -144.45, 29.41), eE1 = edge(A.p, -65.09, 31.72), eNb = edge(A.p, -66.33, -17.04), eE2 = edge(A.p, -63.39, -22.67), eC = edge(A.p, -143.31, -13.2), eW = edge(A.p, -141.66, -62.2), eSw = edge(A.p, -75.81, 20.26), eN = edge(N.p, -67.06, -71.55), eNw = edge(N.p, -141.28, -73.36);
  if ([eS, eE1, eNb, eE2, eC, eW, eSw, eN, eNw].some(e => !e)) return;
  const box = (x, y, z, ry, sx, sy, sz, col, G = deco) => C(UNIT_BOX, mat(x, y, z, ry, sx, sy, sz), col, G);
  const runBox = (p, q, y, h, w, col, G = deco, off = [0, 0]) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); box((p[0] + q[0]) / 2 + off[0], y, (p[1] + q[1]) / 2 + off[1], -Math.atan2(q[1] - p[1], q[0] - p[0]), L, h, w, col, G); };
  const hedge = (p, q, h, w, cols = ['#46773a', '#4f8241', '#3f6c35']) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / .9)); for (let i = 0; i < n; i++) { const a = [lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n)], b = [lerp(p[0], q[0], (i + 1) / n), lerp(p[1], q[1], (i + 1) / n)]; const hh = h * R(.93, 1.04); runBox(a, b, 0, hh - .12, w * R(.95, 1.06), pick(cols)); runBox(a, b, hh - .14, .18, w * .8, '#5a8a45'); } addSeg(p[0], p[1], q[0], q[1], w / 2); BLOCK.add([[p[0] - .6, p[1] - .6], [q[0] + .6, p[1] - .6], [q[0] + .6, q[1] + .6], [p[0] - .6, q[1] + .6]], { k: 'deco' }); };
  const plane = (w, h, t, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), seeThrough(lam({ map: t }))); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
  const PG = new Geo(), band = new Geo(true, false), glass = new Geo(), rib = new Geo(), plain = new Geo();
  // 緑青の わく（2階ぶん）。cols: 6m ごとの はしら
  const patina = (e, t0, t1, y0, y1, cols = true) => {
    const s = skinEdge(PG, A.p, e.a, e.b, .3, y0, y1, Math.min(t0, t1), Math.max(t0, t1));
    const ang = -Math.atan2(s.B[1] - s.A[1], s.B[0] - s.A[0]), mx = (s.A[0] + s.B[0]) / 2, mz = (s.A[1] + s.B[1]) / 2;
    band.add(UNIT_BOX, mat(mx + s.nx * .2, y1 - .1, mz + s.nz * .2, ang, s.L + .4, .55, .5), lin('#7fc2bd'));
    if (cols) for (let u = 0; u <= s.L + .01; u += 6) { const q = [lerp(s.A[0], s.B[0], u / s.L), lerp(s.A[1], s.B[1], u / s.L)]; band.add(UNIT_BOX, mat(q[0] + s.nx * .25, y0, q[1] + s.nz * .25, ang, .55, y1 - y0, .45), lin('#79bdb8')); }
    return s;
  };
  // 南の かべ：西の 緑青の わく（x -122〜-82）
  patina(eS, tX(eS, -122), tX(eS, -82), 0, 8.3);
  // 東の かべ（プロムナードがわ）：2階ぶんの わく 3つ（通りぬけの 上は 2階だけ）＋ 1階だけの わく
  { const e = eE1, T = z => tZ(e, z), ang = angOf(e);
    patina(e, T(16.5), T(14.1), 0, 8.3, false); patina(e, T(14.1), T(10.1), 3.8, 8.3, false); patina(e, T(10.1), T(-3), 0, 8.3, false); patina(e, T(-3), T(-7), 0, 4.3, false);
    for (const [z, y1] of [[16.5, 8.3], [9.85, 8.3], [3.5, 8.3], [-3, 8.3], [-7, 4.3]]) { const q = ptT(e, T(z)); band.add(UNIT_BOX, mat(q[0] + e.nx * .25, 0, q[1] + e.nz * .25, ang, .55, y1, .45), lin('#79bdb8')); }
  }
  // 中庭がわ（北の 校舎の 南の かべ）：緑青の わく
  patina(eC, tX(eC, -118), tX(eC, -86.2), 0, 8.3);
  // ガラス（カーテンウォール）
  const CW = (e, t0, t1, y0, y1, off = .12) => skinEdge(glass, A.p, e.a, e.b, off, y0, y1, Math.min(t0, t1), Math.max(t0, t1));
  const gS = CW(eS, tX(eS, -76), 1, 0, H), gE = CW(eE1, 0, tZ(eE1, 23), 0, H);
  box(-65.09 + .1, 0, 31.72 + .1, angOf(eS), .34, H, .34, '#5b6066', decoSee); // ガラスの 箱の かどの はしら
  CW(eE1, tZ(eE1, -12), 1, 0, 3.7); CW(eNb, 0, 1, 0, 3.7, .06); CW(eE2, 0, tZ(eE2, -26.5), 0, 3.7);
  // ガラスの 箱の 看板：南に「Student Campus」、東に「Volunteers」
  { const bandOn = (s, y, h) => { const ang = -Math.atan2(s.B[1] - s.A[1], s.B[0] - s.A[0]), mx = (s.A[0] + s.B[0]) / 2, mz = (s.A[1] + s.B[1]) / 2; box(mx + s.nx * .2, y, mz + s.nz * .2, ang, s.L + .2, h, .12, '#34383d', decoSee); return { mx, mz }; };
    const a = bandOn(gS, 7.5, 1.1), b = bandOn(gE, 9.0, 1.3);
    const t1 = signTex(512, 96, (g, w, h) => { g.fillStyle = '#34383d'; g.fillRect(0, 0, w, h); g.font = '800 60px "M PLUS Rounded 1c",sans-serif'; g.textBaseline = 'middle'; const p = 'Student', q = 'Campus', wa = g.measureText(p).width, wb = g.measureText(q).width, x0 = (w - wa - wb - 12) / 2; g.fillStyle = '#ffffff'; g.fillText(p, x0, h / 2 + 3); g.fillStyle = '#f5a524'; g.fillText(q, x0 + wa + 12, h / 2 + 3); });
    plane(6.4, 1.05, t1, a.mx + gS.nx * .28, 8.05, a.mz + gS.nz * .28, Math.atan2(gS.nx, gS.nz));
    const t2 = signTex(512, 128, (g, w, h) => { g.fillStyle = '#34383d'; g.fillRect(0, 0, w, h); g.font = '800 70px "M PLUS Rounded 1c",sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText('Volunteers', 24, h / 2 + 4);
      g.fillStyle = '#f6c21c'; g.beginPath(); g.arc(452, 64, 38, 0, TAU); g.fill(); g.fillStyle = '#3a2f25'; for (const dx of [-12, 12]) { g.beginPath(); g.arc(452 + dx, 56, 5, 0, TAU); g.fill(); } g.lineWidth = 5; g.strokeStyle = '#3a2f25'; g.beginPath(); g.arc(452, 66, 16, .25, Math.PI - .25); g.stroke(); });
    plane(5.2, 1.3, t2, b.mx + gE.nx * .28, 9.65, b.mz + gE.nz * .28, Math.atan2(gE.nx, gE.nz));
  }
  // 東口：平らな ひさし（まるい はしら 2本）と「愛大ミューズ」の 字
  { const x0 = -66.3, x1 = -59.4, z0 = -24.4, z1 = -15.4;
    box((x0 + x1) / 2, 3.75, (z0 + z1) / 2, 0, x1 - x0, .42, z1 - z0, '#d6d4cf'); box((x0 + x1) / 2, 3.72, (z0 + z1) / 2, 0, x1 - x0 - .3, .04, z1 - z0 - .3, '#9d9a94');
    for (const z of [z0 + .65, z1 - .65]) { C(CYL(.38, .38, 3.76, 18), mat(x1 - .75, 0, z), '#d1cfca'); addCircle(x1 - .75, z, .42); }
    const t = signTex(512, 40, (g, w, h) => { g.fillStyle = '#d6d4cf'; g.fillRect(0, 0, w, h); g.fillStyle = '#3c3a37'; g.font = '700 24px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('愛大ミューズ   Aidai Muse Bldg.', w / 2, h / 2 + 1); });
    plane(z1 - z0, .42, t, x1 + .012, 3.96, (z0 + z1) / 2, Math.PI / 2);
  }
  // 東の かいだん室：ぎざぎざの 銀の かべ（屋上より すこし 高い）
  { const e = eE2, s = skinEdge(rib, A.p, e.a, e.b, .32, 0, H + 1.3, tZ(e, -26.5), tZ(e, -30.8)); const mx = (s.A[0] + s.B[0]) / 2, mz = (s.A[1] + s.B[1]) / 2, ang = -Math.atan2(s.B[1] - s.A[1], s.B[0] - s.A[0]);
    box(mx - s.nx * 2.32, 0, mz - s.nz * 2.32, ang, s.L, H + 1.28, 4.0, '#b6babd', decoSee); box(mx - s.nx * .17, 0, mz - s.nz * .17, ang, s.L - .02, H + 1.28, .3, '#a9adb0', decoSee); }
  // 東の 通りぬけ：テラコッタの タイルの みち、黒い あんない板「愛媛大学ミュージアム →」、うしろの 銀の わくの 大きな 垂れまく
  { const TT = (() => { const [c, g] = mk(128, 128); g.fillStyle = '#b07a64'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) { g.fillStyle = `hsl(${R(12, 20)},${R(38, 50)}%,${R(58, 66)}%)`; g.fillRect(x + 1, y + 1, 30, 30); } speckle(g, 128, 128, 300, () => `rgba(90,50,40,${R(.04, .1)})`); return tex(c, 1 / 1.2, 1 / 1.2); })();
    const tp = [[-64.4, 10.1], [-55.6, 10.1], [-55.6, 14.1], [-64.4, 14.1]]; const tm = new THREE.Mesh(flat([tp], .172), groundMat(TT, 9)); tm.receiveShadow = true; scene.add(tm); TOP.add(tp, { k: 'top' });
    const sx = -57.4, sz = 15.4, st = signTex(128, 384, (g, w, h) => { g.fillStyle = '#222326'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a54a'; g.lineWidth = 3; for (const y of [26, 38]) { g.beginPath(); g.moveTo(44, y); g.lineTo(64, y + 10); g.lineTo(84, y); g.stroke(); }
      g.fillStyle = '#e9e5dc'; g.font = '700 15px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.fillText('愛媛大学ミュージアム', w / 2, 86); g.font = '600 10px sans-serif'; g.fillText('Ehime University Museum', w / 2, 104);
      g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(34, 250); g.lineTo(94, 250); g.moveTo(72, 226); g.lineTo(96, 250); g.lineTo(72, 274); g.stroke(); });
    box(sx, 0, sz, Math.PI / 2 - .35, .58, 1.75, .16, '#222326'); plane(.56, 1.68, st, sx + Math.cos(.35) * .085, .9, sz + Math.sin(.35) * .085, Math.PI / 2 - .35); addCircle(sx, sz, .35);
    // 垂れまくの わく（ガラスの 箱の 東）
    const fx = -60.5, f0 = 22.6, f1 = 30.4, fh = 4.6;
    for (const z of [f0, f1]) box(fx, 0, z, 0, .16, fh, .16, '#9ea3a7');
    for (let y = .35; y < fh; y += .26) box(fx - .05, y, (f0 + f1) / 2, 0, .05, .14, f1 - f0, '#c4c8cb');
    const bn = [['#7a1f24', '#f3e9d9', '西国巡礼'], ['#2c3e72', '#ffffff', '四国遍路'], ['#f4f1ea', '#c0262d', '特別展']];
    bn.forEach(([bg, fg, txt], i) => { const t = signTex(96, 256, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = '800 30px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; [...txt].forEach((ch, k) => g.fillText(ch, w / 2, 46 + k * 40)); g.fillRect(10, h - 34, w - 20, 4); });
      plane(1.4, 3.6, t, fx + .1, 2.35, f0 + 1.3 + i * 2.6, Math.PI / 2); });
    addBoxCol(fx, (f0 + f1) / 2, .5, f1 - f0 + .3, 0); BLOCK.add([[fx - .6, f0 - .4], [fx + .6, f0 - .4], [fx + .6, f1 + .4], [fx - .6, f1 + .4]], { k: 'deco' });
  }
  // 北の かべ：クリーム色の はしら（丸い 金具 2つ）と 青緑の 軒うらの ひさし、足もとの コンクリートの 台
  { const e = eN, ang = angOf(e), L = e.L, P = u => ptT(e, u / L), nx = e.nx, nz = e.nz;
    const door = (CAMPUS.doors || []).find(d => Math.hypot(d.x + 126.29, d.z + 72.99) < 1.5), uD = door ? ((door.x - e.a[0]) * (e.b[0] - e.a[0]) + (door.z - e.a[1]) * (e.b[1] - e.a[1])) / L : -99;
    for (const y of [3.8, 7.6, H - .55]) { const m = P(L / 2); box(m[0] + nx * .95, y, m[1] + nz * .95, ang, L, .32, 1.9, '#e6d8cb'); box(m[0] + nx * .95, y - .03, m[1] + nz * .95, ang, L - .1, .04, 1.84, '#5ea9a5'); }
    for (let u = 1.2; u < L - .5; u += 6.2) { const q = P(u); box(q[0] + nx * 1.6, 0, q[1] + nz * 1.6, ang, .62, H, .62, '#e4d4c6');
      for (const y of [9.35, 9.85]) C(CYL(.16, .16, .05, 14), mat(q[0] + nx * 1.97, y, q[1] + nz * 1.97, 0, 1, 1, 1, Math.PI / 2), '#a7abae'); }
    const pod = (u0, u1) => { if (u1 - u0 < .5) return; const a = P(u0), b = P(u1); runBox(a, b, 0, .38, 2.3, '#adaba6', deco, [nx * 1.15, nz * 1.15]); const a2 = [a[0] + nx * 2.3, a[1] + nz * 2.3], b2 = [b[0] + nx * 2.3, b[1] + nz * 2.3]; addSeg(a2[0], a2[1], b2[0], b2[1], .1); addSeg(a[0], a[1], a2[0], a2[1], .1); addSeg(b[0], b[1], b2[0], b2[1], .1); };
    pod(.3, uD - 2.2); pod(uD + 2.2, L - .2);
    if (door) { const q = P(uD); box(q[0] + nx * .9, 3.0, q[1] + nz * .9, ang, 3.4, .18, 1.8, '#d9d7d2');
      const t = signTex(160, 96, (g, w, h) => { g.fillStyle = '#f2f1ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f6f88'; g.font = '800 44px "M PLUS Rounded 1c",sans-serif'; g.textBaseline = 'middle'; g.fillText('Mu', 12, 40); g.fillStyle = '#3d3b38'; g.font = '700 17px "M PLUS Rounded 1c",sans-serif'; g.fillText('愛大ミューズ', 12, 76); });
      const sq = P(uD + 2.6); plane(1.0, .6, t, sq[0] + nx * .12, 2.1, sq[1] + nz * .12, Math.atan2(nx, nz)); }
  }
  // 西の かべ（北の 校舎）：窓の ない しっくいの かべ と たてどい
  for (const [e, p] of [[eW, A.p], [eNw, N.p]]) { const s = skinEdge(plain, p, e.a, e.b, .05, 0, H); for (let u = 4; u < s.L - 1; u += 14) { const q = [lerp(s.A[0], s.B[0], u / s.L), lerp(s.A[1], s.B[1], u / s.L)]; C(CYL(.07, .07, H - .3, 8), mat(q[0] + s.nx * .14, 0, q[1] + s.nz * .14), '#8b8d8f'); } }
  // 中庭の 入口（ミュージアム）：黒い わくと 金の 字
  { const e = eC, u = tX(e, -81.52) * e.L, P = v => ptT(e, v / e.L), nx = e.nx, nz = e.nz, ang = angOf(e);
    for (const [v0, v1] of [[u - 3.6, u - 1.35], [u + 1.35, u + 3.6]]) runBox(P(v0), P(v1), 0, 3.9, .5, '#1f2023', decoSee, [nx * .25, nz * .25]);
    runBox(P(u - 3.6), P(u + 3.6), 2.85, 1.05, .5, '#1f2023', decoSee, [nx * .25, nz * .25]);
    const t = signTex(512, 64, (g, w, h) => { g.fillStyle = '#1f2023'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a54a'; g.font = '700 34px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('愛媛大学ミュージアム', w / 2, h / 2 + 2); });
    const m = P(u); plane(5.6, .7, t, m[0] + nx * .51, 3.38, m[1] + nz * .51, Math.atan2(nx, nz));
  }
  // 屋根つきの ろうか（ステンレスの はしら、緑青の ふち、ピンクと むらさきの のぼり）
  { const xa = -84.9, xb = -80.2, za = -11, zb = 14.1, xe = -75.5, zt = 9.9;
    box((xa + xb) / 2, 3.0, (za + zb) / 2 + .15, 0, xb - xa + .6, .18, zb - za + .3, '#ffffff'); box((xb + xe) / 2, 3.0, (zt + zb) / 2 + .15, 0, xe - xb, .18, zb - zt + .5, '#ffffff');
    const PT = '#7fc2bd'; box(xa - .3, 2.82, (za + zb) / 2 + .15, 0, .08, .42, zb - za + .3, PT); box((xa - .3 + xe) / 2, 2.82, zb + .3, 0, xe - xa + .3, .42, .08, PT); box(xb + .3, 2.82, (za + zt) / 2, 0, .08, .42, zt - za, PT); box((xb + .3 + xe) / 2, 2.82, zt - .1, 0, xe - xb - .3, .42, .08, PT);
    const post = (x, z) => { C(CYL(.07, .07, 3.0, 8), mat(x, 0, z), '#c9cdd1'); addCircle(x, z, .12); };
    let k = 0; for (let z = za + 1.4; z < zb - .3; z += 3.6, k++) { post(xa - .15, z); if (z < zt - .4) post(xb + .15, z);
      if (k % 2 === 0 && z < 9) { const col = k % 4 ? '#7c52ad' : '#d6578a'; box(xa - .05, 1.15, z + .55, 0, .03, 1.55, .5, col); box(xa - .04, 1.3, z + .55, 0, .03, .1, .5, '#ffffff'); } }
    for (const x of [-78.2, -76.2]) { post(x, zb + .15); post(x, zt - .15); }
  }
  // 生けがき：ろうかの 東、南の 校舎の 前（せの 高い）
  hedge([-79.55, -10.3], [-79.55, 8.4], 1.05, .8);
  { const fz = x => 18.29 + (x + 144.15) * (1.97 / 68.34) - 2.7; hedge([-138, fz(-138)], [-90, fz(-90)], 1.8, .95); }
  // 築山と 株立ちの クスノキ
  { const k = MUSE_KUSU; C(new THREE.SphereGeometry(1, 30, 10, 0, TAU, 0, Math.PI / 2), mat(k.x, 0, k.z, 0, k.rx, k.h, k.rz), '#86a052');
    const ell = Array.from({ length: 22 }, (_, i) => [k.x + Math.cos(i / 22 * TAU) * k.rx, k.z + Math.sin(i / 22 * TAU) * k.rz]); addPolySegs(ell); BLOCK.add(ell, { k: 'deco' });
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5; C(CYL(.28, .4, 4.4, 8), mat(k.x + Math.cos(a) * .8, .8, k.z + Math.sin(a) * .8, 0, 1, 1, 1, Math.sin(a) * .38, -Math.cos(a) * .38), '#6a5a49'); }
  }
  // ナンテン（赤い 葉）の 低い 植えこみ：石だたみの りょうがわ
  for (const [p, q] of [[[-107, 8.6], [-93.4, 8.9]], [[-107.5, 13.1], [-95.5, 13.6]], [[-91, 13.0], [-88.4, 11.6]]]) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / .7); for (let i = 0; i < n; i++) { const x = lerp(p[0], q[0], (i + .5) / n), z = lerp(p[1], q[1], (i + .5) / n); box(x, 0, z, R(0, 1), .72, R(.45, .62), .66, pick(['#b4463a', '#a33a33', '#c0583c', '#6e8a3c'])); } addSeg(p[0], p[1], q[0], q[1], .35); }
  // 歴史の パネル（みどりの わく、ジグザグ）
  { const tp = signTex(192, 256, (g, w, h) => { g.fillStyle = '#2d6a4b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3f1ea'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#2d6a4b'; g.fillRect(10, 10, w - 20, 22); g.fillStyle = '#ffffff'; g.font = '700 14px sans-serif'; g.fillText('縄文時代の 人びと', 18, 26);
      g.fillStyle = '#9b8466'; g.fillRect(18, 44, 76, 60); g.fillStyle = '#c3b293'; g.fillRect(100, 44, 74, 92); g.fillStyle = '#6d6c68'; for (let y = 116; y < 230; y += 9) g.fillRect(18, y, rand() < .3 ? 60 : 76, 3); for (let y = 146; y < 230; y += 9) g.fillRect(100, y, 74, 3); });
    [-4.4, -2.5, -.6, 1.3, 3.2].forEach((z, i) => { const x = -90.2 + (i % 2 ? .35 : -.35), ry = Math.PI / 2 + (i % 2 ? .5 : -.5); box(x, 0, z, ry, 1.9, 2.3, .12, '#2d6a4b'); plane(1.8, 2.2, tp, x + Math.sin(ry) * .07, 1.15, z + Math.cos(ry) * .07, ry); addBoxCol(x, z, 1.9, .3, -ry); });
    BLOCK.add([[-91.6, -5.8], [-88.8, -5.8], [-88.8, 4.6], [-91.6, 4.6]], { k: 'deco' });
    const t = signTex(128, 320, (g, w, h) => { g.fillStyle = '#1f2023'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a54a'; g.lineWidth = 3; for (const y of [30, 42]) { g.beginPath(); g.moveTo(44, y); g.lineTo(64, y + 10); g.lineTo(84, y); g.stroke(); } g.fillStyle = '#e9e5dc'; g.font = '700 14px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.fillText('愛媛大学ミュージアム', w / 2, 92); g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(36, 230); g.lineTo(92, 230); g.moveTo(72, 208); g.lineTo(94, 230); g.lineTo(72, 252); g.stroke(); });
    const sx = -91.2, sz = 8.0, ry = .35; box(sx, 0, sz, ry, .5, 1.3, .1, '#1f2023'); plane(.48, 1.2, t, sx + Math.sin(ry) * .055, .68, sz + Math.cos(ry) * .055, ry); addCircle(sx, sz, .3);
  }
  // 西の 芝生の 大きな 木の まわりの 御影石の 曲がった かべ
  { const cx = -131, cz = -3, r = 7.4, n = 14, a0 = .15, a1 = 1.95; for (let i = 0; i < n; i++) { const p = [cx + Math.cos(lerp(a0, a1, i / n)) * r, cz + Math.sin(lerp(a0, a1, i / n)) * r], q = [cx + Math.cos(lerp(a0, a1, (i + 1) / n)) * r, cz + Math.sin(lerp(a0, a1, (i + 1) / n)) * r]; runBox(p, q, 0, .55 + (i % 3) * .04, .62, i % 2 ? '#aaa7a1' : '#b6b3ad'); addSeg(p[0], p[1], q[0], q[1], .3); } }
  // 南の カフェテラス：スレートの 床、水路（コンクリートの ふち）、西の 小さな 滝、テーブルと いす、さくらの 格子
  { const [cx, cz, R0] = MU.tc, aEnd = .62;
    const ring = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
    const curb = (r, a0, a1, h, w, col) => { const P = ring(r, a0, a1, 44); for (let i = 0; i < P.length - 1; i++) { runBox(P[i], P[i + 1], 0, h, w, col); addSeg(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], w / 2); } };
    curb(R0 + 1.05, Math.PI, aEnd, .36, .26, '#bdb9b1'); curb(R0 + 2.75, Math.PI, aEnd, .36, .26, '#bdb9b1'); curb(R0 + .18, Math.PI, 2.05, .5, .3, '#c5c1b9');
    const wIn = ring(R0 + 1.18, Math.PI, aEnd, 44), wOut = ring(R0 + 2.62, Math.PI, aEnd, 44).reverse(), wp = [...wIn, ...wOut];
    const wm = new THREE.Mesh(flat([wp], .1), groundMat(null, 9, { color: '#4d7f95' })); scene.add(wm); BLOCK.add(wp, { k: 'deco' });
    const ex = cx - R0 - 1.9; box(ex, 0, 30.85, 0, 1.9, .95, .7, '#b6b2aa'); box(ex, .12, 31.25, 0, 1.4, .76, .08, '#d8edf3'); box(ex, 0, 31.6, 0, 1.6, .5, .5, '#bdb9b1');
    const tables = [[3.6, .55], [3.6, 1.3], [3.6, 2.05], [3.6, 2.75], [6.6, .45], [6.6, 1.5], [6.6, 2.0], [6.6, 2.5], [6.6, 2.95], [8.4, 1.25]];
    for (const [r, a] of tables) { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Math.hypot(x + 76.5, z - 37.6) < 2) continue;
      C(CYL(.3, .32, .04, 12), mat(x, .17, z), '#2d2f33'); C(CYL(.05, .05, .7, 8), mat(x, .17, z), '#2d2f33'); C(CYL(.42, .42, .035, 18), mat(x, .87, z), '#e8e6e1');
      for (let k = 0; k < 3; k++) { const b = a + k * TAU / 3 + .4, ux = x + Math.cos(b) * .78, uz = z + Math.sin(b) * .78, ry = -b - Math.PI / 2;
        box(ux, .17, uz, ry, .44, .45, .44, '#b99c6c'); box(ux, .62, uz, ry, .44, .06, .44, k % 2 ? '#8fb3d9' : '#e9ecef'); box(ux + Math.cos(b) * .2, .62, uz + Math.sin(b) * .2, ry, .44, .48, .06, '#c7ad7c'); }
      addCircle(x, z, .95); }
    C(CYL(1.1, 1.1, .03, 22), mat(-76.5, .17, 37.6), '#2f3134');
  }
  const m1 = new THREE.Mesh(PG.build(), seeThrough(lam({ map: patinaTex() }))); m1.castShadow = m1.receiveShadow = true; scene.add(m1);
  const m2 = new THREE.Mesh(band.build(), seeThrough(lam({ vertexColors: true }))); m2.castShadow = true; scene.add(m2);
  const m3 = new THREE.Mesh(glass.build(), seeThrough(lam({ map: curtainTex() }))); m3.receiveShadow = true; scene.add(m3);
  const RB = (() => { const [c, g] = mk(64, 64); g.fillStyle = '#c3c7ca'; g.fillRect(0, 0, 64, 64); for (let x = 0; x < 64; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#9ca1a6'); gr.addColorStop(.35, '#dfe2e4'); gr.addColorStop(1, '#aeb3b7'); g.fillStyle = gr; g.fillRect(x, 0, 16, 64); } return tex(c, 1, 1); })();
  const m4 = new THREE.Mesh(rib.build(), seeThrough(lam({ map: RB }))); m4.castShadow = m4.receiveShadow = true; scene.add(m4);
  const PL = (() => { const [c, g] = mk(128, 128); g.fillStyle = STYLES.muse.wall; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 500, () => `rgba(70,65,60,${R(.03, .08)})`); for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(80,75,70,${R(.03, .07)})`; g.fillRect(R(0, 128), 0, R(2, 6), 128); } return tex(c, 1 / 4, 1 / 4); })();
  const m5 = new THREE.Mesh(plain.build(), seeThrough(lam({ map: PL }))); m5.receiveShadow = true; scene.add(m5);
}

// ---------------------------------------------------------------- グリーンプラザ（赤6）：木の ステージ、築山と 木道、丸い ウッドデッキ、ピクニックテーブル、ベンチ、円ばんの 街灯
function buildGreenPlaza(K) {
  const { C, CYL, free, disc } = K; if (!CAMPUS.gplaza) return;
  const box = (x, y, z, ry, sx, sy, sz, col) => C(UNIT_BOX, mat(x, y, z, ry, sx, sy, sz), col);
  const W2 = (x, z, ry, lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  const spot = (x0, z0, clear = .6, r0 = .8) => { for (let r = 0; r < 5; r += .5) for (let k = 0; k < (r ? 12 : 1); k++) { const x = x0 + Math.cos(k / 12 * TAU) * r, z = z0 + Math.sin(k / 12 * TAU) * r; if (inCampus(x, z) && !TOP.hit(x, z) && !TOP.near(x, z, clear) && free(x, z, r0)) return [x, z]; } return null; };
  const faceTop = (x, z) => { for (let d = 1.2; d < 6; d += .6) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; if (TOP.hit(x + Math.cos(a) * d, z + Math.sin(a) * d)) return Math.atan2(Math.cos(a), Math.sin(a)); } return 0; };
  // 木の ステージ（東むき）：2だんの 階段（かどは まるい）、うしろに 茶色の よこ板の かべ（窓のような あき）
  { const x0 = -282.2, x1 = -275.8, z0 = 18.5, z1 = 30, h = .62, wood = '#7a4b33', dk = '#5d3a29', zm = (z0 + z1) / 2;
    box((x0 + x1) / 2, 0, zm, 0, x1 - x0, h, z1 - z0, wood); for (let x = x0 + .3; x < x1; x += .32) box(x, h, zm, 0, .025, .012, z1 - z0, dk);
    for (const [d, hh] of [[.45, .42], [.9, .21]]) { box(x1 + d - .225, 0, zm, 0, .45, hh, z1 - z0 - 2.4, wood); box(x1 + d - .225, hh, zm, 0, .02, .012, z1 - z0 - 2.4, dk);
      const r = 1.2 + d; for (const [zc, th] of [[z1 - 1.2, 0], [z0 + 1.2, Math.PI / 2]]) { const g = new THREE.CylinderGeometry(r, r, hh, 14, 1, false, th, Math.PI / 2); g.translate(0, hh / 2, 0); C(g, mat(x1 - 1.2, 0, zc), wood); } }
    const sx = x0 + .12, top = h + 2.9, panels = [[z0 + .3, 21.0], [22.6, z1 - .3]];
    for (const [a, b] of panels) { for (let y = h + .08; y < top; y += .19) box(sx, y, (a + b) / 2, 0, .07, .12, b - a, '#8a4a34'); for (let z = a + 1.6; z < b - .5; z += 1.6) box(sx - .06, h, z, 0, .05, top - h, .07, '#5a3324'); }
    for (const z of [z0 + .3, 21.0, 22.6, z1 - .3]) box(sx, 0, z, 0, .12, top + .15, .12, '#2b2b2d');
    const fp = [[x0 - .2, z0], [x1 + .9, z0], [x1 + .9, z1], [x0 - .2, z1]]; addPolySegs(fp); BLOCK.add(fp.map(([x, z]) => [x + (x < -279 ? -.5 : .5), z + (z < 24 ? -.5 : .5)]), { k: 'deco' });
  }
  // ピクニックテーブル
  const picnic = (x, z, ry) => { const Wd = '#6c4532'; box(x, .7, z, ry, 1.9, .07, .8, Wd); for (const s of [-1, 1]) { const q = W2(x, z, ry, 0, s * .66); box(q[0], .42, q[1], ry, 1.9, .06, .3, Wd); const l = W2(x, z, ry, s * .72, 0); box(l[0], 0, l[1], ry, .08, .7, 1.5, '#5a3a2a'); } addBoxCol(x, z, 2.0, 1.75, -ry); BLOCK.add(disc(x, z, 1.4, 8), { k: 'deco' }); };
  for (const [x, z, ry] of [[-282.5, 34.2, 0], [-277, 35.3, .08], [-271.5, 34.4, -.05], [-266.6, 31.2, .15], [-270.4, 25.6, 0], [-290.5, 47.5, .1], [-283.5, 49.5, -.1], [-290.8, 12.6, .05]]) { const p = spot(x, z, .4, 1.2); if (p) picnic(p[0], p[1], ry); }
  // 丸い ウッドデッキ（木の まわり）：放射状の 板、足もとの ライト、支柱
  for (const [x, z] of GP_DECKS) { const n = 44, r0 = .85, r1 = 2.5, rm = (r0 + r1) / 2;
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; box(x + Math.cos(a) * rm, .03, z + Math.sin(a) * rm, -a, r1 - r0, .13, .2, i % 3 ? '#9e988e' : '#8f897f'); }
    C(CYL(r0, r0, .05, 16), mat(x, .05, z), '#c8bea8'); box(x + .5, .08, z - .3, .6, .22, .16, .16, '#55585c'); C(CYL(.07, .07, .02, 10), mat(x + .62, .16, z - .38), '#fff3c4');
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .3; C(CYL(.05, .05, 2.4, 6), mat(x + Math.cos(a) * .75, 0, z + Math.sin(a) * .75, 0, 1, 1, 1, -Math.sin(a) * .3, Math.cos(a) * .3), '#a68a63'); }
    TOP.add(disc(x, z, r1, 16), { k: 'top' }); }
  // 築山（芝生の 小さな 山）と まがった 木道
  const BERMS = [{ x: -196, z: 22, rx: 8, rz: 5.5, h: 1.1, walks: [[1.18, 1.75, 3.95, ['#5f5a53', '#67625a', '#58534c']], [1.42, 1.6, 4.3, ['#a39d93', '#ada79d', '#99938a']]] }, { x: -216, z: 36.5, rx: 6.5, rz: 4.2, h: .9, walks: [[1.25, 4.4, 6.7, ['#9d978d', '#a8a298', '#938d84']]] }];
  for (const b of BERMS) {
    C(new THREE.SphereGeometry(1, 30, 10, 0, TAU, 0, Math.PI / 2), mat(b.x, 0, b.z, 0, b.rx, b.h, b.rz), '#7d9e48');
    const ell = Array.from({ length: 24 }, (_, i) => [b.x + Math.cos(i / 24 * TAU) * b.rx, b.z + Math.sin(i / 24 * TAU) * b.rz]); addPolySegs(ell); BLOCK.add(ell, { k: 'deco' });
    for (const [k, a0, a1, cols] of b.walks) { const n = Math.ceil((a1 - a0) * b.rx * k / .17), pts = [];
      for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); pts.push([b.x + Math.cos(a) * b.rx * k, b.z + Math.sin(a) * b.rz * k]); }
      for (let i = 0; i < n; i++) { const p = pts[i], q = pts[i + 1]; box((p[0] + q[0]) / 2, .04, (p[1] + q[1]) / 2, -Math.atan2(q[1] - p[1], q[0] - p[0]), .145, .14, 1.5, cols[i % 3]); }
      const side = s => pts.map((p, i) => { const q = pts[Math.min(i + 1, n)], o = pts[Math.max(i - 1, 0)], dx = q[0] - o[0], dz = q[1] - o[1], L = Math.hypot(dx, dz) || 1; return [p[0] - dz / L * 1.6 * s, p[1] + dx / L * 1.6 * s]; });
      TOP.add([...side(1), ...side(-1).reverse()], { k: 'top' }); }
  }
  // 円ばんの ついた 街灯
  for (const [x0, z0] of [[-262.5, 8.2], [-291.5, 26], [-265, 45.8], [-240, 47.8], [-214, 51], [-188, 51.6], [-174.5, 30], [-190, -4], [-218, -4.5], [-238, 16.5], [-257, 27], [-226, 22]]) { const p = spot(x0, z0, .5, .8); if (!p) continue;
    C(CYL(.06, .08, 4.6, 8), mat(p[0], 0, p[1]), '#5d6165'); C(CYL(.55, .55, .06, 22), mat(p[0], 4.6, p[1]), '#6a6e72'); C(CYL(.42, .42, .02, 18), mat(p[0], 4.585, p[1]), '#fff6d8'); C(CYL(.1, .1, .14, 8), mat(p[0], 4.66, p[1]), '#5d6165'); addCircle(p[0], p[1], .12); }
  // ベンチ（木の 板、黒い 足）：こみちの ほうを むく
  for (const [x0, z0] of [[-284.5, 14], [-259.5, 42], [-232, 49.6], [-203, 51], [-177.5, 46], [-181, 5], [-236, 6], [-250, 9]]) { const p = spot(x0, z0, .3, 1); if (!p) continue; const [x, z] = p, ry = faceTop(x, z);
    for (const lz of [-.14, 0, .14]) { const q = W2(x, z, ry, 0, lz); box(q[0], .43, q[1], ry, 1.75, .04, .11, '#9a6a45'); }
    for (const [y, lz] of [[.62, -.24], [.78, -.27]]) { const q = W2(x, z, ry, 0, lz); box(q[0], y, q[1], ry, 1.75, .1, .035, '#9a6a45'); }
    for (const s of [-1, 1]) { const q = W2(x, z, ry, s * .8, -.02); box(q[0], 0, q[1], ry, .06, .66, .5, '#3b3d40'); }
    addBoxCol(x, z, 1.85, .62, -ry); BLOCK.add(disc(x, z, 1.1, 8), { k: 'deco' }); }
  // 東の はしの 小さな れんがの 広場：ひくい 木の ベンチ 3つ
  for (const x of [-170.6, -167, -163.4]) { const z = 26.3 + (x === -167 ? .5 : 0); box(x, 0, z, 0, 1.9, .3, .5, '#7d7b77'); box(x, .3, z, 0, 2.0, .1, .56, '#8a5a3c'); addBoxCol(x, z, 2.0, .6, 0); }
  // 放送大学の あんない板（東の 道の よこ）
  { const x = -153.8, z = 31, t = signTex(128, 256, (g, w, h) => { g.fillStyle = '#1d3566'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 22px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.fillText('放送大学', w / 2, 46); g.font = '700 11px sans-serif'; g.fillText('EHIME', w / 2, 74); g.fillText('STUDY CENTER', w / 2, 88);
      g.fillStyle = '#f2b23a'; g.fillRect(24, 160, 80, 44); g.strokeStyle = '#1d3566'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(40, 182); g.lineTo(86, 182); g.moveTo(72, 170); g.lineTo(86, 182); g.lineTo(72, 194); g.stroke(); });
    box(x, 0, z, Math.PI / 2, .7, 1.9, .1, '#1d3566'); const m = new THREE.Mesh(new THREE.PlaneGeometry(.66, 1.32), lam({ map: t })); m.position.set(x + .056, 1.2, z); m.rotation.y = Math.PI / 2; scene.add(m); addCircle(x, z, .45); }
}

// ---------------------------------------------------------------- Batch B（写真）：工学部・e-スクエア・教育学部まわり
// どの 面にも つかう 小さな 道具
function bbTools(K) {
  const { C } = K;
  const box = (x, y, z, ry, sx, sy, sz, col, G) => C(UNIT_BOX, mat(x, y, z, ry, sx, sy, sz), col, G);
  const at = (e, t, o = 0) => [lerp(e.a[0], e.b[0], t) + e.nx * o, lerp(e.a[1], e.b[1], t) + e.nz * o];
  const angOf = e => -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
  // 線 p→q に そって 箱（はば w、高さ h、下は y）
  const run = (p, q, y, h, w, col, G) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); box((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, -Math.atan2(q[1] - p[1], q[0] - p[0]), L, h, w, col, G); };
  // 面ごとに uv を メートルで つけた 箱（れんが・木の 板 など）
  const boxUV = (G, x, y, z, ry, w, h, d, s = 1) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(0, h / 2, 0);
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], U = g.attributes.uv;
    for (let i = 0; i < U.count; i++) { const f = Math.floor(i / 6), [a, b] = dims[f]; U.setXY(i, U.getX(i) * a / s, U.getY(i) * b / s); }
    G.add(g, mat(x, y, z, ry));
  };
  // 床・ひさしの 裏（下から 照らされないので すこし 自分で 光らせる）
  const sof = new Geo(true, false), done = () => { if (!sof.p.length) return; const m = new THREE.Mesh(sof.build(), lam({ vertexColors: true, side: THREE.DoubleSide, emissive: '#4a4a47' })); m.castShadow = m.receiveShadow = true; scene.add(m); };
  return { box, at, angOf, run, boxUV, sof, done };
}

// ---- 工学部：4号館の 2階ぶんの 柱の 列、3号館の 入口と 外階段、2号館の バルコニー
function buildKogakuB(K) {
  const { C, CYL } = K, { box, at, angOf, run, sof, done } = bbTools(K), byN = n => CAMPUS.buildings.find(b => b.n === n);
  // ---- 4号館（8階）：南の 正面。3階から上が 2.2m 前に 出て、その下は タイル張りの 柱と 2階の ガラスの 手すり
  const k4 = byN('工学部4号館');
  if (k4) {
    const e = edgesOf(k4.p, e => e.nz > .9 && e.L > 12)[0];
    if (e) {
      const D = 2.2, top = 2 * FLOOR, h = k4.f * FLOOR + .5, ry = angOf(e), SG = new Geo();
      skinEdge(SG, k4.p, e.a, e.b, D, top, h);
      const sm = new THREE.Mesh(SG.build(), seeThrough(lam({ map: facadeTex('kog4') }))); sm.castShadow = sm.receiveShadow = true; scene.add(sm);
      for (const t of [0, 1]) { const q = at(e, t, D / 2); box(q[0], top, q[1], ry, .16, h - top, D, '#9fa2a4'); }
      { const q = at(e, .5, D / 2); box(q[0], top - .5, q[1], ry, e.L, .5, D, '#a9acae', sof); box(q[0], h - .02, q[1], ry, e.L + .16, .92, D, '#9da0a2'); }
      const ts = [.025, .27, .515, .76, .975];
      ts.forEach((t, i) => {
        const q = at(e, t, D - .43); box(q[0], 0, q[1], ry, .86, top - .5, .86, '#8b8d8f');
        for (let y = .2; y < top - .6; y += .26) box(q[0], y, q[1], ry, .88, .035, .88, '#717375'); // タイルの めじ
        addBoxCol(q[0], q[1], .86, .86, -ry);
        if (i < ts.length - 1) { // 2階の バルコニー（床と ガラスの 手すり）
          const a = at(e, t, 0), b = at(e, ts[i + 1], 0), ux = (b[0] - a[0]), uz = (b[1] - a[1]), L = Math.hypot(ux, uz), m = at(e, (t + ts[i + 1]) / 2, 0);
          box(m[0] + e.nx * (D - .5) / 2, FLOOR - .3, m[1] + e.nz * (D - .5) / 2, ry, L - .9, .3, D - .5, '#c4c6c7', sof);
          box(m[0] + e.nx * (D - .78), FLOOR, m[1] + e.nz * (D - .78), ry, L - .9, 1.0, .07, '#eef1f2');
          box(m[0] + e.nx * (D - .78), FLOOR + 1.0, m[1] + e.nz * (D - .78), ry, L - .9, .06, .12, '#c9cdd0');
        }
      });
      const c0 = at(e, 0, 0), c1 = at(e, 1, 0), c2 = at(e, 1, D), c3 = at(e, 0, D); BLOCK.add([c0, c1, c2, c3], { k: 'b' });
      // 「工学部4号館」の 石の 銘板（左の 柱の 足もと）
      const q = at(e, .9, D + .9); box(q[0], 0, q[1], ry, 1.3, .75, .35, '#8c8a86'); C(UNIT_BOX, mat(q[0] + e.nx * .18, .2, q[1] + e.nz * .18, ry, 1.0, .4, .02), '#5a5955');
      addBoxCol(q[0], q[1], 1.3, .35, -ry);
    }
  }
  // ---- 3号館（6階）：南の 入口（ひさし・木の たて格子・タイルの 床・銘板）と 西の はしの 外階段
  const k3 = byN('工学部3号館'), d3 = k3 && DOORS.find(d => d.b === k3);
  if (k3 && d3) {
    const ry = Math.atan2(d3.nx, d3.nz), tx = -d3.nz, tz = d3.nx; // tx,tz: かべに そって（外から 見て 右→左）
    const P = (u, o) => [d3.x + tx * u + d3.nx * o, d3.z + tz * u + d3.nz * o];
    let q = P(0, 1.25); box(q[0], 3.3, q[1], ry, 7.6, .45, 2.5, '#cdc8bf', sof);
    for (const u of [-2.4, 0, 2.4]) { q = P(u, 1.6); box(q[0], 3.27, q[1], ry, .32, .04, .32, '#fff4d6'); }
    q = P(0, 1.2); box(q[0], .14, q[1], ry, 7.2, .05, 2.4, '#b4806a');
    const ws = 1; // 木の たて格子（ドアの 左）
    q = P(2.6 * ws, .25); box(q[0], .3, q[1], ry, 2.3, .12, .3, '#6c5a46');
    for (let k = 0; k < 16; k++) { q = P(2.6 * ws - 1.08 + k * .144, .3); box(q[0], .3, q[1], ry, .07, 2.85, .09, k % 2 ? '#b0885c' : '#a57d52'); }
    q = P(2.6 * ws, .25); addBoxCol(q[0], q[1], 2.3, .3, -ry);
    const pt = signTex(96, 384, (g, w, hh) => { g.fillStyle = '#3d3a36'; g.fillRect(0, 0, w, hh); g.fillStyle = '#efe9dc'; g.font = '700 44px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...'工学部3号館'].forEach((ch, i) => g.fillText(ch, w / 2, 40 + i * 60)); });
    q = P(1.25, .38); const pm = new THREE.Mesh(new THREE.PlaneGeometry(.32, 1.28), lam({ map: pt })); pm.position.set(q[0], 1.95, q[1]); pm.rotation.y = Math.atan2(d3.nx, d3.nz); scene.add(pm);
  }
  if (k3) { // 西の はしの 外階段（コンクリートの 手すりかべ、踊り場は 白い 手すり）
    const e = edgesOf(k3.p, e => e.nx < -.9 && e.L > 8)[0];
    if (e) {
      const zA = Math.min(e.a[1], e.b[1]) + 1.6, zB = zA + 7.0, xw = (e.a[0] + e.b[0]) / 2, D = 2.9, fl = k3.f - 1, wF = 1.35;
      const conc = '#d8d5ce', wh = '#f2f2ef', LF = zB - zA - 2.6, ang = Math.atan2(FLOOR / 2, LF), SL = Math.hypot(FLOOR / 2, LF);
      for (let k = 0; k < fl; k++) {
        const y0 = k * FLOOR, xo = xw - D + wF / 2, xi = xw - wF / 2 - .1;
        // 外がわの のぼり（北 → 南）、内がわの のぼり（南 → 北）
        C(UNIT_BOX, mat(xo, y0 + FLOOR / 4 - .12, (zA + zB) / 2, 0, wF, .22, SL, ang), conc);
        C(UNIT_BOX, mat(xi, y0 + FLOOR * 3 / 4 - .12, (zA + zB) / 2, 0, wF, .22, SL, -ang), conc);
        C(UNIT_BOX, mat(xo - wF / 2 + .06, y0 + FLOOR / 4 + .05, (zA + zB) / 2, 0, .12, 1.0, SL, ang), conc);
        box(xw - D / 2, y0 + FLOOR / 2 - .3, zA + .65, 0, D, .3, 1.3, conc); // 南の 踊り場
        if (k > 0) box(xw - D / 2, y0 - .3, zB - .65, 0, D, .3, 1.3, conc); // 北の 踊り場（各階）
        for (const [zz, yy] of [[zA + .03, y0 + FLOOR / 2], [zB - .03, y0 + FLOOR]]) if (yy > .5) { for (const dy of [.35, .7, 1.05]) box(xw - D / 2, yy + dy, zz, 0, D, .05, .05, wh); for (let x = xw - D + .05; x < xw; x += .7) box(x, yy, zz, 0, .05, 1.08, .05, wh); }
        box(xw - D + .03, y0 + FLOOR / 2, zA + .65, 0, .05, 1.08, 1.3, wh);
      }
      box(xw - D / 2, fl * FLOOR - .3, zB - .65, 0, D, .3, 1.3, conc);
      for (const z of [zA + .1, zB - .1]) box(xw - D + .12, 0, z, 0, .24, fl * FLOOR, .24, '#cfccc5');
      addBoxCol(xw - D / 2, (zA + zB) / 2, D, zB - zA, 0); BLOCK.add([[xw - D, zA], [xw, zA], [xw, zB], [xw - D, zB]], { k: 'b' });
    }
  }
  // ---- 2号館（6階）：北と 南の 長い かべに 各階の バルコニー（うすい 床と 茶色の 横手すり）、屋上の ひさし
  const k2 = byN('工学部2号館');
  if (k2) {
    const h = k2.f * FLOOR + .5;
    for (const e of edgesOf(k2.p, e => Math.abs(e.nz) > .9 && e.L > 7)) {
      const ry = angOf(e), m = at(e, .5, 0), L = e.L + .2;
      for (let k = 1; k <= k2.f; k++) {
        const y = k === k2.f ? h - .35 : k * FLOOR - .3, o = (k === k2.f ? .7 : .62);
        box(m[0] + e.nx * o, y, m[1] + e.nz * o, ry, L, .3, 1.25, '#dddbd5', sof);
        if (k === k2.f) continue;
        for (const dy of [.42, .66, .9, 1.06]) box(m[0] + e.nx * 1.18, y + .3 + dy, m[1] + e.nz * 1.18, ry, L, dy === 1.06 ? .05 : .07, dy === 1.06 ? .1 : .05, '#5b3a2c');
        const n = Math.max(1, Math.round(e.L / 1.8)); for (let i = 0; i <= n; i++) { const q = at(e, i / n, 1.18); box(q[0], y + .3, q[1], ry, .05, .82, .05, '#4d3226'); }
      }
    }
  }  done();
}

// ---- e-スクエア：れんがの ベンチ箱（木の 天板）、オレンジの パラソルの テーブル、御影石の ベンチ、街灯
function buildEsq(K) {
  const ES = CAMPUS.esq; if (!ES) return;
  const { C, CYL, free } = K, { box, boxUV } = bbTools(K);
  const BRK = (() => { const [c, g] = mk(128, 128); g.fillStyle = '#9b948a'; g.fillRect(0, 0, 128, 128); // れんが 0.21×0.06m（こげ茶〜赤茶）
    for (let y = 0, r = 0; y < 128; y += 8, r++) for (let x = (r % 2) * -14; x < 128; x += 28) { g.fillStyle = `hsl(${R(8, 20)},${R(25, 38)}%,${R(26, 38)}%)`; g.fillRect(x + 1, y + 1, 26, 6.5); }
    speckle(g, 128, 128, 500, () => `rgba(20,15,10,${R(.05, .15)})`); return tex(c, 1, 1); })();
  const WD = (() => { const [c, g] = mk(128, 128); for (let y = 0; y < 128; y += 16) { g.fillStyle = `hsl(${R(30, 36)},${R(45, 55)}%,${R(50, 58)}%)`; g.fillRect(0, y, 128, 15); g.fillStyle = 'rgba(90,60,30,.25)'; for (let k = 0; k < 4; k++) g.fillRect(0, y + R(2, 13), 128, .8); g.fillStyle = 'rgba(40,25,10,.6)'; g.fillRect(0, y + 15, 128, 1); } return tex(c, 1, 1); })(); // 木の 板（横むき）
  const BG = new Geo(), WG = new Geo();
  // ベンチ箱：れんがの 箱（高さ 0.45）に 木の 天板。大きい 箱と、それに そう 小さい 箱
  const bench = (x, z, ry, w, d, h = .45) => {
    boxUV(BG, x, 0, z, ry, w, h, d, .84);
    boxUV(WG, x, h, z, ry, w + .08, .06, d + .08, 1.28);
    addBoxCol(x, z, w + .1, d + .1, -ry); BLOCK.add(K.disc(x, z, Math.max(w, d) / 2 + .3, 10), { k: 'b' });
  };
  const groups = [[-198.5, 132.4, 0], [-186.5, 133.0, 0], [-175.8, 131.6, 0]];
  for (const [x, z, ry] of groups) { bench(x, z, ry, 5.2, 2.3, .5); bench(x + 1.2, z - 2.6, ry, 3.0, 1.05, .42); }
  bench(-206.6, 128.3, Math.PI / 2, 3.6, 1.6, .5); bench(-204.2, 126.1, 0, 2.6, 1.0, .42);
  const bm = new THREE.Mesh(BG.build(), lam({ map: BRK })); bm.castShadow = bm.receiveShadow = true; scene.add(bm);
  const wm = new THREE.Mesh(WG.build(), lam({ map: WD })); wm.castShadow = wm.receiveShadow = true; scene.add(wm);
  // オレンジの パラソルと 木の ピクニックテーブル
  for (const [x, z] of [[-192.4, 128.6], [-181.0, 128.4], [-203.0, 132.0], [-170.4, 130.0]]) {
    if (!free(x, z, 1.2)) continue;
    const ry = R(-.1, .1);
    for (const s of [-1, 1]) { C(UNIT_BOX, mat(x + Math.sin(ry) * s * .62, 0, z + Math.cos(ry) * s * .62, ry, .06, .72, .06), '#2a2b2e'); C(UNIT_BOX, mat(x + Math.sin(ry) * s * .9, .42, z + Math.cos(ry) * s * .9, ry, 1.7, .05, .32), '#b08455'); }
    C(UNIT_BOX, mat(x, .72, z, ry, 1.8, .05, .8), '#b98c5a'); C(UNIT_BOX, mat(x, .38, z, ry, 1.6, .05, 1.9), '#2a2b2e');
    C(CYL(.03, .03, 2.45, 8), mat(x, 0, z), '#e9e9e6');
    C(new THREE.ConeGeometry(1.45, .5, 8).translate(0, .25, 0), mat(x, 2.15, z, R(0, 1)), '#e0582f');
    C(new THREE.CylinderGeometry(1.45, 1.45, .14, 8, 1, true).translate(0, 2.08, 0), mat(x, 0, z, R(0, 1)), '#c94a26');
    addBoxCol(x, z, 1.8, 1.9, -ry);
  }
  // 北の 芝生の 帯：長い 御影石の ベンチ
  for (const [x, z, r] of [[-206.2, 121.9, .1], [-193.0, 122.4, -.08], [-190.0, 123.3, .2], [-177.5, 122.6, 0], [-173.0, 123.8, -.15]]) {
    if (!free(x, z, .9)) continue;
    C(UNIT_BOX, mat(x, 0, z, r, 2.3, .42, .46), '#aaa69e'); C(UNIT_BOX, mat(x, .42, z, r, 2.3, .02, .46), '#bdb9b1'); addBoxCol(x, z, 2.3, .46, -r);
  }
  // 細い 街灯
  for (const [x, z] of [[-213.4, 123.4], [-188.0, 136.4], [-165.2, 125.0]]) { if (!free(x, z, .4)) continue; C(CYL(.06, .08, 4.6, 8), mat(x, 0, z), '#8d9399'); C(UNIT_BOX, mat(x, 4.6, z, 0, .5, .12, .22), '#8d9399'); C(UNIT_BOX, mat(x, 4.55, z, 0, .4, .04, .16), '#fff6dc'); addCircle(x, z, .12); }
}

// ---- 教育学部：本館の 東の かべ（ルーバー・ガラスの 階段）、本館と 2号館の 渡りろうか、2号館の バルコニー、3号館の 1階の ルーバー、松の 庭、柵の 駐車場
function buildEdu(K) {
  const { C, CYL, free } = K, { box, at, angOf, run, sof, done } = bbTools(K), byN = n => CAMPUS.buildings.find(b => b.n === n);
  const hon = byN('教育学部本館'), b2 = byN('教育学部2号館'), b3 = byN('教育学部3号館');
  const LV = '#8b4a33', LV2 = '#7a3f2b';
  const louver = (e, t0, t1, y0, y1, o = .28, step = .22) => { const ry = angOf(e), a = at(e, t0, o), b = at(e, t1, o), L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; for (let y = y0; y < y1; y += step) box(m[0], y, m[1], ry, L, step * .55, .16, LV); for (const q of [a, b]) box(q[0], y0, q[1], ry, .08, y1 - y0, .2, LV2); };
  if (hon) {
    const h = hon.f * FLOOR + .5, e = edgesOf(hon.p, e => e.nx > .9 && e.L > 25)[0];
    if (e) {
      const south = e.a[1] > e.b[1] ? 0 : 1, T = t => south === 0 ? t : 1 - t; // t=0 が 南の はし
      // 赤茶の たてルーバー 2本（2〜4階）
      for (const t of [.4, .53]) { const u = 1.15 / e.L; louver(e, T(t - u / 2), T(t + u / 2), FLOOR, h - .7, .3, .2); }
      // 南の はしの ガラスの 階段室（すこし 黄色い ガラス）
      const [gc, gg] = mk(64, 128); const gr = gg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#5f6a62'); gr.addColorStop(.6, '#b9b48a'); gr.addColorStop(1, '#6c7268'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 128); gg.fillStyle = '#d9dad6'; gg.fillRect(0, 0, 3, 128); gg.fillRect(0, 0, 64, 4); gg.fillRect(0, 62, 64, 3);
      const GG = new Geo(), uS = 4.4 / e.L; skinEdge(GG, hon.p, e.a, e.b, .14, .2, h - .3, Math.min(T(0), T(uS)), Math.max(T(0), T(uS)));
      const nf = edgesOf(hon.p, f => f.nz > .9 && f.L > 2 && f.L < 5 && Math.abs(f.mx - e.mx) < 6)[0]; if (nf) skinEdge(GG, hon.p, nf.a, nf.b, .14, .2, h - .3);
      const gmm = new THREE.Mesh(GG.build(), seeThrough(lam({ map: tex(gc, 1 / 1.4, 1 / FLOOR), emissive: '#3a3a28', emissiveIntensity: .12 }))); scene.add(gmm);
      // 東の 植えこみ：仕立てた 松と まるい 木、入口の ソテツ
      for (const [t, o] of [[.22, 3.2], [.36, 3.0], [.62, 3.4], [.8, 3.1]]) { const q = at(e, T(t), o); if (lawn(q[0], q[1]) && free(q[0], q[1], 1.2)) niwaki(K, q[0], q[1], R(2.2, 3.0)); }
      for (const [t, o] of [[.3, 2.4], [.48, 2.6], [.7, 2.3], [.9, 2.6]]) { const q = at(e, T(t), o); if (lawn(q[0], q[1]) && free(q[0], q[1], .9)) { C(new THREE.SphereGeometry(.8, 10, 7), mat(q[0], .55, q[1], 0, 1, .8, 1), '#3f6f36'); addCircle(q[0], q[1], .6); } }
      const dr = DOORS.find(d => d.b === hon && d.nx > .9); if (dr) { const x = dr.x + 5.6, z = dr.z - 7.4; if (lawn(x, z) && free(x, z, 1)) sotetsu(K, x, z); }
    }
  }
  // 本館と 2号館の あいだ：2・3・4階の 渡りろうか（うすい 黄土色の パネルの 手すり）
  if (hon && b2) {
    const n = edgesOf(hon.p, e => e.nz < -.9 && e.L > 8 && e.mz < -150)[0], s = edgesOf(b2.p, e => e.nz > .9 && e.L > 30 && e.mz > -172)[0];
    if (n && s) {
      const x0 = -66.0, x1 = -62.6, zN = n.mz, zS = s.a[1] + (s.b[1] - s.a[1]) * (x0 - s.a[0]) / (s.b[0] - s.a[0]), L = zN - zS, zm = (zN + zS) / 2, xm = (x0 + x1) / 2;
      for (let k = 1; k < hon.f; k++) {
        const y = k * FLOOR;
        box(xm, y - .55, zm, 0, x1 - x0, .55, L + .2, '#d2d0ca', sof);
        box(xm, y - .62, zm, 0, x1 - x0 - .5, .08, L, '#b9b7b1');
        for (const x of [x0 + .05, x1 - .05]) { box(x, y, zm, 0, .06, 1.12, L, '#cfc79a'); box(x, y + 1.12, zm, 0, .12, .07, L + .1, '#9a9b98'); for (let z = zS + .1; z < zN; z += 1.9) box(x, y, z, 0, .1, 1.12, .08, '#9a9b98'); }
        if (k === hon.f - 1) box(xm, y + 2.75, zm, 0, x1 - x0 + .5, .22, L + .3, '#c9c7c1', sof);
        if (k === hon.f - 1) for (const x of [x0 + .1, x1 - .1]) for (const z of [zS + .3, zN - .3]) box(x, y + 1.12, z, 0, .1, 1.63, .1, '#9a9b98');
      }
    }
  }
  // 2号館（5階）：南の 長い かべに 各階の バルコニー（床・こしかべ・柱の ひれ・白い X の すじかい）と 深い のき
  if (b2) {
    const h = b2.f * FLOOR + .5;
    for (const e of edgesOf(b2.p, e => e.nz > .9 && e.L > 20)) {
      const ry = angOf(e), m = at(e, .5, 0), L = e.L + .1, D = 1.5, nB = Math.max(1, Math.round(e.L / 6.4));
      for (let k = 1; k < b2.f; k++) {
        const y = k * FLOOR;
        box(m[0] + e.nx * D / 2, y - .32, m[1] + e.nz * D / 2, ry, L, .32, D, '#d3d1cb', sof);
        box(m[0] + e.nx * (D - .08), y, m[1] + e.nz * (D - .08), ry, L, 1.0, .16, '#c6c4be');
        box(m[0] + e.nx * (D - .08), y + 1.0, m[1] + e.nz * (D - .08), ry, L + .02, .06, .22, '#d8d6d1');
        for (let i = 0; i < nB; i++) if ((i + k) % 2 === 0) { // 白い X の すじかい（かべの すこし 前）
          const a = at(e, (i + .1) / nB, .35), b = at(e, (i + .9) / nB, .35), Lb = Math.hypot(b[0] - a[0], b[1] - a[1]), xm = (a[0] + b[0]) / 2, zm = (a[1] + b[1]) / 2, an = Math.atan2(FLOOR - .5, Lb), dl = Math.hypot(FLOOR - .5, Lb);
          for (const sg of [1, -1]) C(UNIT_BOX, mat(xm, y + .25 + (FLOOR - .5) / 2, zm, ry, dl, .14, .14, 0, sg * an).multiply(new THREE.Matrix4().makeTranslation(0, -.5, 0)), '#e9ebe8');
        }
      }
      for (let i = 0; i <= nB; i++) { const q = at(e, i / nB, D / 2); box(q[0], FLOOR - .32, q[1], ry, .22, h - FLOOR, D, '#cbc9c3'); }
      box(m[0] + e.nx * (D + .3) / 2, h - .15, m[1] + e.nz * (D + .3) / 2, ry, L + 1.2, .3, D + .3 + .1, '#d7d5cf', sof);
      box(m[0] + e.nx * (D + .32), h - .45, m[1] + e.nz * (D + .32), ry, L + 1.2, .6, .1, '#e1dfda');
    }
  }
  // 3号館（6階）：南の かべの 1階に 赤茶の 横ルーバー、たてどい
  if (b3) {
    const e = edgesOf(b3.p, e => e.nz > .9 && e.L > 20)[0];
    if (e) {
      const west = e.a[0] < e.b[0] ? 0 : 1, T = t => west === 0 ? t : 1 - t;
      const a = Math.min(T(.24), T(.5)), b = Math.max(T(.24), T(.5)); louver(e, a, b, .95, 3.35, .2, .2);
      const h = b3.f * FLOOR + .5; for (const t of [.23, .62]) { const q = at(e, T(t), .14); C(CYL(.07, .07, h - .3, 8), mat(q[0], 0, q[1]), '#d9cfc0'); }
    }
  }
  // 本館の 中庭：松の 庭（仕立てた 松・大きな 黒松・まるい 木・茶色の ベンチ）
  if (hon) {
    const cx = -104, cz = -145;
    const okAt = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, c]) => lawn(x + a, z + c)) && free(x, z, r) && !TOP.near(x, z, r * .7);
    let n = 0;
    for (const [x, z] of [[-129, -150], [-121, -137], [-112, -148], [-96, -147], [-93, -135], [-82, -152], [-110, -133], [-128, -133], [-86, -140]]) {
      for (let t = 0; t < 6; t++) { const X = x + R(-2, 2), Z = z + R(-2, 2); if (okAt(X, Z, 1.6)) { niwaki(K, X, Z, R(2.3, 3.3)); n++; break; } }
    }
    for (const [x, z] of [[-118, -152], [-100, -137]]) for (let t = 0; t < 8; t++) { const X = x + R(-3, 3), Z = z + R(-3, 3); if (okAt(X, Z, 2.4)) { niwaki(K, X, Z, R(4.6, 5.4), true); break; } }
    for (const [x, z] of [[-124, -145], [-104, -150], [-90, -146], [-115, -135], [-98, -132]]) for (let t = 0; t < 6; t++) { const X = x + R(-2, 2), Z = z + R(-2, 2); if (okAt(X, Z, 1.2)) { C(new THREE.SphereGeometry(1, 12, 8), mat(X, .2, Z, 0, R(1, 1.5), R(.8, 1.05), R(1, 1.4)), pick(['#3c6a33', '#45763a', '#365f2f'])); addCircle(X, Z, 1); BLOCK.add(K.disc(X, Z, 1.4, 10), { k: 'b' }); break; } }
    for (const [x, z] of [[-117, -144], [-108, -141], [-99, -152], [-90, -150], [-124, -138], [-104, -133], [-87, -136], [-130, -144]]) for (let t = 0; t < 6; t++) {
      const X = x + R(-1.5, 1.5), Z = z + R(-1.5, 1.5); if (!okAt(X, Z, 1.1)) continue;
      const ry = Math.atan2(cx - X, cz - Z) + R(-.4, .4); woodBench(K, X, Z, ry); break;
    }
  }
  // 柵で かこった 駐車場（白い 金網、コンクリートの 立ちあがり）
  const pk = CAMPUS.layers.parking.find(p => { const b = bbox(p); return b.x0 > -44 && b.x1 < -34 && b.z0 > -154 && b.z1 < -132; });
  if (pk) {
    const b = bbox(pk), x0 = b.x0 - .7, x1 = b.x1 + .7, z0 = b.z0 - .7, z1 = b.z1 + .7, gap = [(x0 + x1) / 2 - 1.9, (x0 + x1) / 2 + 1.9];
    const FG = new Geo(true, false), segs = [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [gap[1], z1]], [[gap[0], z1], [x0, z1]], [[x0, z1], [x0, z0]]];
    const [mc, mg] = mk(64, 64); mg.strokeStyle = '#f4f5f4'; mg.lineWidth = 2.2; for (let x = 0; x <= 64; x += 16) { mg.beginPath(); mg.moveTo(x, 0); mg.lineTo(x, 64); mg.stroke(); } for (let y = 0; y <= 64; y += 32) { mg.beginPath(); mg.moveTo(0, y); mg.lineTo(64, y); mg.stroke(); }
    const MG = new Geo();
    for (const [p, q] of segs) {
      run(p, q, 0, .3, .18, '#c9c6bf', FG);
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 2)); for (let i = 0; i <= n; i++) { const x = lerp(p[0], q[0], i / n), z = lerp(p[1], q[1], i / n); C(CYL(.035, .035, 1.5, 6), mat(x, .3, z), '#f2f3f2', FG); }
      run(p, q, 1.42, .05, .06, '#f2f3f2', FG);
      const dx = q[0] - p[0], dz = q[1] - p[1], nx = -dz / L, nz = dx / L; MG.tri([p[0], .3, p[1]], [q[0], .3, q[1]], [q[0], 1.45, q[1]], [nx, 0, nz], [0, 0], [L, 0], [L, 1.15]); MG.tri([p[0], .3, p[1]], [q[0], 1.45, q[1]], [p[0], 1.45, p[1]], [nx, 0, nz], [0, 0], [L, 1.15], [0, 1.15]);
      addSeg(p[0], p[1], q[0], q[1]);
    }
    scene.add(new THREE.Mesh(FG.build(), lam({ vertexColors: true })));
    scene.add(new THREE.Mesh(MG.build(), lam({ map: tex(mc, 1 / .6, 1 / .6), transparent: true, alphaTest: .3, side: THREE.DoubleSide })));
    const st = signTex(256, 128, (g, w, hh) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#2a2a2a'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, hh - 8); g.fillStyle = '#c0392b'; g.font = '800 36px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.fillText('駐車禁止', w / 2, 52); g.fillStyle = '#2a2a2a'; g.font = '700 24px "M PLUS Rounded 1c",sans-serif'; g.fillText('関係者以外', w / 2, 96); });
    for (const x of [x0 + 2.2, x0 + 4.6]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.62, .31), lam({ map: st, side: THREE.DoubleSide })); m.position.set(x, 1.0, z0 - .05); scene.add(m); }
  }  done();
}
// 仕立てた 松（くねった みき、平たい 葉の かたまり）。big で 大きな 黒松
function niwaki(K, x, z, s, big) {
  const { C } = K, lean = R(-.25, .25), dir = R(0, TAU), th = s * (big ? 1.15 : .8), trunk = '#5b4736', leaf = ['#2c5530', '#335f35', '#29502c'];
  const tx = Math.cos(dir) * Math.sin(lean) * th, tz = Math.sin(dir) * Math.sin(lean) * th;
  C(new THREE.CylinderGeometry(.11 * s / 2.6 * (big ? 1.4 : 1), .2 * s / 2.6 * (big ? 1.5 : 1), th, 7).translate(0, th / 2, 0), mat(x, 0, z, 0, 1, 1, 1, Math.sin(dir) * lean, -Math.cos(dir) * lean), trunk);
  const top = [x + tx, th * Math.cos(lean), z + tz], n = big ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1), y = th * (.45 + f * .55), a = dir + i * 2.3 + R(-.4, .4), d = s * (.55 - f * .35) * (big ? 1.1 : 1), px = x + tx * (y / th) + Math.cos(a) * d, pz = z + tz * (y / th) + Math.sin(a) * d, rr = s * (.42 - f * .12) * (big ? 1.15 : 1);
    const bx = x + tx * (y / th), bz = z + tz * (y / th), bl = Math.hypot(px - bx, pz - bz);
    C(UNIT_BOX, mat((bx + px) / 2, y - .25, (bz + pz) / 2, -Math.atan2(pz - bz, px - bx), bl, .09, .09, 0, .15), trunk);
    C(new THREE.SphereGeometry(1, 10, 6), mat(px, y, pz, R(0, TAU), rr * 1.25, rr * .42, rr), pick(leaf));
  }
  C(new THREE.SphereGeometry(1, 10, 6), mat(top[0], top[1] + .1, top[2], 0, s * .28, s * .16, s * .26), pick(leaf));
  addCircle(x, z, big ? .4 : .25); BLOCK.add(K.disc(x, z, s * .55, 10), { k: 'b' });
}
// ソテツ
function sotetsu(K, x, z) {
  const { C } = K; C(new THREE.CylinderGeometry(.22, .28, 1.0, 8).translate(0, .5, 0), mat(x, 0, z), '#6b5a43');
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; C(UNIT_BOX, mat(x + Math.cos(a) * .7, 1.0, z + Math.sin(a) * .7, -a, 1.5, .05, .22, 0, .45), i % 2 ? '#3e6a2e' : '#4a7a36'); }
  addCircle(x, z, .35); BLOCK.add(K.disc(x, z, 1.4, 10), { k: 'b' });
}
// 茶色の 木の ベンチ（黒い 脚、背もたれ）
function woodBench(K, x, z, ry) {
  const { C } = K, s = Math.sin(ry), c = Math.cos(ry), P = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  for (const u of [-.72, .72]) { const q = P(u, 0); C(UNIT_BOX, mat(q[0], 0, q[1], ry, .06, .44, .5), '#2a2b2d'); const b = P(u, -.24); C(UNIT_BOX, mat(b[0], .44, b[1], ry, .06, .46, .06), '#2a2b2d'); }
  for (let k = 0; k < 3; k++) { const q = P(0, -.18 + k * .15); C(UNIT_BOX, mat(q[0], .44, q[1], ry, 1.62, .04, .12), '#8a4a2e'); }
  for (let k = 0; k < 3; k++) { const q = P(0, -.26); C(UNIT_BOX, mat(q[0], .58 + k * .13, q[1], ry, 1.62, .1, .03), '#8a4a2e'); }
  addBoxCol(x, z, 1.7, .6, -ry); BLOCK.add(K.disc(x, z, 1.1, 8), { k: 'b' });
}

function buildPaths() {
  const polys = [];
  const lay = (pts, w) => { for (const q of pathPolys(pts, w)) { TOP.add(q, { k: 'top' }); polys.push(q); CAMPUS.layers.paveTop.push(q); } NEWPATHS.push({ p: pts, w }); };
  for (const q of PATHS) lay(q.p, q.w);
  // 芝生に 面した 入口：まっすぐ 前へ 道を のばして、いちばん近い 舗装まで つなぐ
  for (const d of CAMPUS.doors) {
    if (d.extra || !lawn(d.x + d.nx * 1.4, d.z + d.nz * 1.4)) continue;
    let t = 1.4, ok = false;
    for (; t < 45; t += .5) { const x = d.x + d.nx * t, z = d.z + d.nz * t; if (!lawn(x, z)) { ok = inCampus(x, z) || !!TOP.hit(x, z); break; } if (BLD.near(x, z, .6)) break; }
    if (ok) lay([[d.x + d.nx * .3, d.z + d.nz * .3], [d.x + d.nx * (t + 1.2), d.z + d.nz * (t + 1.2)]], 3.0);
  }
  if (polys.length) { const m = new THREE.Mesh(flat(polys, .135), groundMat(TX.pave, 4)); m.receiveShadow = true; scene.add(m); }
}

// ---------------------------------------------------------------- エレベーター（工学部本館の中）
let ELEV = null;
const elevBtns = () => [...document.querySelectorAll('#elev .elevF')];
function openElev() {
  if (state !== 'play' || !room || !room.elev) return;
  state = 'menu'; menuNpc = null; freeze(); show('#touch', false);
  const cur = room.flOf(player.y);
  $('#elevNow').textContent = `いまは ${cur + 1}F`;
  elevBtns().forEach(b => { const f = +b.dataset.f; b.disabled = f === cur; b.classList.toggle('now', f === cur); });
  show('#elev', true);
  const first = elevBtns().find(b => !b.disabled); if (first) first.focus();
}
function closeElev(to) {
  if ($('#elev').classList.contains('hide')) return;
  show('#elev', false);
  if (to === null || !room || to === room.flOf(player.y)) { menuDone(); return; }
  startRide(to);
}
elevBtns().forEach(b => b.addEventListener('click', e => { e.stopPropagation(); closeElev(+b.dataset.f); }));
$('#elevClose').addEventListener('click', e => { e.stopPropagation(); closeElev(null); });
addEventListener('keydown', e => {
  if ($('#elev').classList.contains('hide')) return;
  const m = /^(Digit|Numpad)([1-3])$/.exec(e.code);
  if (m) { e.preventDefault(); e.stopImmediatePropagation(); closeElev(+m[2] - 1); } else if (e.code === 'Escape' || e.code === 'KeyB') { e.preventDefault(); e.stopImmediatePropagation(); closeElev(null); }
});
const easeIO = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
function startRide(to) {
  const E = room.elev, FHr = room.FH, from = room.flOf(player.y), c0 = E.carY, fy = from * FHr, ty = to * FHr;
  state = 'elev'; freeze(); show('#touch', false);
  const walk = (ax, az, bx, bz) => (k) => { const x = lerp(ax, bx, k), z = lerp(az, bz, k); ELEV.sp = Math.hypot(bx - ax, bz - az) / ELEV.cur.d; if (Math.hypot(bx - ax, bz - az) > .05) player.ry = Math.atan2(bx - ax, bz - az); player.x = x; player.z = z; };
  const seq = [];
  if (Math.abs(c0 - fy) > .01) seq.push({ d: Math.abs(c0 - fy) / FHr * .8 + .3, f: k => E.setCar(lerp(c0, fy, easeIO(k))) }); // かごを よぶ
  seq.push({ d: .45, f: k => E.door(from, k) });
  seq.push({ d: .35, f: walk(player.x, player.z, E.x, E.zOut) });
  seq.push({ d: .55, f: walk(E.x, E.zOut, E.x, E.zIn) });
  seq.push({ d: .45, f: k => { E.door(from, 1 - k); ELEV.sp = 0; let da = 0 - player.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); player.ry += da * Math.min(1, k * 1.5); } });
  seq.push({ d: Math.abs(to - from) * 1.05 + .5, f: k => { const y = lerp(fy, ty, easeIO(k)); E.setCar(y); player.y = y; ELEV.sp = 0; } });
  seq.push({ d: .45, f: k => E.door(to, k) });
  seq.push({ d: .6, f: walk(E.x, E.zIn, E.x, E.zOut) });
  seq.push({ d: .4, f: k => { E.door(to, 1 - k); ELEV.sp = 0; } });
  ELEV = { seq, i: 0, t: 0, to, sp: 0, cur: seq[0] };
}
function updateElev(dt) {
  if (!ELEV || !room) { state = 'play'; return; }
  const s = ELEV.seq[ELEV.i]; ELEV.cur = s; ELEV.t += dt; const k = Math.min(1, ELEV.t / s.d); s.f(k);
  hero.root.position.set(player.x, .1 + player.y, player.z); hero.root.rotation.y = player.ry; hero.shadow.position.y = .02; hero.shadow.scale.setScalar(1);
  animChar(hero, dt, ELEV.sp, false, T);
  if (k >= 1) { ELEV.i++; ELEV.t = 0; if (ELEV.i >= ELEV.seq.length) { const to = ELEV.to; ELEV = null; player.gy = player.y; state = 'play'; if (isTouch) show('#touch', true); canvas.focus(); locate(); toast(`${to + 1}F ${room.flNames[to]}に ついた`); } }
}
// 工学部本館の 人と 話す
function roomTalk(q) {
  if (state !== 'play') return;
  state = 'talk'; freeze(); TALK.n = null; TALK.x = q.x; TALK.z = q.z;
  speaker(q.name, q.sub, q.col);
  say(q.lines.map(t => ({ t })));
}

// ---------------------------------------------------------------- 工学部本館：エヒメ1号の 花束 → 青い自販機 → 地下室（デバッグ用の 部屋）
const VEND_SPOT = { x: 10.9, z: 7.02, ry: -Math.PI / 2 }; // 1階の 青い自販機の 前
const SPECIAL = {
  robot: { far: 9, act: () => '話しかける', go: robotTalk },
  vend: { far: 5, act: () => hasKey('hana') ? '花束を入れる' : '調べる', go: vendTalk },
  term: { far: 8, act: () => isMaxed() && P.dbg.st ? 'もとにもどす' : '操作する', go: termTalk },
  boots: { far: 8, act: () => !P.gear.jet ? '手に入れる' : equipped('jet') ? 'はずす' : 'そうびする', go: bootsTalk },
  warp: { far: 7, act: () => '1Fへ もどる', go: () => { if (state === 'play') warpTo('kogaku', VEND_SPOT, '工学部本館 1Fに もどった'); } },
  money: { far: 8, act: () => isRich() ? 'もとにもどす' : '操作する', go: moneyTalk },
  coopShop: { far: 9, act: () => '買いものする', go: coopShopTalk },
  gate: { far: 10, act: () => 'チケットを使う', go: gateTalk },
  ticketM: { far: 6, act: () => '食券を買う', go: ticketTalk },
  haruko: { far: 9, act: () => MEAL && MEAL.stage === 'ticket' ? '食券をわたす' : '話しかける', go: harukoTalk },
  returnT: { far: 6, act: () => MEAL && MEAL.stage === 'done' ? 'トレーを返す' : '見る', go: returnTalk },
  rankBoard: { far: 6, act: () => '見る', go: boardTalk },
  lecture: { far: 10, act: () => '授業を受ける', go: lectureTalk },
  ghost: { far: 9, act: () => 'おばけ迷路', go: ghostTalk },
  online: { far: 9, act: () => 'オンライン対戦', go: onlineTalk },
  rival: { far: 9, act: () => 'ランクアップ戦', go: rivalTalk, hide: () => !rivalFor(), name: () => { const r = rivalFor(); return r ? r.name : ''; } },
};
const chime = () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .2, i * .08));
const ans = f => () => { dlg.ask = false; f(); }; // 「はい」のあとに 続けて しゃべるとき
function talkTo(q) { if (state !== 'play') return false; state = 'talk'; freeze(); TALK.n = null; TALK.x = q.x; TALK.z = q.z; speaker(q.name, q.sub, q.col); return true; }
function robotTalk(q) {
  if (!talkTo(q)) return;
  if (hasKey('hana')) { say([{ t: 'ピピッ。ハナタバハ モウ ワタシマシタ。\n1カイノ アオイ ジハンキヲ シラベテ ミテ クダサイ。' }]); return; }
  say([{ t: 'ピピッ！ コンニチハ。\nワタシハ ロボット「エヒメ1号」デス。' }, { t: 'キョウハ アナタニ プレゼントガ アリマス。\nコノ ハナタバヲ ウケトッテ クダサイ。', ask: true, yes: 'うけとる', no: 'いらない' }]);
  dlg.onYes = ans(() => { giveKey('hana'); chime(); say([{ t: '（💐 花束を もらった！）' }, { t: 'ピピ……。ソノ ハナタバ、\n1カイノ アオイ ジハンキガ ホシガッテ イルヨウデス……。' }], () => toast('💐 花束を 手に入れた')); });
  dlg.onNo = () => say([{ t: 'ピ……。ザンネン デス。\nホシクナッタラ マタ キテ クダサイ。' }]);
}
function vendTalk(q) {
  if (!talkTo(q)) return;
  if (!hasKey('hana')) { say([{ t: '青い 自動販売機だ。' }, { t: 'よく見ると、お金を入れる ところの 下に\n花の形をした ふしぎな 穴が ある……。' }]); return; }
  say([{ t: '青い 自動販売機だ。\n花の形をした ふしぎな 穴が ある……。' }, { t: '花束を 入れてみる？', ask: true, yes: '入れる', no: 'やめておく' }]);
  dlg.onYes = ans(() => { tone(330, .25, 0, 'square', .05); tone(220, .3, .2, 'square', .05);
    say([{ t: 'ガコン！ ……ウィーン……\n（自販機の 中から 青い光が あふれだした！）' }], () => { takeKey('hana'); warpTo('base', ROOMS.base.spawn, '工学部本館 地下室に ワープした！'); }); });
  dlg.onNo = () => say([{ t: '（花束は 大事に もっておこう）' }]);
}
function termTalk(q) {
  if (!talkTo(q)) return;
  const back = P.dbg.st;
  if (isMaxed() && back) {
    say([{ t: 'ピッ。いまは デバッグで 能力が 全部 100に なっている。' }, { t: `もとの 能力に もどす？\n（スピード ${back.spd}・スタミナ ${back.sta}・リズム ${back.rhy}）`, ask: true, yes: 'もとにもどす', no: 'このまま' }]);
    dlg.onYes = ans(() => { debugRestore(); tone(523, .15); tone(392, .2, .1); say([{ t: '能力を もとに もどした。' }], () => toast('能力を もとに もどした')); });
    dlg.onNo = () => say([{ t: 'ピッ。100の ままに しておく。' }]);
  } else if (isMaxed()) say([{ t: 'ピッ。能力は もう 全部 100だ。\nデバッグを つかう ひつようは ないみたいだ。' }]);
  else {
    say([{ t: 'ピッ。DEBUG CONSOLE ──\n能力を 調整する 開発用の 端末だ。' }, { t: `スピード・スタミナ・リズムを 全部 100に する？\n（いま ${P.st.spd}・${P.st.sta}・${P.st.rhy}。あとで もとに もどせる）`, ask: true, yes: '全部100にする', no: 'やめる' }]);
    dlg.onYes = ans(() => { debugMax(); chime(); say([{ t: '⚡ 能力が 全部 100に なった！\n（もう一度 端末を さわると もとに もどせる）' }], () => toast('⚡ 能力が 全部 100に なった！')); });
    dlg.onNo = () => say([{ t: 'ピッ。キャンセルした。' }]);
  }
}
function bootsTalk(q) {
  if (!talkTo(q)) return;
  if (!P.gear.jet) {
    say([{ t: 'ガラスケースの 中に ブーツが ういている……。\n「ジェットブーツ（試作品・デバッグ用）」' }, { t: 'あしに そうびすると、外のマップを 走る はやさが 1.8倍に なる。\n（かけっこの 能力は かわらない）', ask: true, yes: '手に入れる', no: 'やめておく' }]);
    dlg.onYes = ans(() => { giveGear('jet'); chime(); say([{ t: '🚀 ジェットブーツを 手に入れて、あしに そうびした！' }, { t: '外に 出て 走ってみよう。\nバッグの「そうび」で いつでも つけはずし できるよ。' }], () => toast('🚀 ジェットブーツを そうびした')); });
    dlg.onNo = () => say([{ t: '（いまは やめておこう）' }]);
    return;
  }
  const on = equipped('jet');
  say([{ t: on ? 'ジェットブーツを そうびしている。\nはずす？' : 'ジェットブーツは もっている。\nそうびする？', ask: true, yes: on ? 'はずす' : 'そうびする', no: 'このまま' }]);
  dlg.onYes = () => { equip('jet', !on); tone(on ? 520 : 880, .08); endTalk(); toast(on ? 'ジェットブーツを はずした' : '🚀 ジェットブーツを そうびした'); };
  dlg.onNo = () => endTalk();
}
// ---------------------------------------------------------------- 工学部本館 地下室：マネー端末（コイン・ポイントを カンストに／もとにもどす）
function moneyTalk(q) {
  if (!talkTo(q)) return;
  if (isRich()) {
    const m = P.dbg.money;
    say([{ t: `ピッ。いまは デバッグで コインと ポイントが ふえている。\n（ふやした分：コイン ${m.ec}・ポイント ${m.ep}）` }, { t: 'ふやした分を へらして もとに もどす？\n（使ってしまって たりなくても 0より 下には ならない）', ask: true, yes: 'もとにもどす', no: 'このまま' }]);
    dlg.onYes = ans(() => { debugMoneyRestore(); tone(523, .15); tone(392, .2, .1); say([{ t: `もとに もどした。\nいまは コイン ${P.ec}・ポイント ${P.ep}。` }], () => toast('コイン・ポイントを もとに もどした')); });
    dlg.onNo = () => say([{ t: `ピッ。${MAXMONEY}の ままに しておく。` }]);
  } else if (P.ec >= MAXMONEY && P.ep >= MAXMONEY) say([{ t: `ピッ。コインも ポイントも もう 上限（${MAXMONEY}）だ。` }]);
  else {
    say([{ t: 'ピッ。MONEY CONSOLE ──\nエレクトロコインと 電気ポイントを 調整する 開発用の 端末だ。' }, { t: `コインと ポイントを 上限の ${MAXMONEY}に する？\n（いま コイン ${P.ec}・ポイント ${P.ep}。あとで もとに もどせる）`, ask: true, yes: 'カンストさせる', no: 'やめる' }]);
    dlg.onYes = ans(() => { debugMoney(); chime(); say([{ t: `💰 コインと ポイントが ${MAXMONEY}に なった！\n（もう一度 端末を さわると もとに もどせる）` }], () => toast(`💰 コイン・ポイントが ${MAXMONEY}に なった！`)); });
    dlg.onNo = () => say([{ t: 'ピッ。キャンセルした。' }]);
  }
}

// ---------------------------------------------------------------- えらぶ画面（旅行チケット・食券）
let PICK = null;
const escH = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function openPick(o) {
  if (state !== 'play' && state !== 'talk') return;
  if (state === 'talk') endTalk();
  PICK = o; state = 'menu'; menuNpc = o.face || null; freeze(); show('#touch', false);
  const av = $('#pkAv'); av.textContent = o.av || ''; av.style.background = o.avBg || '#2f74c0';
  $('#pkTitle').textContent = o.title; $('#pkSub').textContent = o.sub || ''; $('#pkSay').textContent = o.say || '';
  const list = $('#pkList');
  list.innerHTML = o.items.map((it, i) => `<div class="mItem${it.cls ? ' ' + it.cls : ''}"><i class="mIc" style="background:${it.bg || '#eef1f6'}">${it.icon}</i><div class="mTx"><b>${escH(it.name)}</b><small>${escH(it.desc || '')}</small>${it.extra || ''}</div><button class="mBtn${it.alt ? ' alt' : ''}" data-i="${i}"${it.disabled ? ' disabled' : ''}>${it.btn || '<span>えらぶ</span>'}</button></div>`).join('');
  list.querySelectorAll('.mBtn').forEach(b => b.onclick = e => { e.stopPropagation(); closePick(o.items[+b.dataset.i]); });
  list.scrollTop = 0; show('#pick', true);
  const f = list.querySelector('.mBtn:not([disabled])'); (f || $('#pkClose')).focus();
}
function closePick(picked) {
  if (!PICK) return; const o = PICK; PICK = null; show('#pick', false);
  state = 'play'; menuNpc = null; if (isTouch) show('#touch', true); canvas.focus();
  if (picked && o.onPick) o.onPick(picked); else if (!picked && o.onClose) o.onClose();
}
$('#pkClose').onclick = () => closePick(null);
$('#pick').addEventListener('pointerdown', e => { if (e.target.id === 'pick') closePick(null); });
addEventListener('keydown', e => { if (PICK && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePick(null); } }, true);
const coinTag = n => `<span class="mPr">${ICON.coin}${n}</span>`;

// ---------------------------------------------------------------- 生協ショップ：レジ（ミカさん）と 出発ゲート（ソラさん）
function coopShopTalk(q) {
  if (state !== 'play') return;
  state = 'menu'; menuNpc = { x: q.x, z: q.z }; freeze(); show('#touch', false);
  openCoop(menuDone);
}
const facePos = q => q.c ? { x: q.c.root.position.x, z: q.c.root.position.z } : { x: q.x, z: q.z };
const tripTickets = () => ITEMS.filter(i => i.kind === 'trip' && P.inv[i.id] > 0);
function gateTalk(q) {
  if (!talkTo({ ...q, ...facePos(q), name: 'ソラさん', sub: '出発ゲートの ツアーガイド' })) return;
  if (!P.tut) { say([{ t: 'ようこそ、出発ゲートへ！\nここから 旅行レースに 出発できるよ。' }, { t: 'でも まずは 外にいる ハルトくんと かけっこして、\n走りかたを おぼえてきてね！' }]); return; }
  const have = tripTickets();
  if (!have.length) {
    say([{ t: 'ようこそ、出発ゲートへ！\nツアーガイドの ソラです。' }, { t: '旅行チケットが あれば、ここから\n道後温泉・松山城や、海外の コースへ 走りに いけるよ。' }, { t: '「松山城 脱出きっぷ」なら、松山城から 道後温泉まで\n武将から にげる 3Dの 追いかけっこも できるよ！' }, { t: 'チケットは レジの ミカさんが 売っているよ。\n（「旅行チケット」の タブ）' }]);
    return;
  }
  const n = have.reduce((a, i) => a + P.inv[i.id], 0);
  say([{ t: `旅行チケットを ${n}まい もっているね！\nどこへ 出発する？` }], () => openTicketPick(q));
}
function openTicketPick(q) {
  const all = ITEMS.filter(i => i.kind === 'trip').sort((a, b) => (P.inv[b.id] > 0) - (P.inv[a.id] > 0));
  openPick({ av: '✈', avBg: '#2f74c0', title: '出発ゲート', sub: 'ツアーガイドの ソラさん', face: q ? facePos(q) : null,
    say: 'どこへ 行く？ ゴールまで 走りきると チケットを 1まい 使うよ。\n（とちゅうで やめたら チケットは へらない）',
    items: all.map(it => { const co = COURSES[it.id], n = P.inv[it.id] || 0, done = P.trips[it.id] || 0;
      if (it.chase) return { id: it.id, icon: it.icon, bg: it.bg, name: '松山城 脱出ラン（3D）', cls: n ? '' : ' lock', alt: true,
        desc: `やく1km（松山城 本丸 → 道後温泉本館）${done ? `　★ ${done}回 にげきった` : ''}`,
        extra: '<span class="pkDest">うしろから 武将が 追いかけてくる！ 道は とちゅうで 何回も 二つに わかれる。<br>つかまったら チケットは へらない・にげきると コイン70〜100</span>',
        btn: n ? `<span>出発！</span><small>のこり ${n}まい</small>` : '<span>チケット</span><small>なし</small>', disabled: !n };
      return { id: it.id, icon: it.icon, bg: it.bg, name: `${co.name}旅行`, cls: n ? '' : ' lock', alt: true,
        desc: `${co.km}km（${co.from} → ${co.goalName}）${done ? `　★ ${done}回 走った` : ''}`,
        extra: `<span class="pkDest">${escH(co.segs.map(s => s.name).join(' → '))}<br>ご当地アイテム ${co.items.map(i => i.icon).join(' ')}（30秒 3倍速）・あいて ${escH(co.rival.name)}</span>`,
        btn: n ? `<span>出発！</span><small>のこり ${n}まい</small>` : '<span>チケット</span><small>なし</small>', disabled: !n }; }),
    onPick: it => it.id === 'chase' ? startChase() : startTrip(it.id) });
}
// 松山城 脱出ラン：3Dの 町を 武将から にげる（chase.js）
let CHASE = null;
function startChase() {
  if (!(P.inv.chase > 0) || state !== 'play') return;
  CHASE = { runs: 0, esc: 0, ec: 0, ep: 0 };
  dlg.ask = false; show('#dlg', false); state = 'race'; lastRes = null;
  fadeTo(() => { show('#hud', false); show('#touch', false);
    openChase({ renderer, animChar, mods: raceMods(), wear: wearLook(), tickets: () => P.inv.chase || 0,
      onResult: r => {
        P.races++; if (CHASE) CHASE.runs++;
        if (!r.escaped) { save(); return null; }
        useItem('chase'); P.trips.chase = (P.trips.chase || 0) + 1; P.wins++;
        const g = { ec: r.ec, ep: r.ep }; if (CHASE) { CHASE.esc++; CHASE.ec += g.ec; CHASE.ep += g.ep; }
        reward(g.ec, g.ep); return g;
      } }, afterChase);
  });
}
function afterChase(res, hide) {
  const t = CHASE || { runs: 0, esc: 0, ec: 0, ep: 0 }; CHASE = null;
  $('#fade').classList.add('on');
  setTimeout(() => {
    hide(); show('#hud', true); keys.clear(); input.jump = false;
    const q = room && room.talks && room.talks.find(x => x.id === 'gate');
    if (q) { player.x = q.tx; player.z = q.tz + .1; }
    const g = q ? facePos(q) : { x: player.x, z: player.z - 1 };
    player.y = 0; player.vx = player.vz = player.vy = 0; player.air = false; player.ry = Math.atan2(g.x - player.x, g.z - player.z);
    cam.yaw = 0; cam.tx = player.x; cam.tz = player.z; cam.ty = 1.25; cam.cur = cam.distT; hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    state = 'talk'; speaker('ソラさん', '出発ゲートの ツアーガイド', '#2f74c0'); TALK.n = null; TALK.x = g.x; TALK.z = g.z;
    const lines = [];
    if (!t.runs) lines.push({ t: 'あれ、もう もどってきたの？\nチケットは 使っていないから、また いつでも どうぞ！' });
    else if (t.esc) {
      lines.push({ t: 'おかえりなさい！\nあの 武将から にげきったんだね、すごい！' });
      lines.push({ t: `今回の ごほうびは ぜんぶで\nコイン ${t.ec}・ポイント ${t.ep}！` });
      lines.push({ t: '分かれ道で ちがう 道を えらぶと、\nまた ちがう 松山の 町が 見られるよ。' });
    } else {
      lines.push({ t: 'おかえりなさい…！\n武将に つかまっちゃった？' });
      lines.push({ t: 'チケットは へっていないから、\nまた いつでも チャレンジしてね！' });
    }
    say(lines, () => { if (t.ec || t.ep) rewardToast(t.ec, t.ep); });
    setTimeout(() => $('#fade').classList.remove('on'), 60);
  }, 380);
}
// 共通講義棟B 1F：肝だめしサークルの「おばけ迷路」（B102）
function ghostTalk(q) {
  if (!talkTo({ ...q, ...facePos(q) })) return;
  const n = P.trips.ghost || 0;
  say([{ t: n ? 'あっ、また 来てくれたんだ……。\nB102の おばけ迷路、きょうも やってるよ……。' : 'ようこそ……。ここは 肝だめしサークルの\n「おばけ迷路」……。B102を まっくらに したんだ……。' },
    { t: '夜の 共通講義棟Bの ろうかで、おにごっこ。\n「にげる人」は 緑の 非常口まで にげきれば 勝ち。\n「おばけ」は 時間内に つかまえれば 勝ちだよ。' },
    { t: 'カメラで 足ぶみ（手を ふっても OK）すると 前に 進める。\nカメラが なくても ↑キー や 画面の ボタンで 遊べるよ。\nもうひとりと オンラインで 対戦も できる。' },
    { t: '⚠ くらくて、おばけが 急に 出てきたり、\n大きな 音が したりするよ。こわいのが 苦手なら やめておいてね。\n……入る？', ask: true, yes: '入る', no: 'やめておく' }]);
  dlg.onYes = ans(startGhost);
  dlg.onNo = () => say([{ t: 'そっか……。\nこわく なくなったら また おいで……ふふふ。' }]);
}
function startGhost() {
  if (state !== 'play' && state !== 'talk') return;
  dlg.ask = false; show('#dlg', false); state = 'race';
  fadeTo(() => { show('#hud', false); show('#touch', false); openGhost({ reward }, afterGhost); });
}
function afterGhost(res, hide) {
  $('#fade').classList.add('on');
  setTimeout(() => {
    hide(); show('#hud', true); keys.clear(); input.jump = false;
    if (res.rounds) { P.trips.ghost = (P.trips.ghost || 0) + res.rounds; P.trips.ghostWin = (P.trips.ghostWin || 0) + res.wins; save(); }
    const q = room && room.talks && room.talks.find(x => x.id === 'ghost');
    if (q) { player.x = q.tx; player.z = q.tz; }
    const g = q ? facePos(q) : { x: player.x - 1, z: player.z };
    player.y = 0; player.vx = player.vz = player.vy = 0; player.air = false; player.ry = Math.atan2(g.x - player.x, g.z - player.z);
    cam.yaw = player.ry + Math.PI; cam.tx = player.x; cam.tz = player.z; cam.ty = 1.25; cam.cur = cam.distT; hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    if (!q) { state = 'play'; if (isTouch) show('#touch', true); canvas.focus(); setTimeout(() => $('#fade').classList.remove('on'), 60); return; }
    state = 'talk'; freeze(); speaker(q.name, q.sub, q.col); TALK.n = null; TALK.x = g.x; TALK.z = g.z;
    const lines = [];
    if (!res.rounds) lines.push({ t: 'あれ……もう 出てきたの？\nいつでも また 入っていいよ……。' });
    else if (res.wins) {
      lines.push({ t: `おかえり……。${res.rounds}回 あそんで ${res.wins}回 勝ったんだ……やるね。` });
      if (res.ec || res.ep) lines.push({ t: `ごほうびは ぜんぶで\nコイン ${res.ec}・ポイント ${res.ep}……。` });
      lines.push({ t: 'つぎは 「おばけ」の ほうも やってみてね……ふふふ。' });
    } else {
      lines.push({ t: 'おかえり……。かお、まっさおだよ……？' });
      lines.push({ t: 'だいじょうぶ、みんな 最初は 負けるんだ……。\nまた チャレンジしに おいで。' });
    }
    say(lines, () => { if (res.ec || res.ep) rewardToast(res.ec, res.ep); });
    setTimeout(() => $('#fade').classList.remove('on'), 60);
  }, 380);
}
// 旅行レース：キャンパスから 5km / 海外 10km を 走る（帰りの レースは ない）
let TRIP = null;
const TRIP_TALK = { go: 'いってきまーす！ 負けないよ！', same: '同じ足ばっかりだよ？', combo: 'いいリズムだね！', pass: 'えっ、ぬかれた！？', passFin: 'まだまだ これから！', behind: 'おさきに〜！', last: 'ゴールは もうすぐ！', kidfin: 'ゴール！ わたしの 勝ちかな？', lose: 'まけた〜！ はやいね！' };
const TRIP_SAY = co => ({ winGood: `「はやい！ ${co.goalName}まで 完ぺきな 走りだったね！」`, win: `「まけた〜！ でも ${co.name}の 道、楽しかったね！」`, lose: `「やった、${DESIGNS[co.id] && DESIGNS[co.id].sex === 'm' ? 'ぼく' : 'わたし'}の 勝ち！ とちゅうの ご当地アイテムを とると 30秒 3倍速に なるよ。」` });
function startTrip(id) {
  const co = COURSES[id]; if (!co || !(P.inv[id] > 0) || state !== 'play') return;
  const dom = co.km <= 5, rv = co.rival, leg = makeLeg(co), kmh = Math.round(co.kmh + P.rank * (dom ? 2.5 : 3)), rw = { ...co.reward };
  TRIP = { id, co, legs: 0, won: 0, ec: 0, ep: 0 };
  battle(raceCfg({ trip: leg, kidKmh: kmh, name: rv.name, sub: `旅行レース（${co.from} → ${co.goalName}）`, title: `${co.name}旅行`,
    badgeWin: `${co.name}旅行 1着！`, look: rv.look, reward: rw, talk: TRIP_TALK, say: TRIP_SAY(co),
    onResult: r => {
      P.races++; lastRes = r; if (TRIP) TRIP.legs++;
      useItem(id); P.trips[id] = (P.trips[id] || 0) + 1;
      const g = r.won ? { ...rw } : { ec: Math.max(1, Math.round(rw.ec * .25)), ep: Math.max(1, Math.round(rw.ep * .25)) }; // まけても 参加賞
      if (r.won) { P.wins++; if (TRIP) TRIP.won++; }
      if (TRIP) { TRIP.ec += g.ec; TRIP.ep += g.ep; }
      reward(g.ec, g.ep); return g;
    } }), afterTrip);
}
function afterTrip(res, hideRace) {
  const t = TRIP || { legs: 0, won: 0, ec: 0, ep: 0, co: null }; TRIP = null;
  $('#fade').classList.add('on');
  setTimeout(() => {
    hideRace(); show('#hud', true); keys.clear(); input.jump = false;
    const q = room && room.talks && room.talks.find(x => x.id === 'gate');
    if (q) { player.x = q.tx; player.z = q.tz + .1; }
    const g = q ? facePos(q) : { x: player.x, z: player.z - 1 };
    player.y = 0; player.vx = player.vz = player.vy = 0; player.air = false; player.ry = Math.atan2(g.x - player.x, g.z - player.z);
    cam.yaw = 0; cam.tx = player.x; cam.tz = player.z; cam.ty = 1.25; cam.cur = cam.distT; hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    state = 'talk'; speaker('ソラさん', '出発ゲートの ツアーガイド', '#2f74c0'); TALK.n = null; TALK.x = g.x; TALK.z = g.z;
    const co = t.co, lines = [];
    if (!t.legs) lines.push({ t: 'あれ、もう もどってきたの？\nチケットは 使っていないから、また いつでも どうぞ！' });
    else {
      lines.push({ t: `おかえりなさい！\n${co.name}旅行、どうだった？` });
      lines.push({ t: t.won ? `${co.goalName}まで 1着！ さすがだね。` : `${co.rival.name}さん、速かったでしょう？\nまた チャレンジしてみてね。` });
      lines.push({ t: `今回の ごほうびは ぜんぶで\nコイン ${t.ec}・ポイント ${t.ep}！` });
      lines.push({ t: 'チケットは レジの ミカさんが 売っているよ。\nまた いろんな ところへ 走りに いこう！' });
    }
    say(lines, () => { if (t.ec || t.ep) rewardToast(t.ec, t.ep); });
    setTimeout(() => $('#fade').classList.remove('on'), 60);
  }, 380);
}

// ---------------------------------------------------------------- 生協食堂：ランクアップ戦（ひとつ上の ライバルに 勝つ）
const RIVALS = [['ケイタ', 0], ['ミオ', 1], ['ケンジ', 0], ['アヤネ', 1], ['リュウ', 0], ['ハヤテ', 0], ['レオン', 0], ['ゼノ', 0]];
const RVC = {};
function rivalFor(r = P.rank) {
  r = r | 0; if (r < 0 || r >= PRANKS.length - 1) return null;
  if (RVC[r]) return RVC[r];
  const lv = Math.min(10, PRANKS[r].max + 1), [name, fem] = RIVALS[r] || ['ライバル', 0], v = Math.min(100, lv * 10 - 2), st = { spd: v, sta: v, rhy: v };
  const look = mobLook(lv, r + 3, fem), pay = mobPay(lv);
  return RVC[r] = { r, lv, name, fem: !!fem, st, kmh: mobKmh(st) + 1, goal: Math.max(100, mobGoal(lv)), ec: pay.ec * 2, ep: pay.ep * 2, title: PRANKS[r + 1].name, col: PRANKS[r + 1].col, look, rlook: rLook(look, lv) };
}
let rankUpFlag = false;
function rivalTalk(q) {
  const rv = rivalFor(); if (!rv) return;
  if (!talkTo({ ...q, name: rv.name, sub: `ランクアップ戦・Lv${rv.lv}`, col: rv.col })) return; dlgPic(rv.look.d);
  const I = rv.fem ? 'わたし' : 'ぼく', from = P.rank;
  if (!P.tut) { say([{ t: `${I}は ${rv.name}。ランクアップ戦の あいてだよ。` }, { t: 'まずは 外にいる ハルトくんと かけっこして、\n走りかたを おぼえてきなよ。' }]); return; }
  say([{ t: `${I}は ${rv.name}。\n「${rv.title}」に なりたいなら、${I}に 勝ってからだね。` }, { t: `（${rv.name}の 能力：スピード ${rv.st.spd}・スタミナ ${rv.st.sta}・リズム ${rv.st.rhy} → Lv${rv.lv}）` },
    { t: `${rv.goal}mで 勝負！ ${I}は 時速${rv.kmh}キロで 走るよ。\n勝てば ランクが「${rv.title}」に 上がる！`, ask: true, yes: '勝負する！', no: 'またあとで' }]);
  dlg.onYes = () => battle(raceCfg({ goal: rv.goal, kidKmh: rv.kmh, name: rv.name, sub: `ランクアップ戦 Lv${rv.lv}`, title: `ランクアップ戦：${rv.name}`, badgeWin: `ランクアップ！「${rv.title}」`, look: rv.rlook, reward: { ec: rv.ec, ep: rv.ep }, talk: MOB_TALK(I),
    say: { winGood: `「完ぺきな 走り……。きょうから きみが「${rv.title}」だ！」`, win: `「くっ……負けたよ。きみが「${rv.title}」だ！」`, lose: `「まだまだ だね！ 第1体育館で きたえてから また おいで。」` },
    onResult: r => {
      P.races++; lastRes = r; if (!r.won) { save(); return null; }
      P.wins++; if (P.rank === from && from < PRANKS.length - 1) { P.rank = from + 1; rankUpFlag = true; }
      reward(rv.ec, rv.ep); return { ec: rv.ec, ep: rv.ep };
    } }), (res, hide) => afterRival(rv, res, hide));
  dlg.onNo = () => say([{ t: 'いつでも 待ってるよ。' }]);
}
function afterRival(rv, res, hideRace) {
  const up = rankUpFlag; rankUpFlag = false;
  $('#fade').classList.add('on');
  setTimeout(() => {
    hideRace(); show('#hud', true); keys.clear(); input.jump = false;
    const q = room && room.talks && room.talks.find(x => x.id === 'rival');
    if (q) { player.x = q.tx; player.z = q.tz; }
    const g = q ? { x: q.x, z: q.z } : { x: player.x + 1, z: player.z };
    player.y = 0; player.vx = player.vz = player.vy = 0; player.air = false; player.ry = Math.atan2(g.x - player.x, g.z - player.z);
    cam.yaw = 0; cam.tx = player.x; cam.tz = player.z; cam.ty = 1.25; cam.cur = cam.distT; hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    state = 'talk'; speaker(rv.name, `ランクアップ戦・Lv${rv.lv}`, rv.col, rv.look.d); TALK.n = null; TALK.x = g.x; TALK.z = g.z;
    const won = lastRes && lastRes.won, pr = prank(), nx = rivalFor();
    const lines = !lastRes ? [{ t: 'あれ、やめるの？\nいつでも 待ってるよ。' }]
      : up ? [{ t: `まいった！ きみの 勝ちだ。\nきょうから きみは「${rv.title}」だね！` }, { t: `ランクが 上がったから、キャンパスに\nLv${pr.max}までの 強い人が 出てくるように なるよ。` }, { t: nx ? `つぎの ライバルは ${nx.name}（Lv${nx.lv}）。\nもっと 速いから、きたえて おいでよ！` : 'これで きみは さいこうランク「宇宙代表」！\nもう だれも 止められないね。' }]
      : won ? [{ t: 'また 負けちゃった。\nきみは ほんとうに 速いね！' }]
      : [{ t: 'まだまだ だね！\n第1体育館で きたえてから また おいで。' }];
    say(lines, () => {
      if (up) { syncCafe(); chime(); toast(`🏅 ランクアップ！「${rv.title}」`); const c = $('#rankChip'); c.classList.remove('up'); void c.offsetWidth; c.classList.add('up'); }
      if (won) setTimeout(() => rewardToast(rv.ec, rv.ep), up ? 2000 : 0);
    });
    setTimeout(() => $('#fade').classList.remove('on'), 60);
  }, 380);
}
// ---------------------------------------------------------------- 共通講義棟B：タナカ先生の 授業（3もんの ミニテスト）
const LECQ = [
  ['走るとき、うでは どう ふると いい？', 'ひじを まげて 前後に', 'まっすぐ のばして 左右に', 0],
  ['スピード ＝ ピッチ × 「？」', 'ストライド（1歩の 長さ）', 'スタミナ', 0],
  ['走る 前に したほうが いいのは？', '水を 一気に 2リットル', 'じゅんび運動', 1],
  ['長い きょりを 走るときに 大事なのは？', 'さいしょから 全力', '自分の ペースを まもる', 1],
  ['走るときの 目線は？', '足もとを ずっと 見る', '少し 先を 見る', 1],
  ['「ピッチ」とは なんのこと？', '1秒に 何歩 ふむか', '1歩の 長さ', 0],
  ['愛媛大学 城北キャンパスが ある 市は？', '今治市', '松山市', 1],
  ['走った あとに すると いいのは？', 'ストレッチ（整理運動）', 'すぐに ねころぶ', 0],
  ['いきが くるしく なったら？', 'いきを 止めて がまん', 'リズムよく すって はく', 1],
  ['あつい 日に 走るときは？', 'こまめに 水分を とる', '水は がまんする', 0],
];
function lectureTalk(q) {
  if (!talkTo(q)) return;
  const n = P.lec.n || 0;
  say([{ t: n ? 'おや、また 来てくれたね。\nきょうも「ランニング科学入門」の 授業を はじめよう。' : 'やあ、大講義室へ ようこそ。\nわたしは タナカ。「ランニング科学入門」を 教えているよ。' },
    { t: '授業の さいごに 3もんの ミニテストを するよ。\n正解すると 電気ポイントが もらえる。受けていくかい？', ask: true, yes: '授業を受ける', no: 'また今度' }]);
  dlg.onYes = ans(lectureQuiz);
  dlg.onNo = () => say([{ t: 'そうか。いつでも おいで。\n走るのも 勉強も、つづけることが 大事だよ。' }]);
}
function lectureQuiz() {
  const pool = LECQ.map((_, i) => i).sort(() => Math.random() - .5).slice(0, 3); let ok = 0, k = 0;
  const qLine = () => { const [t, a, b] = LECQ[pool[k]], sw = Math.random() < .5; dlg.sw = sw; return { t: `第${k + 1}問　${t}`, ask: true, yes: sw ? b : a, no: sw ? a : b }; };
  const pick = i => ans(() => {
    const [, a, b, c] = LECQ[pool[k]], right = (dlg.sw ? 1 - i : i) === c;
    if (right) { ok++; tone(880, .12); tone(1175, .16, .1); } else tone(220, .25, 0, 'square', .05);
    const msg = { t: right ? 'せいかい！ よく 知っているね。' : `ざんねん。こたえは「${c ? b : a}」だよ。` }; k++;
    if (k < 3) { say([msg, qLine()]); dlg.onYes = pick(0); dlg.onNo = pick(1); return; }
    const first = ok === 3 && !(P.lec.best >= 3), ep = ok * 4 + (ok === 3 ? 6 : 0), ec = ok === 3 ? (first ? 50 : 10) : 0;
    P.lec.n = (P.lec.n || 0) + 1; P.lec.best = Math.max(P.lec.best || 0, ok); reward(ec, ep);
    if (ok === 3) chime();
    say([msg, { t: ok === 3 ? `3もん ぜんぶ 正解！ すばらしい！${first ? '\nはじめての 満点だから、とくべつに コインも あげよう。' : ''}` : ok ? `3もん中 ${ok}もん 正解。\nこの ちょうしで がんばろう。` : '3もん中 0もん……。\nだいじょうぶ、まちがえて おぼえるのが 勉強だよ。' },
      { t: '走る ときも、からだの しくみを 知っていると\nもっと うまく なれる。また 授業を 受けに おいで。' }], () => { if (ec || ep) rewardToast(ec, ep); });
  });
  say([{ t: 'では、授業を はじめよう。\n（スライドと 黒板を 見ながら、ノートを とった……）' }, qLine()]); dlg.onYes = pick(0); dlg.onNo = pick(1);
}
function boardTalk(q) {
  if (!talkTo(q)) return;
  const pr = prank(), rv = rivalFor();
  say([{ t: `ランクアップ戦の けいじ板だ。\nいまの ランクは「${pr.name}」（キャンパスの あいては Lv1〜${pr.max}）。` },
    rv ? { t: `つぎの あいては ${rv.name}（Lv${rv.lv}）。すぐ となりで 待っている。\n勝てば「${rv.title}」に なって、Lv${PRANKS[rv.r + 1].max}までの あいてが 出てくる。` } : { t: 'さいこうランク「宇宙代表」に なった！\nキャンパスには Lv10までの あいてが 出てくる。' },
    { t: 'ランク：' + PRANKS.map((r, i) => (i === P.rank ? '▶' : '') + r.name).join('・') }]);
}
// 食堂の けいじ板と ライバルを いまの ランクに あわせる
function syncCafe() {
  const C = ROOMS && ROOMS.cafe; if (!C || !C.setBoard) return;
  const rv = rivalFor(), key = rv ? rv.r : -1;
  if (C.rivalKey !== key) { C.rivalKey = key; C.setRival(rv ? rv.look : null); }
  C.setBoard(PRANKS, P.rank, rv ? `${rv.name}（Lv${rv.lv}）に 勝つと「${rv.title}」` : null);
}
// 右上の ランク表示
let rankV = -1;
function updRank() {
  const r = P.rank | 0, pr = prank(r), chip = $('#rankChip');
  chip.style.setProperty('--rc', pr.col); chip.querySelector('i').textContent = r + 1; $('#rankN').textContent = pr.name; $('#rankR').textContent = `あいて Lv1〜${pr.max}`;
  if (rankV >= 0 && r !== rankV) { if (npcs.length) spawnNPCs(); if (room && room.id === 'cafe' && state === 'play') syncCafe(); }
  rankV = r;
}
$('#rankChip').addEventListener('click', e => { e.stopPropagation(); const pr = prank(), rv = rivalFor(); toast(rv ? `ランク「${pr.name}」（あいて Lv1〜${pr.max}）　つぎは 生協食堂で ${rv.name}に 勝とう！` : `ランク「${pr.name}」 さいこうランク！`); });

// ---------------------------------------------------------------- 生協食堂：食券 → カウンター → 席で 食べる → 返却口
const MEALS = [
  { id: 'teishoku', name: '日替わり定食', price: 43, icon: '🍱', bg: '#fff1c9', food: '#c98b4b', bowl: '#ffffff', kind: 'set', desc: 'ごはん・みそしる・からあげ' },
  { id: 'curry', name: 'カレーライス', price: 33, icon: '🍛', bg: '#ffe4c4', food: '#b8742a', bowl: '#ffffff', kind: 'plate', desc: '学生に いちばん 人気' },
  { id: 'ramen', name: 'しょうゆラーメン', price: 38, icon: '🍜', bg: '#fff6d8', food: '#d9a75a', bowl: '#c0392b', kind: 'bowl', desc: 'あっさり しょうゆ味' },
  { id: 'udon', name: 'じゃこ天うどん', price: 30, icon: '🍲', bg: '#dff5e6', food: '#efe3bf', bowl: '#2b2b2b', kind: 'udon', desc: '愛媛の 名物・じゃこ天のせ' },
  { id: 'taimeshi', name: '鯛めし', price: 45, icon: '🐟', bg: '#ffe0ea', food: '#e9b2a0', bowl: '#2b2b2b', kind: 'bowl', desc: '鯛を のせた 愛媛の ごはん' },
  { id: 'jelly', name: 'みかんゼリー', price: 10, icon: '🍊', bg: '#ffe6c4', food: '#f7931e', bowl: '#ffffff', kind: 'bowl', desc: 'さっぱり デザート' },
];
let MEAL = null; // { m, stage: 'ticket' | 'tray' | 'eat' | 'done', tray, seat, t }
function mealHint() { return !MEAL ? '' : MEAL.stage === 'ticket' ? 'カウンターの ハルコさんに 食券を わたそう' : MEAL.stage === 'tray' ? 'あいている 席に いって すわろう' : MEAL.stage === 'done' ? '食べおわった トレーは 返却口へ' : ''; }
function ticketTalk(q) {
  if (MEAL) { if (!talkTo(q)) return; say([{ t: MEAL.stage === 'ticket' ? `「${MEAL.m.name}」の 食券は もう もっている。\nカウンターの ハルコさんに わたそう。` : MEAL.stage === 'tray' ? 'トレーを もっている。\nあいている 席で 食べよう。' : '食べおわった トレーは 返却口へ もっていこう。' }]); return; }
  if (state !== 'play') return;
  openPick({ av: '券', avBg: '#5c6578', title: '食券機', sub: '生協食堂', face: { x: q.x, z: q.z },
    say: `どれに する？ エレクトロコインで 食券を 買えるよ。（いま ${P.ec}コイン）`,
    items: MEALS.map(m => ({ id: m.id, icon: m.icon, bg: m.bg, name: m.name, desc: m.desc, btn: `${coinTag(m.price)}<span>買う</span>`, disabled: P.ec < m.price, m })),
    onPick: it => {
      if (!spend(it.m.price)) { toast('コインが たりない…'); return; }
      MEAL = { m: it.m, stage: 'ticket' }; tone(880, .08); tone(1175, .1, .08);
      toast(`🎫「${it.m.name}」の 食券を 買った`); hint(mealHint(), 7);
    } });
}
function giveTray() {
  if (!MEAL || !room || !room.makeTray) return;
  if (!MEAL.tray) MEAL.tray = room.makeTray(MEAL.m.food, MEAL.m.bowl, MEAL.m.kind);
  holdTray();
}
function holdTray() { if (!hero || !MEAL || !MEAL.tray) return; const t = MEAL.tray; t.position.set(0, .2, .36); t.rotation.set(0, 0, 0); hero.torso.add(t); hero.tray = t; }
function dropTray() { if (MEAL && MEAL.tray && MEAL.tray.parent) MEAL.tray.parent.remove(MEAL.tray); if (hero) hero.tray = null; }
function harukoTalk(q) {
  if (!MEAL) { roomTalk(q); return; }
  if (!talkTo(q)) return;
  if (MEAL.stage === 'ticket') {
    const m = MEAL.m;
    say([{ t: `はい、「${m.name}」ね！\nちょっと まってて〜。` }, { t: 'おまちどおさま！\nあいている 席で ゆっくり 食べてね。' }], () => { MEAL.stage = 'tray'; giveTray(); tone(660, .08); toast(`${m.icon} ${m.name}を うけとった`); hint(mealHint(), 7); });
  } else say([{ t: MEAL.stage === 'tray' ? 'あいている 席で ゆっくり 食べてね。' : '食べおわったら、トレーは 返却口へ おねがいね。' }]);
}
function freeSeat() {
  if (!room || !room.seats) return null;
  let best = null, bd = 3.5;
  room.seats.forEach(([cx, cz, s], i) => { if (room.taken.has(i)) return; const tx = cx, tz = cz + s * .62, d = Math.hypot(player.x - tx, player.z - tz); if (d < bd) { bd = d; best = { i, x: cx, z: cz, tx, tz }; } });
  return best;
}
function sitEat(i) {
  if (state !== 'play' || !MEAL || MEAL.stage !== 'tray') return;
  const [cx, cz, s] = room.seats[i];
  state = 'eat'; freeze(); show('#touch', false);
  MEAL.stage = 'eat'; MEAL.seat = i; MEAL.t = 0; room.taken.add(i);
  const t = MEAL.tray; dropTray(); t.position.set(cx, .773, cz - s * .45); t.rotation.set(0, s > 0 ? Math.PI : 0, 0); room.scene.add(t);
  MEAL.food = []; t.traverse(o => { if (o.userData.food) MEAL.food.push([o, o.scale.clone()]); });
  player.x = cx; player.z = cz; player.ry = s > 0 ? Math.PI : 0;
  tone(523, .08); hint('いただきます！', 3);
}
function updateEat(dt) {
  const M = MEAL; if (!M || M.stage !== 'eat' || !room || !room.seats) { state = 'play'; return; }
  M.t += dt; const [cx, cz, s] = room.seats[M.seat], D = 4.5, k = Math.min(1, M.t / D);
  hero.root.position.set(cx, -.38, cz); hero.root.rotation.y = player.ry; hero.body.position.y = 0; hero.torso.rotation.set(.12, 0, 0);
  for (const l of [hero.L, hero.R]) { l.hp.rotation.x = -1.5; l.kn.rotation.x = 1.5; }
  const b = Math.max(0, Math.sin(M.t * 3.4));
  hero.L.sh.rotation.set(-.75, 0, .1); hero.L.el.rotation.x = -.75;
  hero.R.sh.rotation.set(-.6 - b * .55, 0, -.1); hero.R.el.rotation.x = -.7 - b * 1.1;
  hero.head.rotation.set(.18 - b * .12, 0, 0);
  for (const [o, sc] of M.food) { const f = Math.max(.08, 1 - k * .95); o.scale.set(sc.x * (.4 + .6 * f), sc.y * f, sc.z * (.4 + .6 * f)); o.visible = k < .97; }
  if (M.t >= D) {
    M.stage = 'done'; room.taken.delete(M.seat); P.meals = (P.meals || 0) + 1; save();
    const t = M.tray; if (t.parent) t.parent.remove(t); holdTray();
    player.x = cx; player.z = cz + s * .62; player.ry = s > 0 ? Math.PI : 0; player.y = 0; player.vx = player.vz = 0;
    hero.root.position.set(player.x, .1, player.z); hero.head.rotation.set(0, 0, 0); hero.torso.rotation.set(0, 0, 0);
    for (const l of [hero.L, hero.R]) { l.hp.rotation.x = 0; l.kn.rotation.x = 0; }
    state = 'play'; tone(784, .1); tone(1047, .14, .1);
    if (talkTo({ x: cx, z: cz - s, name: M.m.name, sub: '生協食堂', col: '#cc4b37' })) say([{ t: `ごちそうさまでした！\n（${M.m.name}、おいしかった！）` }, { t: '食べおわった トレーは 返却口へ もっていこう。' }]);
  }
}
function returnTalk(q) {
  if (!talkTo(q)) return;
  if (MEAL && MEAL.stage === 'done') { dropTray(); MEAL = null; tone(660, .08); tone(880, .1, .08); say([{ t: 'トレーを 返却口に 返した。\n「ごちそうさまでした！」' }], () => toast('ごちそうさまでした！')); }
  else if (MEAL && MEAL.stage === 'tray') say([{ t: 'まだ 食べていない。\nあいている 席に すわって 食べよう。' }]);
  else if (MEAL) say([{ t: '食券を カウンターの ハルコさんに わたそう。' }]);
  else say([{ t: '食べおわった トレーを 返す ところだ。\n「いつも ありがとう」と 書いてある。' }]);
}
// 食堂を 出るときなど：食券は はらいもどし、トレーは かたづける
function clearMeal() {
  if (!MEAL) return;
  if (MEAL.stage === 'ticket') { P.ec = Math.min(MAXMONEY, P.ec + MEAL.m.price); save(); toast('食券を はらいもどした'); }
  dropTray(); if (MEAL.tray && MEAL.tray.parent) MEAL.tray.parent.remove(MEAL.tray);
  if (MEAL.seat != null && ROOMS && ROOMS.cafe) ROOMS.cafe.taken.delete(MEAL.seat);
  MEAL = null;
}
// トレーを もっているときは 両手で もつ
function trayPose() { if (!hero || !hero.tray) return; for (const l of [hero.L, hero.R]) { l.sh.rotation.set(-.55, 0, 0); l.el.rotation.x = -1.0; } hero.torso.rotation.y *= .3; }

// ワープ：くるくる回って 光に すいこまれ、べつの部屋へ
let WARP = null, warpBeam = null;
function warpTo(id, spot, msg) {
  if (!ROOMS || !ROOMS[id]) return;
  state = 'warp'; freeze(); show('#touch', false);
  WARP = { t: 0, id, spot, msg, go: false };
  if (!warpBeam) { warpBeam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 6, 24, 1, true).translate(0, 3, 0), new THREE.MeshBasicMaterial({ color: '#2fb8f0', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); }
  warpBeam.position.set(player.x, player.y, player.z); (room ? room.scene : scene).add(warpBeam);
  tone(392, .5, 0, 'sine', .06); tone(587, .5, .15, 'sine', .06); tone(880, .7, .3, 'sine', .06);
}
function updateWarp(dt) {
  const w = WARP; if (!w) { state = 'play'; return; }
  w.t += dt; const k = Math.min(1, w.t / .9);
  if (!w.go) { player.ry += dt * (6 + k * 22); hero.root.rotation.y = player.ry; hero.root.position.set(player.x, .1 + player.y + k * k * 1.1, player.z); hero.root.scale.setScalar(1 - k * .75); animChar(hero, dt, 0, true, T); warpBeam.material.opacity = Math.min(.42, k * .6); warpBeam.scale.set(1 - k * .4, 1, 1 - k * .4); }
  if (w.t < .9 || w.go) return;
  w.go = true; const f = $('#fade'); f.classList.add('warp');
  fadeTo(() => {
    const R2 = ROOMS[w.id], sp = w.spot;
    room = R2; R2.scene.add(hero.root); player.gy = 0; if (R2.setFloor) R2.setFloor(0);
    player.x = sp.x; player.z = sp.z; player.ry = sp.ry; player.vx = player.vz = player.vy = 0; player.y = 0; player.air = false;
    cam.yaw = 0; cam.tx = player.x * .8; cam.tz = player.z * .75 - .8; cam.ty = 1.25; cam.cur = cam.distT; cam.pk = 0; camAnim = null;
    hero.root.scale.setScalar(1); hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    if (warpBeam.parent) warpBeam.parent.remove(warpBeam);
    $('#hud').classList.add('indoor'); WARP = null; locate(); state = 'play'; if (isTouch) show('#touch', true); canvas.focus(); toast(w.msg);
    setTimeout(() => f.classList.remove('warp'), 520);
  });
}
// 花束を もっているあいだは 右手に もつ
function syncHeroProps() {
  if (!hero) return; const want = hasKey('hana');
  if (want && !hero.bq) { hero.bq = makeBouquet(THREE, .85); hero.bq.position.set(0, -.27, .09); hero.R.el.add(hero.bq); }
  else if (!want && hero.bq) { hero.bq.parent.remove(hero.bq); hero.bq = null; }
  if (MEAL && MEAL.tray && (MEAL.stage === 'tray' || MEAL.stage === 'done') && MEAL.tray.parent !== hero.torso) holdTray();
}

// ---------------------------------------------------------------- 建物の中：愛大ショップ・第1体育館（トレーニング）・愛大ミュージアム・工学部本館
let room = null, ROOMS = null, roomFrom = null, SHOPD = null, GYMD = null, COOPD = null, CAFED = null, KOGID = null, LIBD = null, MUSD = [], KOGD = [];
const enterables = () => [SHOPD, GYMD, COOPD, CAFED, KOGID, LIBD, ...MUSD, ...KOGD].filter(Boolean);
function setupDoors() {
  const f = n => DOORS.find(d => d.b && d.b.n === n);
  const s = f('愛大ショップ'), g = f('第1体育館');
  if (s) SHOPD = { ...s, label: '愛大ショップ', icon: '店', room: 'shop', col: '#2f9d5c', text: '愛大ショップ', sub: 'エレクトロコインで お買い物' };
  if (g) GYMD = { ...g, label: 'トレーニングルーム', icon: '練', room: 'gym', col: '#e5484d', text: 'TRAINING', sub: '電気ポイントで 能力アップ' };
  const cp = f('生協ショップ');
  if (cp) COOPD = { ...cp, label: '生協ショップ', icon: '生', room: 'coop', col: '#e8742a', text: '生協ショップ', sub: 'お弁当・文房具・本', mapLabel: '生協ショップ' };
  const cw = DOORS.find(d => d.extra === 'coopW');
  if (cw) CAFED = { ...cw, label: '生協食堂', icon: '食', room: 'cafe', col: '#cc4b37', text: '生協食堂', sub: '定食・カレー・うどん', mapLabel: '生協食堂' };
  const kb = f('共通講義棟B');
  if (kb) KOGID = { ...kb, label: '共通講義棟B', icon: '講', room: 'kogi', col: '#3d5a80', text: '共通講義棟B', sub: '大講義室・授業を 受けよう', mapLabel: '共通講義棟B（授業）' };
  const lb = f('図書館');
  if (lb) LIBD = { ...lb, label: '図書館', icon: '図', room: 'lib', col: '#5b8f3a', text: '図書館', sub: 'オンライン対戦コーナー', mapLabel: '図書館（オンライン対戦）' };
  const mus = { label: '愛大ミュージアム', icon: '館', room: 'museum', col: '#5b4a9a', text: '愛大ミュージアム', sub: 'どうぶつと かけっこ！' };
  const mS = DOORS.find(d => d.b && d.b.n === '愛大ミューズ' && Math.hypot(d.x + 81.52, d.z + 11.36) < 1.5), mE = DOORS.find(d => d.extra === 'museumE');
  MUSD = [];
  if (mS) MUSD.push({ ...mS, ...mus, rdoor: 0 });
  if (mE) MUSD.push({ ...mE, ...mus, rdoor: 1 });
  if (mE) buildMuseumPath();
  const kog = { label: '工学部本館', icon: '工', room: 'kogaku', col: '#3a4658', text: '工学部本館', sub: '8階建て（中は 1〜3F）・エレベーター', mapLabel: '工学部本館（1〜3F）' };
  KOGD = [0, 1].map(i => DOORS.find(d => d.extra === 'kogaku' + i)).map((d, i) => d && { ...d, ...kog, rdoor: i }).filter(Boolean);
  for (const d of enterables()) {
    const ry = Math.atan2(d.nx, d.nz);
    // 入口の上の看板
    const [c, gx] = mk(512, 160); gx.fillStyle = d.col; gx.beginPath(); gx.roundRect(4, 4, 504, 152, 30); gx.fill(); gx.strokeStyle = '#fff'; gx.lineWidth = 6; gx.beginPath(); gx.roundRect(14, 14, 484, 132, 22); gx.stroke();
    gx.fillStyle = '#fff'; gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.font = '400 62px "Dela Gothic One","M PLUS Rounded 1c",sans-serif'; { const tw = gx.measureText(d.text).width; if (tw > 470) gx.font = `400 ${Math.floor(62 * 470 / tw)}px "Dela Gothic One","M PLUS Rounded 1c",sans-serif`; } gx.fillText(d.text, 256, 66); gx.font = '800 30px "M PLUS Rounded 1c",sans-serif'; gx.fillText(d.sub, 256, 122);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.06), lam({ map: tex(c, 1, 1, false) })); sg.position.set(d.x + d.nx * 1.0, 3.75, d.z + d.nz * 1.0); sg.rotation.y = ry; scene.add(sg);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.16, .08), lam({ color: '#ffffff' })); back.position.set(d.x + d.nx * .95, 3.75, d.z + d.nz * .95); back.rotation.y = ry; scene.add(back);
    // 足もとの光る輪
    const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1.15, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: .7, depthWrite: false }));
    ring.position.set(d.x + d.nx * 1.6, .17, d.z + d.nz * 1.6); scene.add(ring);
    animated.push(t => { const k = (t * .8) % 1; ring.scale.setScalar(.7 + k * .5); ring.material.opacity = .75 * (1 - k); });
  }
}
function enterRoom(d, spot, then) {
  if (state !== 'play' || !ROOMS) return;
  state = 'fade'; freeze();
  fadeTo(() => {
    room = ROOMS[d.room]; roomFrom = d; room.scene.add(hero.root); player.gy = 0; if (room.setFloor) room.setFloor(0);
    const sp = spot || room.doorSpawn(d.rdoor || 0); player.x = sp.x; player.z = sp.z; player.ry = sp.ry; player.vx = player.vz = player.vy = 0; player.y = 0; player.air = false;
    cam.yaw = 0; cam.tx = player.x; cam.tz = player.z; cam.ty = 1.25; cam.cur = cam.distT; cam.pk = 0; camAnim = null;
    hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    if (room.id === 'cafe') syncCafe();
    $('#hud').classList.add('indoor'); locate(); state = 'play'; canvas.focus();
    toast(room.enterMsg || (room.id === 'shop' ? '愛大ショップに 入った' : 'トレーニングルームに 入った'));
    if (then) setTimeout(then, 450);
  });
}
function exitRoom(i = 0) {
  if (!room || state === 'fade') return;
  state = 'fade'; freeze(); clearMeal();
  fadeTo(() => {
    const d = enterables().find(e => e.room === room.id && (e.rdoor || 0) === i) || roomFrom; scene.add(hero.root); room = null;
    player.x = d.x + d.nx * 2.6; player.z = d.z + d.nz * 2.6; player.ry = Math.atan2(d.nx, d.nz); player.vx = player.vz = player.vy = 0; player.y = 0; player.air = false;
    // カメラは 建物にじゃまされない向きをえらぶ（うしろ → ななめ横）
    let best = null; const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    for (const yaw of [player.ry + Math.PI, player.ry + Math.PI / 2 - .45, player.ry - Math.PI / 2 + .45, player.ry + .9, player.ry - .9]) {
      const f = occlusion(player.x, 1.25, player.z, player.x + Math.sin(yaw) * cp * cam.distT, 1.25 + sp * cam.distT, player.z + Math.cos(yaw) * cp * cam.distT);
      if (!best || f > best.f + .05) best = { f, yaw }; if (f >= 1) break;
    }
    cam.yaw = best.yaw; cam.tx = player.x; cam.tz = player.z; cam.cur = cam.distT * best.f;
    hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    $('#hud').classList.remove('indoor'); locate(); state = 'play'; canvas.focus();
  });
}
let menuNpc = null; // お店・体育館の人（メニュー中は そっちを向く）
const menuDone = () => { state = 'play'; menuNpc = null; if (isTouch) show('#touch', true); canvas.focus(); };
function openRoomMenu() {
  if (!room || state !== 'play') return;
  if (room.id === 'museum') { museumTalk(); return; }
  state = 'menu'; menuNpc = room.npc; freeze(); show('#touch', false);
  (room.id === 'shop' ? openShop : openGym)(menuDone);
}
// もちもの・そうび（B キー／左上のボタン／ポーズ）
function openBagMenu(tab) {
  if (state === 'pause') show('#pause', false); else if (state !== 'play') return;
  state = 'menu'; menuNpc = null; freeze(); show('#touch', false);
  openBag(menuDone, tab);
}
// 服をかえたら キャラを作りなおす
const HERO_LOOK = { hair: '#3a2418', shirt: '#f7931e', stripe: '#ffffff', sleeve: '#f7931e', pants: '#24345a', pack: '#2b3a5e', shoe: '#ffffff', sole: '#f7931e', sock: '#ffffff' };
let heroKey = '';
function makeHero() {
  const lk = { d: 'hero', wear: wearLook() }, key = JSON.stringify(lk); if (hero && key === heroKey) { syncHeroProps(); return; } heroKey = key;
  const old = hero; hero = makeChar(lk); (room ? room.scene : scene).add(hero.root);
  if (old) { hero.root.position.copy(old.root.position); hero.root.rotation.copy(old.root.rotation); if (old.root.parent) old.root.parent.remove(old.root); }
  syncHeroProps();
}
// 左上の 能力・コイン・ポイント
const abilEl = $('#abil');
function updAbil() { fillAbil(abilEl); $('#bagBtn').classList.toggle('ready', P.ready.length > 0); $('#bagBtn').title = P.ready.length ? 'もちもの・そうび（つぎのレースで 使う のみものが あります）' : 'もちもの・そうび'; }
let walletV = '';
function updWallet() { const v = P.ec + '/' + P.ep; if (v === walletV) return; const bump = walletV !== ''; walletV = v; $('#wEc').textContent = P.ec; $('#wEp').textContent = P.ep; if (bump) { const w = $('#wallet'); w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump'); } }
$('#wEcI').innerHTML = ICON.coin; $('#wEpI').innerHTML = ICON.pt;
onChange(() => { updWallet(); updAbil(); updRank(); if (hero) makeHero(); });
updAbil();
$('#bagBtn').onclick = () => openBagMenu();
// 図書館 1F：ラーニングコモンズの オンライン対戦コーナー（学生スタッフの ユイさん）
let olSeen = false;
function onlineTalk(q) {
  if (!talkTo({ ...q, ...facePos(q) })) return;
  const ask = { t: 'オンライン対戦を はじめる？', ask: true, yes: 'はじめる', no: 'やめておく' };
  say(olSeen ? [{ t: 'また 来てくれたんだね！\nきょうも だれかと 走る？' }, ask]
    : [{ t: 'ようこそ、ラーニングコモンズへ！\nここの パソコンで オンライン対戦が できるよ。' },
      { t: '「へやを つくる」と 4けたの へや番号が 出るから、\n友だちに 教えてね。はなれた 場所からでも 同じ レースに 入れるよ。' },
      { t: '最大 4人まで いっしょに 走れるよ。\nみんな そろったら、へやを つくった 人が スタート！' }, ask]);
  olSeen = true;
  dlg.onYes = ans(() => { endTalk(); onlineMenu(); });
  dlg.onNo = () => say([{ t: 'いつでも 来てね。\n友だちと いっしょに 来るのも おすすめだよ！' }]);
}
// タイトルの「オンライン対戦」・さそいリンク（#r1234）：図書館の オンライン対戦コーナーから はじめる
function goLibOnline(code) {
  if (!LIBD || !ROOMS || !ROOMS.lib) { onlineMenu(code); return; }
  enterRoom(LIBD, ROOMS.lib.olSpot, () => onlineMenu(code));
}
// オンライン対戦（図書館の ユイさん／タイトル／さそいリンク #r1234）
function onlineMenu(code) {
  if (state === 'pause') show('#pause', false); else if (state !== 'play') return;
  state = 'menu'; menuNpc = null; freeze(); show('#touch', false);
  openOnline({ code, icons: ICON, wear: wearLook, mods: () => raceMods(), reward,
    race: (cfg, after) => { state = 'race'; fadeTo(() => { show('#hud', false); show('#touch', false); openRace(cfg, after); }); },
    back: (hideRace, then) => { $('#fade').classList.add('on'); setTimeout(() => { hideRace(); show('#hud', true); keys.clear(); input.jump = false; state = 'menu'; then(); setTimeout(() => $('#fade').classList.remove('on'), 60); }, 380); },
    done: menuDone });
}
const inviteCode = () => { const m = /^#r(\d{4})$/.exec(location.hash || ''); return m ? m[1] : ''; };

// ---------------------------------------------------------------- input
const keys = new Set(); const input = { mx: 0, mz: 0, dash: false, jump: false, camDX: 0, camDY: 0, zoom: 0 };
addEventListener('keydown', e => { if (state === 'menu') return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (state === 'talk') { if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); if (e.repeat) return; if (dlg.ask) { const f = document.activeElement; (f && f.closest && f.closest('#dlgChoices') ? f : $('#dlgYes')).click(); } else nextLine(); } else if (e.code === 'Escape') endTalk(); return; }
  if (state === 'race' || state === 'crun' || state === 'menu' || state === 'fade' || state === 'warp' || state === 'eat') return;
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && state === 'play' && ACT && !e.repeat) { e.preventDefault(); ACT.go(); return; }
  keys.add(e.code); if (e.code === 'Space') input.jump = true; if (e.code === 'Escape') { if (!$('#howto').classList.contains('hide')) closeModal($('#howto')); else if (state === 'play') pauseGame(); else if (state === 'pause') resume(); else if (state === 'map') toggleMap(); } if (e.code === 'KeyM' && (state === 'play' || state === 'map') && !room) toggleMap(); if (e.code === 'KeyB' && !e.repeat && (state === 'play' || state === 'pause')) { keys.delete('KeyB'); openBagMenu(); } });

addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
let drag = null;
canvas.addEventListener('pointerdown', e => { if (state !== 'play' || e.pointerType === 'touch') return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!drag || e.pointerType === 'touch') return; input.camDX += (e.clientX - drag.x); input.camDY += (e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; });
canvas.addEventListener('pointerup', () => drag = null);
canvas.addEventListener('wheel', e => { if (state === 'play') { input.zoom += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
// touch: left half joystick, right half camera, pinch zoom
const joy = $('#joy'), joyKnob = joy.querySelector('i'); let joyT = null, camT = null, pinch = null;
function tp(t) { return { id: t.identifier, x: t.clientX, y: t.clientY }; }
canvas.addEventListener('touchstart', e => { if (state !== 'play') return; e.preventDefault(); for (const t of e.changedTouches) { if (t.clientX < innerWidth * .45 && !joyT) { joyT = { ...tp(t), ox: t.clientX, oy: t.clientY }; joy.style.left = t.clientX + 'px'; joy.style.top = t.clientY + 'px'; joy.classList.add('on'); } else if (!camT) camT = tp(t); else pinch = { d: Math.hypot(t.clientX - camT.x, t.clientY - camT.y), id: t.identifier }; } }, { passive: false });
canvas.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (joyT && t.identifier === joyT.id) { let dx = t.clientX - joyT.ox, dy = t.clientY - joyT.oy; const d = Math.hypot(dx, dy), m = 52; if (d > m) { dx *= m / d; dy *= m / d; } joyKnob.style.transform = `translate(${dx}px,${dy}px)`; input.mx = dx / m; input.mz = dy / m; input.dash = input.dash || false; } else if (camT && t.identifier === camT.id) { input.camDX += (t.clientX - camT.x) * 1.2; input.camDY += (t.clientY - camT.y) * 1.2; camT.x = t.clientX; camT.y = t.clientY; } else if (pinch && t.identifier === pinch.id && camT) { const d = Math.hypot(t.clientX - camT.x, t.clientY - camT.y); input.zoom += (pinch.d - d) * .03; pinch.d = d; } } }, { passive: false });
const endTouch = e => { for (const t of e.changedTouches) { if (joyT && t.identifier === joyT.id) { joyT = null; input.mx = input.mz = 0; joy.classList.remove('on'); joyKnob.style.transform = ''; } if (camT && t.identifier === camT.id) camT = null; if (pinch && t.identifier === pinch.id) pinch = null; } };
canvas.addEventListener('touchend', endTouch); canvas.addEventListener('touchcancel', endTouch);
const bDash = $('#bDash'), bJump = $('#bJump'); let touchDash = false;
bDash.addEventListener('pointerdown', e => { e.preventDefault(); touchDash = true; bDash.classList.add('act'); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) bDash.addEventListener(ev, () => { touchDash = false; bDash.classList.remove('act'); });
bJump.addEventListener('pointerdown', e => { e.preventDefault(); input.jump = true; bJump.classList.add('act'); setTimeout(() => bJump.classList.remove('act'), 150); });

// ---------------------------------------------------------------- camera rig
const cam = { yaw: Math.PI / 2, pitch: .72, dist: 15, distT: 15, cur: 15, tx: 0, ty: 0, tz: 0 };
function occlusion(tx, ty, tz, px, py, pz) { // returns fraction along the ray that is clear
  let clearT = 1; if (PASS.hit(tx, tz)) return 1; // inside a passage: keep the camera out, the building turns see-through
  for (let i = 3; i <= 24; i++) { const t = i / 24, x = lerp(tx, px, t), y = lerp(ty, py, t), z = lerp(tz, pz, t); if (y < 3.6 && PASS.hit(x, z)) continue; for (const b of BLD.at(x, z)) if (b.h && y < b.h + .6 && pip(x, z, b.p)) { return Math.max(.18, t - 1 / 24); } }
  return clearT;
}

// ---------------------------------------------------------------- minimap
let MAPC = null; const MAP = { s: 2, x0: -345, z0: -488, x1: 352, z1: 252 };
function buildMap() {
  const W = (MAP.x1 - MAP.x0) * MAP.s, H = (MAP.z1 - MAP.z0) * MAP.s; const [c, g] = mk(W, H); MAPC = c;
  g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, W, H);
  const P = (poly, fill) => { g.beginPath(); poly.forEach(([x, z], i) => { const X = (x - MAP.x0) * MAP.s, Y = (z - MAP.z0) * MAP.s; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fillStyle = fill; g.fill(); };
  P(ROADP, '#cfcfcf'); P([[SOUTH.x0, SOUTH.z0], [SOUTH.x1, SOUTH.z0], [SOUTH.x1, SOUTH.z1], [SOUTH.x0, SOUTH.z1]], '#cfcfcf');
  P(CAMPUSP, '#ffffff'); P(SCIP, '#ffffff'); CAMPUS.layers.pave.forEach(p => P(p, '#ffffff')); CAMPUS.layers.field.forEach(p => P(p, '#ecd9ae'));
  CAMPUS.layers.promenade.forEach(p => P(p, '#f7bf98')); CAMPUS.layers.green.forEach(p => P(p, '#dcebc6')); CAMPUS.layers.paveTop.forEach(p => P(p, '#ffffff')); CAMPUS.layers.trail.forEach(p => P(p, '#d9c29a')); if (CAMPUS.gplaza) { CAMPUS.gplaza.asph.forEach(p => P(p, '#c9c6c8')); CAMPUS.gplaza.brick.forEach(p => P(p, '#d8d4cc')); } if (CAMPUS.muse) { CAMPUS.muse.setts.forEach(p => P(p, '#d8d4cc')); [...CAMPUS.muse.terrace, ...CAMPUS.muse.apron].forEach(p => P(p, '#a3a6ab')); } if (CAMPUS.esq) [...CAMPUS.esq.pave, ...CAMPUS.esq.walk2].forEach(p => P(p, '#d8d4cc')); if (CAMPUS.sese) CAMPUS.sese.water.forEach(p => P(p, '#86c9ea')); if (CAMPUS.gate && CAMPUS.gate.guard) P(CAMPUS.gate.guard, '#f7a823'); CAMPUS.layers.court.forEach(p => P(p, '#ffe08e')); CAMPUS.layers.parking.forEach(p => P(p, '#acd8f4')); CAMPUS.layers.bike.forEach(p => P(p, '#d8b4d6'));
  P(CAMPUS.parkdeck, '#acd8f4'); CAMPUS.sheds.forEach(p => P(p, '#b9b9b9'));
  CAMPUS.buildings.forEach(b => P(b.p, b.s === 'pool' ? '#7fc6ea' : '#f7a823')); PASSAGES.forEach(q => P(q.R, '#ffe2b0'));
  extraBuildings.forEach(b => P(b.p, '#d8d2c4'));
  g.strokeStyle = 'rgba(120,70,0,.5)'; g.lineWidth = 1; CAMPUS.buildings.forEach(b => { g.beginPath(); b.p.forEach(([x, z], i) => { const X = (x - MAP.x0) * MAP.s, Y = (z - MAP.z0) * MAP.s; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.stroke(); });
}
const mini = $('#mini'); const mctx = mini.getContext('2d');
function drawMini() {
  const r = mini.clientWidth, d = Math.round(r * Math.min(devicePixelRatio, 2)); if (mini.width !== d) { mini.width = mini.height = d; }
  const S = d / r; mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.fillStyle = '#efe7d4'; mctx.fillRect(0, 0, d, d);
  const scale = (r / 170) * 1.25 * S; // px per metre
  mctx.save(); mctx.translate(d / 2, d / 2); mctx.rotate(cam.yaw); mctx.scale(scale / MAP.s, scale / MAP.s); mctx.translate(-(player.x - MAP.x0) * MAP.s, -(player.z - MAP.z0) * MAP.s); mctx.drawImage(MAPC, 0, 0); mctx.restore();
  const c0 = Math.cos(cam.yaw), s0 = Math.sin(cam.yaw), lim = d / 2 - 12 * S;
  const mark = (x, z, col, txt, edge, r = 8) => { // edge: 遠いときは ふちに出す
    const kx = (x - player.x) * scale, kz = (z - player.z) * scale; let mx = kx * c0 - kz * s0, my = kx * s0 + kz * c0; const L = Math.hypot(mx, my);
    if (L > lim) { if (!edge) return; mx *= lim / L; my *= lim / L; }
    mctx.beginPath(); mctx.arc(d / 2 + mx, d / 2 + my, r * S, 0, TAU); mctx.fillStyle = col; mctx.fill(); mctx.lineWidth = 2 * S; mctx.strokeStyle = '#fff'; mctx.stroke();
    if (txt) { mctx.fillStyle = '#fff'; mctx.font = `800 ${(txt.length > 1 || /[^!]/.test(txt) ? 10 : 11) * S}px "M PLUS Rounded 1c",sans-serif`; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText(txt, d / 2 + mx, d / 2 + my + S * .5); }
  };
  if (P.tut) for (const n of npcs) mark(n.x, n.z, '#e5484d', '', false, 4);
  for (const dd of enterables()) mark(dd.x, dd.z, dd.col, dd.icon, P.tut, 9);
  if (kid) mark(KID.x, KID.z, '#2a6fd6', '!', !P.tut);
  // player arrow
  const fa = Math.atan2(Math.sin(player.ry), Math.cos(player.ry)); const sx = Math.sin(player.ry), sz = Math.cos(player.ry); const ca = Math.cos(cam.yaw), sa = Math.sin(cam.yaw); const ax = sx * ca - sz * sa, ay = sx * sa + sz * ca; const ang = Math.atan2(ay, ax) + Math.PI / 2; void fa;
  mctx.save(); mctx.translate(d / 2, d / 2); mctx.rotate(ang); mctx.beginPath(); mctx.moveTo(0, -9 * S); mctx.lineTo(7 * S, 7 * S); mctx.lineTo(0, 3 * S); mctx.lineTo(-7 * S, 7 * S); mctx.closePath(); mctx.fillStyle = '#e5484d'; mctx.fill(); mctx.lineWidth = 2 * S; mctx.strokeStyle = '#fff'; mctx.stroke(); mctx.restore();
  // north marker
  const nx = Math.sin(-cam.yaw) * 0, ny = -1; const rx = nx * ca - ny * sa, ry2 = nx * sa + ny * ca; const nr = d / 2 - 13 * S;
  mctx.fillStyle = '#1b2847'; mctx.beginPath(); mctx.arc(d / 2 + rx * nr, d / 2 + ry2 * nr, 9 * S, 0, TAU); mctx.fill(); mctx.fillStyle = '#fff'; mctx.font = `800 ${11 * S}px "M PLUS Rounded 1c",sans-serif`; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText('N', d / 2 + rx * nr, d / 2 + ry2 * nr + S * .5);
}
const big = $('#bigmap');
function drawBig() {
  const W = MAPC.width, H = MAPC.height; big.width = W; big.height = H; const g = big.getContext('2d'); g.drawImage(MAPC, 0, 0);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const placed = []; const free = (x, y, w, h) => { if (placed.some(r => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1])) return false; placed.push([x, y, w, h]); return true; };
  const sorted = named.slice().sort((a, b) => b.p.reduce((s, p) => s + polyArea(p), 0) - a.p.reduce((s, p) => s + polyArea(p), 0));
  for (const n of sorted) { const X = (n.x - MAP.x0) * MAP.s, Y = (n.z - MAP.z0) * MAP.s; const fs = 15; g.font = `800 ${fs}px "M PLUS Rounded 1c","IPAGothic",sans-serif`; const w = g.measureText(n.n).width; if (!free(X - w / 2 - 3, Y - fs / 2 - 2, w + 6, fs + 4)) continue; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(X - w / 2 - 3, Y - fs / 2 - 2, w + 6, fs + 4); g.fillStyle = '#1b2847'; g.fillText(n.n, X, Y); }
  for (const s of CAMPUS.spots) { const X = (s.x - MAP.x0) * MAP.s, Y = (s.z - MAP.z0) * MAP.s; g.font = `700 13px "M PLUS Rounded 1c","IPAGothic",sans-serif`; const w = g.measureText(s.n).width; if (!free(X - w / 2, Y - 8, w, 16)) continue; g.fillStyle = '#2f6b2f'; g.fillText(s.n, X, Y); }
  for (const gt of CAMPUS.gatesB) if (/門/.test(gt.n) && !/通用|歩行/.test(gt.n)) { const X = (gt.x - MAP.x0) * MAP.s, Y = (gt.z - MAP.z0) * MAP.s; g.fillStyle = '#f07c1e'; g.beginPath(); g.arc(X, Y, 15, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '800 13px "M PLUS Rounded 1c",sans-serif'; g.fillText(gt.n, X, Y); }
  if (P.tut) for (const n of npcs) { const X = (n.x - MAP.x0) * MAP.s, Y = (n.z - MAP.z0) * MAP.s; g.fillStyle = '#e5484d'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, 6, 0, TAU); g.fill(); g.stroke(); }
  for (const dd of enterables()) { const X = (dd.x - MAP.x0) * MAP.s, Y = (dd.z - MAP.z0) * MAP.s, t = dd.mapLabel || (dd.room === 'shop' ? 'ショップ（コイン）' : dd.room === 'gym' ? 'トレーニング（ポイント）' : 'ミュージアム（どうぶつ）'); g.fillStyle = dd.col; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(X, Y, 13, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 14px "M PLUS Rounded 1c",sans-serif'; g.fillText(dd.icon, X, Y + 1); g.font = '800 15px "M PLUS Rounded 1c",sans-serif'; const w = g.measureText(t).width; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(X - w / 2 - 4, Y + 16, w + 8, 20); g.fillStyle = dd.col; g.fillText(t, X, Y + 26); }
  if (kid) { const X = (KID.x - MAP.x0) * MAP.s, Y = (KID.z - MAP.z0) * MAP.s; g.fillStyle = '#2a6fd6'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(X, Y, 9, 0, TAU); g.fill(); g.stroke(); g.font = '800 15px "M PLUS Rounded 1c",sans-serif'; const w = g.measureText('ハルト（かけっこ）').width; g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(X - w / 2 - 4, Y + 12, w + 8, 20); g.fillStyle = '#2a5bbf'; g.fillText('ハルト（かけっこ）', X, Y + 22); }
  const X = (player.x - MAP.x0) * MAP.s, Y = (player.z - MAP.z0) * MAP.s; g.fillStyle = '#e5484d'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(X, Y, 11, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#e5484d'; g.font = '800 18px "M PLUS Rounded 1c",sans-serif'; g.fillText('あなた', X, Y - 24);
}

// ---------------------------------------------------------------- HUD helpers
const labelsEl = $('#labels'); const labelPool = [];
for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.className = 'lb'; d.style.display = 'none'; labelsEl.appendChild(d); labelPool.push(d); }
const PV = new THREE.Vector3();
function updateLabels() {
  const list = []; for (const n of named) { let dmin = 1e9; for (const p of n.p) { const d = nearestOn(player.x, player.z, p); if (d < dmin) { dmin = d; n.ax = QX; n.az = QZ; } } for (const p of n.p) if (pip(player.x, player.z, p)) dmin = 0; if (dmin < 38) list.push([dmin, n]); }
  list.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < labelPool.length; i++) { const el = labelPool[i]; const it = list[i]; if (!it) { el.style.display = 'none'; continue; } const n = it[1]; PV.set(n.ax, Math.min(n.h, 2.4), n.az).project(camera); if (PV.z > 1 || Math.abs(PV.x) > 1.1 || PV.y < -1.1 || PV.y > 1.6) { el.style.display = 'none'; continue; } el.style.display = ''; if (el.textContent !== n.n) el.textContent = n.n; el.style.transform = `translate(${clamp((PV.x * .5 + .5) * innerWidth, 60, innerWidth - 60)}px,${clamp((-PV.y * .5 + .5) * innerHeight, 96, innerHeight - 40)}px) translate(-50%,-100%)`; el.style.opacity = String(clamp(1.4 - it[0] / 30, .35, 1)); }
}
const locName = $('#locName'); let lastLoc = '';
function locate() {
  if (room) { const s = room.where ? room.where(player.y) : room.name + '（中）'; if (s !== lastLoc) { locName.textContent = s; lastLoc = s; } return; }
  const x = player.x, z = player.z; let s = '';
  const gt = CAMPUS.gatesB.find(g => Math.hypot(g.bx - x, g.bz - z) < Math.max(7, g.w)); if (gt) s = gt.n.replace('(理)', '');
  if (!s) { const ps = PASS.hit(x, z); if (ps) s = ps.n + ' 通り抜け'; }
  if (!s) { let best = null, bd = 9; for (const n of named) for (const p of n.p) { const d = polyDist(x, z, p); if (d < bd) { bd = d; best = n; } } if (best) s = best.n + (bd > 0.01 ? ' 前' : ''); }
  if (!s) { let best = null, bd = 20; for (const sp of CAMPUS.spots) { const d = Math.hypot(sp.x - x, sp.z - z); if (d < bd) { bd = d; best = sp; } } if (best) s = best.n; }
  if (!s) s = pip(x, z, SCIP) ? '城北キャンパス（理学部エリア）' : pip(x, z, CAMPUSP) ? '城北キャンパス' : z > SOUTH.z0 - 2 ? '電車通り' : 'キャンパスの外の道';
  if (s !== lastLoc) { locName.textContent = s; lastLoc = s; }
}
let hintTimer = 0; function hint(txt, sec = 6) { const h = $('#hint'); h.textContent = txt; h.style.opacity = '1'; hintTimer = sec; }
let toastT = 0; function toast(txt) { const t = $('#toast'); t.textContent = txt; t.classList.add('on'); toastT = 2.2; }

// ---------------------------------------------------------------- dust
const dust = []; let dustTex;
function puff(x, z) { let d = dust.find(d => d.life <= 0); if (!d) { if (dust.length > 40) return; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false })); scene.add(s); d = { s, life: 0 }; dust.push(d); } d.life = .5; d.s.position.set(x + R(-.15, .15), .25, z + R(-.15, .15)); d.s.scale.setScalar(.3); d.s.material.opacity = .7; d.s.visible = true; }

// ---------------------------------------------------------------- state machine
let state = 'loading'; let camAnim = null;
const show = (id, on) => $(id).classList.toggle('hide', !on);
function startGame(inLib) {
  show('#title', false); show('#hud', true); if (isTouch) show('#touch', true);
  state = 'play'; camAnim = { t: 0, from: camera.position.clone(), fromQ: camera.quaternion.clone() };
  player.time = 0; player.dist = 0;
  document.body.classList.toggle('touch', isTouch);
  hint(isTouch ? '左側をなぞって走る／右側をなぞってカメラ' : 'WASD / 矢印キーで走る　Shiftでダッシュ　Spaceでジャンプ　ドラッグでカメラ', 7);
  if (!inLib) setTimeout(() => toast('正門からスタート！'), 900);
  setTimeout(() => { if (state === 'play' && !P.tut) toast('ハルトに 話しかけてみよう！'); }, 3600);
  canvas.focus();
}
function pauseGame() { state = 'pause'; show('#pause', true); }
function resume() { state = 'play'; show('#pause', false); canvas.focus(); }
function toTitle() { clearMeal(); show('#pause', false); show('#hud', false); show('#touch', false); show('#title', true); state = 'title'; resetPlayer(); }
function toggleMap() { const m = $('#mapModal'); if (m.classList.contains('hide')) { drawBig(); show('#mapModal', true); state = 'map'; } else { show('#mapModal', false); state = 'play'; } }
function resetPlayer() { player.x = START.x; player.z = START.z; player.ry = START.ry; player.vx = player.vz = player.vy = 0; player.y = 0; cam.yaw = START.ry + Math.PI; }
$('#startBtn').onclick = () => { const c = inviteCode(); startGame(!!c); if (c) goLibOnline(c); };
$('#olTitleBtn').onclick = () => { startGame(true); goLibOnline(inviteCode()); };
$('#howBtn').onclick = () => show('#howto', true);
$('#pBagBtn').onclick = () => openBagMenu();
$('#pHowBtn').onclick = () => { show('#pause', false); show('#howto', true); };
$('#resumeBtn').onclick = resume; $('#toTitleBtn').onclick = () => { if (room) { scene.add(hero.root); room = null; $('#hud').classList.remove('indoor'); } ELEV = null; WARP = null; if (warpBeam && warpBeam.parent) warpBeam.parent.remove(warpBeam); if (hero) hero.root.scale.setScalar(1); show('#elev', false); player.y = 0; player.air = false; toTitle(); };
{ let armed = 0; const b = $('#resetBtn'); b.onclick = () => { // 2回おすと 記録を消す
  if (Date.now() - armed > 3000) { armed = Date.now(); b.textContent = 'もう一度おすと 消えます'; setTimeout(() => { if (Date.now() - armed >= 2900) b.textContent = '記録をはじめから'; }, 3000); return; }
  armed = 0; b.textContent = '記録をはじめから'; resetSave(); KID.talked = false; toast('記録を はじめからに しました'); }; }
$('#pauseBtn').onclick = () => state === 'play' && pauseGame();
$('#miniWrap').onclick = () => state === 'play' && !room && toggleMap();
function closeModal(m) { m.classList.add('hide'); if (m.id === 'mapModal') state = 'play'; if (m.id === 'howto' && state === 'pause') show('#pause', true); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeModal(b.closest('.modal')));
for (const id of ['#howto', '#mapModal']) $(id).addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(e.currentTarget); });

// ---------------------------------------------------------------- main loop
const clock = new THREE.Clock(); let T = 0, dustAcc = 0, locAcc = 0;
function update(dt) {
  T += dt;
  for (const f of animated) f(T);
  TREEU.uTime.value = T; if (!room) updateGrass(dt);
  for (const c of clouds) { c.position.x += dt * 3; if (c.position.x > 3200) c.position.x = -3200; }
  // tram
  if (tram) { const u = tram.userData; if (u.wait > 0) u.wait -= dt; else { u.x += u.dir * 9 * dt; if (u.x > 430 || u.x < -430) { u.dir *= -1; u.wait = 3; } } tram.position.x = u.x; }
  if (state === 'play') updatePlayer(dt);
  else if (state === 'elev') updateElev(dt);
  else if (state === 'warp') updateWarp(dt);
  else if (state === 'crun' && CRUN) CRUN.step(dt, T);
  else if (state === 'eat') updateEat(dt);
  else if ((state === 'talk' || state === 'menu') && hero) {
    const tg = state === 'menu' ? menuNpc : TALK;
    if (tg) { const ta = Math.atan2(tg.x - player.x, tg.z - player.z); let da = ta - player.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); player.ry += da * Math.min(1, dt * 6); }
    hero.root.position.set(player.x, .1 + player.y, player.z); hero.root.rotation.y = player.ry; animChar(hero, dt, 0, false, T);
    if (state === 'talk' && dlg.shown < dlg.full.length) { dlg.shown = Math.min(dlg.full.length, dlg.shown + dt * 38); $('#dlgText').textContent = dlg.full.slice(0, Math.floor(dlg.shown)); if (dlg.shown >= dlg.full.length) lineDone(); }
  } else if (state === 'fade' && hero) animChar(hero, dt, 0, false, T);
  if (hero && hero.tray && state !== 'eat') trayPose();
  if (room && room.setFloor) room.setFloor(player.y);
  if (room && room.robotFlower) room.robotFlower.visible = !hasKey('hana');
  if (room) for (const f of room.anim) f(dt, T, player);
  updateKid(dt);
  // npcs
  for (const n of npcs) {
    if (n.c.ol) { const far = (n.x - camera.position.x) ** 2 + (n.z - camera.position.z) ** 2 > 26 * 26; if (n.c.olFar !== far) { n.c.olFar = far; for (const m of n.c.ol) m.visible = !far; } } // 遠い人は りんかく線を はぶいて 軽く
    if (n.talking) { // 話しているあいだは止まって こっちを向く
      const ta = Math.atan2(player.x - n.x, player.z - n.z); let da = ta - n.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); n.ry += da * Math.min(1, dt * 6); n.speed = 0;
      n.c.root.position.set(n.x, .1, n.z); n.c.root.rotation.y = n.ry; animChar(n.c, dt, 0, false, T + n.sp * 10);
      if (state === 'talk' && TALK.n === n && dlg.shown < dlg.full.length) n.c.head.rotation.x = Math.sin(T * 14) * .06;
      continue;
    }
    if (P.tut && state === 'play' && !room && Math.hypot(n.x - player.x, n.z - player.z) < 3.2) n.wait = Math.max(n.wait, .6); // 近くに行くと 立ち止まってくれる
    if (n.wait > 0) { n.wait -= dt; n.speed = lerp(n.speed, 0, 1 - Math.exp(-dt * 8)); if (n.wait <= 0) npcTarget(n); }
    else { const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz); if (d < .6) { n.wait = R(1.5, 6); } else { n.speed = lerp(n.speed, n.sp, 1 - Math.exp(-dt * 4)); const ox = n.x, oz = n.z; n.x += dx / d * n.speed * dt; n.z += dz / d * n.speed * dt; const p = { x: n.x, z: n.z }; collide(p, .3); const pd = Math.hypot(p.x - player.x, p.z - player.z); if (pd < .75 && state === 'play') { p.x = player.x + (p.x - player.x) / pd * .75; p.z = player.z + (p.z - player.z) / pd * .75; } n.x = p.x; n.z = p.z; if (Math.hypot(n.x - ox, n.z - oz) < n.speed * dt * .3) n.wait = R(.5, 2); const ta = Math.atan2(dx, dz); let da = ta - n.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); n.ry += da * Math.min(1, dt * 6); } }
    if (state === 'crun' && CRUN) for (const b of CRUN.bodies()) { const dx = n.x - b.x, dz = n.z - b.z, d = Math.hypot(dx, dz); if (d < 1.3) { const k = d > .01 ? 1.3 / d : 0; n.x = b.x + (k ? dx * k : 1.3); n.z = b.z + dz * k; n.wait = Math.max(n.wait, 1); } } // コースランの 人に ぶつからないよう よける
    n.c.root.position.set(n.x, .1, n.z); n.c.root.rotation.y = n.ry;
    if (Math.hypot(n.x - camera.position.x, n.z - camera.position.z) < 160) animChar(n.c, dt, n.speed, false, T + n.sp * 10);
  }
  // dust
  for (const d of dust) if (d.life > 0) { d.life -= dt; d.s.scale.setScalar(.3 + (.5 - d.life) * 1.8); d.s.material.opacity = Math.max(0, d.life * 1.4); d.s.position.y += dt * .4; if (d.life <= 0) d.s.visible = false; }
  if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) $('#hint').style.opacity = '0'; }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('on'); }
}
function updatePlayer(dt) {
  // input
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g) : null; let gpDash = false;
  if (gp) { if (Math.hypot(gp.axes[0], gp.axes[1]) > .18) { ix += gp.axes[0]; iz += gp.axes[1]; } if (Math.abs(gp.axes[2] || 0) > .2) input.camDX += gp.axes[2] * 9; if (Math.abs(gp.axes[3] || 0) > .2) input.camDY += gp.axes[3] * 5; if (gp.buttons[0]?.pressed && !player.gpJ) input.jump = true; player.gpJ = gp.buttons[0]?.pressed; gpDash = gp.buttons[1]?.pressed || gp.buttons[7]?.pressed || gp.buttons[5]?.pressed; }
  ix += input.mx; iz += input.mz;
  let im = Math.hypot(ix, iz); if (im > 1) { ix /= im; iz /= im; im = 1; }
  if (keys.has('KeyQ')) cam.yaw += dt * 2.2; if (keys.has('KeyE')) cam.yaw -= dt * 2.2;
  cam.yaw -= input.camDX * .006; cam.pitch = clamp(cam.pitch + input.camDY * .004, .2, 1.25); input.camDX = input.camDY = 0;
  cam.distT = clamp(cam.distT + input.zoom * 1.2, 6, 30); input.zoom = 0;
  const dash = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchDash || gpDash;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  const wx = (fx * -iz + rx * ix), wz = (fz * -iz + rz * ix);
  const jet = !room && P.eq.feet === 'jet' && !!P.gear.jet; // ジェットブーツ：外のマップだけ 1.8倍
  const top = (dash ? 11.5 : 6.8) * im * (jet ? 1.8 : 1);
  const acc = 1 - Math.exp(-dt * (im > 0 ? 9 : 12));
  player.vx = lerp(player.vx, wx * top, acc); player.vz = lerp(player.vz, wz * top, acc);
  // move with collision
  const ox = player.x, oz = player.z; const p = { x: player.x + player.vx * dt, z: player.z + player.vz * dt };
  if (room) { // 建物の中
    p.y = player.y; roomCollide(room, p, .38);
    const ex = roomExit(room, p); if (ex >= 0) { player.x = p.x; player.z = p.z; exitRoom(ex); return; }
  } else {
    // 速いときは 小さく分けて 動かす（かべを すりぬけないように）
    const n = Math.max(1, Math.ceil(Math.hypot(p.x - ox, p.z - oz) / .6)), sx = (p.x - ox) / n, sz = (p.z - oz) / n; let cx = ox, cz = oz;
    for (let s = 0; s < n; s++) {
      const q = { x: cx + sx, z: cz + sz }; collide(q, .38);
      if (!walkable(q.x, q.z) || solidAt(q.x, q.z)) { // try sliding on axes
        const a = { x: q.x, z: cz }, b = { x: cx, z: q.z };
        if (walkable(a.x, a.z) && !solidAt(a.x, a.z)) { q.x = a.x; q.z = a.z; } else if (walkable(b.x, b.z) && !solidAt(b.x, b.z)) { q.x = b.x; q.z = b.z; } else { q.x = cx; q.z = cz; }
      }
      cx = q.x; cz = q.z;
    }
    p.x = cx; p.z = cz;
    // tram push
    if (tram && Math.abs(p.z - TRAM_Z) < 1.6 && Math.abs(p.x - tram.position.x) < 6.6) { p.z = p.z < TRAM_Z ? TRAM_Z - 1.6 : TRAM_Z + 1.6; }
    // 入口に向かって走りこむと そのまま入る
    for (const d of enterables()) if (Math.hypot(p.x - d.x, p.z - d.z) < 1.25 && player.vx * d.nx + player.vz * d.nz < -1.2) { player.x = p.x; player.z = p.z; enterRoom(d); return; }
  }
  const moved = Math.hypot(p.x - ox, p.z - oz); player.dist += moved; player.x = p.x; player.z = p.z;
  player.speed = moved / Math.max(dt, 1e-4);
  if (player.speed > .4) { const ta = Math.atan2(player.vx, player.vz); let da = ta - player.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); player.ry += da * Math.min(1, dt * 12); }
  // 足もとの高さ（建物の中の 階段・2階より上）
  const gy = room ? roomGround(room, player.x, player.z, player.y) : 0; player.gy = gy;
  if (!player.air) { if (player.y - gy > .55) { player.air = true; player.vy = 0; } else player.y = gy; }
  // jump
  if (input.jump && !player.air) { player.vy = 7.2; player.air = true; }
  input.jump = false;
  if (player.air) { player.vy -= 22 * dt; player.y += player.vy * dt; if (player.y <= gy) { player.y = gy; player.air = false; player.vy = 0; puff(player.x, player.z); } }
  const hy = player.y - gy;
  hero.root.position.set(player.x, .1 + player.y, player.z); hero.root.rotation.y = player.ry; hero.shadow.position.y = .02 - hy; hero.shadow.scale.setScalar(1 - Math.min(.5, hy * .2));
  animChar(hero, dt, player.speed, player.air, T);
  if ((dash || jet) && player.speed > 8 && !player.air) { dustAcc += dt; if (dustAcc > .06) { dustAcc = 0; puff(player.x - Math.sin(player.ry) * .3, player.z - Math.cos(player.ry) * .3); } }
  player.time += dt;
  locAcc += dt; if (locAcc > .25) { locAcc = 0; locate(); }
}
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
// カメラと 人の あいだの たてものを まるく すかす（人の 画面の 位置と きょり）
function seeAt(x, y, z) { PV.set(x, y, z).project(camera); const pr = renderer.getPixelRatio(); SEE.c.value.set((PV.x * .5 + .5) * innerWidth * pr, (PV.y * .5 + .5) * innerHeight * pr); const dcam = camera.position.distanceTo(V1.set(x, y - .1, z)); SEE.d.value = dcam - 1.2; SEE.r.value = innerHeight * pr / (2 * Math.tan(camera.fov * Math.PI / 360)) * 2.3 / Math.max(dcam, 1); }
function updateCamera(dt) {
  if (window.RR && RR.debugCam) { camera.position.set(...RR.debugCam.pos); camera.lookAt(...RR.debugCam.look); SEE.r.value = 0; }
  else if (state === 'title' || state === 'loading') {
    SEE.r.value = 0;
    const a = T * .045 + 2.4; camera.position.set(Math.cos(a) * 230, 78, Math.sin(a) * 230 - 20); camera.lookAt(0, camera.aspect < 1 ? -10 : 22, -20);
    sun.target.position.set(0, 0, 0);
  } else if (state === 'crun') { // 3D コースラン：crun.js が カメラを うごかす
    const f = CRUN && CRUN.cam(dt, camera);
    if (f) { sun.target.position.set(f.x, 0, f.z); seeAt(f.x, f.y, f.z); } else SEE.r.value = 0;
  } else if (room) { // 建物の中：上からのぞきこむ（カメラ側のかべは かくれる）
    SEE.r.value = 0;
    const mk2 = state === 'menu' && menuNpc ? 1 : 0; cam.mk = lerp(cam.mk || 0, mk2, 1 - Math.exp(-dt * 4));
    const tx = lerp(player.x * .8, (player.x + room.npc.x) / 2, cam.mk), tz = lerp(player.z * .75 - .8, (player.z + room.npc.z) / 2, cam.mk); // 部屋のまん中に少し寄せる
    cam.tx = lerp(cam.tx, tx, 1 - Math.exp(-dt * 10)); cam.ty = lerp(cam.ty, 1.1 + player.y, 1 - Math.exp(-dt * (state === 'elev' ? 12 : 6))); cam.tz = lerp(cam.tz, tz, 1 - Math.exp(-dt * 10));
    const pitch = clamp(cam.pitch, .5, 1.15), dist = clamp(cam.distT, 7, 12.5) * (1 - .25 * cam.mk) * (camera.aspect < 1 ? 1.3 : 1); // 縦長の画面は少し引く
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * dist, cam.ty + sp * dist, cam.tz + Math.cos(cam.yaw) * cp * dist); camera.lookAt(cam.tx, cam.ty, cam.tz);
    room.walls_update(camera.position);
    if (SKY) SKY.position.copy(camera.position);
    return;
  } else {
    cam.tk = lerp(cam.tk || 0, state === 'talk' ? 1 : 0, 1 - Math.exp(-dt * 4)); // 会話中は ふたりが入るように寄る
    if (state === 'talk') { let da = TALK.yaw - cam.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); cam.yaw += da * (1 - Math.exp(-dt * 4)); }
    const tx = lerp(player.x, (player.x + TALK.x) / 2, cam.tk), ty = 1.25 + player.y * .5 - .2 * cam.tk, tz = lerp(player.z, (player.z + TALK.z) / 2, cam.tk);
    cam.tx = lerp(cam.tx, tx, 1 - Math.exp(-dt * 10)); cam.ty = lerp(cam.ty, ty, 1 - Math.exp(-dt * 6)); cam.tz = lerp(cam.tz, tz, 1 - Math.exp(-dt * 10));
    // in (or right at) a ground-floor passage the camera drops low and close so it looks along the passage
    cam.pk = lerp(cam.pk || 0, PASS.near(player.x, player.z, 1.2) ? 1 : 0, 1 - Math.exp(-dt * 5));
    const pitch = lerp(lerp(cam.pitch, .16, cam.pk), .24, cam.tk), dist = lerp(lerp(cam.distT, 5.2, cam.pk), 6.4, cam.tk);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const px = cam.tx + Math.sin(cam.yaw) * cp * dist, py = cam.ty + sp * dist, pz = cam.tz + Math.cos(cam.yaw) * cp * dist;
    const f = occlusion(cam.tx, cam.ty, cam.tz, px, py, pz); const want = dist * f;
    cam.cur = want < cam.cur ? lerp(cam.cur, want, 1 - Math.exp(-dt * 14)) : lerp(cam.cur, want, 1 - Math.exp(-dt * 2.5));
    tmpV.set(cam.tx + Math.sin(cam.yaw) * cp * cam.cur, cam.ty + sp * cam.cur, cam.tz + Math.cos(cam.yaw) * cp * cam.cur);
    if (camAnim) { camAnim.t += dt / 1.8; const e = camAnim.t >= 1 ? 1 : 1 - Math.pow(1 - camAnim.t, 3); camera.position.lerpVectors(camAnim.from, tmpV, e); const q0 = camAnim.fromQ; const m = new THREE.Matrix4().lookAt(tmpV, new THREE.Vector3(cam.tx, cam.ty, cam.tz), camera.up); tmpQ.setFromRotationMatrix(m); camera.quaternion.slerpQuaternions(q0, tmpQ, e); if (camAnim.t >= 1) camAnim = null; }
    else { camera.position.copy(tmpV); camera.lookAt(cam.tx, cam.ty, cam.tz); }
    sun.target.position.set(cam.tx, 0, cam.tz);
    seeAt(player.x, player.y + 1.1, player.z);
  }
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 300);
  if (state === 'title' || state === 'loading') { Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260 }); } else Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75 });
  sun.shadow.camera.updateProjectionMatrix();
  if (SKY) SKY.position.copy(camera.position);
}
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (state === 'race') { requestAnimationFrame(frame); return; } // かけっこ中は3Dを止める
  update(dt); updateCamera(dt);
  renderer.render(room ? room.scene : scene, camera);
  if (state === 'play' && !room) { drawMini(); updateLabels(); }
  updWallet();
  updateKidTag();
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------------------------------------------------------------- boot
const steps = [
  ['地面をならしています…', buildGround],
  ['校舎を建てています…', () => { HIM = HIMP(); HIM_BB = (() => { const b = bbox(HIM.flat()); return { x0: b.x0 - 8, x1: b.x1 + 8, z0: b.z0 - 8, z1: b.z1 + 8 }; })(); splitKogaku(); buildBuildings(CAMPUS.buildings, true); buildPassages(); buildEdges(); addMuseumDoor(); addKogakuDoors(); addCoopWestDoor(); buildEntrances(); buildKogakuAtrium(); buildFidelity(); buildPaths(); }],
  ['テニスコートとプールを整備中…', buildCourts],
  ['自転車置き場を作っています…', buildBikesCars],
  ['木を植えています…', plantTrees],
  ['まちなみを作っています…', () => { buildTown(); buildBuildings(extraBuildings, false); }],
  ['お城と山を描いています…', buildScenery],
  ['マップを作成中…', () => { buildMap(); buildProps(); buildTram(); }],
  ['芝生に 草を 生やしています…', buildGrass],
  ['学生たちを呼んでいます…', () => { dustTex = (() => { const [c, g] = mk(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(235,225,205,1)'); gr.addColorStop(1, 'rgba(235,225,205,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return tex(c, 1, 1, false); })(); makeHero(); spawnKid(); spawnNPCs(); }],
  ['お店・体育館・ミュージアム・工学部・生協・講義棟の中を作っています…', () => { ROOMS = buildRooms({ THREE, makeChar, animChar, mk, tex, GRAD, isTouch }); setupDoors(); syncCafe(); }],
].filter(s => !(TRIAL && s[0].startsWith('お店'))); // 体験版は 建物の 中に 入らない
// ---------------------------------------------------------------- 体験版（taiken.js から 使う）
function crunCtx() {
  return { THREE, scene, camera, makeChar, animChar, puff, GRAD, campus: CAMPUS,
    clear: (x, z, r = .45) => { const p = { x, z }; collide(p, r); return walkable(x, z) && !solidAt(x, z) && Math.hypot(p.x - x, p.z - z) < .02 && !BLOCK.near(x, z, r) && !nearTrees(x, z).some(t => Math.hypot(t.x - x, t.z - z) < t.r + r); } };
}
function trialApi() {
  const back = () => { state = 'title'; if (hero) hero.root.visible = true; camera.fov = 48; camera.updateProjectionMatrix(); };
  return {
    // 3D の 愛大キャンパスラン（crun.js）
    crun: (conf, exit) => import('./crun.js').then(m => {
      state = 'crun'; show('#hud', false); if (hero) hero.root.visible = false;
      CRUN = m.openCRun(crunCtx(), conf, (res, hide) => exit(res, () => { hide(); CRUN = null; back(); }));
    }),
    // 松山城 脱出ラン（chase.js）：チケットも ごほうびも なし
    chase: (conf, exit) => { state = 'race'; openChase({ renderer, animChar, mods: {}, wear: conf.wear || {}, d: conf.d, tickets: () => 1, free: true, homeTxt: conf.homeTxt, onResult: () => null }, (res, hide) => exit(res, () => { hide(); back(); })); },
    // 2D の レース画面（race.js）の あいだは 3D を 止める
    pause: on => { if (on) state = 'race'; else back(); },
    state: () => state,
  };
}
async function boot() {
  try {
    if (document.fonts && document.fonts.load) { try { await Promise.race([Promise.all([document.fonts.load('800 20px "M PLUS Rounded 1c"'), document.fonts.load('20px "Dela Gothic One"')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* fonts optional */ } }
    for (let i = 0; i < steps.length; i++) { $('#ldText').textContent = steps[i][0]; $('#ldBar').style.width = (i / steps.length * 100) + '%'; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); rand = mulberry32(1000 + i); steps[i][1](); }
    $('#ldBar').style.width = '100%';
    { // start on open pavement just inside the main gate
      const ok = (x, z) => inCampus(x, z) && !lawn(x, z) && !BLOCK.near(x, z, 1.6) && !nearTrees(x, z).some(t => Math.hypot(t.x - x, t.z - z) < t.r + 1.5);
      let found = ok(START.x, START.z);
      for (let r = 1; r < 30 && !found; r += 1) for (let k = 0; k < 16 && !found; k++) { const x = START.x + Math.cos(k / 16 * TAU) * r, z = START.z + Math.sin(k / 16 * TAU) * r; if (ok(x, z)) { START.x = x; START.z = z; found = true; } }
    }
    resetPlayer(); hero.root.position.set(player.x, .1, player.z); hero.root.rotation.y = player.ry;
    state = 'title'; show('#loading', false); show('#title', true);
    if (inviteCode()) $('#olTitleBtn').lastChild.textContent = `さそわれた へや（${inviteCode()}）に 入る`;
    window.RR = { colAt: (x, z) => { const p = { x, z }; collide(p, .38); return [+p.x.toFixed(2), +p.z.toFixed(2), solidAt(x, z), walkable(x, z), BLD.hit(x, z) && BLD.hit(x, z).n]; }, musDoors: () => MUSD, kogDoors: () => KOGD, openElev, startRide, roomTalk, newPaths: NEWPATHS, warpTo, special: SPECIAL, coopDoor: () => COOPD, cafeDoor: () => CAFED, warp: () => WARP, animalTalk, enterables, state: () => state, player, cam, start: startGame, scene, renderer, camera, named, trees, doors: DOORS, passages: PASSAGES, kid: KID, talk: talkStart, dlg, P, npcs, rooms: ROOMS, room: () => room, enterRoom, exitRoom, shopDoor: SHOPD, gymDoor: GYMD, mobTalk, act: () => ACT, openRoomMenu, startTrip, meal: () => MEAL, rivalFor, spawnNPCs, syncCafe, openPick, closePick, trip: () => TRIP, freeSeat, sitEat, openTicketPick, startChase };
    window.RR.clear = (x, z, r) => crunCtx().clear(x, z, r); // テスト用：その 場所に 人が 立てるか
    if (TRIAL) { show('#title', false); import('./taiken.js').then(m => m.initTrial(trialApi())).catch(e => console.error(e)); return; }
    updWallet(); updRank(); connectCloud().then(ok => { if (ok) { updWallet(); makeHero(); } });
  } catch (e) { console.error(e); $('#ldText').innerHTML = ''; const d = document.createElement('div'); d.className = 'err'; d.textContent = '読み込みに失敗しました: ' + (e && e.message || e); $('#ldText').appendChild(d); }
}
boot(); requestAnimationFrame(frame);

// キャラクターの 3Dモデル（イラストの デザインを 書きこんで 再現する）と、顔の 絵
// 体は 回転体（ろくろ）の パーツを つないだ 人形。服の もようは 1まいの 絵（アトラス）に 描いて はる。
import * as THREE from './three.module.min.js';
import { DESIGNS, buildOf } from './designs.js';
export { DESIGNS };

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
let ANI = 4; export const setAniso = a => { ANI = a; };
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANI; return t; }
// トゥーンの かげ（やわらかい 段）
export const GRAD = (() => { const v = [128, 168, 204, 232, 250, 255], d = new Uint8Array(v.length * 4); v.forEach((x, i) => d.set([x, x, x, 255], i * 4)); const t = new THREE.DataTexture(d, v.length, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
// りんかく線（うら返しで 少し ふくらませる）
export const OUTLINE = new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color('#2a1e19') }, th: { value: .014 } }, side: THREE.BackSide, vertexShader: 'uniform float th; void main(){ vec3 p = position + normal * th; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }', fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor = vec4(color,1.0); }' });
const OUTLINE_T = new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color('#231915') }, th: { value: .009 } }, side: THREE.BackSide, vertexShader: OUTLINE.vertexShader, fragmentShader: OUTLINE.fragmentShader });

// ---------------------------------------------------------------- 顔
export const FACE_P = { p0: Math.PI / 2 - .9, pl: 1.8, t0: .85, tl: 1.5 }, FACE_RX = .155, FACE_RY = .16;
export const FACE_G = new THREE.SphereGeometry(1, 30, 24, FACE_P.p0, FACE_P.pl, FACE_P.t0, FACE_P.tl);
// 頭の 形：下半分を しぼって あごを とがらせる（顔の 絵も いっしょに 曲げる）
const HC = .15, HR = [.155, .16, .15];
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// J = [あごの しぼり, あごの 長さ, あごの 前]（女の子は 細く とがった あご、男の子は がっしりした あご）
const JAW = { f: [.3, .026, .008], m: [.2, .02, .01], kid: [.24, .016, .006] };
function headWarp(nx, ny, nz, k, J) {
  const s = sstep(.06, 1, -ny), fr = Math.max(0, nz);
  return [nx * HR[0] * k * (1 - J[0] * s - .05 * s * fr), HC + ny * HR[1] * k - J[1] * s * s * fr * k, nz * HR[2] * k * (1 - .1 * s * (1 - fr)) + J[2] * s * fr];
}
function warpGeo(g, k, J) {
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const [x, y, z] = headWarp(P.getX(i), P.getY(i), P.getZ(i), k, J); P.setXYZ(i, x, y, z); }
  g.computeVertexNormals();
  // つなぎ目（同じ 位置の 点）の 向きを そろえる
  const N = g.attributes.normal, acc = new Map(), key = i => `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`;
  for (let i = 0; i < P.count; i++) { const k2 = key(i), a = acc.get(k2) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); acc.set(k2, a); }
  for (let i = 0; i < P.count; i++) { const a = acc.get(key(i)), l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
const HEADS = {}; for (const k of Object.keys(JAW)) HEADS[k] = [warpGeo(new THREE.SphereGeometry(1, 32, 26), 1, JAW[k]), warpGeo(FACE_G.clone(), 1.012, JAW[k])];
const faceCache = new Map();
function facePt(xw, yw) { // 頭の 中の 位置（m）→ 顔テクスチャの 位置（0〜1）
  const th = Math.acos(clamp((yw - .15) / FACE_RY, -1, 1)), st = Math.max(.05, Math.sin(th));
  const ph = Math.acos(clamp(-xw / (FACE_RX * st), -1, 1));
  return [(ph - FACE_P.p0) / FACE_P.pl, (th - FACE_P.t0) / FACE_P.tl];
}
const darken = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
function faceOf(o) {
  const F = o.face || {}, A = F.brow === 'angry', fem = !!o.long, M = F.mouth || 'smile';
  // 男の子：目は 細め・まゆは 太く まっすぐ・ほおの 赤みなし ／ 女の子：まつ毛・ほおの 赤み
  return { iris: F.iris || '#3b2416', iris2: F.iris2 || F.iris || '#8a5a34', brow: darken(o.hair || '#2a211d', .8), angry: A, mouth: M, lash: fem, male: !fem, kid: !!o.kid,
    skin: o.skin || '#f3c9a6', blush: F.blush ? .55 : fem ? .4 : 0, lines: !!F.blush,
    ex: fem ? .057 : .058, ey: A ? .121 : .123, ew: fem ? .033 : .031, eh: A ? (fem ? .0195 : .0178) : fem ? .025 : o.kid ? .0225 : .0205, by: A ? .161 : fem ? .172 : .168,
    mw: M === 'grin' ? .027 : M === 'open' ? .022 : M === 'smile' ? .02 : .015 };
}
// 顔の 絵（イラストの 目・まゆ・はな・口を 書きこむ）
export function faceMat(o) {
  const f = faceOf(o), key = JSON.stringify(f); let m = faceCache.get(key); if (m) return m;
  const S = 512, [c, g] = mk(S, S), sk = f.skin, shd = a => rgba(shadeHex(sk, .74), a);
  const at = (xw, yw, fn) => { const [u, v] = facePt(xw, yw), [u2] = facePt(xw + .001, yw), [, v2] = facePt(xw, yw - .001); g.save(); g.setTransform((u2 - u) * S / .001, 0, 0, (v2 - v) * S / .001, u * S, v * S); fn(); g.restore(); };
  g.lineCap = g.lineJoin = 'round';
  // 前がみの 下の かげ・ほおの よこの かげ
  at(0, .236, () => { const gr = g.createLinearGradient(0, 0, 0, .036); gr.addColorStop(0, shd(.55)); gr.addColorStop(1, shd(0)); g.fillStyle = gr; g.fillRect(-.17, -.01, .34, .046); });
  for (const s of [-1, 1]) at(s * .122, .085, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, .05); gr.addColorStop(0, shd(.28)); gr.addColorStop(1, shd(0)); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, .045, .06, 0, 0, TAU); g.fill(); });
  // ほお
  for (const s of [-1, 1]) at(s * .078, .094, () => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, .022); gr.addColorStop(0, `rgba(238,120,108,${f.blush})`); gr.addColorStop(1, 'rgba(238,120,108,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, .024, .016, 0, 0, TAU); g.fill();
    if (f.lines) { g.strokeStyle = 'rgba(214,96,86,.55)'; g.lineWidth = .0014; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(k * .006 - .002, .003); g.lineTo(k * .006 + .002, -.003); g.stroke(); } }
  });
  // 目
  const eye = s => {
    const w = f.ew, h = f.eh, A = f.angry;
    const top = () => { g.moveTo(-s * w * .98, h * .18); g.bezierCurveTo(-s * w * .62, A ? -h * .8 : -h * 1.02, s * w * .42, A ? -h * 1.12 : -h * 1.18, s * w * 1.06, A ? -h * .52 : -h * .34); };
    const shape = () => { g.beginPath(); top(); g.bezierCurveTo(s * w * .78, h * .84, -s * w * .32, h * 1.06, -s * w * .98, h * .18); g.closePath(); };
    shape(); g.fillStyle = '#fbf8f4'; g.fill();
    g.save(); shape(); g.clip();
    const ir = h * (A ? 1.08 : 1.0), ix = s * w * .04, iy = h * (A ? .24 : .13);
    let gr = g.createLinearGradient(0, iy - ir, 0, iy + ir); gr.addColorStop(0, shadeHex(f.iris, .5)); gr.addColorStop(.45, f.iris); gr.addColorStop(1, f.iris2);
    g.fillStyle = gr; g.beginPath(); g.arc(ix, iy, ir, 0, TAU); g.fill();
    g.strokeStyle = rgba(shadeHex(f.iris, .45), .35); g.lineWidth = ir * .05;
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; g.beginPath(); g.moveTo(ix + Math.cos(a) * ir * .46, iy + Math.sin(a) * ir * .5); g.lineTo(ix + Math.cos(a) * ir * .88, iy + Math.sin(a) * ir * .88); g.stroke(); }
    gr = g.createRadialGradient(ix, iy + ir * .62, 0, ix, iy + ir * .62, ir * .72); gr.addColorStop(0, rgba(mixHex(f.iris2, '#ffffff', .4), .75)); gr.addColorStop(1, rgba(f.iris2, 0)); g.fillStyle = gr; g.beginPath(); g.arc(ix, iy, ir * .9, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(24,12,8,.92)'; g.lineWidth = ir * .13; g.beginPath(); g.arc(ix, iy, ir * .94, 0, TAU); g.stroke();
    g.fillStyle = '#120a08'; g.beginPath(); g.ellipse(ix, iy, ir * .4, ir * .47, 0, 0, TAU); g.fill();
    gr = g.createLinearGradient(0, -h * 1.25, 0, h * .1); gr.addColorStop(0, 'rgba(58,26,22,.62)'); gr.addColorStop(1, 'rgba(58,26,22,0)'); g.fillStyle = gr; g.fillRect(-w * 1.4, -h * 1.4, w * 2.8, h * 1.5);
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(ix - ir * .36, iy - ir * .36, ir * .31, ir * .26, -.5, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(ix + ir * .38, iy + ir * .36, ir * .12, 0, TAU); g.fill();
    g.restore();
    // 上まぶたの 太い 線（目じりで はねる）
    g.strokeStyle = '#1c110d'; g.lineWidth = h * .36; g.beginPath(); top(); g.stroke();
    if (!f.male) { g.fillStyle = '#1c110d'; g.beginPath(); g.moveTo(s * w * .55, -h * (A ? .98 : 1.08)); g.quadraticCurveTo(s * w * 1.18, -h * (A ? .86 : .82), s * w * 1.3, -h * (A ? .4 : .26)); g.lineTo(s * w * .96, -h * (A ? .42 : .24)); g.closePath(); g.fill(); }
    else { g.lineWidth = h * .3; g.beginPath(); g.moveTo(s * w * .7, -h * (A ? .8 : .72)); g.lineTo(s * w * 1.12, -h * (A ? .42 : .3)); g.stroke(); }
    if (f.lash) { g.lineWidth = h * .14; for (let k = 0; k < 3; k++) { const x0 = s * w * (.6 + k * .22), y0 = -h * (1.0 - k * .27); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + s * w * .2, y0 - h * .14, x0 + s * w * .36, y0 - h * .06); g.stroke(); } }
    // 二重の 線・下まぶた
    g.strokeStyle = 'rgba(112,60,48,.6)'; g.lineWidth = h * .09; g.beginPath(); g.moveTo(-s * w * .32, -h * (A ? 1.12 : 1.4)); g.quadraticCurveTo(s * w * .35, -h * (A ? 1.34 : 1.58), s * w * .96, -h * (A ? .86 : .8)); g.stroke();
    g.strokeStyle = 'rgba(96,50,40,.62)'; g.lineWidth = h * .1; g.beginPath(); g.moveTo(s * w * 1.04, -h * .18); g.quadraticCurveTo(s * w * .62, h * .92, -s * w * .14, h * 1.0); g.stroke();
    g.strokeStyle = 'rgba(96,50,40,.35)'; g.lineWidth = h * .07; g.beginPath(); g.moveTo(-s * w * .98, h * .18); g.lineTo(-s * w * 1.1, h * .3); g.stroke();
  };
  for (const s of [-1, 1]) at(s * f.ex, f.ey, () => eye(s));
  // まゆ（太く、はしは 細く）
  for (const s of [-1, 1]) at(s * (f.ex + .002), f.by, () => {
    const w = f.ew * (f.male ? 1.3 : 1.2), T = f.male ? 1.35 : 1; g.fillStyle = f.brow; g.beginPath();
    if (f.angry) { g.moveTo(-s * w * .95, .005); g.quadraticCurveTo(-s * w * .1, -.0055 * T, s * w * 1.1, -.0075); g.quadraticCurveTo(s * w * .25, .0015 * T, -s * w * .8, .0135 * T); }
    else if (f.male) { g.moveTo(-s * w * .95, .0015); g.quadraticCurveTo(-s * w * .05, -.007, s * w * 1.1, -.0025); g.quadraticCurveTo(-s * w * .05, .0025, -s * w * .9, .0115); }
    else { g.moveTo(-s * w * .95, .0012); g.quadraticCurveTo(-s * w * .05, -.0088, s * w * 1.1, -.0012); g.quadraticCurveTo(-s * w * .05, -.0008, -s * w * .88, .0085); }
    g.closePath(); g.fill();
  });
  // はな（よこの かげ・はなの 下）
  at(0, .101, () => {
    g.fillStyle = shd(.5); g.beginPath(); g.moveTo(.0012, -.024); g.quadraticCurveTo(.007, -.007, .0062, .0012); g.lineTo(.0008, .0008); g.closePath(); g.fill();
    g.strokeStyle = rgba(shadeHex(sk, .52), .8); g.lineWidth = .0024; g.beginPath(); g.moveTo(-.0048, .0012); g.quadraticCurveTo(.0002, .0048, .0052, .0004); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(-.0018, -.0045, .0018, .0032, 0, 0, TAU); g.fill();
  });
  // 口
  at(0, .069, () => {
    const w = f.mw, M = f.mouth, line = '#57221e';
    if (M === 'grin' || M === 'open') {
      const dp = M === 'grin' ? .0128 : .015;
      const shape = () => { g.beginPath(); g.moveTo(-w, -.0028); g.quadraticCurveTo(0, M === 'grin' ? .0002 : -.0008, w, -.0028); g.quadraticCurveTo(w * .72, dp, 0, dp); g.quadraticCurveTo(-w * .72, dp, -w, -.0028); g.closePath(); };
      shape(); g.fillStyle = '#62201e'; g.fill();
      g.save(); shape(); g.clip();
      g.fillStyle = '#fbfaf6'; g.fillRect(-w, -.0045, w * 2, M === 'grin' ? .0068 : .0042);
      if (M === 'grin') { g.strokeStyle = 'rgba(150,140,140,.55)'; g.lineWidth = .0007; for (const x of [-.45, -.15, .15, .45]) { g.beginPath(); g.moveTo(x * w, -.003); g.lineTo(x * w, .0018); g.stroke(); } }
      g.fillStyle = '#e46c66'; g.beginPath(); g.ellipse(0, dp, w * .56, .0058, 0, 0, TAU); g.fill();
      g.restore();
      g.strokeStyle = line; g.lineWidth = .0019; shape(); g.stroke();
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * w * .94, -.0026); g.lineTo(s * (w + .0026), -.0048); g.stroke(); }
      g.fillStyle = shd(.35); g.beginPath(); g.ellipse(0, dp + .0052, w * .38, .0016, 0, 0, TAU); g.fill();
    } else {
      const k = M === 'smile' ? 1 : .5;
      g.strokeStyle = line; g.lineWidth = .0026; g.beginPath(); g.moveTo(-w, -.0022 * k); g.quadraticCurveTo(0, .0068 * k, w, -.0022 * k); g.stroke();
      g.lineWidth = .0016; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * w * .9, -.002 * k); g.lineTo(s * (w + .0022), -.0042 * k); g.stroke(); }
      g.fillStyle = shd(.42); g.beginPath(); g.ellipse(0, .0088, w * .46, .0018, 0, 0, TAU); g.fill();
    }
  });
  const t = ctex(c);
  m = new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  faceCache.set(key, m); return m;
}

// ---------------------------------------------------------------- 絵（アトラス）の わりふり
const AW = 512, AH = 960;
const REG = { torso: [0, 0, 512, 256], uaL: [0, 256, 128, 128], uaR: [128, 256, 128, 128], faL: [256, 256, 128, 128], faR: [384, 256, 128, 128],
  thL: [0, 384, 128, 128], thR: [128, 384, 128, 128], shL: [256, 384, 128, 128], shR: [384, 384, 128, 128],
  pelv: [0, 512, 256, 128], stL: [256, 512, 128, 128], stR: [384, 512, 128, 128], svL: [0, 640, 128, 128], svR: [128, 640, 128, 128], hem: [256, 640, 256, 128], skirt: [0, 768, 256, 128] };
const PAL_Y = 896;
class Atlas {
  constructor(glow) { [this.c, this.g] = mk(AW, AH); this.g.fillStyle = '#808080'; this.g.fillRect(0, 0, AW, AH); if (glow) { [this.ec, this.eg] = mk(AW, AH); this.eg.fillStyle = '#000'; this.eg.fillRect(0, 0, AW, AH); } this.sw = new Map(); }
  swatch(col, glow) { const k = col + (glow ? '*' : ''); let s = this.sw.get(k); if (s) return s; const i = this.sw.size; if (i >= 32) return this.swatch('#ff00ff');
    this.g.fillStyle = col; this.g.fillRect(i * 16, PAL_Y, 16, 64); if (glow && this.eg) { this.eg.fillStyle = col; this.eg.fillRect(i * 16, PAL_Y, 16, 64); }
    s = [(i * 16 + 8) / AW, 1 - (PAL_Y + 32) / AH]; this.sw.set(k, s); return s; }
  uv(name) { const [x, y, w, h] = REG[name]; return (u, v) => [(x + .5 + clamp(u, 0, 1) * (w - 1)) / AW, 1 - (y + .5 + (1 - clamp(v, 0, 1)) * (h - 1)) / AH]; }
  pen(name) { return new Pen(this, REG[name]); }
}
// u：まわり（.5 = 前、.25 = 右わき、.75 = 左わき、0/1 = 背中） v：下 0 〜 上 1
class Pen {
  constructor(A, r) { this.A = A; [this.x, this.y, this.w, this.h] = r; }
  P(u, v) { return [this.x + u * this.w, this.y + (1 - v) * this.h]; }
  _do(fn, glow) { for (const g of glow && this.A.eg ? [this.A.g, this.A.eg] : [this.A.g]) { g.save(); g.beginPath(); g.rect(this.x, this.y, this.w, this.h); g.clip(); for (const du of [-1, 0, 1]) { g.save(); g.translate(du * this.w, 0); fn(g); g.restore(); } g.restore(); } }
  fill(col) { this.rect(0, 0, 1, 1, col); return this; }
  rect(u0, v0, u1, v1, col, glow) { this._do(g => { g.fillStyle = col; const [a, b] = this.P(u0, v1), [c, d] = this.P(u1, v0); g.fillRect(a, b, c - a, d - b); }, glow); return this; }
  poly(pts, col, glow) { this._do(g => { g.fillStyle = col; g.beginPath(); pts.forEach(([u, v], i) => { const [x, y] = this.P(u, v); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); }, glow); return this; }
  ell(u, v, ru, rv, col, glow) { this._do(g => { g.fillStyle = col; const [x, y] = this.P(u, v); g.beginPath(); g.ellipse(x, y, Math.abs(ru * this.w), Math.abs(rv * this.h), 0, 0, TAU); g.fill(); }, glow); return this; }
  line(pts, px, col, glow) { this._do(g => { g.strokeStyle = col; g.lineWidth = px; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([u, v], i) => { const [x, y] = this.P(u, v); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); if (glow && g === this.A.eg) { g.globalAlpha = .45; g.lineWidth = px * 2.6; g.stroke(); } }, glow); return this; }
  glowLine(pts, px, col) { this.line(pts, px * 2.2, rgba(col, .35)); return this.line(pts, px, col, true); }
  text(s, u, v, px, col, opt = {}) { this._do(g => { const [x, y] = this.P(u, v); g.save(); g.translate(x, y); if (opt.it) g.transform(1, 0, -.22, 1, 0, 0); g.font = `900 ${px}px ${opt.f || '"M PLUS Rounded 1c","Hiragino Sans","Noto Sans JP",sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const sx = opt.sx || 1; g.scale(sx, 1); if (opt.edge) { g.lineWidth = px * .16; g.strokeStyle = opt.edge; g.strokeText(s, 0, 0); } g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); }); return this; }
  // 布の ざらつき・しわ（うすく）
  noise(a = .06, n = 70, seed = 1) { const r = rng(seed); this._do(g => { for (let i = 0; i < n; i++) { const [x, y] = this.P(r(), r()); g.fillStyle = r() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2); } }); return this; }
  shade(a = .16) { this._do(g => { const [x0] = this.P(0, 0), [x1] = this.P(1, 0), gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = gr; g.fillRect(this.x, this.y, this.w, this.h); }); return this; }
}
const rgba = (hex, a) => { const c = new THREE.Color(hex); return `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`; };
const shadeHex = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
const hashStr = s => { let h = 9; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) + 1; };

// ---------------------------------------------------------------- 形
// ろくろ（回転体）：prof = 下から 上への [半径, 高さ]。u は 前が .5
function lathe(prof, seg = 18, gap = 0) {
  const pts = prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y));
  return gap ? new THREE.LatheGeometry(pts, seg, gap / 2, TAU - gap) : new THREE.LatheGeometry(pts, seg, Math.PI, TAU);
}
// 太さが かわる つつ（両はしを 丸める）。rf(t) t=0 下 〜 1 上。v は 高さで わりあてる
function tubeG(y0, y1, rf, o = {}) {
  const n = o.n || 14, prof = [], rb = rf(0), rt = rf(1), cb = o.capB === false ? 0 : (o.capB || rb), ct = o.capT === false ? 0 : (o.capT || rt);
  if (cb) for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI / 10; prof.push([rb * Math.cos(a), y0 + cb + cb * Math.sin(a)]); }
  const a0 = y0 + cb, a1 = y1 - ct;
  for (let k = 0; k <= n; k++) { const t = k / n, y = lerp(a0, a1, t), tt = (y - y0) / (y1 - y0); prof.push([rf(tt), y]); }
  if (ct) for (let k = 1; k <= 5; k++) { const a = k * Math.PI / 10; prof.push([rt * Math.cos(a), a1 + ct * Math.sin(a)]); }
  const g = lathe(prof, o.seg || 16, o.gap || 0), P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) U.setY(i, clamp((P.getY(i) - y0) / (y1 - y0), 0, 1));
  return g;
}
const Mx = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const UP = new THREE.Vector3(0, 1, 0);
const Mdir = (pos, dir, s = [1, 1, 1], spin = 0) => { const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()); if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin)); return new THREE.Matrix4().compose(pos, q, new THREE.Vector3(...s)); };
const SPHG = new THREE.SphereGeometry(1, 18, 14), SPHL = new THREE.SphereGeometry(1, 12, 9), SPHC = new THREE.SphereGeometry(1, 8, 6);
const coneG = (r, h, n = 7) => { const g = new THREE.ConeGeometry(r, h, n, 1); g.translate(0, h / 2, 0); return g; };
const capG = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 12);
const cylG = (rt, rb, h, open = false, n = 16) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
const boxG = new THREE.BoxGeometry(1, 1, 1);

// まとめて 1つの メッシュに（アトラスの uv）。りんかく線も いっしょに 作る
class Bag {
  constructor() { this.p = []; this.n = []; this.u = []; this.op = []; this.on = []; }
  add(geo, m, uvf, ol = true) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); if (ol) this.op.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); if (ol) this.on.push(v.x, v.y, v.z);
      if (Array.isArray(uvf)) this.u.push(uvf[0], uvf[1]); else { const [a, b] = uvf(U ? U.getX(i) : 0, U ? U.getY(i) : 0); this.u.push(a, b); }
    }
  }
  mesh(mat, olMat = OUTLINE) {
    const grp = new THREE.Group(); if (!this.p.length) return grp;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; grp.add(m);
    if (this.op.length) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(this.op, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(this.on, 3)); o.computeBoundingSphere(); grp.add(new THREE.Mesh(o, olMat)); }
    return grp;
  }
}

// ---------------------------------------------------------------- 服の 絵
const PLAID = (P, d) => { const t = d.top, r = rng(3); P.fill(t.c);
  for (let k = 0; k < 24; k++) { const u = k / 24; P.rect(u, 0, u + .016, 1, rgba(t.c2, .75)); P.rect(u + .02, 0, u + .024, 1, rgba(t.c3, .5)); }
  for (let k = 0; k < 9; k++) { const v = k / 9; P.rect(0, v, 1, v + .035, rgba(t.c2, .7)); P.rect(0, v + .05, 1, v + .056, rgba(t.c3, .45)); }
  P.noise(.05, 60, 5); };
const KNIT = (P, c, n = 40, a = .1) => { for (let k = 0; k < n; k++) P.rect(k / n, 0, k / n + .25 / n, 1, `rgba(0,0,0,${a})`); };
function paintTop(A, d) {
  const t = d.top, sk = d.skin, T = A.pen('torso');
  T.fill(sk);
  const base = c => { T.fill(c); T.noise(.035, 90, 2); };
  const tankCut = () => { // えりぐり・そでぐり
    const tr = t.trim; if (tr) { T.ell(.5, 1.0, .145, .24, tr); T.ell(0, 1.0, .11, .14, tr); T.ell(1, 1.0, .11, .14, tr); T.ell(.25, .99, .095, .36, tr); T.ell(.75, .99, .095, .36, tr); }
    T.ell(.5, 1.0, .13, .21, sk); T.ell(0, 1.0, .1, .12, sk); T.ell(1, 1.0, .1, .12, sk); T.ell(.25, .99, .085, .33, sk); T.ell(.75, .99, .085, .33, sk);
  };
  const sideP = (c, w = .05, top = .68) => { for (const s of [.25, .75]) T.poly([[s - w, 0], [s + w, 0], [s + w * .7, top], [s - w * .7, top]], c); };
  if (t.t === 'tee' || t.t === 'raglan') {
    base(t.c);
    if (t.side) sideP(t.side, .045, .7);
    if (t.t === 'raglan' || t.pipe) for (const s of [.25, .75]) { const pts = [[s - .03, .7], [s + .03, .7], [s + (s < .5 ? .17 : -.17), 1], [s - (s < .5 ? .17 : -.17), 1]]; if (t.t === 'raglan') T.poly(pts, t.c2); else { T.line([[s - .03, .7], [s + (s < .5 ? .17 : -.17), 1]], 3, t.pipe); T.line([[s + .03, .7], [s - (s < .5 ? .17 : -.17), 1]], 3, t.pipe); } }
    T.ell(.5, 1.03, .1, .09, t.trim || shadeHex(t.t === 'raglan' ? t.c2 : t.c, .9)); T.ell(.5, 1.03, .085, .065, sk); T.ell(0, 1.03, .09, .06, t.trim || shadeHex(t.c, .9)); T.ell(1, 1.03, .09, .06, t.trim || shadeHex(t.c, .9));
    T.rect(0, 0, 1, .05, shadeHex(t.c, .93));
  } else if (t.t === 'tank') {
    base(t.c);
    if (t.c2 && t.chev) { T.poly([[0, 0], [1, 0], [1, .2], [.62, .3], [.5, .22], [.38, .3], [0, .2]], t.c2); }
    if (t.side) { if (t.sideLow) for (const s of [.25, .75]) T.poly([[s - .09, 0], [s + .09, 0], [s + .03, .62], [s - .03, .62]], t.side); else sideP(t.side, t.sideW || .055, .66); }
    if (t.dots) for (const s of [.25, .75]) for (let i = 0; i < 40; i++) { const r = rng(i + 7); T.ell(s + (r() - .5) * .1, r() * .6, .006, .01, t.dots); }
    if (t.chev) { for (let k = 0; k < 3; k++) { const y = .3 + k * .07; T.line([[.3, y - .06], [.5, y + .04], [.7, y - .06]], 3.2, t.chev); } T.line([[.32, .48], [.42, .4]], 2, rgba(t.chev, .7)); T.line([[.68, .48], [.58, .4]], 2, rgba(t.chev, .7)); for (const s of [.25, .75]) T.poly([[s - .03, .1], [s + .03, .2], [s + .02, .55], [s - .02, .45]], rgba(t.chev, .85)); }
    if (t.text) T.text(t.text.s, .5, t.chev ? .66 : .6, t.text.s.length > 3 ? 26 : 30, t.text.c, { it: t.text.it, sx: t.text.s.length > 3 ? .9 : 1, edge: t.text.it ? null : shadeHex(t.c, .6) });
    if (t.flag) { T.rect(.6, .72, .66, .8, '#ffffff'); T.ell(.63, .76, .011, .022, '#d42a36'); }
    tankCut();
  } else if (t.t === 'jacket') {
    base(t.c);
    for (const s of [.25, .75]) { T.poly([[s - .13, 0], [s + .13, 0], [s + .06, .62], [s - .06, .62]], t.c2); T.poly([[s - .16, .84], [s + .16, .84], [s + .14, 1], [s - .14, 1]], t.c2); }
    T.poly([[.42, 1.01], [.58, 1.01], [.512, .46], [.488, .46]], t.inner); T.line([[.42, 1], [.488, .46]], 2.5, shadeHex(t.c, .7)); T.line([[.58, 1], [.512, .46]], 2.5, shadeHex(t.c, .7));
    T.line([[.5, .46], [.5, 0]], 2.4, t.zip); T.line([[.5, .46], [.5, 0]], 1, shadeHex(t.zip, .6));
    for (const s of [-1, 1]) T.line([[.5 + s * .085, .1], [.5 + s * .105, .28]], 2, shadeHex(t.c, .65));
    T.rect(0, 0, 1, .045, shadeHex(t.c, .9));
  } else if (t.t === 'track') {
    base(t.c);
    T.poly([[.45, 1.01], [.55, 1.01], [.5, .78]], t.inner); T.line([[.5, .78], [.5, 0]], 2.6, t.zip);
    for (const s of [.25, .75]) T.line([[s, 0], [s, .72]], 3, t.stripe);
    for (const s of [-1, 1]) T.line([[.5 + s * .08, .12], [.5 + s * .1, .3]], 2, shadeHex(t.c, .7));
    T.rect(0, 0, 1, .05, shadeHex(t.c, .92));
  } else if (t.t === 'hoodie') {
    base(t.c); KNIT(T, t.c, 60, .025);
    T.poly([[.37, .07], [.63, .07], [.6, .37], [.4, .37]], shadeHex(t.c, .95)); T.line([[.37, .07], [.4, .37], [.6, .37], [.63, .07]], 2, shadeHex(t.c, .72)); T.line([[.4, .37], [.37, .2]], 1.6, shadeHex(t.c, .72)); T.line([[.6, .37], [.63, .2]], 1.6, shadeHex(t.c, .72));
    T.rect(0, 0, 1, .07, shadeHex(t.c, .9)); KNIT(new Pen(A, [0, REG.torso[1] + 256 * .93, 512, 256 * .07]), t.c, 90, .08);
    T.ell(.5, 1.0, .08, .09, t.lining);
  } else if (t.t === 'cardigan') {
    base(t.c); KNIT(T, t.c, 70, .03);
    T.poly([[.43, 1.01], [.57, 1.01], [.51, .5], [.49, .5]], t.inner); T.line([[.43, 1], [.49, .5], [.5, 0]], 3, shadeHex(t.c, .82)); T.line([[.57, 1], [.51, .5]], 3, shadeHex(t.c, .82));
    for (let k = 0; k < 5; k++) { T.ell(.515, .44 - k * .085, .007, .016, t.btn); T.ell(.513, .445 - k * .085, .003, .006, '#fff6d0'); }
    T.rect(0, 0, 1, .09, shadeHex(t.c, .92)); KNIT(new Pen(A, [0, REG.torso[1] + 256 * .91, 512, 256 * .09]), t.c, 110, .1);
  } else if (t.t === 'flannel') {
    PLAID(T, d);
    T.poly([[.44, 1.01], [.56, 1.01], [.555, 0], [.445, 0]], t.inner);
    T.line([[.44, 1], [.445, 0]], 3, shadeHex(t.c, .6)); T.line([[.56, 1], [.555, 0]], 3, shadeHex(t.c, .6));
    for (let k = 0; k < 5; k++) T.ell(.43, .85 - k * .18, .005, .012, '#e8e6e0');
    for (const s of [.37, .63]) { T.rect(s - .045, .58, s + .045, .74, rgba('#000000', .08)); T.line([[s - .045, .74], [s + .045, .74]], 2.5, shadeHex(t.c, .55)); T.line([[s - .045, .58], [s + .045, .58], [s + .045, .74]], 1.2, shadeHex(t.c, .55)); }
  } else if (t.t === 'sweater') {
    base(t.c); KNIT(T, t.c, 80, .03);
    T.ell(.5, 1.03, .1, .09, shadeHex(t.c, .9)); T.ell(.5, 1.03, .085, .065, sk); T.ell(0, 1.03, .09, .06, shadeHex(t.c, .9)); T.ell(1, 1.03, .09, .06, shadeHex(t.c, .9));
    T.rect(0, 0, 1, .1, shadeHex(t.c, .93)); KNIT(new Pen(A, [0, REG.torso[1] + 256 * .9, 512, 256 * .1]), t.c, 120, .1);
  } else if (t.t === 'suit') paintSuitTorso(T, d);
}
function paintSuitTorso(T, d) {
  const t = d.top, gl = d.glow;
  if (t.v === 'armor') {
    T.fill(t.c).noise(.03, 50, 4);
    T.poly([[.3, .52], [.7, .52], [.74, .9], [.62, 1.0], [.38, 1.0], [.26, .9]], t.c2); T.poly([[.33, .3], [.67, .3], [.7, .52], [.3, .52]], shadeHex(t.c2, .93));
    for (const s of [.25, .75]) T.poly([[s - .07, .86], [s + .07, .86], [s + .06, 1], [s - .06, 1]], t.c2);
    T.line([[.5, .3], [.5, .95]], 2, shadeHex(t.c2, .7)); T.line([[.34, .62], [.66, .62]], 1.5, shadeHex(t.c2, .75)); T.line([[.36, .44], [.64, .44]], 1.5, shadeHex(t.c2, .75));
    T.rect(0, .06, 1, .13, t.c2); T.rect(.46, .05, .54, .14, '#b8c0cc');
    T.glowLine([[.27, .9], [.3, .52], [.34, .3], [.38, .14]], 3, gl); T.glowLine([[.73, .9], [.7, .52], [.66, .3], [.62, .14]], 3, gl); T.glowLine([[.39, 1], [.5, .9], [.61, 1]], 2.5, gl);
    for (const s of [.25, .75]) T.glowLine([[s, .84], [s, .16]], 2.5, gl);
  } else if (t.v === 'silver') {
    T.fill(t.c).noise(.03, 50, 4);
    for (const s of [.25, .75]) T.poly([[s - .09, 0], [s + .09, 0], [s + .06, .7], [s - .06, .7]], t.c2);
    T.ell(.5, 1.03, .13, .2, t.c2); for (let i = 0; i < 60; i++) { const r = rng(i + 3); T.ell(.5 + (r() - .5) * .22, .86 + r() * .16, .006, .01, shadeHex(t.c2, 1.3)); }
    T.ell(.25, .99, .085, .33, d.skin); T.ell(.75, .99, .085, .33, d.skin);
    T.poly([[.47, .7], [.53, .7], [.52, .62], [.48, .62]], shadeHex(t.c2, 1.1));
    for (const s of [.25, .75]) { T.glowLine([[s - .09, 0], [s - .06, .68]], 2.5, gl); T.glowLine([[s + .09, 0], [s + .06, .68]], 2.5, gl); }
    T.rect(0, .05, 1, .1, shadeHex(t.c, .85)); T.glowLine([[.42, .82], [.5, .76], [.58, .82]], 2.5, gl);
  } else if (t.v === 'black') {
    T.fill(t.c).noise(.04, 60, 4);
    T.glowLine([[.36, 1], [.41, .72], [.46, .55], [.47, .25]], 3, gl); T.glowLine([[.64, 1], [.59, .72], [.54, .55], [.53, .25]], 3, gl);
    T.glowLine([[.3, .9], [.33, .62], [.36, .5]], 2.4, gl); T.glowLine([[.7, .9], [.67, .62], [.64, .5]], 2.4, gl);
    for (const s of [.25, .75]) T.glowLine([[s, .8], [s + (s < .5 ? .04 : -.04), .3], [s, 0]], 2.6, gl);
    T.glowLine([[0, 1], [1, 1]], 3, gl);
  } else { // jacket
    T.fill(t.c).noise(.03, 50, 4);
    for (const s of [.25, .75]) T.poly([[s - .16, 0], [s + .16, 0], [s + .08, .52], [s + .02, .78], [s - .08, .64]], t.c2);
    T.line([[.5, 0], [.5, 1]], 2.6, '#c8ccd8'); T.glowLine([[.47, 1], [.47, .05]], 2.2, gl); T.glowLine([[.53, 1], [.53, .05]], 2.2, gl);
    for (const s of [.25, .75]) T.glowLine([[s - .08, .64], [s + .02, .78], [s + .08, .52]], 2.4, gl);
    T.rect(0, 0, 1, .08, shadeHex(t.c, .9)); T.glowLine([[0, .085], [1, .085]], 2, gl);
  }
}
// 腕：u.75 = 左腕の 外がわ、.25 = 右腕の 外がわ
function paintArms(A, d) {
  const t = d.top, sk = d.skin, gl = d.glow, acc = d.acc || [];
  const hasA = k => acc.find(a => a.t === k);
  for (const side of ['L', 'R']) {
    const out = side === 'L' ? .75 : .25, U = A.pen('ua' + side), F = A.pen('fa' + side);
    U.fill(sk); F.fill(sk);
    const cloth = t.t === 'raglan' ? t.c2 : t.c;
    if (t.t === 'suit') {
      if (t.v === 'armor') { U.fill(t.c); F.fill(t.c); U.rect(0, .72, 1, 1, t.c2); F.rect(0, .25, 1, .75, t.c2); U.glowLine([[out, 0], [out, .7]], 2.6, gl); F.glowLine([[out, .2], [out, .8]], 2.6, gl); F.glowLine([[0, .25], [1, .25]], 2, gl); U.glowLine([[0, .72], [1, .72]], 2, gl); }
      else if (t.v === 'silver') { const c2 = t.c2; U.rect(0, 0, 1, .55, c2); F.fill(c2); for (const P of [U, F]) for (let i = 0; i < 70; i++) { const r = rng(i + (P === U ? 50 : 90)); P.ell(r(), P === U ? r() * .55 : r(), .012, .012, shadeHex(c2, 1.35)); } F.rect(0, 0, 1, .06, sk); U.glowLine([[0, .55], [1, .55]], 2, gl); }
      else if (t.v === 'black') { U.fill(t.c); F.fill(t.c); U.glowLine([[out, .05], [out, .95]], 2.6, gl); F.glowLine([[out, .1], [out, .9]], 2.6, gl); F.glowLine([[0, .06], [1, .06]], 3, gl); }
      else { U.fill(t.c); F.fill(t.c); U.rect(0, 0, 1, .45, t.c2); F.rect(0, 0, 1, .14, t.c2); U.glowLine([[out, .05], [out, .95]], 2.4, gl); F.glowLine([[out, .15], [out, .95]], 2.4, gl); F.glowLine([[0, .15], [1, .15]], 2, gl); }
      continue;
    }
    if (t.sl === 'long' || t.sl === 'rolled') {
      U.fill(cloth).noise(.04, 30, 9); if (t.t === 'flannel') PLAID(U, d);
      if (t.t === 'jacket') U.rect(0, .78, 1, 1, t.c2);
      if (t.stripe && t.t === 'track') U.line([[out, 0], [out, 1]], 4, t.stripe);
      if (t.sl === 'long') { F.fill(cloth).noise(.04, 30, 10); if (t.t === 'flannel') PLAID(F, d); if (t.stripe && t.t === 'track') F.line([[out, .12], [out, 1]], 4, t.stripe);
        const cuff = t.t === 'jacket' ? t.c2 : shadeHex(cloth, .9); F.rect(0, 0, 1, t.t === 'track' ? .1 : .14, cuff); if (t.t !== 'track') KNIT(new Pen(A, [REG['fa' + side][0], REG['fa' + side][1] + 128 * .86, 128, 128 * .14]), cloth, 26, .1); }
      else { F.rect(0, .46, 1, 1, cloth); if (t.t === 'flannel') { const P2 = new Pen(A, [REG['fa' + side][0], REG['fa' + side][1], 128, 128 * .54]); PLAID(P2, d); } F.rect(0, .44, 1, .6, t.t === 'jacket' ? t.c2 : shadeHex(cloth, .85)); }
    }
    if (hasA('armsleeve')) { const c = hasA('armsleeve').c; U.rect(0, 0, 1, .6, c); F.fill(c); F.rect(0, 0, 1, .05, sk); }
    // 半そで（そでは 別の 形。ここは 下の うで）
    const S = A.pen('sv' + side);
    S.fill(cloth).noise(.04, 30, 12); S.shade(.1);
    if (t.t === 'raglan' && t.stripe) S.rect(out - .035, 0, out + .035, 1, t.stripe);
    if (t.pipe) S.line([[out - .2, 0], [out - .25, 1]], 2.5, t.pipe);
    S.rect(0, 0, 1, .1, shadeHex(cloth, .9));
  }
}
// 脚：太もも（v 0 = ひざ）、すね（v 0 = 足首）
function paintLegs(A, d) {
  const b = d.bot, sk = d.skin, ti = d.tights, so = d.socks, gl = d.glow;
  const pv = A.pen('pelv');
  for (const side of ['L', 'R']) {
    const out = side === 'L' ? .75 : .25, inn = 1 - out, Th = A.pen('th' + side), Sh = A.pen('sh' + side);
    Th.fill(sk); Sh.fill(sk);
    if (ti) { Th.fill(ti.c).noise(.03, 20, 21); if (ti.len > 1) Sh.rect(0, 2 - ti.len, 1, 1, ti.c); }
    if (b.t === 'suit') { paintSuitLeg(Th, Sh, d, out, inn); continue; }
    if (b.t === 'pants' || b.t === 'wide') {
      Th.fill(b.c).noise(.06, 50, 22); Sh.fill(b.c).noise(.06, 50, 23);
      if (b.c === '#252b38' || b.cuff) { Th.ell(.5, .55, .12, .35, rgba('#7f93b8', .18)); Sh.ell(.5, .6, .1, .3, rgba('#7f93b8', .12)); for (let k = 0; k < 3; k++) Th.line([[.44, .92 - k * .04], [.56, .9 - k * .04]], 1, rgba('#c8d4ea', .25)); }
      Th.line([[out, 0], [out, 1]], 1.4, shadeHex(b.c, .75)); Sh.line([[out, 0], [out, 1]], 1.4, shadeHex(b.c, .75));
      Sh.shade(.12); if (b.cuff) Sh.rect(0, 0, 1, .1, b.cuff);
      if (b.t === 'wide') { for (let k = 0; k < 3; k++) Sh.line([[.45 + k * .05, 0], [.47 + k * .05, 1]], 1, rgba('#000', .12)); }
    } else if (b.t === 'tights' || b.t === 'run' || b.t === 'shorts' || b.t === 'skirt') {
      if (b.t === 'tights') {
        const v0 = 1 - Math.min(1, b.len); Th.rect(0, v0, 1, 1, b.c);
        if (b.len > 1) Sh.rect(0, 2 - b.len, 1, 1, b.c);
        if (b.side) Th.rect(out - .09, v0, out + .09, 1, b.side);
        if (b.trim) Th.rect(0, v0, 1, v0 + .05, b.trim);
        if (b.gold) { Th.line([[out - .05, .95], [out + .02, .55], [out + .1, .1]], 3, b.gold); Th.line([[inn + .05, .9], [inn - .02, .4]], 2, b.gold); Sh.line([[out + .1, 1], [out + .05, .55]], 3, b.gold); }
        Th.shade(.1);
      } else Th.rect(0, 1 - b.len, 1, 1, b.c);
    }
    if (so) Sh.rect(0, 0, 1, so.h, so.c), Sh.rect(0, so.h - .03, 1, so.h, shadeHex(so.c, .9));
    // ゆったりした 短パン（形は 別）
    if (b.loose) {
      const S = A.pen('st' + side); S.fill(b.c).noise(.05, 40, 24); S.shade(.14);
      if (b.stripe) S.rect(out - .03, 0, out + .03, 1, b.stripe);
      if (b.side) S.poly([[out - .1, 0], [out + .1, 0], [out + .04, .7], [out - .04, .7]], b.side);
      if (b.trim) { S.rect(0, 0, 1, .07, b.trim); if (b.t === 'run') S.line([[out - .06, 0], [out, .3], [out + .06, 0]], 2.4, b.trim); }
      if (b.t === 'run') S.poly([[out - .05, 0], [out, .26], [out + .05, 0]], ti ? ti.c : sk);
      S.rect(0, 0, 1, .05, shadeHex(b.c, .85));
    }
  }
  // こし
  if (b.t === 'suit') { const t = d.top; pv.fill(t.v === 'armor' ? t.c : t.v === 'silver' ? t.c : t.v === 'black' ? t.c : t.c2); if (t.v === 'armor') pv.rect(0, .75, 1, 1, t.c2); pv.glowLine([[0, .78], [1, .78]], 2, d.glow); }
  else if (b.t === 'skirt') pv.fill(b.c).noise(.06, 50, 26);
  else { pv.fill(b.c).noise(.05, 50, 25); pv.rect(0, .84, 1, 1, shadeHex(b.c, .85)); if (b.t === 'pants') { pv.line([[.5, .84], [.5, .35]], 1.5, shadeHex(b.c, .6)); pv.line([[.42, .82], [.4, .6]], 1.2, shadeHex(b.c, .7)); pv.line([[.58, .82], [.6, .6]], 1.2, shadeHex(b.c, .7)); if (b.c === '#252b38') pv.line([[.48, .5], [.5, .35], [.52, .5]], 1, '#c2a26a'); }
    if (b.stripe) for (const s of [.25, .75]) pv.rect(s - .015, 0, s + .015, .84, b.stripe);
    if (b.side) for (const s of [.25, .75]) pv.rect(s - .05, 0, s + .05, .84, b.side);
    if (b.t === 'pants' || b.t === 'wide') for (let k = 0; k < 6; k++) pv.rect(k / 6 + .04, .84, k / 6 + .055, 1, shadeHex(b.c, .7)); }
  // すそ（上着の 下の ひらひら）
  const t = d.top, H = A.pen('hem');
  if (t.t === 'suit') { H.fill(t.c); }
  else if (t.t === 'flannel') { PLAID(H, d); H.rect(.445, 0, .555, 1, t.inner); H.line([[.445, 0], [.445, 1]], 3, shadeHex(t.c, .6)); H.line([[.555, 0], [.555, 1]], 3, shadeHex(t.c, .6)); }
  else { H.fill(t.c).noise(.04, 40, 27);
    if (t.t === 'jacket') { for (const s of [.25, .75]) H.rect(s - .14, 0, s + .14, 1, t.c2); H.rect(0, 0, 1, .3, shadeHex(t.c, .88)); H.line([[.5, 0], [.5, 1]], 2.4, t.zip); }
    if (t.side && (t.t === 'tee' || t.t === 'raglan')) for (const s of [.25, .75]) H.rect(s - .045, 0, s + .045, 1, t.side);
    if (t.side && t.t === 'tank') { const w = t.sideLow ? .09 : t.sideW || .055; for (const s of [.25, .75]) H.rect(s - w, 0, s + w, 1, t.side); }
    if (t.c2 && t.chev) H.fill(t.c2);
    if (t.t === 'hoodie' || t.t === 'sweater' || t.t === 'cardigan') { KNIT(H, t.c, 100, .03); const B = new Pen(A, [REG.hem[0], REG.hem[1] + 128 * .62, 256, 128 * .38]); B.fill(shadeHex(t.c, .92)); KNIT(B, t.c, 120, .12); }
    if (t.t === 'cardigan') { H.line([[.5, 0], [.5, 1]], 3, shadeHex(t.c, .8)); H.ell(.515, .7, .007, .05, t.btn); }
    if (t.t === 'track') { H.rect(0, 0, 1, .4, shadeHex(t.c, .9)); H.line([[.5, 0], [.5, 1]], 2.6, t.zip); }
    H.rect(0, 0, 1, .06, shadeHex(t.c, .85)); }
  if (b.t === 'skirt') { const K = A.pen('skirt'); K.fill(b.c).noise(.08, 120, 28); K.shade(.16); for (let k = 0; k < 8; k++) K.line([[k / 8 + .03, 0], [k / 8 + .05, 1]], 1, rgba('#000', .08)); K.line([[.5, 0], [.5, 1]], 1.6, rgba('#e8d4a0', .7)); K.rect(0, 0, 1, .04, shadeHex(b.c, .85)); K.line([[0, .06], [1, .06]], 1, rgba('#e8d4a0', .6)); }
}
function paintSuitLeg(Th, Sh, d, out, inn) {
  const t = d.top, gl = d.glow;
  if (t.v === 'armor') { Th.fill(t.c); Sh.fill(t.c); Th.rect(out - .18, 0, out + .18, 1, t.c2); Sh.poly([[.32, 0], [.68, 0], [.62, .62], [.38, .62]], t.c2); Th.glowLine([[out - .18, 0], [out - .18, 1]], 2.4, gl); Th.glowLine([[out + .18, 0], [out + .18, 1]], 2.4, gl); Sh.glowLine([[.32, 0], [.38, .62], [.62, .62], [.68, 0]], 2.4, gl); }
  else if (t.v === 'silver') { Th.fill(t.c); Sh.fill(t.c); Th.rect(inn - .22, 0, inn + .22, 1, t.c2); Sh.rect(inn - .25, 0, inn + .25, 1, t.c2); Sh.rect(out - .06, .5, out + .06, 1, t.c2); Th.glowLine([[inn - .22, 0], [inn - .22, 1]], 2.4, gl); Th.glowLine([[inn + .22, 0], [inn + .22, 1]], 2.4, gl); Sh.glowLine([[inn - .25, 0], [inn - .25, 1]], 2.4, gl); }
  else if (t.v === 'black') { Th.fill(t.c); Sh.fill(t.c); Th.glowLine([[out, 0], [out, 1]], 2.6, gl); Th.glowLine([[.5, .2], [.48, .85]], 2.4, gl); Sh.glowLine([[out, .1], [out, 1]], 2.6, gl); Sh.glowLine([[.5, .05], [.52, .7]], 2.4, gl); Sh.glowLine([[0, .04], [1, .04]], 3, gl); }
  else { Th.fill(t.c); Sh.fill(t.c); Th.poly([[.3, 0], [.7, 0], [.76, .9], [.24, .9]], t.c2); Th.glowLine([[.3, 0], [.24, .9]], 2.4, gl); Th.glowLine([[.7, 0], [.76, .9]], 2.4, gl); Sh.glowLine([[out, 0], [out, 1]], 2.4, gl); Sh.rect(0, 0, 1, .06, t.c2); }
}

// ---------------------------------------------------------------- かみがた
function hairParts(add, d, R) {
  const h = d.hair, col = h.c, hl = shadeHex(col, 1.35), sh2 = shadeHex(col, .8), fem = d.sex === 'f', style = h.s;
  const C = new THREE.Vector3(0, .155, -.005);
  const onSkull = (dir, k = 1) => C.clone().add(new THREE.Vector3(dir.x * .158 * k, dir.y * .165 * k, dir.z * .155 * k));
  const tuft = (dir0, len, r, c = col, bend = 0, spin = 0, n = 6) => { const dir = dir0.clone().normalize(); add(coneG(r, len, n), Mdir(onSkull(dir, .92), dir.clone().add(new THREE.Vector3(0, -bend, 0)).normalize(), [1, 1, .7], spin), c); };
  // 前は 生えぎわ（まゆの 上）まで、うしろと よこは 下まで
  const skullCap = (theta = 1.5, k = 1.07) => { add(new THREE.SphereGeometry(1, 22, 14, 0, TAU, 0, 1.22), Mx(0, .158, -.006, 0, 0, 0, .162 * k, .168 * k, .16 * k), col); add(new THREE.SphereGeometry(1, 20, 10, Math.PI * .9, Math.PI * 1.2, .9, theta === 1.62 ? 1.25 : 1.2), Mx(0, .152, -.004, 0, 0, 0, .161 * k, .17 * k, .158 * k), col); };
  // 前がみ：うすく 平たい 毛たば（ひし形の 断面）を 少しずつ かさねる
  const lockG = (r, len) => { const g = new THREE.ConeGeometry(r, len, 4, 1); g.translate(0, len / 2, 0); return g; };
  const fringe = (n, len, r, sway = .15, y = .255, spread = .11, c = col) => { const m = Math.max(3, Math.round(n * .62)); for (let i = 0; i < m; i++) { const t = m === 1 ? 0 : i / (m - 1) - .5, x = t * 2 * spread; add(lockG(r * 1.9, len * .84), Mdir(new THREE.Vector3(x, y, .138 - Math.abs(t) * .05), new THREE.Vector3(x * 1.4 + sway * .4 + (R() - .5) * .18, -1, .42), [1, 1, .36]), i % 3 === 1 ? hl : i % 2 ? c : sh2); } };
  if (style === 'curly') {
    skullCap(1.55, 1.1);
    for (let i = 0; i < 46; i++) { // くしゃっとした 毛たば
      const a = R() * TAU, up = .15 + R() * .85, dir = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - up * up), up, Math.sin(a) * Math.sqrt(1 - up * up));
      if (dir.z > .55 && dir.y < .55) continue;
      const len = .08 + R() * .07, r = .038 + R() * .022, flop = (dir.z < 0 ? .5 : .25) * (1 - up);
      tuft(dir.clone().add(new THREE.Vector3((R() - .5) * .9, R() * .3, (R() - .5) * .9)), len, r, R() < .3 ? hl : R() < .5 ? sh2 : col, flop, R() * 3);
      add(SPHC, Mx(...onSkull(dir, 1.02).toArray(), 0, 0, 0, r * 1.25, r * 1.1, r * 1.25), col, false);
    }
    for (let i = 0; i < 5; i++) { const x = -.1 + i * .05 + (R() - .5) * .01; add(lockG(.05 + R() * .008, .09 + R() * .03), Mdir(new THREE.Vector3(x, .262 + R() * .015, .13 - Math.abs(x) * .3), new THREE.Vector3(x * 2 + (R() - .5) * .7, -1, .5 + R() * .2), [1, 1, .38]), i % 3 === 1 ? hl : i % 2 ? col : sh2); }
    for (const s of [-1, 1]) tuft(new THREE.Vector3(s * .95, .1, .2), .08, .035, col, .9);
  } else if (style === 'short') {
    skullCap(1.6, 1.07);
    for (let i = 0; i < 18; i++) { const a = R() * TAU, up = .45 + R() * .5, dir = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - up * up), up, Math.sin(a) * Math.sqrt(1 - up * up)); if (dir.z > .5 && dir.y < .7) continue; tuft(dir.add(new THREE.Vector3(0, 0, -.6)), .05 + R() * .03, .03, R() < .3 ? hl : col, .3, R() * 3); }
    fringe(8, .085, .026, .2, .262, .11);
    for (const s of [-1, 1]) add(coneG(.03, .08, 6), Mdir(new THREE.Vector3(s * .145, .2, .06), new THREE.Vector3(s * .1, -1, .15), [1, 1, .6]), col);
  } else if (style === 'spiky') {
    skullCap(1.55, 1.07);
    for (let i = 0; i < 20; i++) { const a = R() * TAU, up = .35 + R() * .6, dir = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - up * up), up, Math.sin(a) * Math.sqrt(1 - up * up)); if (dir.z > .6 && dir.y < .6) continue; tuft(dir.clone().add(new THREE.Vector3(0, .6, -.25)), .11 + R() * .08, .04 + R() * .012, R() < .3 ? hl : col, -.1, R() * 3, 5); }
    for (let i = 0; i < 5; i++) { const x = -.08 + i * .04; add(coneG(.035, .1 + R() * .04, 5), Mdir(new THREE.Vector3(x, .26, .11), new THREE.Vector3(x * 2, .9, .6), [1, 1, .6]), i % 2 ? hl : col); }
    for (const s of [-1, 1]) add(coneG(.028, .07, 6), Mdir(new THREE.Vector3(s * .145, .2, .06), new THREE.Vector3(s * .1, -1, .15), [1, 1, .6]), col);
  } else if (style === 'long' || style === 'bob') {
    skullCap(1.5, 1.07);
    const long = style === 'long', y0 = long ? -.33 : -.005;
    // かみの 幕（前は あける）
    const prof = long ? [[.15, y0], [.172, y0 + .05], [.18, .05], [.182, .16], [.175, .24], [.15, .3], [.08, .33], [.01, .335]] : [[.15, y0 + .01], [.19, y0 + .03], [.195, .07], [.19, .17], [.176, .25], [.15, .3], [.08, .33], [.01, .335]];
    const g = lathe(prof.map(([r, y]) => [r, y]), 22, 1.55);
    add(g, Mx(0, 0, -.004, 0, 0, 0, 1, 1, .96), col);
    fringe(long ? 9 : 10, long ? .1 : .11, .026, long ? .25 : 0, .262, .115);
    if (long) for (const s of [-1, 1]) add(capG(.04, .3), Mx(s * .15, -.06, .05, 0, 0, s * .05, 1, 1, .6), col);
    else for (const s of [-1, 1]) add(coneG(.05, .2, 7), Mdir(new THREE.Vector3(s * .15, .24, .07), new THREE.Vector3(s * .15, -1, .05), [1, 1, .55]), col);
  } else if (style === 'pony' || style === 'slick' || style === 'low' || style === 'bun' || style === 'braid') {
    skullCap(1.62, 1.04);
    // まとめ髪の 筋
    for (let i = 0; i < 7; i++) { const x = -.09 + i * .03; add(capG(.012, .2), Mdir(new THREE.Vector3(x, .3, .02), new THREE.Vector3(0, -.15, -1), [1, 1, .6]), i % 2 ? hl : sh2, false); }
    if (style === 'braid') for (let i = 0; i < 5; i++) { const x = -.08 + i * .04; add(capG(.017, .26), Mdir(new THREE.Vector3(x, .29, .03), new THREE.Vector3(0, -.2, -1), [1, 1, .8]), i % 2 ? sh2 : col); }
    if (style === 'pony') {
      fringe(h.side ? 4 : 6, .075, .024, .35, .27, .09);
      for (const s of [-1, 1]) add(coneG(.028, h.side ? .22 : .16, 6), Mdir(new THREE.Vector3(s * .135, .24, .085), new THREE.Vector3(s * .08, -1, .1), [1, 1, .55]), col);
    } else if (style === 'low' || style === 'bun' || style === 'braid') {
      fringe(4, .05, .02, .3, .275, .08); for (const s of [-1, 1]) add(coneG(.022, .14, 6), Mdir(new THREE.Vector3(s * .14, .23, .08), new THREE.Vector3(s * .12, -1, .05), [1, 1, .5]), col);
    }
  }
  return { col, hl, sh2 };
}
function tailParts(add, d) { // ポニーテールなど（ゆれる ように 別の グループ）
  const h = d.hair, col = h.c, hl = shadeHex(col, 1.3), s = h.s;
  if (s === 'pony') {
    add(new THREE.TorusGeometry(.03, .012, 6, 12), Mx(0, 0, 0, .3, 0, 0), h.tie || shadeHex(col, .6));
    const seg = [[0, -.01, -.04, .05], [0, -.07, -.075, .048], [0, -.14, -.09, .043], [0, -.21, -.09, .036], [0, -.27, -.08, .028]];
    seg.forEach(([x, y, z, r], i) => add(SPHG, Mx(x, y, z, .25, 0, 0, r, r * 1.6, r * .9), i % 2 ? hl : col));
    add(coneG(.03, .1, 6), Mdir(new THREE.Vector3(0, -.29, -.075), new THREE.Vector3(0, -1, .15), [1, 1, .8]), col);
  } else if (s === 'slick' || s === 'low') {
    add(new THREE.TorusGeometry(.024, .01, 6, 12), Mx(0, 0, 0, .3, 0, 0), shadeHex(col, .6));
    const n = s === 'low' ? 6 : 3; for (let i = 0; i < n; i++) add(SPHG, Mx(0, -.03 - i * .045, -.025 - i * .006, 0, 0, 0, .03 - i * .002, .03, .027), i % 2 ? hl : col);
  } else if (s === 'bun') { add(SPHG, Mx(0, .02, -.01, 0, 0, 0, .065, .06, .065), col); add(new THREE.TorusGeometry(.045, .012, 6, 14), Mx(0, -.025, 0, Math.PI / 2, 0, 0), shadeHex(col, .6)); }
  else if (s === 'braid') { add(SPHG, Mx(0, 0, -.01, 0, 0, 0, .05, .045, .05), col); }
}
const TAIL_AT = { pony: [0, .3, -.13], slick: [0, .19, -.15], low: [0, .12, -.15], bun: [0, .31, -.07], braid: [0, .2, -.15] };

// ---------------------------------------------------------------- 組み立て
const tmplCache = new Map();
export function designOf(id, wear) {
  const d0 = DESIGNS[id] || DESIGNS.hero; if (!wear) return d0;
  const d = JSON.parse(JSON.stringify(d0));
  if (wear.shirt) d.top = { t: 'tee', c: wear.shirt, sl: 'short', trim: shadeHex(wear.shirt, .85) };
  if (wear.cap) d.acc = [...(d.acc || []), { t: 'cap', c: wear.cap }];
  if (wear.shoe) d.shoe = { ...d.shoe, c: wear.shoe, a: wear.sole || d.shoe.a, s: wear.sock ? wear.sock : d.shoe.s };
  if (wear.sock) d.glowShoe = wear.sock;
  return d;
}
function buildTemplate(d) {
  const fem = d.sex === 'f', kid = !!d.kid, glow = !!d.glow, A = new Atlas(glow), seed = hashStr(JSON.stringify(d)), R = rng(seed);
  paintTop(A, d); paintArms(A, d); paintLegs(A, d);
  const sk = A.swatch(d.skin), sw = (c, g) => A.swatch(c, g);
  const mat = new THREE.MeshToonMaterial({ map: ctex(A.c), gradientMap: GRAD });
  if (glow) { mat.emissiveMap = ctex(A.ec); mat.emissive = new THREE.Color('#ffffff'); mat.emissiveIntensity = 1.2; }
  const t = d.top, b = d.bot, acc = d.acc || [], hasA = k => acc.find(a => a.t === k);
  // 体つき（B.h 身長・B.mus 筋肉・B.sh 肩はば）。男の子は 肩はばが 広く、女の子は ウエストが 細く こしが 広い
  const B = buildOf(d), mu = B.mus - 1;
  const W = fem ? .93 : 1, ar = (fem ? .86 : 1) * (1 + mu * .9), lr = (fem ? .97 : 1) * (1 + mu * .55), hk = (fem ? .86 : 1) * (1 + mu * .3);
  const chestK = (fem ? .95 : 1.04) * B.sh * (1 + mu * .45), waistK = fem ? .9 : 1 + mu * .12, TZ = (fem ? .82 : .8) * (1 + mu * .35);
  const bulge = (tt, a, b) => Math.sin(Math.PI * clamp((tt - a) / (b - a), 0, 1));
  const bags = {}; const bag = k => bags[k] || (bags[k] = new Bag());
  // 胴（torso の 原点 = 背骨の つけね）
  const tr = y => { const k = clamp(y, 0, 1); return lerp(.118 * waistK, .146 * chestK, Math.sin(Math.min(1, k * 1.35) * Math.PI / 2)) - (k > .8 ? (k - .8) * .2 : 0); };
  const TY0 = -.08, TY1 = .46;
  { const g = tubeG(TY0, TY1, tt => { const y = TY0 + tt * (TY1 - TY0); return (y > .4 ? lerp(tr(.86), .06, (y - .4) / .06) : tr((y + .02) / .5)) * W; }, { capB: .05, capT: false, n: 16, seg: 20 });
    bag('torso').add(g, Mx(0, 0, 0, 0, 0, 0, fem ? 1.22 : 1.3, 1, TZ), A.uv('torso')); }
  const neckC = t.t === 'suit' ? (t.v === 'black' ? t.c : t.v === 'armor' ? t.c : t.v === 'silver' ? t.c2 : t.c) : d.skin;
  bag('torso').add(cylG(.047 * W * (1 + mu * .8), .052 * W * (1 + mu * .8), .14, true, 14), Mx(0, .49, -.005), sw(neckC));
  if (t.t === 'suit') bag('torso').add(new THREE.TorusGeometry(.05 * W, .008, 6, 16), Mx(0, .57, -.005, Math.PI / 2), sw(d.glow, true), false);
  // すそ
  if (t.t !== 'suit') {
    const open = 0, len = t.t === 'hoodie' || t.t === 'sweater' || t.t === 'cardigan' || t.t === 'flannel' ? .19 : t.t === 'jacket' || t.t === 'track' ? .08 : .1;
    const g = tubeG(-len - .02, .06, tt => lerp(.142, .13, tt) * W * (fem ? 1 : waistK), { capB: false, capT: false, n: 4, seg: 20, gap: open });
    bag('torso').add(g, Mx(0, 0, 0, 0, 0, 0, fem ? 1.32 : 1.3, 1, (fem ? .9 : .86) * TZ / (fem ? .82 : .8)), A.uv('hem'));
  }
  // フード
  if (t.hood) { bag('torso').add(new THREE.TorusGeometry(.085 * W, .036, 8, 18, Math.PI * 1.25), Mx(0, .44, -.02, Math.PI / 2, 0, Math.PI * .875), sw(t.lining)); bag('torso').add(SPHG, Mx(0, .38, -.125, -.25, 0, 0, .13 * W, .1, .06), sw(t.hood)); bag('torso').add(new THREE.TorusGeometry(.09 * W, .03, 8, 18, Math.PI * 1.1), Mx(0, .435, -.035, Math.PI / 2 - .15, 0, Math.PI * .95), sw(t.hood)); }
  if (t.cord) for (const s of [-1, 1]) bag('torso').add(capG(.006, .1), Mx(s * .032, .34, .12, -.15, 0, s * .05), sw(t.cord), false);
  if (t.t === 'track' || (t.t === 'suit' && t.v === 'jacket')) { bag('torso').add(cylG(.064 * W, .07 * W, .09, true, 16), Mx(0, .49, -.008), sw(t.c)); if (t.t === 'suit') bag('torso').add(new THREE.TorusGeometry(.065 * W, .006, 6, 16), Mx(0, .535, -.008, Math.PI / 2), sw(d.glow, true), false); }
  if (t.t === 'flannel') for (const s of [-1, 1]) bag('torso').add(boxG, Mx(s * .05, .43, .1, -.5, s * .5, s * .4, .06, .012, .05), sw(t.c));
  // こし
  bag('hips').add(tubeG(-.14, .12, tt => lerp(.112, .13, Math.min(1, tt * 2.2)) * W * (1 + mu * .2), { capB: .07, capT: .05, n: 10, seg: 20 }), Mx(0, 0, 0, 0, 0, 0, fem ? 1.27 : 1.18, 1, .76), A.uv('pelv'));
  if (b.t === 'skirt') bag('hips').add(tubeG(-b.len * .42 - .02, .06, tt => lerp(.27, .14, Math.pow(tt, .8)) * W, { capB: false, capT: false, n: 8, seg: 24 }), Mx(0, 0, 0, 0, 0, 0, 1.08, 1, .9), A.uv('skirt'));
  // 腕と 脚
  const groups = {};
  for (const side of ['L', 'R']) {
    const sg = side === 'L' ? 1 : -1, ua = 'sh' + side, fa = 'el' + side, th = 'hp' + side, shn = 'kn' + side;
    const loose = t.t === 'hoodie' || t.t === 'sweater' || t.t === 'cardigan' ? 1.22 : t.t === 'track' || t.t === 'flannel' || t.t === 'jacket' ? 1.12 : t.t === 'suit' && t.v === 'jacket' ? 1.15 : 1;
    bag(ua).add(tubeG(-.29, .05, tt => (lerp(.044, .056, Math.sin(tt * Math.PI * .6)) + mu * .024 * bulge(tt, .1, .85)) * ar * loose, { n: 10 }), Mx(0, 0, 0), A.uv('ua' + side)); // 力こぶ
    const fl = t.sl === 'long' ? loose : 1;
    bag(fa).add(tubeG(-.24, .03, tt => (lerp(.033, .045, Math.pow(tt, .8)) + mu * .014 * bulge(tt, .4, 1.05)) * ar * fl, { n: 10 }), Mx(0, 0, 0), A.uv('fa' + side));
    if (t.t !== 'tank' && t.t !== 'suit' && t.sl !== 'long' && t.sl !== 'rolled' || (t.sl === 'short')) bag(ua).add(tubeG(-.13, .062, tt => lerp(.07, .064, tt) * ar, { capB: false, capT: .06, n: 6 }), Mx(0, 0, 0), A.uv('sv' + side));
    if (t.sl === 'rolled') bag(fa).add(new THREE.TorusGeometry(.046 * ar * loose, .014, 8, 16), Mx(0, -.13, 0, Math.PI / 2), sw(t.t === 'jacket' ? t.c2 : shadeHex(t.c, .85)));
    // 手
    const hand = hasA('gloves') ? hasA('gloves').c : d.skin;
    bag(fa).add(SPHG, Mx(sg * .004, -.282, .004, 0, 0, sg * .12, .03 * hk, .05 * hk, .04 * hk), sw(hand));
    bag(fa).add(capG(.012 * hk, .03), Mx(sg * -.006, -.27, .032, .7, 0, sg * -.5), sw(hand), false);
    if (hasA('gloves')) bag(fa).add(cylG(.045, .042, .05, true), Mx(0, -.235, 0), sw('#e3e8f0'));
    const wr = acc.find(a => a.t === 'wrist' && a.side === side); if (wr) bag(fa).add(cylG(.046 * ar, .046 * ar, .04, false), Mx(0, -.2, 0), sw(wr.c));
    const wt = acc.find(a => a.t === 'watch' && a.side === side); if (wt) { bag(fa).add(cylG(.04 * ar, .04 * ar, .022, false), Mx(0, -.21, 0), sw(wt.c)); bag(fa).add(boxG, Mx(sg * .03, -.21, .0, 0, 0, 0, .02, .03, .03), sw('#2b2f36')); }
    // 脚
    const pw = b.t === 'pants' ? 1.1 : 1;
    bag(th).add(tubeG(-.44, .07, tt => (b.t === 'wide' ? lerp(.094, .086, tt) : (lerp(.058, .086, Math.pow(tt, .7)) + mu * .016 * bulge(tt, .2, 1)) * pw) * lr, { n: 12 }), Mx(0, 0, 0), A.uv('th' + side));
    bag(shn).add(tubeG(-.4, .04, tt => (b.t === 'wide' ? lerp(.108, .094, tt) : (tt > .7 ? lerp(.064, .058, (tt - .7) / .3) : lerp(.037, .064, Math.sin(tt / .7 * Math.PI / 2))) + mu * .02 * bulge(tt, .3, .85)) * lr * (b.t === 'pants' ? 1.1 : 1), { n: 12 }), Mx(0, 0, 0), A.uv('sh' + side)); // ふくらはぎ
    if (b.loose) { const L = b.len * .44; bag(th).add(tubeG(-L, .0, tt => lerp(.09, .082, Math.pow(tt, 1.6)) * lr * (1 + mu * .2), { capB: false, capT: false, n: 6, seg: 18 }), Mx(sg * .012, 0, 0, 0, 0, sg * .06), A.uv('st' + side)); } // 短パン（左右の すそを わける）
    if (hasA('kneepad')) bag(shn).add(SPHG, Mx(0, -.01, .045, 0, 0, 0, .055, .06, .035), sw(hasA('kneepad').c));
    shoeParts((g, m, c, ol = true, gl = false) => bag(shn).add(g, m, sw(c, gl), ol), d, fem);
    groups[side] = { ua, fa, th, shn };
  }
  // 頭
  const hb = bag('head'), hadd = (g, m, c, ol = true, gl = false) => hb.add(g, m, sw(c, gl), ol);
  const HG = HEADS[kid ? 'kid' : fem ? 'f' : 'm'];
  hadd(HG[0], Mx(0, 0, 0), d.skin); // あごの ある 頭
  for (const s of [-1, 1]) hadd(SPHL, Mx(s * .152, .14, -.005, 0, 0, s * .2, .026, .042, .03), d.skin);
  hairParts(hadd, d, R);
  for (const a of acc) {
    if (a.t === 'headband') { hadd(new THREE.TorusGeometry(.168, .016, 6, 28), Mx(0, .235, -.01, Math.PI / 2 - .32, 0, 0, 1, 1.02, 1), a.c); if (a.tails) for (const s of [-1, 1]) hadd(boxG, Mx(s * .02, .19, -.19, .4, 0, s * .35, .025, .11, .008), a.c); }
    if (a.t === 'visor') { hadd(new THREE.TorusGeometry(.168, .014, 6, 28), Mx(0, .225, -.01, Math.PI / 2 - .2, 0, 0), a.c); hadd(new THREE.CylinderGeometry(.13, .13, .012, 20, 1, false, -Math.PI / 2, Math.PI), Mx(0, .255, .12, .25, 0, 0, 1, 1, .8), a.c); }
    if (a.t === 'goggles') { hadd(new THREE.TorusGeometry(.168, .015, 6, 28), Mx(0, .255, -.01, Math.PI / 2 - .25, 0, 0), '#1b2550'); hadd(capG(.032, .12), Mx(0, .27, .14, -.25, 0, Math.PI / 2, 1, 1, .6), '#5a4fd0'); hadd(capG(.022, .1), Mx(0, .274, .162, -.25, 0, Math.PI / 2, 1, 1, .4), '#4fe0f0', false, true); }
    if (a.t === 'clip') hadd(boxG, Mx(-.105, .25, .115, 0, .4, -.5, .045, .012, .012), a.c);
    if (a.t === 'cap') { hadd(new THREE.SphereGeometry(1, 18, 8, 0, TAU, 0, 1.45), Mx(0, .17, 0, 0, 0, 0, .178, .17, .178), a.c); hadd(new THREE.CylinderGeometry(.13, .13, .015, 16, 1, false, -Math.PI / 2, Math.PI), Mx(0, .205, .1, .1, 0, 0, 1, 1, .95), a.c); }
  }
  // しっぽ髪
  let tailBag = null; if (TAIL_AT[d.hair.s]) { tailBag = new Bag(); tailParts((g, m, c, ol = true) => tailBag.add(g, m, sw(c), ol), d); }
  // ---- 骨組み（makeChar と 同じ 名前・位置）
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.name = 'body';
  const hips = bags.hips.mesh(mat); hips.name = 'hips'; hips.position.y = .86; body.add(hips);
  const torso = bags.torso.mesh(mat); torso.name = 'torso'; torso.position.y = .9; body.add(torso);
  const head = new THREE.Group(); head.name = 'head'; head.position.y = .53; head.scale.setScalar(kid ? .97 : fem ? .9 : .92); torso.add(head); head.add(hb.mesh(mat));
  { const fm = new THREE.Mesh(HG[1], faceMat({ hair: d.hair.c, long: fem, face: d.face, skin: d.skin, kid })); fm.renderOrder = 1; head.add(fm); }
  if (tailBag) { const tl = tailBag.mesh(mat); tl.name = 'tail'; tl.position.set(...TAIL_AT[d.hair.s]); head.add(tl); }
  for (const side of ['L', 'R']) {
    const sg = side === 'L' ? 1 : -1, G = groups[side];
    const sh = bags[G.ua].mesh(mat); sh.name = 'sh' + side; sh.position.set(sg * (fem ? .174 : .2) * B.sh * (1 + mu * .4), .41, 0); torso.add(sh);
    const el = bags[G.fa].mesh(mat); el.name = 'el' + side; el.position.y = -.27; sh.add(el);
    const hp = bags[G.th].mesh(mat); hp.name = 'hp' + side; hp.position.set(sg * (fem ? .092 : .088) * (1 + mu * .25), -.02, 0); hips.add(hp);
    const kn = bags[G.shn].mesh(mat); kn.name = 'kn' + side; kn.position.y = -.4; hp.add(kn);
  }
  body.scale.setScalar(B.h); // 身長
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.4, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .22, depthWrite: false })); shadow.name = 'shadow'; shadow.position.y = .02; root.add(shadow);
  return root;
}
function shoeParts(add, d, fem) {
  const s = d.shoe, k = fem ? 1.04 : 1.12, t = s.t || 'run', y = -.4;
  if (t === 'high') { add(cylG(.05 * k, .056 * k, .09), Mx(0, y - .005, .0), s.c); add(SPHG, Mx(0, y - .03, .07 * k, 0, 0, 0, .05 * k, .035, .05 * k), s.a); }
  add(capG(.05 * k, .12 * k), Mx(0, y - .028, .036 * k, Math.PI / 2, 0, 0, .92, 1, t === 'canvas' ? .62 : .74), s.c);
  add(capG(.056 * k, .13 * k), Mx(0, y - .058, .036 * k, Math.PI / 2, 0, 0, .98, 1.02, .3), s.s);
  if (t === 'canvas' || t === 'high') { add(capG(.057 * k, .131 * k), Mx(0, y - .05, .036 * k, Math.PI / 2, 0, 0, .99, 1.03, .08), s.a === s.c ? '#e8e8e8' : s.a, false); add(SPHG, Mx(0, y - .036, .1 * k, 0, 0, 0, .046 * k, .026, .04 * k), '#f2f2f0', false); }
  else for (const sx of [-1, 1]) { add(capG(.008, .07 * k), Mx(sx * .044 * k, y - .03, .03 * k, Math.PI / 2 - .5, 0, 0, 1, 1, 1), s.a, false, !!d.glow); add(capG(.007, .05 * k), Mx(sx * .043 * k, y - .03, .06 * k, Math.PI / 2 + .45, 0, 0, 1, 1, 1), s.a, false, !!d.glow); }
  add(boxG, Mx(0, y - .006, .062 * k, -.55, 0, 0, .036 * k, .008, .06 * k), t === 'run' || t === 'spike' ? mixHex(s.c, '#ffffff', .5) : '#f6f6f4', false);
  if (t === 'spike') for (const sx of [-1, 1]) add(coneG(.006, .02, 4), Mx(sx * .02, y - .085, .08 * k, Math.PI, 0, 0), '#cfd2d8', false);
  if (d.glowShoe) add(capG(.057 * k, .132 * k), Mx(0, y - .062, .036 * k, Math.PI / 2, 0, 0, .99, 1.03, .1), d.glowShoe, false, true);
}
// できあがった 人形を ふやす（形と 色は 共有）
export function makeHi(id, wear) {
  const d = designOf(id, wear), key = JSON.stringify(d); let tp = tmplCache.get(key);
  if (!tp) { tp = buildTemplate(d); tmplCache.set(key, tp); }
  const root = tp.clone(true), by = n => root.getObjectByName(n);
  const L = { sh: by('shL'), el: by('elL'), hp: by('hpL'), kn: by('knL') }, R = { sh: by('shR'), el: by('elR'), hp: by('hpR'), kn: by('knR') };
  const ol = []; root.traverse(o => { if (o.isMesh && o.material && o.material.side === THREE.BackSide) ol.push(o); }); // りんかく線（遠いと けす）
  return { root, body: by('body'), torso: by('torso'), head: by('head'), hips: by('hips'), L, R, phase: Math.random() * TAU, shadow: by('shadow'), tail: by('tail') || null, ol, d, id };
}

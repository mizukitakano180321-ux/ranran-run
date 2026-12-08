// 旅行レースの 背景の 絵（名所・街なみ・のりもの・人・道ばた）。trip.js の drawTrip から 使う。
export const TAU = Math.PI * 2;
export let c = null;
export const setC = x => { c = x; };
export const hsh = i => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
export function R(col, x, y, w, h) { c.fillStyle = col; c.fillRect(x, y, w, h); }
export function E(col, x, y, rx, ry, a0 = 0, a1 = TAU) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, a0, a1); c.fill(); }
export function Pg(col, a) { c.fillStyle = col; c.beginPath(); c.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]); c.closePath(); c.fill(); }
export function L(col, w, a) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]); c.stroke(); }
export function RR(col, x, y, w, h, r) { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
export function T(txt, x, y, size, col = '#fff', wgt = 900) { c.fillStyle = col; c.font = `${wgt} ${size}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, y); }
export const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const sh = (h, a) => { const A = hex(h).map(v => Math.max(0, Math.min(255, v + a))); return `rgb(${A[0]},${A[1]},${A[2]})`; };
export function arch(col, x, y, w, h) { c.fillStyle = col; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h + w / 2); c.arc(x, y - h + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w / 2, y); c.closePath(); c.fill(); }
export const put = (x, y, s, f) => { c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round'; c.lineJoin = 'round'; f(); c.restore(); };

// ---------------------------------------------------------------- 名所（中景）
export const pine = (x, y, s = 1) => put(x, y, s, () => { L('#5a4030', 6, [0, 0, -4, -26, 4, -48]); for (const [px, py, r] of [[-14, -40, 18], [12, -46, 16], [0, -58, 15], [-4, -30, 13]]) { E('#2f5a35', px, py, r, r * .45); E('#3f7043', px - 2, py - 3, r * .75, r * .3); } });
export const tree = (x, y, s = 1, col = '#4f8a3c') => put(x, y, s, () => { L('#6b5040', 7, [0, 0, 0, -36]); E(sh(col, -18), 8, -46, 22, 20); E(col, -8, -52, 22, 20); E(sh(col, 22), 2, -64, 17, 14); });
export const cypress = (x, y, s = 1) => put(x, y, s, () => { E('#2f5232', 0, -42, 9, 44); E('#3f6a3f', -2, -46, 5, 36); });
export const palm = (x, y, s = 1, t = 0) => put(x, y, s, () => { L('#8a6a48', 7, [0, 0, 4, -40, 10, -84]); for (let k = 0; k < 6; k++) { const a = -2.9 + k * .55 + Math.sin(t * 1.5 + k) * .05; L(k % 2 ? '#3f8a45' : '#2f7438', 6, [10, -84, 10 + Math.cos(a) * 26, -84 + Math.sin(a) * 18, 10 + Math.cos(a) * 44, -84 + Math.sin(a) * 6 + 14]); } E('#6b4a2e', 10, -82, 5, 4); });
export function tramDraw(t, col = '#f08a24') {
  L('#555', 1.4, [-110, -78, 110, -78]);
  RR(col, -72, -60, 144, 50, 9); R('#f4ecd8', -72, -26, 144, 11); R(sh(col, -40), -72, -16, 144, 6);
  for (let i = 0; i < 6; i++) RR('#2f3d4c', -64 + i * 22, -54, 16, 20, 3);
  RR('#f4ecd8', -14, -54, 10, 40, 2);
  L('#333', 2, [-12, -60, 0, -77, 12, -60]);
  for (const wx of [-48, -30, 30, 48]) E('#222', wx, -8, 7, 7);
  T('伊予鉄', 0, -20, 8, '#fff');
}
export const MID = {
  campus: (t) => { R('#ece8df', -170, -118, 260, 118); R('#d3cec3', -170, -122, 260, 8); for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) R('#6f8ea8', -160 + k * 25, -106 + r * 26, 16, 15); R('#4a5868', -30, -40, 40, 40); R('#e6e2d8', 100, -70, 80, 70); for (let k = 0; k < 3; k++) R('#6f8ea8', 108 + k * 24, -58, 14, 14); RR('#f4f1ea', -60, -152, 160, 26, 4); T('愛媛大学', 20, -139, 16, '#1b2847'); tree(-200, 0, 1.2); tree(150, 0, 1.1, '#5f9a43'); },
  tram: (t) => tramDraw(t),
  parkwall: () => { Pg('#a39c8e', [-190, 0, -176, -46, 176, -46, 190, 0]); for (let r = 0; r < 4; r++) for (let k = -12; k < 12; k++) { const w = 26, x = k * w + (r % 2) * 13; R(r % 2 ? '#948d80' : '#b0a99b', x + 1, -44 + r * 11, w - 2, 9); } pine(-120, -46, 1.2); pine(-20, -46, 1); pine(90, -46, 1.3); R('#7a6a54', -230, -14, 40, 14); T('道後公園', 0, -62, 13, '#2f4a2f'); },
  botchan: (t) => { R('#1d1d1d', -60, -46, 46, 30); R('#1d1d1d', -54, -66, 9, 22); E('#1d1d1d', -50, -68, 8, 3); R('#1d1d1d', -16, -58, 24, 42); R('#d9b44a', -60, -20, 70, 4); for (const wx of [-50, -30, -6]) E('#b03030', wx, -10, 8, 8); RR('#2f5a3c', 12, -50, 70, 36, 4); for (let k = 0; k < 4; k++) R('#efe2b8', 18 + k * 16, -44, 11, 12); for (const wx of [24, 70]) E('#222', wx, -9, 7, 7); for (let k = 0; k < 4; k++) { const u = (t * .8 + k * .25) % 1; c.globalAlpha = .7 * (1 - u); E('#f2f2f2', -50 - u * 40, -74 - u * 40, 8 + u * 12, 6 + u * 8); } c.globalAlpha = 1; },
  karakuri: (t) => { R('#c8bca6', -30, -40, 60, 40); R('#f2ead8', -24, -120, 48, 80); R('#b5302a', -24, -46, 48, 6); E('#ffffff', 0, -88, 17, 17); c.strokeStyle = '#3a2e22'; c.lineWidth = 2; c.beginPath(); c.arc(0, -88, 17, 0, TAU); c.stroke(); const a = t * .5; L('#3a2e22', 2.5, [0, -88, Math.cos(a) * 11, -88 + Math.sin(a) * 11]); L('#3a2e22', 2, [0, -88, Math.cos(a * 12) * 14, -88 + Math.sin(a * 12) * 14]); Pg('#4a4f5c', [-36, -120, 0, -150, 36, -120]); E('#e0b040', 0, -153, 4, 4); T('からくり時計', 0, -20, 9, '#5a4a3a'); },
  dogo: (t) => {
    const roof = '#48505e', wall = '#dcc9a3', wood = '#6b4a2e';
    R(wall, -160, -54, 320, 54); for (let k = -150; k < 150; k += 12) L(wood, 2, [k, -50, k, -4]); RR('#2c3e6b', -24, -48, 48, 22, 2); T('湯', 0, -37, 13, '#fff');
    Pg(roof, [-178, -52, -150, -76, 150, -76, 178, -52]); L('#d9dde3', 2, [-178, -52, 178, -52]);
    R('#e4d6b6', -128, -104, 256, 28); for (let k = -120; k < 120; k += 20) { R('#f6efdc', k + 2, -100, 15, 18); L(wood, 1, [k + 9, -100, k + 9, -82]); }
    Pg(roof, [-146, -102, -118, -126, 118, -126, 146, -102]); L('#d9dde3', 2, [-146, -102, 146, -102]);
    R('#e4d6b6', -76, -150, 152, 24); for (let k = -70; k < 70; k += 20) R('#f6efdc', k + 3, -146, 14, 16);
    Pg(roof, [-92, -148, -66, -170, 66, -170, 92, -148]);
    R('#c9b48a', -16, -194, 32, 24); R('#d0383a', -12, -190, 24, 14); R('#ffd27a', -12, -190, 24, 3);
    Pg(roof, [-26, -192, 0, -210, 26, -192]); L('#ffffff', 3, [0, -210, 0, -218]); E('#ffffff', 2, -222, 6, 4); L('#ffffff', 2, [5, -224, 9, -230]);
    for (let k = 0; k < 3; k++) { const u = (t * .35 + k / 3) % 1; c.globalAlpha = .55 * (1 - u); E('#ffffff', 120 + k * 10 + Math.sin(u * 6) * 8, -60 - u * 90, 12 + u * 16, 8 + u * 10); } c.globalAlpha = 1;
  },
  okaido: () => { R('#8a8f99', -150, -150, 14, 150); R('#8a8f99', 136, -150, 14, 150); RR('#2a3a5e', -160, -176, 320, 36, 6); T('大街道', 0, -158, 22, '#ffd35a'); c.globalAlpha = .55; R('#cfe3f2', -136, -140, 272, 10); c.globalAlpha = 1; for (let k = -120; k < 120; k += 40) RR(['#e5484d', '#f2b544', '#2f9d5c'][(k / 40 + 9) % 3 | 0], k, -120, 30, 12, 3); },
  ropeway: (t) => { Pg('#4f7d45', [-260, 0, -150, -80, -20, -150, 120, -168, 240, -120, 280, 0]); for (let k = 0; k < 18; k++) E(k % 2 ? '#3f6d3a' : '#5f8f50', -220 + hsh(k) * 440, -10 - hsh(k * 3) * 130 * (1 - Math.abs(hsh(k) - .55)), 16, 12); L('#333', 1.6, [-200, -20, 210, -175]); R('#e4e4e0', -222, -36, 34, 36); R('#c0392b', -222, -40, 34, 5); for (let k = 0; k < 3; k++) { const u = (t * .04 + k / 3) % 1, px = -200 + 410 * u, py = -20 - 155 * u; L('#333', 1.5, [px, py, px, py + 8]); RR(k % 2 ? '#e5484d' : '#2f7fd6', px - 8, py + 8, 16, 13, 3); } T('ロープウェー', -205, -48, 10, '#1b2847'); },
  castle: () => {
    Pg('#3f6e3c', [-280, 0, -180, -64, -70, -112, 70, -116, 180, -70, 280, 0]); for (let k = 0; k < 22; k++) { const x = -240 + hsh(k) * 480, top = -116 + Math.abs(x) * .42; E(k % 2 ? '#356232' : '#4d8046', x, Math.min(-8, top + 20 + hsh(k * 3) * 60), 18, 13); }
    Pg('#aba394', [-100, -110, -88, -142, 88, -142, 100, -110]); for (let r = 0; r < 3; r++) L('#8f887a', 1, [-96 + r * 4, -120 - r * 8, 96 - r * 4, -120 - r * 8]);
    for (const tx of [-80, 80]) { R('#f2f0ea', tx - 14, -160, 28, 18); Pg('#3a3f48', [tx - 20, -160, tx, -172, tx + 20, -160]); }
    R('#2b2b2b', -42, -176, 84, 34); for (let k = -34; k < 34; k += 12) R('#f2f0ea', k, -172, 6, 8);
    Pg('#3a3f48', [-60, -174, -44, -190, 44, -190, 60, -174]); L('#e8eaee', 2, [-60, -174, 60, -174]);
    R('#f2f0ea', -32, -210, 64, 22); for (let k = -26; k < 26; k += 12) R('#3a3f48', k, -204, 6, 7);
    Pg('#3a3f48', [-48, -208, -30, -222, 30, -222, 48, -208]); Pg('#3a3f48', [-14, -222, 0, -232, 14, -222]);
    R('#f2f0ea', -22, -240, 44, 18); Pg('#3a3f48', [-34, -238, 0, -258, 34, -238]); L('#e8eaee', 2, [-34, -238, 34, -238]);
    Pg('#d9a441', [-30, -242, -36, -250, -26, -246]); Pg('#d9a441', [30, -242, 36, -250, 26, -246]);
  },
  liberty: () => { E('#6d7b5a', 0, 0, 120, 12, Math.PI, TAU); Pg('#b8ad97', [-70, 0, -58, -22, 58, -22, 70, 0]); R('#c9bfa8', -24, -92, 48, 70); R('#b2a890', -30, -98, 60, 8); Pg('#5fa89a', [-16, -98, -11, -168, 11, -168, 17, -98]); L('#4f9488', 1.5, [-6, -100, -4, -160]); E('#5fa89a', 0, -177, 8, 9); for (let k = -3; k <= 3; k++) L('#5fa89a', 2, [k * 2.6, -184, k * 5, -192]); L('#5fa89a', 6, [8, -162, 17, -204]); R('#c9a23a', 14, -212, 7, 9); E('#ffb020', 17.5, -218, 5, 8); E('rgba(255,200,80,.35)', 17.5, -218, 14, 16); R('#4f9488', -14, -158, 7, 16); },
  empire: () => { R('#8d9aa9', -34, -150, 68, 150); R('#97a4b2', -24, -196, 48, 46); R('#a2aebb', -14, -228, 28, 32); R('#acb8c4', -7, -246, 14, 18); L('#acb8c4', 2.5, [0, -246, 0, -290]); for (let yy = -144; yy < -4; yy += 8) for (let xx = -30; xx < 30; xx += 7) R('rgba(255,240,190,.45)', xx, yy, 3, 4); },
  canyon: () => { Pg('#c4643a', [-300, 0, -280, -70, -190, -84, -160, -136, 10, -150, 40, -98, 170, -94, 196, -58, 300, -50, 300, 0]); for (const [y, col] of [[-120, '#e08a52'], [-96, '#a84f2c'], [-70, '#d9774a'], [-40, '#a84f2c']]) { c.globalAlpha = .55; L(col, 4, [-300, y + 30, -150, y, 0, y - 4, 160, y + 8, 300, y + 40]); } c.globalAlpha = 1; Pg('#8a3f22', [-160, -136, -130, -80, -100, -60, -150, 0, -190, 0]); },
  goldengate: () => { const red = '#c0392b'; for (const tx of [-120, 120]) { R(red, tx - 9, -210, 18, 210); for (const y of [-200, -150, -96]) R(sh(red, -25), tx - 13, y, 26, 6); } c.strokeStyle = red; c.lineWidth = 3; c.beginPath(); c.moveTo(-320, -90); c.quadraticCurveTo(-220, -60, -120, -205); c.quadraticCurveTo(0, -40, 120, -205); c.quadraticCurveTo(220, -60, 320, -90); c.stroke(); for (let x = -300; x <= 300; x += 16) { const k = Math.abs(x) < 120 ? (1 - (x / 120) ** 2) : 0, y = Math.abs(x) < 120 ? -205 + 160 * (1 - (x / 120) ** 2) * .95 : -90 - (300 - Math.abs(x)) / 180 * 110; L(sh(red, 10), 1, [x, -44, x, Math.max(y, -205) + (k ? 2 : 0)]); } R(red, -330, -46, 660, 9); R(sh(red, -40), -330, -37, 660, 4); },
  pier: (t) => { R('#8a6a48', -230, -34, 460, 8); for (let x = -220; x <= 220; x += 30) R('#6b5038', x, -26, 5, 26); const cx = 70, cy = -130, r = 80, a = t * .25; c.strokeStyle = '#f2f2f2'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); for (let k = 0; k < 12; k++) { const b = a + k * TAU / 12; L('#e8e8e8', 1.5, [cx, cy, cx + Math.cos(b) * r, cy + Math.sin(b) * r]); RR(['#e5484d', '#f2b544', '#2f7fd6', '#2f9d5c'][k % 4], cx + Math.cos(b) * r - 6, cy + Math.sin(b) * r, 12, 10, 3); } L('#d8d8d8', 5, [cx - 40, -34, cx, cy, cx + 40, -34]); for (const px of [-160, -90]) palm(px, -34, .9, t); },
  colosseum: () => { const w = '#d9ba8c', d = '#8c6a46'; Pg(w, [-170, 0, -170, -140, 110, -140, 170, -96, 170, 0]); for (let r = 0; r < 4; r++) for (let k = -160; k < 160; k += 26) { const top = r === 3 && k > 100; if (top) continue; arch(r === 3 ? sh(w, -18) : d, k + 13, -6 - r * 34, 15, 26); } for (let r = 1; r < 4; r++) R(sh(w, 14), -170, -8 - r * 34, 330, 4); R(sh(w, -30), -170, -142, 280, 6); },
  pisa: () => { E('#ece6d6', -150, -30, 80, 30, Math.PI, TAU); R('#ece6d6', -230, -30, 160, 30); c.save(); c.rotate(.09); R('#f2ede0', -26, -210, 52, 210); for (let r = 0; r < 7; r++) { R('#d9d2c0', -28, -14 - r * 28, 56, 3); for (let k = -20; k < 24; k += 10) arch('#b8b0a0', k, -18 - r * 28, 6, 18); } R('#f2ede0', -19, -232, 38, 22); for (let k = -15; k < 18; k += 8) arch('#8f8878', k, -214, 5, 14); c.restore(); },
  gondola: (t) => { c.save(); c.translate(0, Math.sin(t * 2) * 2); Pg('#151515', [-60, -6, -70, -22, -50, -10, 50, -10, 72, -28, 64, -6, 50, 0, -48, 0]); R('#8a2020', -20, -16, 20, 6); L('#222', 4, [20, -12, 22, -40]); E('#f2d3b0', 23, -46, 5, 5); R('#ffffff', 18, -40, 9, 14); for (let k = 0; k < 3; k++) R('#2b3a6e', 18, -38 + k * 5, 9, 2); E('#e5d6a8', 23, -51, 8, 2); L('#5a4030', 2, [26, -36, 50, 0]); c.restore(); },
  rialto: () => { c.fillStyle = '#e8dfcc'; c.beginPath(); c.moveTo(-170, 0); c.quadraticCurveTo(0, -120, 170, 0); c.lineTo(150, 0); c.quadraticCurveTo(0, -80, -150, 0); c.fill(); R('#e8dfcc', -60, -86, 120, 26); for (let k = -50; k < 50; k += 20) arch('#a89a80', k + 10, -62, 10, 20); Pg('#b86a4a', [-66, -86, 0, -104, 66, -86]); },
  duomo: () => { const wh = '#efe8da'; R(wh, -170, -76, 220, 76); for (let k = -160; k < 50; k += 22) { R('#5f8a6a', k, -70, 3, 66); R('#c98a8a', k + 10, -60, 6, 10); } R(wh, -48, -126, 96, 52); for (let k = -40; k < 40; k += 16) R('#5f8a6a', k, -120, 3, 40); c.fillStyle = '#c4603a'; c.beginPath(); c.moveTo(-50, -126); c.bezierCurveTo(-50, -190, -14, -206, 0, -208); c.bezierCurveTo(14, -206, 50, -190, 50, -126); c.fill(); for (const k of [-.55, 0, .55]) L('#f2ede0', 2.5, [k * 50, -126, k * 22, -196, 0, -208]); R(wh, -7, -224, 14, 16); Pg(wh, [-5, -224, 0, -240, 5, -224]); E('#d9a441', 0, -242, 3, 3); R(wh, 90, -190, 34, 190); for (let r = 0; r < 6; r++) R(r % 2 ? '#5f8a6a' : '#c98a8a', 90, -180 + r * 30, 34, 3); R('#8a6a46', 98, -176, 18, 22); },
  eiffel: () => { const col = '#8b6a4c', lite = '#b08a66'; c.fillStyle = col; c.beginPath(); c.moveTo(-100, 0); c.quadraticCurveTo(-46, -70, -20, -170); c.lineTo(-9, -262); c.lineTo(0, -306); c.lineTo(9, -262); c.lineTo(20, -170); c.quadraticCurveTo(46, -70, 100, 0); c.lineTo(66, 0); c.quadraticCurveTo(0, -84, -66, 0); c.closePath(); c.fill(); R(col, -58, -92, 116, 9); R(col, -26, -176, 52, 7); R(col, -12, -264, 24, 5); c.globalAlpha = .5; for (let y = -10; y > -260; y -= 12) { const w = y > -170 ? 100 - (-y) * .45 : 22 - (-y - 170) * .13; L(lite, 1, [-w, y, w * .6, y - 12]); L(lite, 1, [w, y, -w * .6, y - 12]); } c.globalAlpha = 1; L('#cfcfcf', 1.5, [0, -306, 0, -320]); },
  arc: () => { const w = '#e6dcc6'; R(w, -76, -160, 152, 160); arch('#6e6452', 0, 0, 56, 104); arch('#7d7360', -54, -50, 20, 40); arch('#7d7360', 54, -50, 20, 40); R(sh(w, -18), -80, -160, 160, 12); R(sh(w, -10), -80, -120, 160, 5); for (const x of [-60, 34]) R(sh(w, 12), x, -110, 26, 30); },
  msm: () => { Pg('#8f8a7c', [-180, 0, -120, -40, -50, -96, 50, -100, 120, -46, 190, 0]); for (let k = 0; k < 14; k++) { const x = -110 + hsh(k) * 220, y = -18 - (1 - Math.abs(x) / 130) * 70 * hsh(k * 2); R('#d4cab4', x - 12, y - 16, 24, 16); Pg('#5a5a68', [x - 14, y - 16, x, y - 26, x + 14, y - 16]); } R('#d4cab4', -50, -150, 100, 54); for (let k = -40; k < 40; k += 14) arch('#7c7464', k + 7, -100, 7, 18); Pg('#5a5a68', [-56, -150, 0, -170, 56, -150]); Pg('#686878', [-8, -166, 0, -258, 8, -166]); E('#d9a441', 0, -262, 3, 4); },
  farm: () => { R('#e6d2a8', -60, -54, 120, 54); Pg('#c4643a', [-70, -54, 0, -84, 70, -54]); for (const x of [-40, 10]) { R('#7a9fc8', x, -40, 18, 18); R('#4f6f98', x - 5, -40, 4, 18); R('#4f6f98', x + 19, -40, 4, 18); } R('#7a5a3a', 34, -36, 16, 36); cypress(110, 0, 1.4); cypress(132, 0, 1.1); pine(-120, 0, 1); },
  bigben: (t) => { const st = '#cbb27c'; R(st, 30, -96, 220, 96); for (let k = 30; k < 250; k += 14) { L(sh(st, -25), 1.5, [k, -92, k, -4]); L(sh(st, 10), 2, [k + 7, -96, k + 7, -104]); } R(st, -24, -250, 48, 250); for (let k = -18; k < 24; k += 8) L(sh(st, -28), 1.5, [k, -244, k, -40]); R(sh(st, 12), -30, -206, 60, 58); E('#f7f2e2', 0, -177, 22, 22); c.strokeStyle = '#3a3a3a'; c.lineWidth = 2; c.beginPath(); c.arc(0, -177, 22, 0, TAU); c.stroke(); L('#222', 2.5, [0, -177, Math.cos(t * .2) * 12, -177 + Math.sin(t * .2) * 12]); L('#222', 1.8, [0, -177, 0, -194]); R(st, -20, -232, 40, 26); Pg('#3f5b5a', [-24, -232, 0, -300, 24, -232]); L('#d9a441', 2, [0, -300, 0, -312]); },
  eye: (t) => { const cx = 0, cy = -136, r = 118, a = t * .08; L('#d8d8d8', 6, [-60, 0, cx, cy]); L('#d8d8d8', 4, [-20, 0, cx, cy]); c.strokeStyle = '#f4f4f4'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, r - 8, 0, TAU); c.stroke(); for (let k = 0; k < 32; k++) { const b = a + k * TAU / 32; L('rgba(230,230,230,.8)', 1, [cx, cy, cx + Math.cos(b) * r, cy + Math.sin(b) * r]); E('#cfe6f4', cx + Math.cos(b) * (r + 6), cy + Math.sin(b) * (r + 6), 6, 4); } E('#e8e8e8', cx, cy, 10, 10); },
  towerbridge: () => { const st = '#d4c7a8', bl = '#5f8fbf'; c.strokeStyle = bl; c.lineWidth = 4; c.beginPath(); c.moveTo(-300, -60); c.quadraticCurveTo(-200, -64, -110, -150); c.moveTo(300, -60); c.quadraticCurveTo(200, -64, 110, -150); c.stroke(); R(bl, -320, -56, 640, 10); for (const tx of [-86, 86]) { R(st, tx - 26, -200, 52, 200); for (let r = 0; r < 4; r++) arch('#6e6656', tx, -30 - r * 44, 12, 22); Pg('#3f4a5a', [tx - 28, -200, tx, -226, tx + 28, -200]); for (const s of [-1, 1]) { R(st, tx + s * 24 - 4, -220, 8, 22); Pg('#3f4a5a', [tx + s * 24 - 6, -220, tx + s * 24, -236, tx + s * 24 + 6, -220]); } } R(bl, -60, -176, 120, 16); R(sh(bl, 30), -60, -168, 120, 3); },
  bus: () => { RR('#d22b2b', -64, -74, 128, 66, 8); for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) RR('#2a3440', -56 + k * 24, -68 + r * 30, 18, 16, 3); R('#b01e1e', -64, -42, 128, 4); for (const wx of [-38, 40]) { E('#1c1c1c', wx, -8, 10, 10); E('#888', wx, -8, 4, 4); } },
  stonehenge: () => { const s0 = '#8f8f86', s1 = '#a6a69c'; for (let k = 0; k < 7; k++) { const x = -150 + k * 50; R(k % 2 ? s0 : s1, x - 12, -70, 24, 70); if (k % 2 === 0 && k < 6) R(s1, x - 14, -80, 76, 12); } for (const [x, y, w, h] of [[-200, -20, 40, 20], [190, -26, 26, 26], [120, -16, 50, 16]]) R(s0, x, y, w, h); },
  greatwall: () => { const w = '#bba98a'; c.strokeStyle = w; c.lineWidth = 10; c.beginPath(); c.moveTo(-320, -40); c.bezierCurveTo(-200, -160, -120, -40, -20, -120); c.bezierCurveTo(60, -180, 160, -60, 320, -110); c.stroke(); c.strokeStyle = sh(w, -30); c.lineWidth = 2; c.stroke(); for (const [x, y] of [[-218, -112], [-20, -122], [188, -96]]) { R(w, x - 14, y - 26, 28, 30); for (let k = -12; k < 14; k += 7) R(w, x + k, y - 32, 4, 6); R('#6e604a', x - 4, y - 18, 8, 10); } },
  palace: () => { const red = '#b8322a', gold = '#e2a92e'; R(red, -200, -70, 400, 70); for (const x of [-70, 0, 70]) arch('#4a1a16', x, 0, 32, 50); R('#d8d0c0', -200, -74, 400, 6); R(red, -130, -116, 260, 42); for (let k = -120; k < 130; k += 20) R('#8a1f1a', k, -112, 6, 38); Pg(gold, [-160, -114, -132, -134, 132, -134, 160, -114]); Pg(gold, [-166, -112, -160, -122, -150, -114]); Pg(gold, [166, -112, 160, -122, 150, -114]); R(red, -110, -146, 220, 12); Pg(gold, [-140, -144, -112, -164, 112, -164, 140, -144]); L(sh(gold, -40), 2, [-112, -164, 112, -164]); },
  pearl: (t) => { const pk = '#d9457a'; for (const x of [-26, 0, 26]) L('#c8ccd6', 7, [x * 1.6, 0, x * .3, -230]); L('#c8ccd6', 5, [-40, -40, 40, -40]); E(pk, 0, -72, 34, 34); E('rgba(255,255,255,.35)', -10, -82, 12, 10); E(pk, 0, -200, 24, 24); E('rgba(255,255,255,.35)', -7, -208, 8, 7); E(pk, 0, -262, 9, 9); L('#c8ccd6', 3, [0, -230, 0, -320]); for (let k = 0; k < 6; k++) E(`rgba(255,${180 + k * 10},220,${.3 + .3 * Math.sin(t * 3 + k)})`, -60 + k * 24, -30, 3, 3); },
  raft: (t) => { c.save(); c.translate(0, Math.sin(t * 2) * 2); for (let k = 0; k < 6; k++) R('#7a8f4a', -50, -10 + k * 2, 100, 2.5); E('#e8c890', 10, -30, 5, 5); Pg('#d9c27a', [2, -34, 10, -42, 18, -34]); R('#3a5a8a', 6, -26, 9, 14); L('#6b5040', 2, [16, -22, 40, 4]); c.restore(); },
  panda: (t) => { for (let k = 0; k < 5; k++) L('#4f8a3c', 4, [-80 + k * 8, 0, -76 + k * 10, -90 - k * 6]); E('#f6f6f2', 0, -26, 30, 26); E('#222', -20, -8, 12, 10); E('#222', 22, -8, 12, 10); E('#f6f6f2', 4, -62, 22, 19); E('#222', -12, -78, 8, 8); E('#222', 18, -78, 8, 8); E('#222', -4, -64, 6, 7); E('#222', 12, -64, 6, 7); E('#fff', -3, -65, 2, 2); E('#fff', 13, -65, 2, 2); E('#222', 4, -54, 3, 2); const a = Math.sin(t * 3) * .2; c.save(); c.translate(26, -36); c.rotate(-.6 + a); E('#222', 0, -10, 8, 14); L('#6aa04a', 3, [0, -20, 10, -50]); c.restore(); },
  namsan: () => { Pg('#4f7d4a', [-260, 0, -140, -70, 0, -110, 140, -76, 260, 0]); for (let k = 0; k < 16; k++) E(k % 2 ? '#3f6d3a' : '#5f8f50', -200 + hsh(k) * 400, -10 - hsh(k * 3) * 70, 18, 12); L('#e6e6e6', 8, [0, -110, 0, -230]); E('#e6e6e6', 0, -232, 26, 9); R('#d0d0d0', -18, -246, 36, 12); L('#e04a4a', 3, [0, -252, 0, -300]); E('#ffffff', 0, -300, 3, 3); },
  gate: () => { const st = '#cfc8b8'; R(st, -180, -60, 360, 60); for (const x of [-70, 0, 70]) arch('#3a3028', x, 0, 34, 46); R('#6a3a2a', -130, -96, 260, 36); for (let k = -124; k < 130; k += 18) R('#b83a2a', k, -96, 5, 36); R('#2f8a6a', -130, -100, 260, 6); c.fillStyle = '#3f4650'; c.beginPath(); c.moveTo(-170, -98); c.quadraticCurveTo(-120, -112, -110, -130); c.lineTo(110, -130); c.quadraticCurveTo(120, -112, 170, -98); c.lineTo(150, -100); c.lineTo(-150, -100); c.fill(); R('#2f8a6a', -110, -134, 220, 5); RR('#1b2847', -22, -92, 44, 20, 2); },
  kbridge: (t) => { const g = '#d8dde6'; R(g, -330, -54, 660, 8); for (const tx of [-110, 110]) { R(g, tx - 7, -170, 14, 170); R(g, tx - 14, -120, 28, 5); } c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(-330, -70); c.quadraticCurveTo(-220, -80, -110, -170); c.quadraticCurveTo(0, -40, 110, -170); c.quadraticCurveTo(220, -80, 330, -70); c.stroke(); for (let k = 0; k < 18; k++) E(`hsla(${(k * 40 + t * 60) % 360},80%,65%,.8)`, -300 + k * 35, -58, 3, 3); },
  harubang: () => { const s = '#6f6f6a'; for (const [x, k] of [[-60, 1], [60, .9]]) put(x, 0, k, () => { RR(s, -22, -70, 44, 70, 12); E(s, 0, -88, 22, 24); E(sh(s, -20), 0, -112, 24, 8); RR(sh(s, -20), -16, -118, 32, 12, 6); E('#4f4f4a', -8, -92, 5, 6); E('#4f4f4a', 8, -92, 5, 6); E('#5a5a55', 0, -80, 6, 8); R(sh(s, 15), -20, -50, 40, 6); for (let i = 0; i < 12; i++) E('rgba(40,40,40,.35)', -16 + hsh(i) * 32, -10 - hsh(i * 3) * 100, 1.5, 1.5); }); },
  opera: () => { R('#d9cfb8', -180, -24, 300, 24); const sail = (x, w, h, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, -24); c.quadraticCurveTo(x + w * .1, -24 - h, x + w, -24 - h * .9); c.quadraticCurveTo(x + w * .7, -40, x + w * .95, -24); c.fill(); }; for (const [x, w, h] of [[-160, 70, 70], [-110, 80, 104], [-50, 80, 124], [10, 70, 96], [60, 50, 60]]) { sail(x, w, h, '#f6f4ee'); sail(x + 8, w * .8, h * .75, '#e4e0d6'); } },
  harbour: () => { const g = '#7d8792'; c.strokeStyle = g; c.lineWidth = 8; c.beginPath(); c.moveTo(-200, -40); c.quadraticCurveTo(0, -260, 200, -40); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(-180, -50); c.quadraticCurveTo(0, -200, 180, -50); c.stroke(); for (let k = -160; k <= 160; k += 20) { const y = -40 - (1 - (k / 200) ** 2) * 110; L(g, 1.5, [k, -56, k, y]); } R(g, -260, -58, 520, 8); for (const x of [-220, 220]) R('#cbbf9f', x - 18, -110, 36, 110); },
  uluru: () => { const r0 = '#c4572a'; c.fillStyle = r0; c.beginPath(); c.moveTo(-280, 0); c.bezierCurveTo(-270, -90, -200, -126, -60, -132); c.lineTo(120, -128); c.bezierCurveTo(230, -120, 270, -70, 290, 0); c.fill(); c.globalAlpha = .35; for (let k = -220; k < 260; k += 26) L('#8a3a1a', 3, [k, -120 + Math.abs(k) * .1, k + 10, -10]); c.globalAlpha = 1; E('rgba(255,180,120,.35)', -40, -120, 140, 10); },
  boat: (t) => { c.save(); c.translate(0, Math.sin(t * 1.6) * 3); Pg('#ffffff', [-60, -18, 60, -18, 44, 0, -50, 0]); R('#2f7fd6', -56, -12, 108, 4); L('#6b5040', 3, [0, -18, 0, -110]); Pg('#f6f2e8', [3, -106, 3, -24, 50, -24]); Pg('#f2b544', [-3, -96, -3, -28, -40, -28]); c.restore(); },
  lighthouse: () => { Pg('#8f8a7c', [-80, 0, -50, -24, 40, -28, 80, 0]); Pg('#ffffff', [-18, -24, -12, -160, 12, -160, 18, -24]); for (const y of [-60, -110]) R('#e5484d', -16, y, 32, 14); R('#2f3d4c', -14, -176, 28, 16); Pg('#e5484d', [-18, -176, 0, -192, 18, -176]); E('rgba(255,240,150,.6)', 0, -168, 10, 6); },
  roo: (t) => { for (let k = 0; k < 3; k++) { const ph = t * 5 + k * 2, hop = Math.max(0, Math.sin(ph)) * 22; put(k * 70 - 70, -hop, .9 - k * .1, () => { const b = '#b07a48'; L(b, 7, [-30, -16, -56, -6]); E(b, 0, -34, 22, 16); E(b, 14, -56, 9, 13); E(b, 22, -68, 10, 7); Pg(b, [16, -74, 18, -90, 22, -74]); E('#222', 26, -70, 1.6, 1.6); L(b, 6, [-6, -22, 4, 0, 16, 0]); L(b, 3, [16, -44, 24, -36]); }); } },
  koala: () => { L('#e8e2d6', 9, [0, 0, 6, -170]); for (const [x, y, r] of [[-30, -170, 40], [30, -180, 44], [0, -210, 38]]) E('#7f9a7a', x, y, r, r * .6); put(0, -100, 1, () => { E('#9a9a9a', 4, 0, 13, 18); E('#a8a8a8', 6, -22, 13, 11); E('#8a8a8a', -6, -30, 6, 6); E('#8a8a8a', 18, -30, 6, 6); E('#333', 10, -20, 3, 4); }); },
  airport: (t) => { R('#d8dde4', -220, -60, 360, 60); c.fillStyle = 'rgba(80,130,170,.7)'; c.fillRect(-214, -54, 348, 30); R('#b8bec8', -224, -64, 368, 8); R('#e6e9ee', 170, -170, 22, 170); RR('#5f8fbf', 158, -196, 46, 26, 6); R('#e6e9ee', 162, -200, 38, 6); const u = (t * .12) % 1, px = -260 + u * 600, py = -40 - u * 190; put(px, py, .9, () => { c.rotate(-.3); RR('#f6f6f6', -54, -8, 108, 16, 8); Pg('#d9dde4', [-10, 0, -30, 28, -16, 28, 14, 0]); Pg('#d9dde4', [-10, 0, -24, -20, -12, -20, 8, -2]); Pg('#2f7fd6', [-52, -6, -62, -30, -44, -30, -36, -6]); for (let k = 0; k < 7; k++) E('#4a6a8a', -30 + k * 10, -2, 2, 2); }); T('AIRPORT', -40, -76, 14, '#1b2847'); },
};
// ---------------------------------------------------------------- 中景のくり返し（低い建物など）
export const FILL = {
  townJP: (i) => { const h = 40 + hsh(i) * 46, w = 70, col = ['#e8e2d4', '#d7d2c8', '#f0e6d2', '#c9cfd6'][i & 3]; R(col, -w / 2, -h, w, h); for (let y = -h + 8; y < -10; y += 14) for (let x = -w / 2 + 6; x < w / 2 - 6; x += 14) R('#7f96aa', x, y, 8, 8); if (hsh(i * 3) > .5) { R(['#e5484d', '#2f7fd6', '#2f9d5c'][i % 3], w / 2 - 12, -h + 4, 9, h * .6); } },
  cityUS: (i) => { const h = 60 + hsh(i) * 60, w = 80; R(['#c9b49a', '#a8b4c0', '#d6c9b0'][i % 3], -w / 2, -h, w, h); for (let y = -h + 8; y < -10; y += 12) for (let x = -w / 2 + 6; x < w / 2 - 6; x += 12) R('rgba(60,80,100,.6)', x, y, 6, 7); },
  venice: (i) => { const h = 60 + hsh(i) * 30, w = 64; R(['#d9825a', '#e8c06a', '#c96a6a', '#e6d2b0'][i & 3], -w / 2, -h, w, h); for (let y = -h + 10; y < -14; y += 20) for (let x = -w / 2 + 8; x < w / 2 - 8; x += 16) arch('#5a4a3a', x + 4, y + 14, 8, 14); R('#7a5a48', -w / 2 - 2, -h - 4, w + 4, 5); },
  paris: (i) => { const h = 70, w = 80; R('#e6dcc6', -w / 2, -h, w, h); Pg('#6f7a86', [-w / 2, -h, -w / 2 + 8, -h - 16, w / 2 - 8, -h - 16, w / 2, -h]); for (let y = -h + 8; y < -10; y += 18) for (let x = -w / 2 + 8; x < w / 2 - 8; x += 16) { R('#6f8aa3', x, y, 8, 12); R('#2a2a2a', x - 1, y + 12, 10, 2); } },
  cityKR: (i) => { const h = 80 + hsh(i) * 50, w = 54; R(['#e6e6e2', '#d6dce6', '#ece4d6'][i % 3], -w / 2, -h, w, h); for (let y = -h + 6; y < -6; y += 9) R('rgba(90,110,130,.45)', -w / 2 + 4, y, w - 8, 4); },
};
// ---------------------------------------------------------------- 道ばた（近景）
export const NEAR = {
  trees: [9, (i) => tree(0, 0, .95, ['#4f8a3c', '#5f9a43', '#46803a'][i % 3])],
  pines: [10, () => pine(0, 0, 1.1)],
  palms: [9, (i, t) => palm(0, 0, 1, t + i)],
  cypress: [6, (i) => cypress(0, 0, .9 + hsh(i) * .4)],
  lamps: [7, () => { L('#2f3a44', 3, [0, 0, 0, -78, 10, -84]); RR('#2f3a44', 6, -88, 14, 6, 2); E('rgba(255,236,170,.9)', 13, -82, 5, 3); }],
  rail: [3, () => { R('#b8bec6', -24, -26, 48, 4); R('#9aa0a8', -24, -16, 48, 3); R('#8a9098', -2, -26, 4, 26); }],
  shopsJP: [7, (i) => { const col = ['#f0e6d2', '#e6ddd0', '#ddd6c8', '#efe4cc'][i & 3]; R(col, -54, -74, 108, 74); R(['#2c3e6b', '#8a2a2a', '#2f6a4a', '#5a4a3a'][i & 3], -46, -46, 92, 18); for (let k = 0; k < 4; k++) R('rgba(255,255,255,.18)', -44 + k * 23, -46, 2, 18); R('#3a4654', -40, -26, 80, 26); R('rgba(255,240,200,.35)', -36, -22, 72, 18); RR(['#e5484d', '#f2b544', '#2f9d5c', '#2f7fd6'][(i + 1) & 3], 30, -72, 14, 34, 2); }],
  arcade: [7, (i) => { NEAR.shopsJP[1](i); }],
  lanternJP: [6, (i) => { if (i % 2) { R('#9a9488', -6, -12, 12, 12); R('#a8a296', -4, -40, 8, 28); R('#b8b2a6', -10, -50, 20, 10); Pg('#8a8478', [-12, -50, 0, -60, 12, -50]); E('rgba(255,220,140,.6)', 0, -45, 4, 3); } else { L('#5a4030', 2, [0, 0, 0, -70]); RR('#e04a3a', -8, -68, 16, 22, 7); R('#2a2a2a', -8, -70, 16, 3); } }],
  cafes: [7, (i) => { R(['#efe4cc', '#e6d6c0', '#f2ead8'][i % 3], -54, -86, 108, 86); for (let k = 0; k < 5; k++) R(k % 2 ? '#ffffff' : ['#c0392b', '#2f6a4a', '#2b4fb8'][i % 3], -54 + k * 21.6, -58, 21.6, 14); R('#3a4654', -44, -42, 88, 42); R('rgba(255,240,200,.3)', -40, -38, 80, 30); for (const x of [-30, 20]) { E('#ffffff', x, -16, 10, 3); L('#444', 2, [x, -16, x, 0]); } }],
  hedge: [3, (i) => { E('#4f7a3a', 0, -12, 26, 14); E('#5f8a44', -6, -16, 14, 8); if (hsh(i) > .7) E('#e8e2f0', 8, -18, 3, 3); }],
  rocks: [9, (i) => { E('#a8552d', 0, -8, 16 + hsh(i) * 12, 10); E('#c46a3a', -4, -12, 10, 6); for (let k = 0; k < 3; k++) L('#b8a040', 2, [20 + k * 4, 0, 16 + k * 8, -14]); }],
  bamboo: [4, (i) => { for (let k = 0; k < 3; k++) { const x = k * 6 - 6, h = 90 + hsh(i * 3 + k) * 40; L('#5f9a43', 4, [x, 0, x + 2, -h]); for (let y = -20; y > -h; y -= 22) L('#3f7a33', 1.5, [x - 3, y, x + 4, y]); L('#6aa04a', 2, [x + 2, -h + 10, x + 16, -h + 2]); } }],
  lanternCN: [8, () => { L('#6a2a1a', 2, [0, 0, 0, -90]); L('#6a2a1a', 1, [0, -88, 64, -82]); for (const x of [16, 40]) { L('#6a2a1a', 1, [x, -86, x, -78]); E('#e0302a', x, -68, 9, 10); R('#f2c230', x - 4, -79, 8, 3); R('#f2c230', x - 4, -58, 8, 3); } }],
  lavender: [3, (i) => { for (let k = 0; k < 3; k++) { E('#6f9a5a', k * 12 - 12, -6, 7, 6); for (let j = 0; j < 4; j++) L('#8a6fc8', 2.5, [k * 12 - 14 + j * 2, -8, k * 12 - 16 + j * 3, -24 - hsh(i + j) * 6]); } }],
  sunflower: [4, (i) => { L('#4f8a3c', 3, [0, 0, 0, -48 - hsh(i) * 10]); E('#3f7a33', -6, -24, 6, 3); E('#f2c230', 0, -50, 11, 11); E('#6a4a2a', 0, -50, 5, 5); }],
  stonewall: [3, (i) => { for (let k = 0; k < 4; k++) E(k % 2 ? '#3a3a38' : '#4a4a46', -18 + k * 12, -6 - (k % 2) * 6, 8, 6); E('#444441', -6, -18, 7, 5); }],
  mikan: [8, () => { L('#6b5040', 4, [0, 0, 0, -20]); E('#3f7a33', 0, -36, 22, 18); for (let k = 0; k < 6; k++) E('#f39a1e', -14 + hsh(k) * 28, -44 + hsh(k * 3) * 22, 3.5, 3.5); }],
  gum: [11, (i) => { L('#e8e2d6', 6, [0, 0, -2, -50, 6, -80]); L('#e8e2d6', 3, [-2, -50, -18, -70]); for (const [x, y, r] of [[-20, -80, 20], [8, -92, 22], [-4, -104, 16]]) E(i % 2 ? '#7f9a7a' : '#8aa684', x, y, r, r * .55); }],
  none: [20, () => {}],
};


// ================================================================ ここから 追加：人・のりもの・街なみ（ROW）・遠くの 名所（BACK）・行きかう 車や 人（BAND）
const FR = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif', FS = 'Georgia,"Times New Roman",serif', FA = '"Arial Black",Arial,sans-serif';
const FK = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Noto Sans CJK KR","WenQuanYi Zen Hei",sans-serif';
export const pk = (a, k) => a[Math.floor(hsh(k) * a.length) % a.length];
export function TF(txt, x, y, size, col, fam = FR, wgt = 800, maxW = 0) { c.fillStyle = col; c.font = `${wgt} ${size}px ${fam}`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (maxW) c.fillText(txt, x, y, maxW); else c.fillText(txt, x, y); }
// たて書きの 看板
function VS(txt, x, y, w, col, bg) { const ch = [...txt]; RR(bg, x - w / 2 - 2, y, w + 4, ch.length * w * 1.04 + 6, 2); ch.forEach((s, k) => TF(s, x, y + 3 + w * .54 + k * w * 1.04, w * .8, col)); }
function wins(x0, y0, x1, y1, ww, wh, gx, gy, col, fr) { for (let y = y0; y + wh <= y1; y += gy) for (let x = x0; x + ww <= x1; x += gx) { if (fr) R(fr, x - 1.5, y - 1.5, ww + 3, wh + 3); R(col, x, y, ww, wh); } }
function ring(col, w, x, y, r) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
function blobs(n, seed, x0, x1, yf, r, cols) { for (let k = 0; k < n; k++) { const x = x0 + hsh(seed + k) * (x1 - x0); E(cols[k % cols.length], x, yf(x) + hsh(seed + k * 3) * r * .8, r * (.8 + hsh(seed + k * 5) * .5), r * .62); } }
const SKIN = ['#f6d7b8', '#efc49d', '#e2b08a', '#c98e66', '#9a6440', '#f2d2b6'];
const HAIR = ['#1d1612', '#2a1e18', '#4a3020', '#7a4a28', '#c99a4a', '#e0c27a', '#6a6a6a'];
const TOPS = ['#e5484d', '#2f7fd6', '#2f9d5c', '#f2b544', '#ffffff', '#8a5fd0', '#f08a24', '#3a4654', '#e48fb0', '#5ab0c8'];
const BOTS = ['#2b3445', '#3a4f7a', '#6b5a48', '#1f1f24', '#8a8f99', '#c9b48a'];

// ---------------------------------------------------------------- 木（追加）
export const sakura = (x, y, s = 1, t = 0) => put(x, y, s, () => {
  L('#5a4030', 7, [0, 0, -2, -30, 4, -44]); L('#5a4030', 4, [-1, -30, -20, -46]); L('#5a4030', 4, [2, -36, 22, -50]);
  for (const [px, py, r] of [[-22, -52, 20], [20, -56, 20], [0, -70, 23], [-6, -46, 16], [28, -44, 13]]) { E('#efb3c6', px, py, r, r * .72); E('#f8d4e0', px - 3, py - 4, r * .72, r * .46); }
  for (let k = 0; k < 5; k++) { const u = (t * .22 + hsh(k * 7.1)) % 1; E('#f8d4e0', -30 + hsh(k * 3.3) * 60 + Math.sin(t * 2 + k) * 6, -56 + u * 56, 1.8, 1.3); }
});
export const stonePine = (x, y, s = 1) => put(x, y, s, () => { L('#6b5040', 5, [0, 0, 2, -40, -4, -70]); L('#6b5040', 3, [1, -44, 20, -66]); E('#3f6a3a', -6, -80, 46, 14); E('#4f7a44', -12, -86, 32, 9); E('#3f6a3a', 20, -72, 22, 9); });
export const saguaro = (x, y, s = 1) => put(x, y, s, () => { const g = '#4f8a4a'; RR(g, -6, -80, 12, 80, 6); RR(g, -22, -56, 10, 32, 5); RR(g, -22, -30, 18, 8, 4); RR(g, 12, -66, 10, 36, 5); RR(g, 6, -36, 16, 8, 4); for (let x2 = -3; x2 < 5; x2 += 3) L('rgba(0,0,0,.13)', 1, [x2, -76, x2, -2]); });
const olive = (x, y, s = 1) => put(x, y, s, () => { L('#7a6a58', 6, [0, 0, -4, -20, 2, -34]); E('#8a9a6a', -10, -42, 22, 13); E('#9aaa7a', 12, -46, 18, 11); E('#7a8a5a', 0, -54, 16, 9); });

// ---------------------------------------------------------------- 人（足もとが 0・高さ 約50。右むき）
export function person(i, t, st = 'casual', walk = 1) {
  const k = i * 7.31 + 3, sk = pk(SKIN, k), hr = pk(HAIR, k + 1), tp = pk(TOPS, k + 2), bt = pk(BOTS, k + 3);
  const ph = t * 7 * walk + i * 1.9, sw = Math.sin(ph) * 6 * walk, bob = Math.abs(Math.cos(ph)) * 1.4 * walk;
  c.save(); c.translate(0, -bob); c.lineCap = 'round';
  if (st === 'guard') {
    L('#1f1f24', 4, [-2, -22, -2 - sw * .4, 0]); L('#1f1f24', 4, [2, -22, 2 + sw * .4, 0]); RR('#c8102e', -6, -41, 12, 21, 2); R('#f2f2f2', -6, -24, 12, 2.5); for (let y = -38; y < -26; y += 4) E('#f2c230', 0, y, 1, 1);
    L('#c8102e', 3, [-5, -38, -6, -24]); L('#3a3a3a', 2, [6, -38, 9, -62]); E(sk, 0, -46, 5.5, 5.5); RR('#141414', -7, -70, 14, 22, 6); c.restore(); return;
  }
  if (st === 'guardKR') {
    Pg(pk(['#c8322a', '#2f5fb0', '#e0a030'], k), [-6, -42, 6, -42, 9, -4, -9, -4]); L('#1f1f24', 3, [-3, -4, -3 - sw * .3, 0]); L('#1f1f24', 3, [3, -4, 3 + sw * .3, 0]); R('#1f1f24', -6, -26, 12, 2.5);
    E(sk, 0, -47, 5.5, 5.5); E('#1f1f24', 0, -52, 10, 2.5); RR('#1f1f24', -5, -60, 10, 8, 3); L('#7a5a3a', 2, [7, -40, 9, -66]); c.restore(); return;
  }
  if (st === 'yukata' || st === 'hanbok') {
    const col = st === 'hanbok' ? pk(['#f28cb0', '#8ac6f2', '#f2d16a', '#b48af2', '#f2a07a'], k + 4) : pk(['#2b4f8a', '#f4f4f0', '#3a6ab0', '#6a3a6a', '#2f6a5a'], k + 4);
    if (st === 'hanbok') { Pg(col, [-4, -30, 4, -30, 14, 0, -14, 0]); RR(pk(['#ffffff', '#f2e6a0', '#9ad0f2', '#d64a6a'], k + 5), -6, -40, 12, 11, 3); L('#d64a6a', 2, [0, -31, 3, -24]); }
    else { Pg(col, [-6, -40, 6, -40, 7, -1, -7, -1]); const dot = col === '#f4f4f0' ? '#3a5a9a' : 'rgba(255,255,255,.7)'; for (let y = -36; y < -4; y += 7) for (const x of [-3, 2]) E(dot, x, y, 1.3, 1.3); R(pk(['#b8322a', '#f2c230', '#e48fb0'], k + 6), -6.5, -26, 13, 4); R('#6b5040', -5 + sw * .3, -1, 4, 2); R('#6b5040', 1 - sw * .3, -1, 4, 2); }
    L(col, 3, [-5, -37, -6 + sw * .3, -26]); L(col, 3, [5, -37, 6 - sw * .3, -26]); E(sk, -6 + sw * .3, -25, 1.8, 1.8); E(sk, 6 - sw * .3, -25, 1.8, 1.8);
  } else {
    L(bt, 4, [-1.5, -22, -1.5 - sw * .7, -1]); L(bt, 4, [1.5, -22, 1.5 + sw * .7, -1]); E('#2a2a2a', -.5 - sw * .7, -1, 3, 1.6); E('#2a2a2a', 2.5 + sw * .7, -1, 3, 1.6);
    RR(tp, -6, -41, 12, 21, 4); L(tp, 3.2, [-5, -38, -5 - sw * .6, -26]); L(tp, 3.2, [5, -38, 5 + sw * .6, -26]); E(sk, -5 - sw * .6, -25, 1.8, 1.8); E(sk, 5 + sw * .6, -25, 1.8, 1.8);
    if (hsh(k + 7) > .7) RR(pk(['#c0392b', '#3a4654', '#d9a441', '#f2f2f2'], k + 8), 3, -33, 7, 10, 2);
    if (st === 'tourist' && hsh(k + 9) > .45) R('#222', 4, -37, 6, 4);
  }
  E(sk, 0, -47, 6, 6.2); E(hr, 0, -49, 6.4, 4.6, Math.PI, TAU); if (hsh(k + 10) > .6) R(hr, -6.4, -49, 3.4, 9); E('#2a2a2a', 3.4, -47, .9, .9);
  if (st === 'yukata' && hsh(k + 13) > .4) E(hr, -1, -55, 4, 3);
  if (st === 'tourist' && hsh(k + 11) > .5) { const hc = pk(['#f2e6c8', '#ffffff', '#e5484d', '#2f7fd6'], k + 12); E(hc, 0, -52, 9.5, 2.4); E(hc, 0, -52, 6, 4.5, Math.PI, TAU); }
  c.restore();
}
// すわっている 人（足湯など）
function sitter(i) { const k = i * 7.31 + 3; RR(pk(TOPS, k + 2), -5, -26, 10, 16, 3); E(pk(SKIN, k), 0, -31, 5, 5); E(pk(HAIR, k + 1), 0, -33, 5.2, 3.5, Math.PI, TAU); L(pk(BOTS, k + 3), 3.5, [0, -10, 7, -10, 7, 4]); }

// ---------------------------------------------------------------- のりもの（右むき・地面が 0）
const GW = '#c4dcea';
export function car(col, kind = 'sedan') {
  if (kind === 'kei') { RR(col, -30, -24, 60, 17, 4); RR(col, -26, -42, 44, 20, 6); R(GW, -22, -38, 17, 11); R(GW, -2, -38, 17, 11); }
  else if (kind === 'van') { RR(col, -40, -40, 80, 33, 6); R(GW, 22, -36, 14, 12); for (let k = -34; k < 18; k += 18) R(GW, k, -36, 14, 11); }
  else if (kind === 'cab') { RR(col, -38, -26, 76, 19, 7); RR(col, -26, -46, 56, 24, 10); R(GW, -22, -42, 21, 13); R(GW, 3, -42, 21, 13); RR('#f2c230', -4, -51, 10, 5, 2); }
  else if (kind === 'mini') { RR(col, -30, -24, 60, 17, 8); E(col, 0, -24, 22, 16, Math.PI, TAU); Pg(GW, [-16, -25, -10, -35, -1, -36, -1, -25]); Pg(GW, [2, -25, 2, -36, 10, -35, 16, -25]); }
  else if (kind === 'conv') { RR(col, -42, -24, 84, 16, 6); Pg(GW, [10, -24, 16, -34, 19, -34, 15, -24]); E(pk(HAIR, col.length), -6, -32, 5, 5); E('#f2d0b0', -6, -30, 4, 4); }
  else { RR(col, -40, -25, 80, 18, 6); Pg(col, [-26, -24, -15, -39, 15, -39, 28, -24]); Pg(GW, [-21, -25, -13, -36, -1, -36, -1, -25]); Pg(GW, [2, -25, 2, -36, 14, -36, 23, -25]); }
  R('rgba(0,0,0,.22)', -38, -12, 76, 3); E('#ffe9a8', 37, -18, 2.5, 2.2); E('#e5484d', -38, -18, 2, 2.4);
  const wx = kind === 'mini' || kind === 'kei' ? 18 : 25; for (const x of [-wx, wx]) { E('#1c1c1c', x, -7, 7, 7); E('#a0a6ac', x, -7, 3, 3); }
}
export function taxi() { car('#f6c21c'); R('#1c1c1c', -38, -20, 76, 2); RR('#f2f2f2', -8, -45, 16, 6, 2); TF('TAXI', 0, -42, 4.5, '#1c1c1c', FA, 900); }
export function bus(col, col2 = '#ffffff', txt = '') { RR(col, -66, -52, 132, 44, 7); R(col2, -66, -24, 132, 6); for (let k = 0; k < 6; k++) RR('#2a3440', -58 + k * 19, -46, 15, 16, 2); RR('#2a3440', 50, -46, 12, 34, 2); if (txt) TF(txt, -10, -14, 7, '#fff'); for (const x of [-40, 40]) { E('#1c1c1c', x, -8, 8, 8); E('#9aa0a6', x, -8, 3.5, 3.5); } }
export function camper(i) { const col = pk(['#f2efe6', '#e8e2d0', '#f2f2f2'], i); RR(col, -50, -50, 76, 42, 6); R(pk(['#c0392b', '#2f7fd6', '#d9a441'], i + 1), -50, -26, 76, 4); R(GW, -40, -42, 22, 12); RR(col, 22, -36, 26, 28, 5); R(GW, 30, -32, 14, 10); for (const x of [-30, 30]) { E('#1c1c1c', x, -8, 8, 8); E('#9aa0a6', x, -8, 3, 3); } }
export function bike(i, t, col) {
  const k = i * 7.31 + 3, ph = t * 9 + i; c.strokeStyle = '#2a2a2a'; c.lineWidth = 2; for (const x of [-14, 14]) { c.beginPath(); c.arc(x, -9, 9, 0, TAU); c.stroke(); }
  L(col || pk(['#e5484d', '#2f7fd6', '#2f9d5c', '#f2b544', '#f2f2f2'], k), 2.5, [-14, -9, -2, -9, 6, -24, -6, -24, -2, -9]); L('#333', 2, [14, -9, 10, -28, 14, -30]);
  L(pk(BOTS, k + 3), 4, [-4, -30, -2 + Math.cos(ph) * 5, -14 + Math.sin(ph) * 4]); L(pk(BOTS, k + 3), 4, [-4, -30, -2 - Math.cos(ph) * 5, -14 - Math.sin(ph) * 4]);
  c.save(); c.translate(-4, -30); c.rotate(.25); RR(pk(TOPS, k + 2), -5, -22, 11, 22, 4); c.restore(); L(pk(TOPS, k + 2), 3, [0, -46, 12, -30]);
  E(pk(SKIN, k), 2, -56, 5.5, 5.8); E(pk(HAIR, k + 1), 2, -58, 6, 4.2, Math.PI, TAU);
}
export function rickshaw(i, t, cn) {
  const ph = t * 8 + i; c.strokeStyle = '#2a2a2a'; c.lineWidth = 2.5; c.beginPath(); c.arc(-12, -20, 20, 0, TAU); c.stroke(); for (let a = 0; a < 6; a++) L('#2a2a2a', 1, [-12, -20, -12 + Math.cos(a + ph * .3) * 20, -20 + Math.sin(a + ph * .3) * 20]);
  Pg(cn ? '#b8322a' : '#1c1c1c', [-30, -28, 8, -28, 4, -50, -26, -54]); Pg(cn ? '#e2a92e' : '#b8322a', [-30, -54, -20, -76, 2, -62, -4, -54]);
  E(pk(SKIN, i), -12, -60, 5, 5); E(pk(HAIR, i + 1), -12, -62, 5.2, 3.6, Math.PI, TAU); RR(pk(TOPS, i + 2), -18, -54, 12, 18, 3);
  L('#2a2a2a', 2.5, [4, -32, 40, -30]);
  put(46, 0, 1, () => { L('#1c1c1c', 4, [0, -22, -6 * Math.sin(ph), 0]); L('#1c1c1c', 4, [0, -22, 6 * Math.sin(ph), 0]); RR(cn ? '#3a5a8a' : '#2c3e6b', -6, -42, 12, 22, 4); L('#2c3e6b', 3, [-4, -38, -10, -30]); E('#e2b08a', 0, -47, 5.5, 5.5); Pg('#d9c27a', [-11, -50, 0, -58, 11, -50]); });
}
export function vespa(i, t) {
  const k = i * 7.31 + 3, col = pk(['#6fc3b8', '#e5484d', '#f2e6c8', '#2f7fd6', '#f2f2f2'], k); E(col, -6, -14, 17, 8); R(col, 8, -32, 5, 22); L('#444', 2, [10, -32, 17, -37]);
  for (const x of [-17, 14]) { E('#1c1c1c', x, -6, 6, 6); E('#888', x, -6, 2, 2); }
  L(pk(BOTS, k + 3), 4, [-8, -24, 4, -22, 6, -10]); RR(pk(TOPS, k + 2), -14, -42, 11, 20, 4); L(pk(TOPS, k + 2), 3, [-6, -38, 10, -34]); E(pk(SKIN, k), -8, -48, 5.5, 5.5); E(pk(['#f2f2f2', '#e5484d', '#1c1c1c'], k + 5), -8, -50, 6.5, 5, Math.PI, TAU);
}
export function cableCar(i, t) {
  RR('#b8322a', -54, -50, 108, 40, 3); R('#f2e6c8', -54, -30, 108, 6); for (let k = 0; k < 5; k++) R('#3a4654', -46 + k * 19, -46, 14, 13); Pg('#8a6a48', [-58, -50, -50, -58, 50, -58, 58, -50]); TF('POWELL & MASON', 0, -21, 5, '#f2e6c8', FS, 700);
  for (const x of [-34, 34]) { E('#1c1c1c', x, -7, 6, 6); } for (let k = 0; k < 4; k++) { const x = -44 + k * 26; E(pk(SKIN, i + k), x, -36, 4, 4); E(pk(HAIR, i + k + 1), x, -38, 4.2, 3, Math.PI, TAU); RR(pk(TOPS, i + k + 2), x - 4, -32, 8, 12, 2); }
  L('#333', 1.5, [0, -58, 0, -66]); R('#2a2a2a', -60, -2, 120, 2);
}
export function ferry(col = '#f08a24', col2 = '#ffffff') { Pg(col, [-84, -18, 84, -18, 70, 0, -74, 0]); R(col2, -64, -34, 128, 16); for (let k = -58; k < 60; k += 12) R('#3a4654', k, -30, 8, 7); R(col2, -30, -46, 60, 12); for (let k = -26; k < 28; k += 10) R('#3a4654', k, -43, 7, 6); R(sh(col, -30), 8, -60, 10, 14); E('rgba(255,255,255,.6)', -84, -2, 18, 4); }
export function sailboat(i, t) { const col = pk(['#e5484d', '#2f7fd6', '#f2b544', '#2f9d5c', '#1b2847'], i); c.save(); c.rotate(Math.sin(t * 1.4 + i) * .03); Pg('#ffffff', [-34, -10, 34, -10, 26, 0, -28, 0]); R(col, -30, -9, 60, 2); L('#555', 2, [0, -10, 0, -78]); Pg('#f6f4ee', [2, -76, 2, -14, 36, -14]); Pg(col, [-2, -64, -2, -16, -26, -16]); c.restore(); }
export function bateau() { Pg('#f4f4f0', [-96, -14, 96, -14, 84, 0, -88, 0]); R('#2a4a8a', -96, -14, 192, 3); RR('rgba(160,200,225,.95)', -80, -34, 156, 21, 9); for (let x = -70; x < 72; x += 14) L('rgba(255,255,255,.8)', 1, [x, -33, x, -14]); for (let k = 0; k < 7; k++) { const x = -64 + k * 20; E(pk(SKIN, k), x, -24, 3.5, 3.5); E(pk(HAIR, k + 2), x, -26, 3.6, 2.4, Math.PI, TAU); } L('#888', 1.5, [-90, -14, -92, -34]); R('#2b4fb8', -100, -34, 4, 6); R('#ffffff', -96, -34, 4, 6); R('#e5484d', -92, -34, 4, 6); }
export function vaporetto() { Pg('#ffffff', [-64, -16, 64, -16, 56, 0, -58, 0]); R('#f2c230', -64, -16, 128, 3); RR('#e8e8e8', -48, -38, 76, 22, 3); for (let x = -42; x < 24; x += 12) R('#3a4654', x, -34, 9, 9); R('#2a2a2a', -50, -40, 80, 3); R('#3a4654', 34, -30, 14, 14); TF('ACTV', -10, -12, 5, '#2a2a2a', FA, 900); }
export function riverBoat(i) { Pg('#1b2847', [-74, -14, 74, -14, 66, 0, -68, 0]); R('#f2f2f2', -56, -32, 104, 18); for (let x = -50; x < 44; x += 11) R('#3a4654', x, -28, 8, 8); R('#c8102e', -56, -34, 104, 3); }
export function cruiseCN(i, t) {
  Pg('#7a2a1a', [-90, -16, 90, -16, 80, 0, -84, 0]); R('#f2e6c8', -70, -32, 140, 16); for (let x = -64; x < 66; x += 10) R('rgba(255,220,120,.95)', x, -28, 6, 7);
  R('#c8322a', -50, -46, 100, 14); for (let x = -46; x < 48; x += 9) R('rgba(255,236,170,.95)', x, -43, 5, 6); Pg('#e2a92e', [-60, -46, -50, -54, 50, -54, 60, -46]);
  L('#f2c230', 1, [-90, -16, -50, -54, 50, -54, 90, -16]); for (let k = 0; k < 9; k++) { const x = -86 + k * 22; E(pk(['#ff4a3a', '#ffd24a', '#4ad2ff'], k + Math.floor(t * 2)), x, -16 - (1 - Math.abs(x) / 90) * 32, 2.2, 2.2); }
}

// ---------------------------------------------------------------- 街なみ（ROW）：はば 120 の わくに 1けん。足もとが 0
const SHOPJP = ['ラーメン', 'くすり', 'パン', '本', 'カフェ', 'うどん', '花', 'とけい', 'メガネ', 'やきとり', 'すし', 'クリーニング', '美容室', '不動産', 'お好み焼き', '和菓子'];
const VERTJP = ['ホテル', '歯科', '学習塾', 'ビル', 'カラオケ', '整骨院', '英会話', '居酒屋', '眼科', 'ジム'];
const OKAIDO = ['くすり', '本屋', '洋服', 'くつ', 'メガネ', 'カフェ', 'たい焼き', 'みかん', 'ケーキ', '雑貨', 'スポーツ', '時計', 'かばん', '着物', '和菓子', 'ゲーム', 'CD', '化粧品'];
const HAIKARA = ['みやげ', 'タオル', '坊っちゃん団子', '砥部焼', 'みかん', 'じゃこ天', 'せんべい', '地ビール', '手ぬぐい', 'ゆず', '温泉たまご', '甘味処', 'タルト', 'みかんジュース'];
const ROPEJP = ['鯛めし', 'みかんジュース', 'うどん', 'カフェ', 'じゃこ天', '郷土料理', '坊っちゃん団子', '雑貨', 'ギャラリー', '宿', '焼豚玉子飯', 'タルト'];
const NYS = ['DELI', 'PIZZA', 'BAGELS', 'COFFEE', 'DINER', 'BOOKS', 'NYC SHOP', 'BAKERY', 'DRUGS', 'BURGERS'];
const PARIS = ['CAFÉ', 'BOULANGERIE', 'PÂTISSERIE', 'FROMAGERIE', 'LIBRAIRIE', 'BISTRO', 'FLEURS', 'CRÊPERIE', 'BRASSERIE'];
const ROMA = ['GELATO', 'PIZZERIA', 'TRATTORIA', 'CAFFÈ', 'FARMACIA', 'PANETTERIA', 'OSTERIA', 'VINO', 'PASTA'];
const KR = ['카페', '치킨', '편의점', '화장품', '떡볶이', '서울', '김밥', '노래방', '안경', '빵집', 'CAFE', 'K-POP', '한식'];
const LAS = ['DINER', 'SURF SHOP', 'TACOS', 'DONUTS', 'MOTEL', 'ICE CREAM', 'BURGERS', 'SMOOTHIE', 'VINTAGE'];
const glass = (x, y, w, h, warm = 'rgba(255,244,214,.75)') => { R('#2a3240', x, y, w, h); R(warm, x + 3, y + 3, w - 6, h - 3); R('rgba(255,255,255,.22)', x + 6, y + 3, 5, h - 3); };
const awning = (x0, x1, y, col, stripe) => { const n = Math.max(3, Math.round((x1 - x0) / 16)), w = (x1 - x0) / n; for (let k = 0; k < n; k++) Pg(stripe && k % 2 ? stripe : col, [x0 + k * w, y, x0 + (k + 1) * w, y, x0 + (k + 1) * w + 3, y + 10, x0 + k * w + 3, y + 10]); };
export const ROW = {
  // 松山の 街（電車通り）
  machiJP: (i) => {
    const k = hsh(i * 1.7), w = 120;
    if (k < .22) {
      const h = 72 + hsh(i * 3) * 14, col = pk(['#efe6d6', '#e3dccf', '#f2ece0', '#d9d2c4'], i); R(col, 4, -h, w - 8, h); R(sh(col, -22), 4, -h, w - 8, 4);
      wins(14, -h + 10, w - 14, -46, 18, 14, 26, 20, '#8ea6ba', '#fff');
      R(pk(['#2c3e6b', '#b8322a', '#2f6a4a', '#5a4a3a', '#d9a441', '#2f7fd6'], i + 1), 8, -44, w - 16, 13); TF(pk(SHOPJP, i + 2), w / 2, -37.5, 9, '#fff', FR, 800, w - 24);
      glass(12, -30, w - 24, 30); awning(8, w - 8, -30, pk(['#e5484d', '#2f7fd6', '#2f9d5c', '#f08a24'], i + 3), '#fff');
    } else if (k < .42) {
      const h = 116 + hsh(i * 3) * 50, col = pk(['#d6d9de', '#c9cdd3', '#e2ddd2', '#bfc6cf'], i); R(col, 8, -h, w - 30, h); R(sh(col, -20), 8, -h, w - 30, 5);
      wins(16, -h + 12, w - 28, -34, 12, 9, 17, 15, 'rgba(70,100,130,.75)'); glass(26, -30, 46, 30, 'rgba(220,236,248,.7)');
      VS(pk(VERTJP, i + 4), w - 12, -h + 14, 13, '#fff', pk(['#b8322a', '#2c3e6b', '#2f6a4a', '#d9a441'], i + 5));
    } else if (k < .58) {
      const h = 130 + hsh(i * 3) * 40; R('#ece6da', 6, -h, w - 12, h); R('#d6cfc2', 6, -h, w - 12, 5);
      for (let y = -h + 16; y < -30; y += 18) { R('#7f96aa', 14, y - 2, 30, 11); R('#7f96aa', 62, y - 2, 30, 11); R('#d6cfc2', 6, y + 9, w - 12, 5); if (hsh(i * 9 + y) > .6) R(pk(['#ffffff', '#f2c0c8', '#bfe0f2', '#f2e6a0'], i + y), 20 + (y & 1) * 44, y + 2, 14, 7); }
      R('#a8a296', 6, -26, w - 12, 26); glass(46, -24, 28, 24, 'rgba(220,236,248,.7)'); TF('マンション', 30, -14, 6, '#5a5248');
    } else if (k < .76) {
      const col = pk(['#e8dcc4', '#d9cdb4', '#efe6d2'], i), rf = pk(['#4a5466', '#5a5a62', '#3f4a5a'], i + 1);
      R(col, 14, -58, 92, 58); Pg(rf, [4, -56, 24, -76, 96, -76, 116, -56]); L(sh(rf, 30), 2, [4, -56, 116, -56]);
      R(col, 24, -98, 70, 22); Pg(rf, [16, -96, 30, -112, 88, -112, 102, -96]);
      R('#6b4a2e', 30, -42, 26, 42); for (let x = 32; x < 56; x += 5) L('#4a3420', 1, [x, -40, x, -2]);
      R('#8ea6ba', 66, -48, 30, 20); L('#fff', 1.5, [81, -48, 81, -28]); R('#8ea6ba', 36, -92, 22, 12); R('#8ea6ba', 62, -92, 22, 12);
      R('#b8b0a2', 0, -18, 14, 18); R('#b8b0a2', 106, -18, 14, 18); if (hsh(i * 5) > .5) tree(112, -18, .55, '#4f8a3c');
    } else if (k < .88) {
      R('#f6f6f2', 2, -54, w - 4, 54); const c1 = pk(['#2f9d5c', '#2f7fd6', '#e5484d'], i); R(c1, 2, -54, w - 4, 7); R(pk(['#f2b544', '#ffffff', '#f08a24'], i + 1), 2, -47, w - 4, 4);
      glass(8, -38, w - 16, 38, 'rgba(255,252,235,.85)'); for (let x = 16; x < w - 12; x += 14) R('rgba(120,140,160,.4)', x, -30, 8, 24); RR(c1, w / 2 - 22, -66, 44, 12, 3); TF('コンビニ', w / 2, -60, 8, '#fff');
    } else {
      R('#8f8f8a', 0, -8, w, 8); L('#fff', 1.5, [40, -8, 40, 0]); L('#fff', 1.5, [80, -8, 80, 0]);
      RR('#2f7fd6', 4, -66, 22, 22, 3); TF('P', 15, -55, 15, '#fff', FA, 900); L('#8a9098', 2, [15, -44, 15, 0]);
      put(60, 0, .62, () => car(pk(['#f2f2f2', '#2a2a2a', '#c0392b', '#9aa0a6'], i))); put(102, 0, .62, () => car(pk(['#f2f2f2', '#2f6fd0', '#e8e2d0'], i + 1), 'kei'));
    }
  },
  // 大街道（アーケードの 中の お店）
  arcadeJP: (i) => {
    const w = 120, col = pk(['#f2ede4', '#e6e1d8', '#ddd6cc', '#efe9dd', '#d4d9de'], i), h = 152;
    R(col, 0, -h, w, h); for (let x = 0; x < w; x += 60) R(sh(col, -16), x, -h, 2, h);
    wins(10, -h + 10, w - 10, -70, 22, 16, 32, 26, '#9fb2c2', '#fff');
    R(pk(['#c0392b', '#2c3e6b', '#2f6a4a', '#f08a24', '#8a2a6a', '#1b2847', '#d9a441', '#2f9d5c'], i + 1), 4, -66, w - 8, 20); TF(pk(OKAIDO, i + 2), w / 2, -56, 12, '#fff', FR, 900, w - 18);
    glass(6, -46, w - 12, 46, 'rgba(255,246,222,.92)');
    const kind = Math.floor(hsh(i * 5) * 4);
    if (kind === 0) for (let x = 16; x < w - 18; x += 11) { L('#888', 1, [x + 5, -38, x + 5, -35]); RR(pk(TOPS, i + x), x, -35, 10, 18, 2); }
    else if (kind === 1) for (let r = 0; r < 3; r++) for (let x = 14; x < w - 14; x += 9) E(pk(['#f39a1e', '#f2c230', '#e5484d', '#7ab04a'], i + x + r), x + 4, -8 - r * 8, 4, 4);
    else if (kind === 2) for (let r = 0; r < 3; r++) { R('#8a7a6a', 14, -38 + r * 12, w - 28, 2); for (let x = 16; x < w - 16; x += 5) R(pk(['#5a6a8a', '#8a5a4a', '#4a7a5a', '#d9a441', '#e5484d'], x + r + i), x, -46 + r * 12, 4, 8); }
    else for (let x = 18; x < w - 18; x += 24) { RR('#ffffff', x, -14, 18, 14, 3); E(pk(['#e48fb0', '#f2c230', '#8a5a3a', '#f2f2f2'], i + x), x + 9, -16, 6, 4); }
    if (hsh(i * 7) > .55) { RR(pk(['#e5484d', '#2f7fd6', '#2f9d5c'], i + 3), w - 22, -40, 12, 32, 2); TF('SALE', w - 16, -24, 4.5, '#fff', FA, 900); }
  },
  // 道後ハイカラ通り（昔ながらの おみやげ屋さん）
  haikara: (i) => {
    const w = 120, col = pk(['#e9dcc0', '#e2d2b4', '#efe3c9'], i), wood = '#6b4a2e';
    R(col, 0, -150, w, 150); R(wood, 0, -112, w, 6); for (let x = 6; x < w; x += 12) R(sh(wood, 22), x, -106, 6, 24);
    Pg('#4a5466', [-4, -70, 4, -82, w - 4, -82, w + 4, -70]); L('#6a7486', 1, [4, -76, w - 4, -76]);
    const sc = pk(['#2c3e6b', '#7a2a1a', '#2f4a3a', '#3a2a1a'], i + 1); RR(sc, 14, -142, 92, 22, 2); TF(pk(HAIKARA, i + 2), 60, -131, 11, '#f2e6c8', FR, 900, 86);
    const nc = pk(['#2c3e6b', '#b8322a', '#f2f0ea', '#2f6a4a', '#8a5fa6'], i + 3); R('#2a2018', 6, -68, w - 12, 68); R('rgba(255,236,190,.88)', 10, -64, w - 20, 64);
    for (let k = 0; k < 4; k++) R(nc, 14 + k * 23.5, -68, 22, 24); TF(pk(['ゆ', 'みやげ', 'お茶', '菓子', 'みかん'], i + 4), 60, -56, 10, nc === '#f2f0ea' ? '#2c3e6b' : '#fff', FR, 900);
    R('#8a6a48', 14, -16, w - 28, 4); for (let x = 18; x < w - 18; x += 10) E(pk(['#f39a1e', '#e5484d', '#ffffff', '#7ab04a', '#f2c230', '#e48fb0'], i + x), x + 4, -21, 4.5, 4);
    for (const x of [8, w - 8]) { RR('#e04a3a', x - 5, -66, 10, 14, 5); R('#2a2a2a', x - 5, -67, 10, 2); R('#2a2a2a', x - 5, -53, 10, 2); }
  },
  // ロープウェー街（白い かべと 木の 2かいだて。電柱なし）
  ropewayJP: (i) => {
    const w = 120, h = 100;
    R('#f4f0e6', 4, -h, w - 8, h); R('#6b4a2e', 4, -h, w - 8, 6); R('#6b4a2e', 4, -54, w - 8, 5); for (const x of [4, w / 2 - 3, w - 10]) R('#6b4a2e', x, -h, 6, h);
    wins(16, -h + 16, w - 14, -60, 20, 18, 30, 30, '#a8bccb', '#6b4a2e'); Pg('#5a5e66', [0, -h, 8, -h - 10, w - 8, -h - 10, w, -h]);
    const sc = pk(['#6b4a2e', '#2c3e6b', '#3a2a1a', '#7a2a1a'], i); RR('#f6f0e0', 18, -50, 84, 15, 2); c.strokeStyle = sc; c.lineWidth = 1.5; c.strokeRect(18, -50, 84, 15); TF(pk(ROPEJP, i + 1), 60, -42.5, 9.5, sc, FR, 900, 78);
    glass(12, -34, w - 24, 34, 'rgba(255,240,205,.88)'); for (let x = 20; x < w - 20; x += 16) R('rgba(140,110,80,.3)', x, -28, 10, 24);
    if (hsh(i * 3) > .5) { L('#6b5040', 1.5, [8, -2, 8, -44]); RR(pk(['#f39a1e', '#2f6a4a', '#b8322a'], i + 2), 9, -44, 9, 30, 1); }
  },
  // 道後の 旅館
  dogoInn: (i) => {
    const w = 120, h = 120 + hsh(i) * 50, col = pk(['#ece4d2', '#e0d6c0', '#f2ead8'], i);
    R(col, 6, -h, w - 12, h); for (let y = -h + 14; y < -46; y += 22) { R('#a8bccb', 14, y, w - 28, 12); for (let x = 14; x < w - 14; x += 9) L('#6b4a2e', 1, [x, y, x, y + 12]); R('#6b4a2e', 10, y + 12, w - 20, 3); }
    Pg('#4a5466', [0, -h, 12, -h - 14, w - 12, -h - 14, w, -h]); VS(pk(['旅館', 'ホテル', '温泉宿', '湯宿'], i + 1), w - 18, -h + 10, 13, '#fff', '#6b2a1a');
    R('#2a2018', 26, -40, 68, 40); R('rgba(255,236,190,.85)', 29, -22, 62, 22); for (let k = 0; k < 3; k++) R(pk(['#2c3e6b', '#6b2a1a'], i), 28 + k * 21.5, -40, 21, 17);
    for (const x of [18, 102]) { RR('#f4ede0', x - 6, -44, 12, 18, 6); E('rgba(255,220,140,.5)', x, -35, 6, 6); }
  },
  // ニューヨーク
  nyc: (i) => {
    const w = 120, k = hsh(i * 1.3);
    if (k < .4) {
      const h = 120 + hsh(i * 2) * 20, col = pk(['#8a5a44', '#7a4a38', '#9a6a50', '#6a4a3a'], i); R(col, 4, -h, w - 8, h); R(sh(col, 25), 0, -h - 6, w, 8);
      for (let y = -h + 14; y < -46; y += 26) for (const x of [14, 50, 86]) { R('#e8e2d6', x - 2, y - 2, 22, 20); R('#3a4654', x, y, 18, 16); }
      c.strokeStyle = '#1c1c1c'; c.lineWidth = 1.5; for (let y = -h + 32; y < -46; y += 26) { c.strokeRect(44, y, 34, 2); L('#1c1c1c', 1, [46, y, 76, y - 24]); }
      Pg(sh(col, -12), [70, 0, 70, -26, 92, -26, 108, 0]); R('#3a2a20', 74, -52, 16, 26); glass(10, -30, 48, 22, 'rgba(255,240,200,.6)');
    } else if (k < .7) {
      const h = 100 + hsh(i * 2) * 50; R(pk(['#a04a3a', '#8a3a2e', '#b45a44'], i), 4, -h, w - 8, h); for (let y = -h + 6; y < -50; y += 7) L('rgba(0,0,0,.08)', 1, [4, y, w - 4, y]);
      wins(14, -h + 12, w - 14, -56, 16, 18, 24, 28, '#2f3d4c', '#e8e2d6');
      R(pk(['#1b2847', '#c0392b', '#2f6a4a', '#1c1c1c'], i + 1), 4, -50, w - 8, 15); TF(pk(NYS, i + 2), w / 2, -42.5, 10, pk(['#f2c230', '#ffffff'], i + 3), FA, 900, w - 16);
      glass(10, -35, w - 20, 35, 'rgba(255,240,200,.7)'); awning(6, w - 6, -35, pk(['#c0392b', '#2f6a4a', '#1b2847'], i + 4));
    } else if (k < .88) {
      const h = 175 + hsh(i * 2) * 40, col = pk(['#cfc6b4', '#bdb5a5', '#d8d0c0'], i); R(col, 8, -h, w - 16, h); R(col, 22, -h - 20, w - 44, 20); R(col, 36, -h - 34, w - 72, 14);
      for (let x = 16; x < w - 16; x += 10) L('rgba(60,80,100,.55)', 4, [x + 2, -h + 6, x + 2, -34]); glass(28, -32, 64, 32, 'rgba(255,240,200,.6)');
    } else {
      const h = 196; R('#2a2a30', 6, -h, w - 12, h);
      for (let r = 0; r < 4; r++) { const y = -h + 6 + r * 44, cc = pk(['#e5484d', '#2f7fd6', '#f2c230', '#2f9d5c', '#e48fb0', '#8a5fd0'], i + r); R(cc, 12, y, w - 24, 38); TF(pk(['NEW YORK', 'SALE', 'I♥NY', 'SHOW', 'NEWS', 'PIZZA', 'MUSIC', 'SODA'], i + r * 3), w / 2, y + 19, 13, '#fff', FA, 900, w - 30); R('rgba(255,255,255,.18)', 12, y, w - 24, 6); }
      glass(12, -18, w - 24, 18);
    }
  },
  // サンフランシスコの「ペインテッド・レディース」
  sf: (i) => {
    const h = 120;
    for (const [x0, ww, j] of [[2, 56, 0], [62, 56, 1]]) {
      const cc = pk(['#e8b0c0', '#a8d0e0', '#f2d890', '#b8e0b0', '#d0b8e8', '#f2c0a0'], i * 2 + j);
      R(cc, x0, -h, ww, h); Pg(cc, [x0 - 2, -h, x0 + ww / 2, -h - 28, x0 + ww + 2, -h]); L('#fff', 2, [x0 - 2, -h, x0 + ww / 2, -h - 28, x0 + ww + 2, -h]); E('#fff', x0 + ww / 2, -h - 10, 5, 5);
      Pg(sh(cc, -14), [x0 + 4, -h + 22, x0 + 30, -h + 22, x0 + 34, -h + 28, x0 + 34, -h + 62, x0 + 2, -h + 62, x0 + 2, -h + 28]); for (const xx of [x0 + 6, x0 + 20]) R('#3a4654', xx, -h + 32, 10, 24);
      R('#3a4654', x0 + 6, -h + 76, 22, 22); R('#5a3a2a', x0 + 38, -h + 70, 12, 50); R('#fff', x0 + 36, -h + 66, 16, 3); R('#fff', x0, -h + 64, ww, 3); R('#fff', x0, -h + 100, ww, 3);
      Pg(sh(cc, -34), [x0 + 34, 0, x0 + 34, -16, x0 + 52, -16, x0 + 56, 0]);
    }
  },
  // ロサンゼルスの 低い お店と ヤシ
  la: (i, t) => {
    const w = 120, col = pk(['#f2e0c4', '#f6d2c0', '#d6ecf0', '#f2f0e6', '#e8d6f0'], i), h = 52 + hsh(i * 2) * 30;
    R(col, 4, -h, w - 8, h); R(sh(col, -30), 4, -h, w - 8, 4);
    RR(pk(['#e5484d', '#2fb5c8', '#f2b544', '#e48fb0', '#2f9d5c'], i + 1), 14, -h - 22, 92, 22, 11); TF(pk(LAS, i + 2), 60, -h - 11, 11, '#fff', FA, 900, 84); L('#888', 2, [40, -h, 40, -h - 2]); L('#888', 2, [80, -h, 80, -h - 2]);
    glass(12, -34, w - 24, 34, 'rgba(220,240,250,.75)');
    if (hsh(i * 7) > .35) palm(hsh(i * 9) > .5 ? 4 : w - 4, 0, 1.35, t + i);
  },
  // パリの オスマン建築
  paris: (i) => {
    const w = 120, h = 150, st = '#e8dcc2', zn = '#7d8894';
    R(st, 2, -h, w - 4, h); R(sh(st, -14), 2, -h, w - 4, 4); for (let y = -44; y > -h; y -= 26) R(sh(st, -8), 2, y, w - 4, 2);
    Pg(zn, [2, -h, 10, -h - 26, w - 10, -h - 26, w - 2, -h]);
    for (const x of [26, 60, 94]) { R(st, x - 7, -h - 22, 14, 14); Pg(zn, [x - 9, -h - 22, x, -h - 30, x + 9, -h - 22]); R('#4a5a6a', x - 4, -h - 18, 8, 10); }
    R('#b07a5a', 14, -h - 38, 8, 14); R('#b07a5a', w - 22, -h - 38, 8, 14);
    for (let r = 0; r < 4; r++) { const y = -h + 12 + r * 26; for (const x of [16, 50, 84]) { R('#5f7486', x, y, 18, 20); R('#f2ece0', x - 2, y - 3, 22, 3); } if (r === 0 || r === 2) { R('#2a2a2a', 6, y + 14, w - 12, 1.5); R('#2a2a2a', 6, y + 20, w - 12, 2); for (let x = 8; x < w - 8; x += 4) L('#2a2a2a', 1, [x, y + 14, x, y + 20]); } }
    R(pk(['#8a1a2a', '#1b3a5a', '#2f5a3a', '#1c1c1c', '#c48a2a'], i), 6, -46, w - 12, 13); TF(pk(PARIS, i + 1), w / 2, -39.5, 9, '#f2e6c8', FS, 700, w - 20);
    glass(10, -33, w - 20, 33, 'rgba(255,240,205,.7)'); awning(6, w - 6, -33, pk(['#c0392b', '#2f5a3a', '#1b3a5a'], i + 2), '#fff');
  },
  // ロンドンの テラスハウスと パブ
  london: (i) => {
    const w = 120, brick = hsh(i * 1.9) < .5, col = brick ? pk(['#8a4a3a', '#9a5a42', '#7a4434'], i) : '#efe9dc', h = 132;
    R(col, 4, -h, w - 8, h); if (brick) for (let y = -h + 6; y < 0; y += 6) L('rgba(0,0,0,.07)', 1, [4, y, w - 4, y]);
    R(brick ? sh(col, 30) : '#e2dccc', 0, -h - 6, w, 7); for (const x of [20, 96]) { R('#7a4a38', x - 6, -h - 22, 12, 16); R('#b07a5a', x - 4, -h - 27, 3, 5); R('#b07a5a', x + 1, -h - 27, 3, 5); }
    for (let r = 0; r < 3; r++) for (const x of [16, 50, 84]) { const y = -h + 14 + r * 30; R('#f2f0ea', x - 2, y - 2, 22, 26); R('#2f3d4c', x, y, 18, 22); L('#f2f0ea', 1.5, [x, y + 11, x + 18, y + 11]); }
    if (hsh(i * 5) > .5) {
      const pc = pk(['#1f3a2a', '#1c1c1c', '#3a1a1a', '#1b2847'], i); R(pc, 6, -42, w - 12, 42); RR(pc, 10, -52, w - 20, 11, 2); TF(pk(['PUB', 'THE CROWN', 'TEA ROOM', 'FISH & CHIPS', 'BOOKS', 'THE LION'], i + 1), w / 2, -46.5, 8, '#e8c46a', FS, 700, w - 26);
      R('rgba(255,225,160,.75)', 14, -36, 40, 28); R('rgba(255,225,160,.75)', 66, -36, 40, 28); for (const x of [10, w - 10]) { E('#c84a6a', x, -52, 6, 4); E('#5a9a4a', x, -49, 7, 3); }
    } else { R('#1c1c1c', 50, -40, 20, 40); E('#1c1c1c', 60, -40, 10, 8, Math.PI, TAU); E('#d9a441', 66, -20, 1.5, 1.5); R('#1c1c1c', 4, -14, w - 8, 2); for (let x = 6; x < w - 4; x += 5) L('#1c1c1c', 1.2, [x, -14, x, 0]); }
  },
  // ローマ
  rome: (i) => {
    const w = 120, h = 120 + hsh(i * 2) * 30, col = pk(['#e0a060', '#d98a5a', '#e8c080', '#c9744a', '#f0d0a0'], i);
    R(col, 2, -h, w - 4, h); R(sh(col, -25), 0, -h - 4, w, 6); Pg('#b8603a', [0, -h - 4, 10, -h - 12, w - 10, -h - 12, w, -h - 4]);
    for (let r = 0; r < 3; r++) for (const x of [16, 52, 88]) { const y = -h + 14 + r * 28; if (y > -60) continue; R('#3a3028', x, y, 16, 20); R('#4a7a5a', x - 7, y, 6, 20); R('#4a7a5a', x + 17, y, 6, 20); if (hsh(i + r * 3 + x) > .5) { R('#7a5a3a', x - 2, y + 20, 20, 3); for (let f = 0; f < 4; f++) E(pk(['#e5484d', '#f2b544', '#e48fb0'], f + x + i), x + 1 + f * 5, y + 19, 2.5, 2.5); } }
    RR(pk(['#2f5a3a', '#8a1a2a', '#1b3a5a', '#3a2a1a'], i + 1), 14, -52, w - 28, 13, 2); TF(pk(ROMA, i + 2), w / 2, -45.5, 8.5, '#f2e6c8', FS, 700, w - 34);
    glass(8, -37, w - 16, 37, 'rgba(255,236,190,.7)'); awning(6, w - 6, -37, pk(['#2f5a3a', '#c0392b', '#e8e2d0'], i + 3));
  },
  // フィレンツェの 石の 館
  florence: (i) => {
    const w = 120, h = 140, col = pk(['#d9c9a8', '#cbb894', '#e0d2b4'], i);
    R(col, 2, -h, w - 4, h); Pg('#b8603a', [-4, -h, 6, -h - 14, w - 6, -h - 14, w + 4, -h]); R('#8a5a3a', -4, -h, w + 8, 4);
    for (let y = -50; y < 0; y += 10) for (let x = 2 + (Math.abs(y / 10) % 2) * 10; x < w - 2; x += 20) R(sh(col, -16), x, y, 19, 9);
    for (let r = 0; r < 2; r++) for (const x of [18, 52, 86]) { const y = -h + 18 + r * 40; arch('#3a3028', x + 8, y + 28, 16, 28); R(sh(col, 15), x - 2, y + 28, 20, 3); }
    arch('#2a2420', 60, 0, 30, 40); R('rgba(255,236,190,.65)', 48, -24, 24, 24); TF(pk(['GELATO', 'PELLE', 'VINO', 'CAFFÈ', 'LIBRI', 'ARTE', 'ORO'], i + 1), 60, -47, 7.5, '#3a2a1a', FS, 700);
  },
  // ベネチアの 運河ぞいの 家（足もとは 水）
  venice: (i) => {
    const w = 120, h = 110 + hsh(i * 2) * 40, col = pk(['#d9825a', '#e8c06a', '#c96a6a', '#e6d2b0', '#d9a0a0', '#e0b070'], i);
    R(col, 2, -h, w - 4, h); R('#8a5a48', 0, -h - 4, w, 5); for (const x of [20, 100]) { R('#9a5a44', x - 4, -h - 20, 8, 16); Pg('#9a5a44', [x - 9, -h - 20, x, -h - 28, x + 9, -h - 20]); }
    for (let r = 0; r < 3; r++) for (const x of [18, 52, 86]) { const y = -h + 16 + r * 30; if (y > -40) continue; arch('#4a3a30', x + 8, y + 22, 14, 22); R('#3f6a4a', x - 2, y + 2, 3, 20); R('#3f6a4a', x + 15, y + 2, 3, 20); }
    if (hsh(i * 3) > .6) { R('#e8e2d6', 40, -h + 48, 40, 3); for (let k = 0; k < 4; k++) R('#2a2a2a', 42 + k * 9, -h + 51, 2, 12); }
    if (hsh(i * 5) > .5) { L('#888', .8, [0, -h + 44, w, -h + 46]); for (let k = 0; k < 5; k++) R(pk(TOPS, i + k), 10 + k * 22, -h + 45, 10, 12); }
    R('#3a3028', 0, -14, w, 14); R('rgba(40,90,90,.4)', 0, -6, w, 6); arch('#1f2a2a', 60, -4, 26, 30); for (const x of [30, 96]) { L(pk(['#2b4fb8', '#c0392b'], i + x), 3, [x, 6, x, -40]); E('#f2f2f2', x, -40, 3, 3); }
  },
  // 北京の 胡同（フートン）
  hutong: (i) => {
    const w = 120; R('#9a9a98', 0, -56, w, 56); for (let y = -52; y < 0; y += 6) L('rgba(0,0,0,.08)', 1, [0, y, w, y]);
    Pg('#5a5e64', [-6, -56, 6, -68, w - 6, -68, w + 6, -56]); for (let x = 4; x < w; x += 6) L('#4a4e54', 1.5, [x, -67, x - 3, -57]); Pg('#5a5e64', [-8, -58, -16, -68, -2, -62]); Pg('#5a5e64', [w + 8, -58, w + 16, -68, w + 2, -62]);
    if (hsh(i * 3) > .4) {
      R('#b8322a', 44, -46, 32, 46); L('#7a1a14', 1.5, [60, -46, 60, 0]); for (let r = 0; r < 3; r++) for (const x of [50, 70]) E('#e2a92e', x, -38 + r * 10, 1.5, 1.5); Pg('#4a4e54', [36, -48, 60, -58, 84, -48]); R('#e2a92e', 46, -50, 28, 3);
      for (const x of [34, 86]) { E('#e0302a', x, -40, 6, 7); R('#f2c230', x - 3, -48, 6, 2); R('#f2c230', x - 3, -33, 6, 2); }
    } else { glass(20, -42, 80, 32, 'rgba(255,230,180,.75)'); RR('#b8322a', 28, -54, 64, 12, 2); TF(pk(['茶館', '餃子', '北京', '飯店', '麺', '包子', '烤鴨'], i), 60, -48, 8.5, '#f2c230', FR, 900); }
    if (hsh(i * 7) > .6) tree(hsh(i) > .5 ? 10 : 110, -40, .7, '#5f8a4a');
  },
  // ソウル（明洞の お店）
  seoul: (i) => {
    const w = 120, h = 130 + hsh(i * 2) * 60, col = pk(['#e6e6e2', '#d6dce6', '#ece4d6', '#c9d0d8'], i);
    R(col, 4, -h, w - 8, h); for (let y = -h + 10; y < -60; y += 16) R('rgba(90,120,150,.5)', 12, y, w - 24, 10);
    for (let r = 0; r < 3; r++) { const y = -h + 22 + r * 34; if (y > -66) break; const cc = pk(['#e5484d', '#2f7fd6', '#2f9d5c', '#f2b544', '#e48fb0', '#8a5fd0'], i + r); RR(cc, 10 + (r % 2) * 40, y, 60, 16, 2); TF(pk(KR, i + r * 3), 40 + (r % 2) * 40, y + 8, 9, '#fff', FK, 800, 54); }
    RR(pk(['#e5484d', '#2f7fd6', '#f2b544'], i + 9), w - 22, -h + 20, 14, 46, 2); TF(pk(KR, i + 11).slice(0, 1), w - 15, -h + 34, 9, '#fff', FK, 900); TF(pk(KR, i + 11).slice(1, 2), w - 15, -h + 50, 9, '#fff', FK, 900);
    R(pk(['#1b2847', '#e5484d', '#2f9d5c', '#f08a24'], i + 5), 6, -50, w - 12, 15); TF(pk(KR, i + 7), w / 2, -42.5, 9.5, '#fff', FK, 900, w - 20);
    glass(10, -35, w - 20, 35, 'rgba(255,245,220,.78)');
  },
  // シドニー（ロックスの 石づくりと 鉄の ベランダ）
  rocks: (i) => {
    const w = 120, h = 104, col = pk(['#d9b88a', '#c9a878', '#e0c49a'], i);
    R(col, 4, -h, w - 8, h); for (let y = -h + 8; y < 0; y += 8) L('rgba(0,0,0,.07)', 1, [4, y, w - 4, y]); Pg('#6a7a8a', [0, -h, 10, -h - 16, w - 10, -h - 16, w, -h]);
    Pg('#7a8a7a', [2, -70, w - 2, -70, w - 6, -66, 6, -66]); R('#2f4a3a', 4, -66, w - 8, 3); for (let x = 8; x < w - 4; x += 8) { L('#2f4a3a', 1, [x, -66, x, -52]); ring('#2f4a3a', 1, x + 4, -57, 3); } R('#2f4a3a', 4, -52, w - 8, 2);
    for (const x of [16, 50, 84]) { R('#3a4654', x, -h + 10, 18, 22); R('#f2ece0', x - 2, -h + 8, 22, 3); }
    glass(14, -42, w - 28, 42, 'rgba(255,236,190,.7)'); RR('#1f3a2a', 30, -50, 60, 10, 2); TF(pk(['HOTEL', 'PUB', 'CAFE', 'GALLERY', 'MARKET', 'BAKERY'], i), 60, -45, 7, '#e8c46a', FS, 700);
  },
};
// 街なみの わくに 名所を おくときの はば（半分・px）
export const MW = { okaido: 180, depart: 125, dogoSta: 135, ashiyu: 80, karakuri: 40, botchan: 95, asuka: 165, dogo: 185, bansuiso: 165, ropeSta: 100, timesq: 70, empire: 50, sanmarco: 210, rialto: 175, campus: 175, ehimeU: 190, tiananmen: 300, drumTower: 120, palazzoV: 85, duomo: 175, arc: 85, concorde: 60, geunjeong: 200, gate: 185, louvre: 300 };

// ---------------------------------------------------------------- 遠くの 名所（BACK）：ゆっくり うごく。足もとが 0
const hill = (col, pts) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], 14); for (let k = 0; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1]); c.lineTo(pts[pts.length - 2], 14); c.fill(); };
export const BACK = {
  // 城山（勝山）の 上の 松山城：松山の 街の どこからでも 見える
  shiroyama: () => {
    const hy = x => -104 * Math.max(0, 1 - ((x + 30) / 310) ** 2) - 2;
    c.fillStyle = '#78a27c'; c.beginPath(); c.moveTo(-350, 14); for (let x = -340; x <= 340; x += 14) c.lineTo(x, hy(x)); c.lineTo(350, 14); c.fill();
    blobs(34, 11, -300, 270, x => hy(x) + 6, 15, ['#6a9470', '#86b088', '#5f8a66']);
    put(-30, -100, .55, () => {
      Pg('#b0a898', [-96, 14, -80, -14, 80, -14, 96, 14]);
      R('#f4f2ec', 50, -36, 32, 22); Pg('#3a404a', [44, -34, 66, -48, 88, -34]); R('#f4f2ec', -84, -34, 30, 20); Pg('#3a404a', [-90, -32, -69, -46, -48, -32]);
      R('#f4f2ec', -34, -46, 68, 32); R('#2a2e36', -34, -32, 68, 4); Pg('#3a404a', [-48, -44, -34, -58, 34, -58, 48, -44]); R('#f4f2ec', -24, -76, 48, 18); Pg('#3a404a', [-36, -74, 0, -96, 36, -74]); Pg('#d9a441', [-30, -76, -36, -84, -24, -79]); Pg('#d9a441', [30, -76, 36, -84, 24, -79]);
    });
  },
  // 冠山と 伊佐爾波神社（道後温泉の うしろ）
  kanmuri: () => {
    c.fillStyle = '#78a27c'; c.beginPath(); c.ellipse(0, 14, 240, 104, 0, Math.PI, TAU); c.fill(); blobs(20, 21, -210, 210, x => -100 * Math.sqrt(Math.max(0, 1 - (x / 240) ** 2)) + 18, 16, ['#6a9470', '#86b088']);
    L('#d8d0c0', 5, [-60, 8, 10, -78]); put(30, -84, .6, () => { R('#d0482e', -50, -40, 100, 36); for (let x = -46; x < 50; x += 14) R('#f2e6c8', x, -34, 8, 22); Pg('#4a4e54', [-64, -38, -44, -58, 44, -58, 64, -38]); Pg('#4a4e54', [-20, -58, 0, -68, 20, -58]); R('#e2a92e', -50, -44, 100, 3); });
  },
  manhattan: () => {
    for (let k = 0; k < 30; k++) { const x = -450 + k * 30 + hsh(k) * 8, h = 50 + hsh(k * 2.3) * 110 * (1 - Math.abs(k - 15) / 24), w = 24 + hsh(k * 3) * 12; R(mix('#8796a8', '#c6d2de', hsh(k * 5) * .6), x, -h, w, h + 14); for (let y = -h + 5; y < -4; y += 7) for (let xx = x + 3; xx < x + w - 3; xx += 5) if (hsh(xx + y * 3) > .5) R('rgba(255,255,255,.35)', xx, y, 2, 3); }
    put(-60, 0, 1, () => { const col = '#9aa8b8'; R(col, -20, -150, 40, 164); R(col, -14, -186, 28, 36); R(col, -9, -206, 18, 20); R(col, -5, -220, 10, 14); L(col, 2.5, [0, -220, 0, -262]); for (let y = -146; y < -6; y += 6) for (let x = -16; x < 16; x += 5) R('rgba(255,250,220,.3)', x, y, 2, 3); });
    put(90, 0, 1, () => { const col = '#b8c2cc'; R(col, -16, -150, 32, 164); for (let k = 0; k < 5; k++) { c.fillStyle = sh(col, 8 + k * 5); c.beginPath(); c.arc(0, -150 - k * 12, 16 - k * 3, Math.PI, TAU); c.fill(); for (let a = 0; a < 5; a++) { const an = Math.PI + (a + .5) * Math.PI / 5, rr = 12 - k * 3; R('#3a4654', Math.cos(an) * rr - 1, -150 - k * 12 + Math.sin(an) * rr - 1.5, 2, 3); } } L(col, 2, [0, -208, 0, -238]); });
    put(320, 0, 1, () => { Pg('#9fb6cc', [-22, 14, -22, -60, -12, -230, 12, -230, 22, -60, 22, 14]); Pg('#b8cce0', [-12, -230, 0, -60, 22, -60]); L('#c6d2de', 2, [0, -230, 0, -282]); });
  },
  sfhills: () => {
    hill('#8aa07a', [-380, -40, -260, -86, -160, -60, -40, -100, 80, -70, 200, -96, 380, -50]);
    for (let k = 0; k < 40; k++) { const x = -360 + hsh(k) * 720, y = -30 - hsh(k * 3) * 40; R(pk(['#f2e6d2', '#e8d0d8', '#d6e6f0', '#f2f0e6'], k), x, y - 8, 10, 8); }
    put(-120, 0, 1, () => { Pg('#ece8e0', [-18, 14, 0, -200, 18, 14]); Pg('#ece8e0', [-26, -60, -18, -60, -18, -40]); Pg('#ece8e0', [26, -60, 18, -60, 18, -40]); L('#d0ccc4', 1, [0, -200, 0, 14]); });
    put(170, -90, 1, () => { R('#ece8e0', -7, -54, 14, 54); R('#d8d4cc', -9, -58, 18, 6); for (let y = -50; y < -6; y += 8) R('#c8c4bc', -5, y, 2, 5); });
  },
  hollywood: () => {
    c.fillStyle = '#a2a272'; c.beginPath(); c.moveTo(-380, 14); c.bezierCurveTo(-270, -60, -170, -126, -40, -116); c.bezierCurveTo(80, -106, 210, -54, 380, 14); c.fill();
    blobs(22, 31, -300, 300, x => -100 + Math.abs(x + 40) * .3, 10, ['#86905c', '#949e66']);
    for (let k = 0; k < 9; k++) { const x = -160 + k * 24, y = -84 + Math.abs(x + 40) * .1; TF('HOLLYWOOD'[k], x, y, 24, '#f8f8f4', FA, 900); }
    put(190, -70, .8, () => { R('#ece8de', -44, -20, 88, 20); E('#5f7a74', 0, -20, 18, 18, Math.PI, TAU); E('#5f7a74', -36, -20, 8, 8, Math.PI, TAU); E('#5f7a74', 36, -20, 8, 8, Math.PI, TAU); });
  },
  stpeter: () => {
    for (let k = 0; k < 16; k++) { const x = -300 + k * 38, h = 20 + hsh(k + 3) * 24; R(mix('#d9b08a', '#e8d6c0', hsh(k) * .6), x, -h, 36, h + 14); Pg('#c48a64', [x - 2, -h, x + 18, -h - 8, x + 38, -h]); }
    put(40, -30, 1, () => { const col = '#c9ccc6'; R('#e2dccc', -80, -40, 160, 40); for (let x = -74; x < 80; x += 12) R('#cfc8b6', x, -36, 5, 34); R(col, -40, -70, 80, 30); for (let x = -36; x < 40; x += 10) R('#b8bab4', x, -66, 4, 24); E(col, 0, -70, 40, 52, Math.PI, TAU); for (let k = -3; k <= 3; k++) L('#b0b2ac', 1.5, [k * 11, -72, k * 4, -118]); R(col, -6, -134, 12, 14); E(col, 0, -134, 6, 6, Math.PI, TAU); L(col, 2, [0, -140, 0, -152]); L(col, 1.5, [-4, -148, 4, -148]); });
  },
  tuscan: () => {
    const hy = x => -44 - 30 * Math.sin(x * .01 + 1) - 14 * Math.sin(x * .027);
    c.fillStyle = '#a2b66e'; c.beginPath(); c.moveTo(-380, 14); for (let x = -380; x <= 380; x += 20) c.lineTo(x, hy(x)); c.lineTo(380, 14); c.fill();
    for (let r = 0; r < 6; r++) L('rgba(120,140,60,.35)', 2, [-380, -6 - r * 6, 380, -10 - r * 6]);
    for (let k = 0; k < 9; k++) { const x = -60 + k * 14; E('#3a5a34', x, hy(x) - 8, 4, 14); }
    put(-200, hy(-200) + 6, .7, () => { R('#e8d0a8', -30, -26, 60, 26); Pg('#c06a44', [-36, -26, 0, -40, 36, -26]); R('#e8d0a8', 10, -44, 18, 18); Pg('#c06a44', [8, -44, 19, -52, 30, -44]); });
    put(220, hy(220) + 6, .55, () => { for (let k = 0; k < 6; k++) R('#d8c09a', -40 + k * 14, -30 - hsh(k) * 20, 14, 40); R('#c8b08a', 20, -70, 12, 40); });
  },
  florenceSky: () => {
    for (let k = 0; k < 18; k++) { const x = -340 + k * 38, h = 22 + hsh(k + 7) * 22; R(mix('#d9b890', '#e8d6c0', hsh(k) * .5), x, -h, 36, h + 14); Pg('#c06a44', [x - 2, -h, x + 18, -h - 8, x + 38, -h]); }
    put(-40, -20, .9, () => MID.duomo()); put(160, -20, .7, () => { R('#cbb894', -14, -160, 28, 160); for (let x = -14; x < 14; x += 6) R('#cbb894', x, -166, 4, 6); R('#cbb894', -8, -190, 16, 26); });
  },
  montmartre: () => {
    const hy = x => -74 * Math.max(0, 1 - (x / 280) ** 2);
    c.fillStyle = '#8fa07c'; c.beginPath(); c.moveTo(-300, 14); for (let x = -290; x <= 290; x += 10) c.lineTo(x, hy(x)); c.lineTo(300, 14); c.fill();
    for (let k = 0; k < 26; k++) { const x = -260 + k * 20, y = hy(x) + 10 + hsh(k) * 18; R(pk(['#d8d0c0', '#e2dccc', '#cfc6b6'], k), x, y, 18, 30); R('#7d8894', x, y - 4, 18, 5); }
    put(0, -70, .8, () => { const w = '#f6f4ee'; R(w, -60, -40, 120, 40); for (let x = -50; x < 60; x += 20) arch('#c8c6be', x, -4, 10, 22); E(w, 0, -40, 28, 38, Math.PI, TAU); R(w, -6, -88, 12, 12); E(w, 0, -88, 7, 8, Math.PI, TAU); L(w, 2, [0, -96, 0, -106]); for (const x of [-46, 46]) E(w, x, -40, 12, 16, Math.PI, TAU); R(w, 62, -100, 16, 60); E(w, 70, -100, 9, 12, Math.PI, TAU); });
  },
  londonSky: () => {
    for (let k = 0; k < 24; k++) { const x = -360 + k * 30, h = 24 + hsh(k * 1.7) * 50; R(mix('#9aa4ae', '#c8d0d8', hsh(k * 3) * .6), x, -h, 28, h + 14); }
    put(-150, 0, 1, () => { c.fillStyle = '#7f9ab0'; c.beginPath(); c.moveTo(-20, 14); c.bezierCurveTo(-30, -60, -20, -130, 0, -150); c.bezierCurveTo(20, -130, 30, -60, 20, 14); c.fill(); for (let k = -2; k <= 2; k++) L('rgba(40,60,80,.35)', 1.5, [k * 8, 0, k * 4 + 8, -140]); });
    put(-20, 0, 1, () => { R('#d8d2c4', -50, -50, 100, 64); R('#d0cabc', -24, -78, 48, 28); E('#a8aca4', 0, -78, 24, 28, Math.PI, TAU); R('#d0cabc', -4, -116, 8, 12); E('#d0cabc', 0, -118, 5, 4); for (const x of [-46, 46]) { R('#d0cabc', x - 6, -86, 12, 36); E('#d0cabc', x, -86, 6, 8, Math.PI, TAU); } });
    put(170, 0, 1, () => { Pg('#a8bcd0', [-32, 14, -4, -262, 4, -256, 32, 14]); Pg('#c4d4e2', [-4, -262, 0, -40, 32, 14, 4, -256]); });
  },
  pudong: (t) => {
    for (let k = 0; k < 26; k++) { const x = -420 + k * 34, h = 50 + hsh(k * 1.9) * 120, w = 28; R(mix('#4a5272', '#7a7a9a', hsh(k * 3) * .6), x, -h, w, h + 14); for (let y = -h + 5; y < -4; y += 7) for (let xx = x + 3; xx < x + w - 3; xx += 5) if (hsh(xx * 1.3 + y) > .55) R('rgba(255,224,150,.75)', xx, y, 2, 3); }
    put(-140, 0, 1, () => { for (const x of [-22, 0, 22]) L('#a8acb8', 6, [x * 1.5, 14, x * .3, -220]); E('#e0508a', 0, -66, 30, 30); E('#e0508a', 0, -190, 22, 22); E('#e0508a', 0, -252, 8, 8); L('#a8acb8', 3, [0, -210, 0, -320]); for (let k = 0; k < 8; k++) E(`rgba(255,${200 + k * 6},${180 - k * 10},.9)`, Math.cos(k + t) * 22, -66 + Math.sin(k * 2) * 20, 2, 2); });
    put(70, 0, 1, () => { for (let k = 0; k < 9; k++) { const w = 34 - k * 3; R('#8a96a8', -w / 2, -k * 28 - 28, w, 28); R('#a0acbe', -w / 2 - 3, -k * 28 - 30, w + 6, 3); } L('#a0acbe', 2, [0, -252, 0, -280]); });
    put(170, 0, 1, () => { Pg('#8ea6bc', [-24, 14, -16, -300, 16, -300, 24, 14]); c.fillStyle = mix('#e8a891', '#2b2f6b', .3); c.fillRect(-8, -292, 16, 16); });
    put(250, 0, 1, () => { c.fillStyle = '#9ab0c4'; c.beginPath(); c.moveTo(-28, 14); c.bezierCurveTo(-30, -150, -10, -280, 6, -340); c.bezierCurveTo(20, -280, 30, -150, 28, 14); c.fill(); L('rgba(255,255,255,.35)', 2, [-20, 0, 0, -200, 6, -330]); E(Math.sin(t * 3) > 0 ? '#ff4a3a' : '#7a2a2a', 6, -342, 2.5, 2.5); });
  },
  forbidden: () => { for (let r = 2; r >= 0; r--) for (let k = 0; k < 7; k++) { const x = -330 + k * 100 + r * 40, y = -r * 18, w = 80; R('#a8322a', x, y - 20, w, 34); Pg('#d9a030', [x - 8, y - 18, x + 6, y - 32, x + w - 6, y - 32, x + w + 8, y - 18]); } },
  greatRidge: () => {
    const pts = [-380, -40, -300, -110, -220, -70, -150, -140, -60, -90, 20, -150, 110, -80, 190, -130, 280, -60, 380, -100];
    hill('#7f9488', pts); c.strokeStyle = '#c8b898'; c.lineWidth = 4; c.beginPath(); c.moveTo(pts[0], pts[1] + 4); for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1] + 4); c.stroke();
    for (let k = 2; k < pts.length - 2; k += 4) { R('#c8b898', pts[k] - 7, pts[k + 1] - 10, 14, 14); }
  },
  bukhansan: () => {
    hill('#8a9a8a', [-380, -10, -280, -60, -200, -40, -120, -130, -80, -110, -30, -150, 20, -100, 80, -120, 160, -50, 260, -80, 380, -10]);
    Pg('#bcb6ac', [-120, -130, -96, -90, -60, -116, -30, -150, -10, -112]); Pg('#bcb6ac', [60, -112, 80, -120, 110, -90]);
    blobs(26, 41, -340, 340, x => -36 + Math.abs(x) * .02, 14, ['#6f8a6a', '#7f9a76']);
  },
  namsanB: () => put(0, 4, 1.1, () => MID.namsan()),
  marineCity: () => { for (let k = 0; k < 14; k++) { const x = -330 + k * 48, h = 120 + hsh(k * 2) * 140, w = 30; c.fillStyle = mix('#8fa6bc', '#c6d6e4', hsh(k)); c.beginPath(); c.roundRect(x, -h, w, h + 14, hsh(k * 5) > .5 ? 12 : 1); c.fill(); for (let y = -h + 8; y < -4; y += 7) L('rgba(255,255,255,.3)', 1, [x + 3, y, x + w - 3, y]); } },
  gamcheon: () => {
    const hy = x => -150 * Math.max(0, 1 - ((x + 30) / 360) ** 2);
    c.fillStyle = '#8a9a7a'; c.beginPath(); c.moveTo(-400, 14); for (let x = -390; x <= 390; x += 15) c.lineTo(x, hy(x)); c.lineTo(400, 14); c.fill();
    for (let r = 9; r >= 0; r--) for (let k = 0; k < 19; k++) { const x = -370 + k * 40 + (r % 2) * 20, y = -r * 15; if (y - 12 < hy(x + 10)) continue; const col = pk(['#f2a0a0', '#a0d0f2', '#f2e0a0', '#b0e0b0', '#e0b0f0', '#f2c090', '#ffffff', '#f2b0d0'], k * 9 + r); R(col, x, y - 12, 22, 12 + 14); R(pk(['#4a7ab0', '#5a9a8a', '#c86a5a', '#e0a040'], k + r * 5), x - 1, y - 14, 24, 3); R('#3a4654', x + 4, y - 8, 4, 4); R('#3a4654', x + 13, y - 8, 4, 4); }
  },
  seongsan: () => {
    c.fillStyle = '#7a8a6a'; c.beginPath(); c.moveTo(-200, 14); c.bezierCurveTo(-170, -60, -130, -110, -60, -116); c.lineTo(60, -118); c.bezierCurveTo(120, -112, 150, -70, 190, 14); c.fill();
    for (let k = -5; k <= 5; k++) L('rgba(60,70,50,.35)', 2, [k * 22, -114 + Math.abs(k) * 1.5, k * 34, -6]); R('#9ab06a', -64, -120, 128, 6); R('#5aa7d6', -320, 2, 640, 12);
  },
  sydneyCBD: () => {
    for (let k = 0; k < 22; k++) { const x = -360 + k * 34, h = 60 + hsh(k * 1.3) * 130 * (1 - Math.abs(k - 11) / 16), w = 30; R(mix('#8fa2b6', '#c6d4e0', hsh(k * 3) * .6), x, -h, w, h + 14); for (let y = -h + 6; y < -4; y += 8) L('rgba(255,255,255,.3)', 1, [x + 3, y, x + w - 3, y]); }
    put(40, 0, 1, () => { L('#c8ccd0', 6, [0, 14, 0, -230]); for (const s of [-1, 1]) L('#a8acb0', 1, [s * 26, 0, 0, -200]); R('#d9b048', -16, -250, 32, 20); E('#d9b048', 0, -250, 16, 5); L('#c8ccd0', 2, [0, -250, 0, -280]); });
  },
  olgas: () => { for (const [x, w, h] of [[-170, 70, 60], [-100, 60, 96], [-40, 80, 80], [40, 64, 108], [110, 70, 74], [170, 50, 50]]) { c.fillStyle = '#c0663a'; c.beginPath(); c.moveTo(x - w / 2, 14); c.bezierCurveTo(x - w / 2, -h, x + w / 2, -h, x + w / 2, 14); c.fill(); c.fillStyle = 'rgba(255,190,140,.25)'; c.beginPath(); c.ellipse(x - w * .15, -h * .55, w * .18, h * .3, 0, 0, TAU); c.fill(); } },
  islands: () => { for (const [x, w, h] of [[-240, 150, 40], [40, 230, 70], [270, 120, 30]]) { E('#f2e6c0', x, 8, w / 2 + 8, 6); E('#5f8f5a', x, 8, w / 2, h, Math.PI, TAU); blobs(10, x, x - w * .4, x + w * .4, xx => 8 - h * Math.sqrt(Math.max(0, 1 - ((xx - x) / (w / 2)) ** 2)) + 6, 10, ['#4f7f4a', '#6f9f62']); } },
  msmFar: () => put(0, 8, .45, () => MID.msm()),
  eiffelFar: () => put(0, 8, .55, () => MID.eiffel()),
  harbourFar: () => put(0, 8, .5, () => MID.harbour()),
  bigbenFar: () => put(0, 8, .6, () => MID.bigben(0)),
};

// ---------------------------------------------------------------- 名所（追加）
Object.assign(MID, {
  ehimeU: (t) => {
    MID.campus(t); R('#b8b2a4', -200, -16, 400, 16); for (const x of [-56, 56]) { R('#a8a294', x - 11, -66, 22, 66); R('#988f80', x - 13, -69, 26, 5); }
    VS('愛媛大学', 56, -62, 9, '#2a2a2a', '#f4f2ec'); tree(-190, 0, 1.3, '#4f8a3c'); tree(196, 0, 1.2, '#5f9a43');
  },
  moat: (t) => {
    Pg('#6f9a5a', [-270, -10, -236, -56, 236, -56, 270, -10]); blobs(14, 51, -220, 220, () => -62, 14, ['#5f8a4a', '#7aa660']);
    R('#e8dcc0', -200, -88, 400, 26); Pg('#4a5466', [-208, -86, -198, -96, 198, -96, 208, -86]);
    R('#5a8fb0', -280, -12, 560, 12); for (let k = 0; k < 8; k++) L('rgba(255,255,255,.5)', 1.5, [-250 + k * 66 + Math.sin(t + k) * 4, -6, -236 + k * 66 + Math.sin(t + k) * 4, -6]);
    R('#b8a888', -44, -22, 88, 8); R('#9a8a6a', -44, -14, 6, 14); R('#9a8a6a', 38, -14, 6, 14); L('#8a7a5a', 2, [-44, -28, 44, -28]);
    pine(-150, -58, 1.1); pine(130, -58, 1.2); sakura(-60, -58, .9, t);
  },
  yuzuki: (t) => {
    R('#d9c9a8', -80, -44, 160, 44); for (const x of [-80, -40, 0, 40, 74]) R('#6b4a2e', x, -44, 6, 44); R('#6b4a2e', -80, -46, 160, 4); R('#c9b48a', -30, -36, 22, 30); R('#3a3028', 10, -36, 26, 36);
    Pg('#a8925a', [-104, -42, -46, -100, 46, -100, 104, -42]); for (let k = 0; k < 6; k++) L('rgba(90,70,30,.35)', 1.5, [-100 + k * 9, -46 - k * 9, 100 - k * 9, -46 - k * 9]); R('#6a5a38', -48, -106, 96, 7);
    R('#e8dcc0', -230, -32, 120, 32); Pg('#4a5466', [-234, -30, -228, -38, -112, -38, -106, -30]); sakura(-170, -32, .8, t); pine(160, 0, 1.2);
  },
  sakuraGrove: (t) => { sakura(-160, 0, 1.15, t); sakura(-55, 0, 1.4, t); sakura(60, 0, 1.2, t); sakura(165, 0, 1.3, t); R('#8a6a48', -110, -14, 40, 4); L('#6b5040', 2, [-106, -10, -106, 0]); L('#6b5040', 2, [-74, -10, -74, 0]); },
  dogoSta: () => {
    const w = '#f6f1e4', tr = '#4a6a5a', rf = '#5a5e66';
    R(w, -120, -64, 240, 64); R(tr, -120, -66, 240, 4); R(tr, -120, -4, 240, 4);
    for (const x of [-108, -80, -52, 34, 62, 90]) { R('#9fb4c4', x, -54, 18, 30); R(tr, x - 2, -56, 22, 3); R(tr, x + 8, -54, 2, 30); }
    R('#6b4a2e', -18, -46, 36, 46); R('rgba(255,236,190,.6)', -14, -42, 28, 20);
    Pg(rf, [-130, -64, -110, -84, 110, -84, 130, -64]); R(w, -46, -112, 92, 30); for (const x of [-34, -12, 10, 32]) arch('#9fb4c4', x, -88, 12, 20); Pg(rf, [-56, -112, 0, -134, 56, -112]);
    RR('#2c3e6b', -56, -82, 112, 16, 2); TF('道後温泉駅', 0, -74, 10, '#fff'); E('#fff', 0, -121, 7, 7); ring('#2a2a2a', 1.5, 0, -121, 7); L('#2a2a2a', 1.2, [0, -121, 0, -126]); L('#2a2a2a', 1.2, [0, -121, 4, -121]);
  },
  ashiyu: (t) => {
    R('#8a8478', -64, -16, 128, 16); R('#6aa0b8', -58, -14, 116, 6); for (const x of [-60, 55]) R('#6b4a2e', x, -62, 5, 46); Pg('#4a5466', [-76, -60, 0, -80, 76, -60]); R('#6b4a2e', -64, -62, 128, 3);
    for (let k = 0; k < 3; k++) { const u = (t * .4 + k / 3) % 1; c.globalAlpha = .5 * (1 - u); E('#fff', -30 + k * 30, -16 - u * 30, 8 + u * 8, 5 + u * 4); } c.globalAlpha = 1;
    for (const x of [-36, -6, 24]) put(x, -14, .85, () => sitter(x + 40)); VS('足湯', 70, -60, 9, '#fff', '#6b2a1a');
  },
  asuka: () => {
    const w = '#f2ead8', wood = '#8a3a2a', rf = '#4a4e56';
    R('#5aa7d6', -160, -6, 320, 6); R(w, -140, -52, 280, 46); for (let x = -140; x <= 136; x += 28) R(wood, x, -52, 4, 46); R(wood, -140, -54, 280, 4);
    Pg(rf, [-162, -52, -132, -78, 132, -78, 162, -52]); R(w, -70, -102, 140, 24); for (let x = -70; x <= 66; x += 20) R(wood, x, -102, 3, 24); Pg(rf, [-92, -100, -62, -124, 62, -124, 92, -100]); Pg(rf, [-30, -124, 0, -136, 30, -124]);
    for (let k = 0; k < 4; k++) R(k % 2 ? '#7a2a1a' : '#2c3e6b', -40 + k * 20, -48, 18, 16); TF('湯', 0, -40, 9, '#fff'); TF('飛鳥乃湯泉', 0, -90, 8, '#6b2a1a');
  },
  depart: () => {
    const col = '#ebe6dc'; R(col, -120, -214, 240, 214); R('#cfc6b4', -120, -214, 240, 8);
    for (let r = 0; r < 6; r++) R('rgba(90,120,150,.55)', -110, -198 + r * 26, 220, 12);
    RR('#8a2a3a', -80, -230, 160, 24, 3); TF('百貨店', 0, -218, 14, '#fff', FR, 900);
    glass(-100, -46, 200, 46, 'rgba(255,244,214,.85)'); for (let x = -90; x < 90; x += 30) R('rgba(160,120,90,.3)', x, -36, 20, 30);
    VS('セール', 104, -150, 12, '#fff', '#c0392b');
  },
  bansuiso: () => {
    const w = '#f2ead6', rf = '#4f7a6a', tr = '#c8b890';
    R(w, -100, -76, 200, 76); R(tr, -100, -40, 200, 4); for (const x of [-86, -56, -26, 14, 44, 74]) { arch('#8fa6b8', x + 6, -46, 12, 24); R('#8fa6b8', x, -30, 12, 22); }
    Pg(rf, [-110, -76, -96, -98, 96, -98, 110, -76]); for (const x of [-60, 0, 60]) { R(w, x - 7, -100, 14, 12); Pg(rf, [x - 9, -100, x, -108, x + 9, -100]); }
    R(w, 60, -136, 40, 60); Pg(rf, [56, -136, 80, -166, 104, -136]); arch('#8fa6b8', 80, -110, 12, 20);
    R('#6b4a2e', -14, -26, 28, 26); tree(-150, 0, 1.3, '#4f8a3c'); tree(152, 0, 1.2, '#5f9a43'); TF('萬翠荘', 0, -60, 8, '#6b4a2e');
  },
  ropeSta: (t) => {
    L('#333', 1.6, [40, -80, 440, -300]); L('#333', 1.2, [40, -72, 440, -292]); const u = (t * .05) % 1; put(40 + u * 400, -86 - u * 220, 1, () => { L('#333', 1.5, [0, 0, 0, 10]); RR('#e5484d', -10, 10, 20, 16, 4); R('#cfe3f2', -7, 13, 14, 7); });
    R('#e8e6e0', -90, -80, 180, 80); R('#b8322a', -90, -84, 180, 6); glass(-70, -62, 140, 30, 'rgba(220,236,248,.7)');
    RR('#2c3e6b', -64, -102, 128, 16, 2); TF('ロープウェイ のりば', 0, -94, 9, '#fff'); R('#6b4a2e', -16, -30, 32, 30);
  },
  ishigaki: () => {
    const sp = '#a8a092'; c.save(); c.fillStyle = sp; c.beginPath(); c.moveTo(-190, 0); c.quadraticCurveTo(-130, -18, -118, -132); c.lineTo(118, -132); c.quadraticCurveTo(130, -18, 190, 0); c.closePath(); c.fill(); c.clip();
    for (let r = 0; r < 14; r++) for (let x = -200 + (r % 2) * 11; x < 200; x += 22) RR(sh(sp, (hsh(x * 3 + r) - .5) * 30), x, -10 - r * 9.6, 20, 8.6, 2); c.restore();
    R('#f4f2ec', -64, -164, 128, 32); R('#2a2e36', -64, -150, 128, 3); for (const x of [-44, -14, 16, 40]) R('#3a404a', x, -160, 8, 6); Pg('#3a404a', [-80, -162, -64, -178, 64, -178, 80, -162]); L('#e8eaee', 2, [-80, -162, 80, -162]);
    pine(-160, 0, 1.2); pine(170, 0, 1.1); pine(-90, -132, .9);
  },
  castleGate: () => {
    const sp = '#a8a092'; for (const s of [-1, 1]) { Pg(sp, [s * 210, 0, s * 196, -80, s * 64, -80, s * 64, 0]); for (let r = 0; r < 8; r++) L('rgba(0,0,0,.12)', 1, [s * 200, -10 - r * 9, s * 64, -10 - r * 9]); }
    R('#3a2a1a', -64, -80, 128, 80); R('#5a3a24', -52, -66, 104, 66); L('#2a1a10', 2, [0, -66, 0, 0]); for (let r = 0; r < 4; r++) for (const x of [-40, -16, 16, 40]) E('#8a8a80', x, -56 + r * 14, 1.6, 1.6);
    R('#f4f2ec', -90, -116, 180, 34); R('#2a2e36', -90, -100, 180, 3); for (const x of [-60, -20, 20, 56]) R('#3a404a', x, -110, 8, 6);
    Pg('#3a404a', [-106, -114, -88, -132, 88, -132, 106, -114]); L('#e8eaee', 2, [-106, -114, 106, -114]); TF('筒井門', 0, -88, 8, '#f2e6c8');
  },
  brooklyn: () => {
    const st = '#b8a888'; R('#6a6e74', -360, -62, 720, 9); for (let x = -350; x < 360; x += 12) L('#6a6e74', 1, [x, -62, x, -70]);
    c.strokeStyle = '#7a7e84'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-360, -100); c.quadraticCurveTo(-250, -80, -130, -214); c.quadraticCurveTo(0, -60, 130, -214); c.quadraticCurveTo(250, -80, 360, -100); c.stroke();
    for (const tx of [-130, 130]) { for (let k = 0; k < 7; k++) L('rgba(110,114,120,.7)', 1, [tx, -210, tx + (k - 3) * 40, -62]); R(st, tx - 24, -224, 48, 224); R(sh(st, 15), tx - 28, -230, 56, 8); for (const ax of [-10, 10]) arch('#8fb0c8', tx + ax, -120, 13, 74); R(sh(st, -20), tx - 24, -62, 48, 4); }
  },
  timesq: (t) => {
    R('#2a2a30', -64, -250, 128, 250); const cols = ['#e5484d', '#2f7fd6', '#f2c230', '#2f9d5c', '#e48fb0', '#8a5fd0', '#f08a24'];
    for (let r = 0; r < 5; r++) { const y = -244 + r * 46, cc = cols[(r + Math.floor(t * .5)) % cols.length]; R(cc, -58, y, 116, 40); TF(['TIMES SQ', 'BROADWAY', 'I♥NY', 'NEWS', 'SHOW'][(r + Math.floor(t * .5)) % 5], 0, y + 20, 15, '#fff', FA, 900, 108); R('rgba(255,255,255,.18)', -58, y, 116, 6); }
    for (let k = 0; k < 10; k++) E(`rgba(255,240,180,${.4 + .4 * Math.sin(t * 4 + k)})`, -58 + k * 13, -6, 2, 2);
  },
  saguaros: () => { saguaro(-160, 0, 1.2); saguaro(-30, 0, 1.6); saguaro(120, 0, 1.1); for (let k = 0; k < 5; k++) E('#a8552d', -200 + k * 90, -6, 18, 8); },
  canyonR: (t) => { c.scale(-1, 1); MID.canyon(t); },
  carrousel: () => { put(0, 0, .62, () => MID.arc()); for (const x of [-120, 120]) put(x, 0, 1, () => { E('#4f7a44', 0, -16, 26, 16); }); },
  route66: () => {
    R('#f2efe6', -140, -54, 130, 54); R('#c0392b', -140, -58, 130, 6); glass(-130, -44, 44, 34, 'rgba(220,236,248,.65)'); TF('DINER', -50, -34, 12, '#c0392b', FA, 900);
    for (const x of [24, 56]) { RR('#e5484d', x - 8, -38, 16, 38, 3); R('#fff', x - 5, -32, 10, 8); } Pg('#f2efe6', [0, -60, 84, -60, 80, -52, 4, -52]); for (const x of [8, 76]) R('#c0c0c0', x, -52, 4, 52);
    L('#8a8a86', 4, [130, 0, 130, -92]); Pg('#f4f4f0', [104, -134, 156, -134, 156, -104, 130, -86, 104, -104]); c.strokeStyle = '#1c1c1c'; c.lineWidth = 2.5; c.stroke(); TF('ROUTE', 130, -122, 8, '#1c1c1c', FA, 900); TF('66', 130, -104, 19, '#1c1c1c', FA, 900);
  },
  eagle: (t) => put(0, -170, 1, () => { const f = Math.sin(t * 5) * 10; Pg('#4a3a2a', [-36, f, -12, -4, 0, 0, 12, -4, 36, f, 12, 3, 0, 6, -12, 3]); E('#f2f2ea', 10, -2, 4, 3); Pg('#e2a92e', [13, -2, 18, 0, 13, 1]); }),
  alcatraz: () => { E('#7a8a6a', 0, 4, 160, 44, Math.PI, TAU); R('#c8c0b0', -80, -52, 120, 24); for (let x = -76; x < 36; x += 8) R('#7a7468', x, -48, 4, 8); R('#d8d0c0', -20, -74, 50, 22); L('#e8e6e0', 5, [70, -38, 70, -96]); R('#3a3f48', 64, -102, 12, 8); E('rgba(255,240,150,.6)', 70, -98, 8, 4); },
  sealions: (t) => { R('#5a9ac0', -170, -4, 340, 4); for (const [x, n] of [[-110, 3], [0, 4], [110, 2]]) { R('#9a7a58', x - 44, -10, 88, 8); for (let k = 0; k < n; k++) { const xx = x - 30 + k * 20, b = Math.sin(t * 2 + k + x) * 1.5; E('#5a4a3a', xx, -16 + b, 12, 6); E('#5a4a3a', xx + 10, -22 + b, 5, 5); } } },
  lifeguard: () => {
    for (const x of [-30, 30]) L('#e8e2d6', 3, [x, 0, x * .6, -50]); R('#e8e2d6', -36, -52, 72, 6); RR('#5ab0c8', -30, -86, 60, 34, 3); Pg('#f4f4f0', [-38, -86, 0, -100, 38, -86]); R('#3a4654', -18, -78, 36, 14);
    L('#888', 1.5, [36, -86, 36, -118]); Pg('#e5484d', [36, -118, 54, -111, 36, -104]); for (let k = 0; k < 4; k++) RR(pk(['#e5484d', '#f2b544', '#2f7fd6', '#ffffff'], k), 70 + k * 11, -50, 8, 50, 4);
    c.fillStyle = '#f2b544'; c.beginPath(); c.moveTo(-110, -40); c.quadraticCurveTo(-80, -62, -50, -40); c.fill(); L('#888', 2, [-80, -50, -80, 0]);
  },
  forum: () => {
    const st = '#e2d2b0'; R(sh(st, -20), -230, -10, 460, 10);
    for (const x of [-190, -160, -130]) { R(st, x - 7, -126, 14, 116); R(sh(st, 12), x - 10, -132, 20, 6); for (let y = -122; y < -12; y += 6) L(sh(st, -14), 1, [x - 3, y, x - 3, y + 4]); } R(st, -202, -148, 84, 16);
    R(st, 10, -116, 150, 106); arch(sh(st, -60), 85, -10, 42, 84); arch(sh(st, -60), 34, -10, 22, 50); arch(sh(st, -60), 136, -10, 22, 50); R(sh(st, 12), 6, -126, 158, 12); R(sh(st, -10), 10, -144, 150, 18);
    for (const [x, h] of [[-70, 44], [-36, 28], [200, 36]]) R(st, x - 6, -h - 10, 12, h);
    stonePine(-270, 0, 1.2); stonePine(260, 0, 1.1);
  },
  trevi: (t) => {
    const st = '#ece2cc'; R(st, -170, -156, 340, 146); for (const x of [-140, -90, 90, 140]) R(sh(st, 12), x - 8, -156, 16, 146); R(sh(st, -14), -176, -170, 352, 16); R(st, -60, -196, 120, 28); arch(sh(st, -40), 0, -42, 52, 96);
    for (let r = 0; r < 3; r++) for (const x of [-120, -64, 64, 120]) R('#5f6a74', x - 6, -142 + r * 34, 12, 20);
    E('#f6f2e6', 0, -72, 12, 17); E('#f6f2e6', 0, -95, 7, 7); Pg('#d8ccb0', [-170, -10, -130, -48, -60, -34, 0, -58, 60, -34, 130, -48, 170, -10]);
    R('#6ac0d8', -210, -12, 420, 12); for (let k = 0; k < 10; k++) L('rgba(255,255,255,.6)', 1.5, [-190 + k * 40 + Math.sin(t * 2 + k) * 4, -6, -178 + k * 40 + Math.sin(t * 2 + k) * 4, -6]);
    c.globalAlpha = .7; for (const x of [-34, 34]) L('#bfe8f4', 4, [x, -40, x * 1.7, -10]); c.globalAlpha = 1;
  },
  pisaDuomo: () => {
    const w = '#f2ede0', g = '#c8c0ae';
    R(w, -200, -86, 270, 86); for (let r = 0; r < 2; r++) for (let x = -192; x < 66; x += 16) arch(g, x + 6, -10 - r * 38, 9, 28); Pg(w, [-120, -86, -64, -132, -8, -86]); for (let x = -110; x < -16; x += 14) arch(g, x + 4, -92, 7, 22);
    E(w, 20, -86, 30, 26, Math.PI, TAU); E(sh(w, -10), 20, -98, 20, 18, Math.PI, TAU);
    put(180, 0, 1, () => { R(w, -60, -84, 120, 84); for (let x = -54; x < 56; x += 12) arch(g, x + 5, -8, 8, 30); for (let x = -54; x < 56; x += 10) arch(g, x + 4, -50, 6, 18); E(w, 0, -84, 60, 26, Math.PI, TAU); E('#d8cfbc', 0, -104, 34, 30, Math.PI, TAU); R(w, -6, -138, 12, 8); });
  },
  posers: (t) => { for (let k = 0; k < 4; k++) put(-60 + k * 40, 0, 1.3, () => { if (k % 2) c.scale(-1, 1); person(k + 50, 0, 'tourist', 0); L(pk(TOPS, (k + 50) * 7.31 + 5), 3, [5, -37, 18, -54]); E(pk(SKIN, (k + 50) * 7.31 + 3), 18, -55, 2, 2); }); },
  vineyard: () => { for (let r = 4; r >= 0; r--) { for (let x = -260; x < 260; x += 12) E(r % 2 ? '#5f8a3a' : '#6f9a44', x + (r % 2) * 6, -6 - r * 10, 7, 5); L('#7a5a3a', 1, [-260, -2 - r * 10, 260, -2 - r * 10]); } },
  villa: () => {
    const st = '#e0c8a0', rf = '#b8603a'; R(st, -80, -60, 120, 60); Pg(rf, [-88, -58, -20, -76, 48, -58]); R(st, 20, -98, 34, 40); Pg(rf, [16, -96, 37, -106, 58, -96]);
    for (const x of [-64, -36, -8]) { R('#5a4a3a', x, -44, 12, 16); R('#4a6a4a', x - 4, -44, 3, 16); R('#4a6a4a', x + 13, -44, 3, 16); } arch('#5a4a3a', 37, -62, 10, 18);
    for (let k = 0; k < 6; k++) cypress(84 + k * 24, 0, 1 + hsh(k) * .3); olive(-130, 0, .9); olive(-190, 0, .8);
  },
  sanmarco: () => {
    const w = '#efe6d2', g = '#9aa8a0';
    R(w, -210, -84, 290, 84); for (let x = -200; x < 70; x += 54) { arch('#5a4a3a', x + 22, -4, 34, 58); arch('#d9a441', x + 22, -62, 30, 16); }
    for (const x of [-180, -110, -40, 40]) E(g, x, -84, 26, 30, Math.PI, TAU); E(g, -70, -94, 32, 40, Math.PI, TAU); for (const x of [-180, -110, -40, 40]) L(g, 2, [x, -112, x, -122]); L(g, 2, [-70, -132, -70, -144]);
    put(160, 0, 1, () => { R('#b8664a', -22, -200, 44, 200); for (let x = -16; x < 20; x += 8) L('rgba(0,0,0,.15)', 1.5, [x, -196, x, -4]); R('#efe6d2', -24, -236, 48, 36); for (let x = -18; x < 20; x += 10) arch('#3a3028', x + 4, -206, 7, 22); Pg('#6a9a7a', [-24, -236, 0, -296, 24, -236]); E('#d9a441', 0, -298, 3, 3); });
  },
  pontevecchio: () => {
    const st = '#d9b07a'; R('#5a8a8a', -270, -14, 540, 14); for (const x of [-120, 0, 120]) arch('#4a7878', x, -14, 90, 40); R(st, -170, -42, 340, 28);
    for (let k = 0; k < 9; k++) { const x = -160 + k * 36, h = 26 + hsh(k) * 22, col = pk(['#e0a060', '#d9825a', '#e8c080', '#c9744a'], k); R(col, x, -42 - h, 34, h); Pg('#b8603a', [x - 2, -42 - h, x + 17, -50 - h, x + 36, -42 - h]); R('#3a3028', x + 8, -42 - h + 6, 8, 8); for (let s = 0; s < 3; s++) L('#7a5a3a', 1, [x + 4 + s * 12, -42, x + 4 + s * 12, -34]); }
    R(st, -40, -100, 80, 12); for (let x = -36; x < 40; x += 10) R('#8a6a48', x, -96, 4, 6);
  },
  palazzoV: () => {
    const st = '#cbb894'; R(st, -84, -114, 168, 114); for (let x = -84; x < 84; x += 10) R(st, x, -122, 6, 8);
    for (let r = 0; r < 2; r++) for (const x of [-56, -20, 16, 52]) arch('#3a3028', x, -62 - r * 36, 12, 24);
    R(st, -16, -232, 32, 120); R(sh(st, 10), -22, -238, 44, 14); for (let x = -22; x < 22; x += 8) R(st, x, -246, 5, 8); R(st, -10, -278, 20, 32); E(sh(st, -10), 0, -280, 10, 10, Math.PI, TAU);
    E('#fff', 0, -204, 10, 10); ring('#3a3a3a', 1.5, 0, -204, 10); L('#3a3a3a', 1.5, [0, -204, 0, -211]); arch('#2a2420', 0, 0, 26, 38);
  },
  pontAlex: () => {
    const st = '#e8e2d2', gold = '#e2b23a'; c.fillStyle = st; c.beginPath(); c.moveTo(-260, -42); c.quadraticCurveTo(0, -66, 260, -42); c.lineTo(260, -30); c.quadraticCurveTo(0, -12, -260, -30); c.fill();
    R(st, -270, -58, 540, 8); for (let x = -250; x < 260; x += 10) R('#8a8a7a', x, -66, 3, 8); R('#8a8a7a', -270, -68, 540, 2);
    for (const x of [-250, 250]) { R(st, x - 14, -152, 28, 100); R(sh(st, -10), x - 18, -158, 36, 8); put(x, -158, 1, () => { E(gold, 0, -14, 6, 14); Pg(gold, [-4, -18, -22, -32, -6, -22]); Pg(gold, [4, -18, 22, -32, 6, -22]); E(gold, 0, -30, 4, 4); }); }
    for (let x = -200; x <= 200; x += 100) { L('#2a3a3a', 2, [x, -58, x, -92]); E('#f2e6b8', x, -96, 4, 5); }
  },
  concorde: () => {
    Pg('#d8c8a8', [-8, -150, 8, -150, 12, -24, -12, -24]); Pg('#e2b23a', [-8, -150, 0, -164, 8, -150]); R('#c8b898', -20, -24, 40, 24); for (let k = 0; k < 6; k++) R('rgba(120,100,70,.25)', -5, -140 + k * 20, 10, 3);
    put(-160, 0, 1, () => { E('#c8b898', 0, -6, 70, 10); R('#6ac0d8', -64, -14, 128, 8); R('#3f6a5a', -6, -60, 12, 46); E('#3f6a5a', 0, -60, 30, 6); c.globalAlpha = .7; for (const x of [-20, 0, 20]) L('#bfe8f4', 2, [x * .4, -60, x * 2, -16]); c.globalAlpha = 1; });
  },
  louvre: () => {
    const st = '#e2d8c0', rf = '#6f7a86'; R(st, -330, -84, 660, 84); for (let x = -320; x < 330; x += 22) { R('#6f8aa3', x + 4, -70, 10, 18); R('#6f8aa3', x + 4, -38, 10, 22); } Pg(rf, [-336, -84, -320, -104, 320, -104, 336, -84]);
    for (const x of [-300, 0, 300]) { R(st, x - 34, -114, 68, 30); Pg(rf, [x - 38, -114, x - 20, -138, x + 20, -138, x + 38, -114]); }
    Pg('rgba(150,190,215,.9)', [-84, 0, 0, -84, 84, 0]); for (let k = 1; k < 8; k++) L('rgba(255,255,255,.6)', 1, [-84 + k * 10.5, -k * 10.5, 84 - k * 10.5, -k * 10.5]); for (let k = 1; k < 8; k++) L('rgba(255,255,255,.45)', 1, [-84 + k * 21, 0, 0, -84]);
    R('#6ac0d8', -230, -6, 110, 6); R('#6ac0d8', 120, -6, 110, 6);
  },
  sheep: (t) => { for (let k = 0; k < 6; k++) { const x = -160 + k * 58 + hsh(k) * 20, b = Math.abs(Math.sin(t * 3 + k)) * (k % 2) * 2; put(x, -b, .9 + hsh(k * 3) * .3, () => { if (k % 3 === 0) c.scale(-1, 1); E('#f4f2ea', 0, -16, 16, 11); for (const [dx, dy] of [[-10, -20], [0, -24], [10, -20]]) E('#ffffff', dx, dy, 7, 6); E('#2a2a2a', 15, -20, 5, 6); L('#2a2a2a', 2.5, [-8, -8, -8, 0]); L('#2a2a2a', 2.5, [8, -8, 8, 0]); }); } },
  senanque: () => {
    const st = '#d8c8a8', rf = '#a8a090'; R(st, -120, -62, 200, 62); Pg(rf, [-126, -62, -20, -86, 86, -62]); R(st, 30, -112, 40, 50); Pg(rf, [26, -112, 50, -128, 74, -112]); for (const x of [-100, -60, -20]) arch('#5a4a3a', x, -22, 10, 22); arch('#5a4a3a', 50, -80, 8, 16);
    for (let r = 3; r >= 0; r--) for (let x = -240; x < 240; x += 14) E(r % 2 ? '#8f7cc4' : '#a08ad4', x + (r % 2) * 7, 8 - r * 6, 7, 4);
  },
  olives: () => { for (const x of [-150, -50, 60, 170]) olive(x, 0, 1.1); for (let k = 0; k < 3; k++) { const x = -100 + k * 110; R('#f2e6c8', x - 10, -20, 20, 18); R('#e0c890', x - 12, -22, 24, 4); R('#c8b070', x - 10, -10, 20, 2); } },
  abbey: () => {
    const st = '#d8d0b8'; R(st, -80, -104, 160, 104); arch('#6a6250', 0, 0, 40, 70); E('#a8b4c0', 0, -80, 16, 16); Pg(st, [-80, -104, 0, -132, 80, -104]);
    for (const x of [-62, 62]) { R(st, x - 20, -204, 40, 204); for (let y = -194; y < -24; y += 30) arch('#6a6250', x, y + 22, 10, 22); for (const dx of [-18, -6, 6, 18]) Pg(st, [x + dx - 3, -204, x + dx, -218, x + dx + 3, -204]); }
  },
  buckingham: () => {
    const st = '#e6dfcc'; R(st, -300, -104, 600, 104); R(sh(st, -14), -300, -108, 600, 6); for (let r = 0; r < 3; r++) for (let x = -290; x < 300; x += 20) R('#6f8296', x + 4, -94 + r * 28, 10, 16);
    R(st, -70, -134, 140, 30); for (const x of [-60, -36, -12, 12, 36, 60]) R(sh(st, 12), x - 4, -102, 8, 100); Pg(st, [-80, -134, 0, -154, 80, -134]); L('#888', 1.5, [0, -154, 0, -184]); R('#c8102e', 1, -184, 22, 12); R('#012169', 1, -184, 10, 6);
    R('#1c1c1c', -320, -40, 640, 3); for (let x = -318; x < 320; x += 6) L('#1c1c1c', 1.2, [x, -40, x, 0]); for (let x = -300; x <= 300; x += 100) { R('#1c1c1c', x - 3, -52, 6, 52); E('#e2b23a', x, -54, 3, 3); }
    put(390, 0, 1, () => { R('#f2efe6', -44, -40, 88, 40); R('#f2efe6', -14, -112, 28, 72); E('#e2b23a', 0, -124, 8, 12); Pg('#e2b23a', [-4, -126, -22, -142, -2, -132]); Pg('#e2b23a', [4, -126, 22, -142, 2, -132]); R('#6ac0d8', -50, -6, 100, 6); });
  },
  towerLondon: () => {
    const st = '#e0d8c4'; R(sh(st, -20), -230, -42, 460, 42); for (let x = -230; x < 230; x += 12) R(sh(st, -20), x, -50, 7, 8);
    R(st, -90, -142, 180, 142); for (let r = 0; r < 3; r++) for (const x of [-60, -20, 20, 60]) arch('#5a5248', x, -96 + r * 36, 8, 16); for (let x = -86; x < 86; x += 12) R(st, x, -150, 7, 8);
    for (const x of [-94, 74]) { R(st, x, -172, 20, 30); E('#6a7a84', x + 10, -178, 12, 14, Math.PI, TAU); L('#888', 1.5, [x + 10, -192, x + 10, -202]); }
  },
  cottage: () => {
    const w = '#f2ece0', th = '#b8a070'; R(w, -70, -50, 140, 50); for (const x of [-56, -20, 30]) { R('#3a4654', x, -40, 16, 14); L('#fff', 1, [x + 8, -40, x + 8, -26]); } R('#2f5a3a', 4, -34, 16, 34);
    c.fillStyle = th; c.beginPath(); c.moveTo(-86, -46); c.quadraticCurveTo(-62, -98, 0, -100); c.quadraticCurveTo(62, -98, 86, -46); c.fill(); E(w, -34, -64, 12, 8, Math.PI, TAU); R('#3a4654', -40, -66, 12, 8); R('#a0603a', 40, -114, 14, 26);
    for (let k = 0; k < 12; k++) E(pk(['#e5484d', '#f2b0c0', '#ffffff'], k), -70 + k * 12, -6 - hsh(k) * 10, 4, 4); for (let k = 0; k < 8; k++) E(k % 2 ? '#4f7a3a' : '#5f8a44', -210 + k * 18, -10, 14, 12);
  },
  tiananmen: () => {
    const red = '#b8322a', gold = '#e2a92e'; R(red, -230, -82, 460, 82); for (const x of [-120, -60, 0, 60, 120]) arch('#3a1a16', x, 0, x === 0 ? 30 : 22, x === 0 ? 52 : 40); R('#d8d0c0', -240, -86, 480, 6);
    R(red, -170, -132, 340, 46); for (let x = -164; x < 170; x += 16) R('#8a1f1a', x, -128, 5, 42); Pg(gold, [-200, -130, -176, -150, 176, -150, 200, -130]); R(red, -140, -166, 280, 16); Pg(gold, [-176, -162, -150, -182, 150, -182, 176, -162]); R(gold, -150, -186, 300, 4);
    R('#f2f0ea', -200, -6, 400, 6); for (let x = -196; x < 200; x += 8) R('#e2ddd0', x, -12, 3, 6);
    for (const x of [-290, 290]) { R('#f2f0ea', x - 6, -154, 12, 154); E('#f2f0ea', x, -154, 16, 5); R('#f2f0ea', x - 22, -130, 44, 6); }
  },
  hall: () => {
    const red = '#b8322a', gold = '#e2a92e', mar = '#f2f0ea'; for (let r = 0; r < 3; r++) { R(mar, -260 + r * 20, -14 - r * 14, 520 - r * 40, 14); for (let x = -258 + r * 20; x < 262 - r * 20; x += 8) R('#d8d4c8', x, -20 - r * 14, 3, 6); }
    R(red, -170, -112, 340, 70); for (let x = -164; x < 170; x += 20) { R('#8a1f1a', x, -108, 6, 66); R('#d9a441', x + 8, -98, 10, 40); } Pg(gold, [-212, -110, -180, -140, 180, -140, 212, -110]); R(red, -140, -154, 280, 16); Pg(gold, [-180, -152, -150, -178, 150, -178, 180, -152]); R(gold, -150, -182, 300, 4);
  },
  drumTower: () => {
    const red = '#a83228', rf = '#4a5058'; R('#9a8a7a', -110, -72, 220, 72); arch('#3a2a20', 0, 0, 40, 48); arch('#3a2a20', -62, 0, 26, 36); arch('#3a2a20', 62, 0, 26, 36);
    R(red, -90, -122, 180, 50); for (let x = -86; x < 90; x += 14) R('#7a1f1a', x, -120, 4, 48); Pg(rf, [-120, -120, -100, -138, 100, -138, 120, -120]); R(red, -70, -152, 140, 16); Pg(rf, [-100, -150, -76, -172, 76, -172, 100, -150]); R('#3f8a6a', -90, -126, 180, 4); TF('鼓楼', 0, -144, 8, '#f2c230');
  },
  cormorant: (t) => {
    c.save(); c.translate(0, Math.sin(t * 2) * 2); for (let k = 0; k < 6; k++) R('#8a9a4a', -54, -8 + k * 1.5, 108, 2);
    put(0, -8, 1, () => { L('#3a3a3a', 3, [-4, 0, -4, -20]); L('#3a3a3a', 3, [4, 0, 4, -20]); RR('#3a5a8a', -7, -40, 14, 22, 3); E('#e8c890', 0, -46, 5, 5); Pg('#d9c27a', [-12, -48, 0, -58, 12, -48]); L('#6b5040', 2, [6, -34, 40, -60]); });
    for (const x of [-40, -24, 34]) { E('#1c1c1c', x, -14, 7, 4); E('#1c1c1c', x + 6, -20, 2.5, 4); L('#e2b23a', 1.5, [x + 7, -22, x + 11, -21]); } E('rgba(255,220,140,.8)', -50, -30, 5, 6); L('#5a4030', 1.5, [-50, -24, -50, -8]); c.restore();
  },
  buffalo: () => { E('rgba(80,140,170,.5)', 0, -2, 130, 6); for (const [x, s] of [[-60, 1], [60, .85]]) put(x, 0, s, () => { const b = '#4a4a4a'; E(b, 0, -26, 30, 16); R(b, -24, -18, 6, 18); R(b, 18, -18, 6, 18); E(b, 30, -32, 10, 9); c.strokeStyle = '#8a8478'; c.lineWidth = 3; c.beginPath(); c.arc(30, -42, 10, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }); },
  terraces: () => {
    for (let r = 0; r < 8; r++) { const w = 270 - r * 28, y = -r * 15; c.fillStyle = r % 2 ? '#7aa65a' : '#8ab66a'; c.beginPath(); c.ellipse(0, y, w, 16, 0, Math.PI, TAU); c.fill(); L('rgba(200,230,240,.6)', 1.5, [-w * .9, y - 3, w * .9, y - 3]); }
    put(150, -14, .9, () => { R('#8a6a48', -24, -32, 48, 22); Pg('#5a4a3a', [-30, -32, 0, -48, 30, -32]); for (const x of [-20, 0, 20]) L('#6b5040', 2, [x, -10, x, 0]); });
  },
  pagodas: () => { E('rgba(80,150,180,.6)', 0, -2, 200, 8); for (const [x, col, n] of [[-60, '#e2b23a', 9], [60, '#c8ccd0', 7]]) { for (let k = 0; k < n; k++) { const w = 30 - k * 2, y = -k * 18; R(col, x - w / 2, y - 18, w, 16); Pg(sh(col, -30), [x - w / 2 - 8, y - 16, x, y - 24, x + w / 2 + 8, y - 16]); } L(col, 2, [x, -n * 18, x, -n * 18 - 16]); } },
  geunjeong: () => {
    const wood = '#b8322a', g = '#3f8a6a', rf = '#4a4e54', st = '#d8d4c8'; for (let r = 0; r < 2; r++) R(st, -230 + r * 20, -16 - r * 16, 460 - r * 40, 16); for (let x = -226; x < 230; x += 8) R('#c8c4b8', x, -22, 3, 6);
    R(wood, -150, -112, 300, 80); for (let x = -146; x < 150; x += 24) R('#d8c890', x + 4, -102, 14, 60); R(g, -150, -116, 300, 6);
    const roof = (w, y, h) => { c.fillStyle = rf; c.beginPath(); c.moveTo(-w - 50, y); c.quadraticCurveTo(-w - 10, y - 8, -w, y - h); c.lineTo(w, y - h); c.quadraticCurveTo(w + 10, y - 8, w + 50, y); c.quadraticCurveTo(0, y - 16, -w - 50, y); c.fill(); };
    roof(150, -110, 26); R(wood, -110, -162, 220, 26); R(g, -110, -166, 220, 5); roof(110, -160, 26);
  },
  gyeonghoeru: (t) => {
    R('#5a9ab8', -270, -14, 540, 14); for (let k = 0; k < 8; k++) L('rgba(255,255,255,.5)', 1.5, [-240 + k * 64 + Math.sin(t + k) * 4, -7, -226 + k * 64 + Math.sin(t + k) * 4, -7]);
    R('#c8c4b8', -180, -24, 360, 10); for (let x = -170; x <= 170; x += 28) R('#d8d4c8', x - 5, -86, 10, 62); R('#b8322a', -186, -110, 372, 26); for (let x = -180; x < 186; x += 14) R('#3f8a6a', x, -104, 8, 14);
    c.fillStyle = '#4a4e54'; c.beginPath(); c.moveTo(-232, -106); c.quadraticCurveTo(-192, -116, -182, -142); c.lineTo(182, -142); c.quadraticCurveTo(192, -116, 232, -106); c.quadraticCurveTo(0, -124, -232, -106); c.fill();
  },
  haeundae: (t) => {
    R('#f2e2b8', -300, -10, 600, 10); for (let k = 0; k < 9; k++) { const x = -260 + k * 64, col = pk(['#e5484d', '#2f7fd6', '#f2b544', '#2f9d5c', '#ffffff'], k); L('#888', 2, [x, -6, x, -50]); c.fillStyle = col; c.beginPath(); c.moveTo(x - 26, -44); c.quadraticCurveTo(x, -66, x + 26, -44); c.fill(); }
    for (let k = 0; k < 6; k++) put(-210 + k * 80, -4, .8, () => person(k + 90, t, 'tourist', .3));
  },
  gamHouses: () => { for (let r = 0; r < 5; r++) for (let k = 0; k < 10; k++) { const x = -250 + k * 50 + (r % 2) * 25; if (Math.abs(x + 22) > 250 - r * 40) continue; const y = -r * 26, col = pk(['#f2a0a0', '#a0d0f2', '#f2e0a0', '#b0e0b0', '#e0b0f0', '#f2c090', '#ffffff', '#f2b0d0'], k * 7 + r * 3); R(col, x, y - 26, 44, 26); R(pk(['#4a7ab0', '#5a9a8a', '#c86a5a', '#e0a040'], k + r * 5), x - 2, y - 28, 48, 4); R('#3a4654', x + 8, y - 20, 8, 8); R('#3a4654', x + 26, y - 20, 8, 8); } },
  coastJeju: (t) => {
    R('#3fa0c8', -300, -20, 600, 20); for (let k = 0; k < 9; k++) E(k % 2 ? '#2a2a28' : '#3a3a36', -260 + k * 64, -4, 30 + hsh(k) * 16, 12);
    for (let k = 0; k < 4; k++) { const x = -150 + k * 90 + Math.sin(t * .6 + k) * 6, b = Math.sin(t * 2 + k) * 1.5; E('#f08a24', x, -22 + b, 7, 6); R('#1c1c1c', x + 12, -24 + b, 8, 5); E('#1c1c1c', x + 16, -26 + b, 4, 4); }
  },
  canola: () => { for (let r = 3; r >= 0; r--) for (let x = -260; x < 260; x += 10) { L('#5f8a3a', 1.5, [x + r * 3, 0, x + r * 3, -14 - r * 8]); E('#f2d630', x + r * 3, -16 - r * 8, 5, 4); } },
  camel: (t) => { const ph = t * 4, b = '#c8a070'; for (const [x, s] of [[-20, 1], [10, -1], [24, 1], [-10, -1]]) L(b, 5, [x, -40, x + s * Math.sin(ph) * 5, 0]); E(b, 2, -48, 30, 14); E(sh(b, -10), -4, -62, 12, 10); L(b, 7, [26, -50, 38, -72]); E(b, 42, -74, 8, 5); E('#2a2a2a', 44, -76, 1.2, 1.2); },
  turtle: (t) => put(0, -10, 1.2, () => { E('rgba(255,255,255,.4)', 0, 2, 30, 3); E('#3a7a5a', 0, -6, 18, 10); E('#5a9a6a', 0, -8, 12, 6); c.save(); c.translate(10, -2); c.rotate(Math.sin(t * 3) * .5); E('#4a8a5a', 6, 0, 8, 3); c.restore(); E('#4a8a5a', 20, -8, 5, 4); }),
  coralCay: (t) => { E('#7fd6e0', 0, -2, 210, 10); E('#f6ecd0', 0, -6, 140, 14, Math.PI, TAU); palm(-40, -10, 1.1, t); palm(30, -12, 1.3, t + 1); palm(80, -8, .9, t + 2); for (let k = 0; k < 5; k++) E(pk(['#f28c7a', '#f2b544', '#b48af2'], k), -170 + k * 80, 2, 10, 4); },
  whale: (t) => { const u = (t * .25) % 1, up = Math.sin(u * Math.PI); if (up > .05) { c.globalAlpha = Math.min(1, up * 2); Pg('#3a4a5a', [-4, 0, -6, -30 * up, -30, -44 * up, -10, -38 * up, 0, -34 * up, 10, -38 * up, 30, -44 * up, 6, -30 * up, 4, 0]); c.globalAlpha = 1; } for (let k = 0; k < 5; k++) E('rgba(255,255,255,.6)', -20 + k * 10, -2, 6, 2); },
  emu: (t) => { for (let k = 0; k < 2; k++) put(k * 60, 0, 1 - k * .15, () => { const ph = t * 6 + k; L('#6a5a48', 2.5, [0, -36, -6 + Math.sin(ph) * 8, 0]); L('#6a5a48', 2.5, [2, -36, 6 - Math.sin(ph) * 8, 0]); E('#5a4a3a', 0, -44, 18, 13); L('#6a5a48', 4, [12, -48, 18, -76]); E('#4a6a8a', 20, -78, 5, 4); L('#2a2a2a', 1.5, [24, -78, 28, -77]); }); },
  windmill: (t) => {
    L('#8a8f99', 3, [-14, 0, -2, -110]); L('#8a8f99', 3, [14, 0, 2, -110]); for (let y = -20; y > -100; y -= 20) L('#8a8f99', 1.5, [-12 - y * .1, y, 12 + y * .1, y - 20]);
    c.save(); c.translate(0, -114); c.rotate(t * 1.5); for (let k = 0; k < 16; k++) { c.rotate(TAU / 16); R('#d8dce2', 2, -2, 22, 4); } c.restore(); E('#8a8f99', 0, -114, 4, 4); Pg('#c8ccd2', [4, -116, 40, -122, 40, -108]);
    R('#a8b0b8', 30, -40, 54, 40); for (let y = -36; y < 0; y += 6) L('#8a929a', 1, [30, y, 84, y]);
  },
  homestead: () => {
    R('#f2ece0', -90, -50, 180, 50); Pg('#a8b0b8', [-112, -50, -80, -86, 80, -86, 112, -50]); for (let x = -100; x < 110; x += 8) L('#8a929a', 1, [x, -52, x * .73, -86]); R('#a8b0b8', -112, -54, 224, 4);
    for (let x = -100; x <= 100; x += 25) R('#f2ece0', x - 2, -50, 4, 50); for (const x of [-60, 30]) { R('#3a4654', x, -38, 24, 20); R('#2f6a4a', x - 6, -38, 5, 20); R('#2f6a4a', x + 25, -38, 5, 20); } R('#6b4a2e', -10, -36, 20, 36);
    R('#a8b0b8', 130, -60, 30, 40); E('#a8b0b8', 145, -60, 15, 5); for (const x of [132, 158]) L('#8a929a', 2, [x, -20, x, 0]);
  },
});

// ---------------------------------------------------------------- 行きかう 車・人・船（BAND）
// y: 足もとの 画面の 高さ　pf: うごく 割合　sp: 間かく(m)　v: 速さ(m/s・両方向)　s: 大きさ　dens: 出る わりあい　one: かた方向だけ
const CARJP = ['#f2f2f2', '#2a2a2a', '#c0392b', '#9aa0a6', '#2f6fd0', '#e8e2d0', '#3a5a4a', '#f2f2f2'];
export const BAND = {
  tramJP: { y: 283, pf: .6, sp: 240, v: 6.5, s: .8, dens: 1, f: (i, t) => tramDraw(t) },
  carsJP: { y: 282, pf: .6, sp: 22, v: 10, s: .6, dens: .5, f: i => car(pk(CARJP, i), pk(['sedan', 'kei', 'van', 'mini', 'sedan', 'kei'], i + 1)) },
  walkJP: { y: 290, pf: .75, sp: 5, v: 1.3, s: .74, dens: .4 },
  bikeJP: { y: 289, pf: .72, sp: 16, v: 4, s: .7, dens: .4, f: (i, t) => bike(i, t) },
  yukata: { y: 290, pf: .75, sp: 4.5, v: 1, s: .74, dens: .6, walk: 'yukata' },
  rickshaw: { y: 288, pf: .72, sp: 70, v: 2.2, s: .72, dens: .7, f: (i, t) => rickshaw(i, t) },
  botchan: { y: 283, pf: .6, sp: 320, v: 4, s: .9, dens: 1, one: true, f: (i, t) => MID.botchan(t) },
  taxiNY: { y: 282, pf: .6, sp: 17, v: 11, s: .6, dens: .7, f: i => hsh(i * 3) < .6 ? taxi() : car(pk(['#2a2a2a', '#f2f2f2', '#2f4f7a', '#8a8f99', '#c0392b'], i), pk(['sedan', 'van'], i + 1)) },
  walkCity: { y: 290, pf: .75, sp: 4.5, v: 1.4, s: .74, dens: .5 },
  tourists: { y: 290, pf: .75, sp: 5, v: 1.1, s: .74, dens: .5, walk: 'tourist' },
  ferryNY: { y: 270, pf: .45, sp: 280, v: 4, s: .9, dens: 1, f: () => ferry('#f08a24', '#ffffff') },
  sail: { y: 274, pf: .5, sp: 70, v: 2.5, s: .7, dens: .6, f: (i, t) => sailboat(i, t) },
  rv: { y: 282, pf: .6, sp: 60, v: 14, s: .6, dens: .7, f: i => i % 3 ? camper(i) : car(pk(['#c0392b', '#f2f2f2', '#2f7fd6'], i)) },
  cableCar: { y: 283, pf: .6, sp: 130, v: 4, s: .8, dens: 1, f: (i, t) => cableCar(i, t) },
  carsUS: { y: 282, pf: .6, sp: 20, v: 12, s: .6, dens: .55, f: i => car(pk(['#e5484d', '#2f7fd6', '#f2f2f2', '#2a2a2a', '#f2b544', '#5ab0c8'], i), pk(['sedan', 'van', 'conv', 'sedan'], i + 1)) },
  surf: { y: 290, pf: .75, sp: 9, v: 1.2, s: .74, dens: .5, walk: 'tourist' },
  vespa: { y: 284, pf: .62, sp: 14, v: 9, s: .64, dens: .55, f: (i, t) => hsh(i * 5) < .55 ? vespa(i, t) : car(pk(['#e8e2d0', '#e5484d', '#6fc3b8', '#f2f2f2', '#2f4f7a'], i), 'mini') },
  carsEU: { y: 282, pf: .6, sp: 18, v: 11, s: .6, dens: .55, f: (i, t) => hsh(i * 5) < .25 ? vespa(i, t) : car(pk(['#2a2a2a', '#f2f2f2', '#8a8f99', '#2f4f7a', '#c0392b', '#e8e2d0'], i), pk(['mini', 'sedan', 'van'], i + 1)) },
  gondolas: { y: 280, pf: .55, sp: 28, v: 1.4, s: .8, dens: .55, f: (i, t) => MID.gondola(t + i) },
  vaporetto: { y: 276, pf: .5, sp: 170, v: 4, s: .8, dens: 1, f: () => vaporetto() },
  bateau: { y: 276, pf: .5, sp: 150, v: 3.5, s: .8, dens: 1, f: () => bateau() },
  london: { y: 282, pf: .6, sp: 24, v: 9, s: .62, dens: .65, f: i => hsh(i * 3) < .45 ? MID.bus() : hsh(i * 7) < .6 ? car('#1c1c1e', 'cab') : car(pk(['#f2f2f2', '#8a8f99', '#2f4f7a'], i)) },
  thames: { y: 274, pf: .5, sp: 130, v: 3.5, s: .8, dens: .85, f: i => i % 2 ? ferry('#1b2847', '#f2f2f2') : riverBoat(i) },
  guards: { y: 289, pf: .75, sp: 45, v: 1.2, s: .78, dens: 1, one: true, f: (i, t) => { for (let k = 0; k < 4; k++) put(k * 18 - 27, 0, 1, () => person(k, t, 'guard', .8)); } },
  bikesCN: { y: 286, pf: .66, sp: 10, v: 4, s: .66, dens: .5, f: (i, t) => hsh(i * 3) < .3 ? rickshaw(i, t, true) : bike(i, t) },
  huangpu: { y: 272, pf: .5, sp: 120, v: 3, s: .85, dens: 1, f: (i, t) => cruiseCN(i, t) },
  rafts: { y: 278, pf: .55, sp: 60, v: 1.6, s: .8, dens: .7, f: (i, t) => MID.raft(t + i) },
  seoulBus: { y: 282, pf: .6, sp: 22, v: 10, s: .6, dens: .6, f: i => hsh(i * 3) < .35 ? bus(pk(['#2f6fd0', '#3f9a4a', '#e5484d'], i), '#ffffff') : car(pk(['#f2f2f2', '#2a2a2a', '#8a8f99', '#2f4f7a'], i), pk(['sedan', 'van'], i + 1)) },
  hanbok: { y: 290, pf: .75, sp: 4.5, v: 1, s: .74, dens: .55, walk: 'hanbok' },
  guardKR: { y: 289, pf: .75, sp: 70, v: 1, s: .78, dens: 1, one: true, f: (i, t) => { for (let k = 0; k < 3; k++) put(k * 20 - 20, 0, 1, () => person(k + 3, t, 'guardKR', .7)); } },
  yachts: { y: 274, pf: .5, sp: 80, v: 3, s: .75, dens: .6, f: (i, t) => sailboat(i, t) },
  ferrySyd: { y: 272, pf: .5, sp: 180, v: 4, s: .85, dens: 1, f: () => ferry('#2f6a4a', '#f2e6b8') },
  utes: { y: 284, pf: .6, sp: 90, v: 13, s: .6, dens: .6, f: i => car(pk(['#f2f2f2', '#c0392b', '#e8e2d0'], i), 'kei') },
};

// ---------------------------------------------------------------- 道ばた（追加）。[間かく(m), 絵(番号, t)]
const SW = 14 * 16 / 1.15; // 電柱の 間かく（画面・近景の 大きさで わる）
Object.assign(NEAR, {
  poles: [14, (i) => {
    L('#8f8f8a', 6, [0, 0, 0, -152]); R('#6a6a66', -16, -142, 32, 3); R('#6a6a66', -11, -128, 22, 3); for (const x of [-14, -6, 6, 14]) E('#e8e8e4', x, -144, 1.6, 2);
    if (i % 3 === 0) { RR('#9aa0a6', 4, -120, 13, 20, 3); R('#8a9098', 6, -100, 9, 2); } if (i % 4 === 1) { R('#f2f2f2', -6, -64, 12, 30); R('#2f7fd6', -6, -64, 12, 6); TF('文京', 0, -48, 5.5, '#2a2a2a'); }
    c.strokeStyle = 'rgba(40,40,40,.75)'; c.lineWidth = 1; for (const [x, y, sg] of [[-14, -144, 14], [14, -144, 12], [-10, -128, 16]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(SW / 2 + x, y + sg, SW + x, y); c.stroke(); }
  }],
  vend: [31, (i) => { for (let k = 0; k < 2; k++) { const x = -26 + k * 27, col = pk(['#e5484d', '#2f7fd6', '#f2f2f2', '#2f9d5c'], i * 2 + k); RR(col, x, -52, 25, 52, 2); R('#f4f4f0', x + 3, -48, 19, 22); for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) RR(pk(['#e5484d', '#f2b544', '#2f9d5c', '#2f7fd6', '#8a5a3a', '#f2f2f2'], q + r * 4 + i), x + 4 + q * 4.6, -46 + r * 7, 3.6, 6, 1); R('#2a2a2a', x + 6, -18, 13, 4); } }],
  bikesJP: [27, (i) => { for (let k = 0; k < 3; k++) put(-24 + k * 18, 0, .7, () => { c.strokeStyle = '#2a2a2a'; c.lineWidth = 2.5; for (const x of [-14, 14]) { c.beginPath(); c.arc(x, -10, 10, 0, TAU); c.stroke(); } L(pk(['#e5484d', '#f2f2f2', '#2f7fd6', '#f2b544', '#2a2a2a'], i * 3 + k), 3, [-14, -10, -2, -10, 6, -26, -6, -26, -2, -10]); L('#333', 2.5, [14, -10, 10, -30, 16, -32]); R('#2a2a2a', -10, -30, 10, 3); R('#8a9098', 10, -26, 8, 6); }); }],
  postJP: [47, () => { R('#3a3a3a', -3, -24, 6, 24); RR('#d8282a', -11, -58, 22, 36, 5); E('#d8282a', 0, -58, 11, 6, Math.PI, TAU); R('#2a2a2a', -7, -48, 14, 2); TF('〒', 0, -36, 9, '#fff'); }],
  busStopJP: [61, () => { R('#8a9098', -2, -84, 4, 84); E('#ffffff', 0, -86, 13, 13); ring('#2f7fd6', 3, 0, -86, 13); TF('バス', 0, -86, 7, '#2f7fd6', FR, 900); RR('#f2f2f2', -8, -66, 16, 26, 2); R('#3a4654', -5, -62, 10, 14); RR('#8a9098', -28, -26, 22, 4, 2); }],
  sakuraN: [11, (i, t) => sakura(0, 0, 1.05 + hsh(i) * .2, t)],
  sakuraS: [29, (i, t) => sakura(0, 0, 1.05 + hsh(i) * .2, t)],
  pinesS: [17, (i) => pine(0, 0, 1 + hsh(i) * .25)],
  cypressS: [15, (i) => cypress(0, 0, .9 + hsh(i) * .4)],
  bambooS: [11, (i) => NEAR.bamboo[1](i)],
  retroLamp: [9, () => { R('#2a2a2a', -3, -86, 6, 86); R('#2a2a2a', -7, -6, 14, 6); R('#2a2a2a', -7, -88, 14, 4); RR('rgba(255,236,170,.95)', -8, -106, 16, 18, 3); c.strokeStyle = '#2a2a2a'; c.lineWidth = 1.5; c.strokeRect(-8, -106, 16, 18); Pg('#2a2a2a', [-11, -106, 0, -116, 11, -106]); }],
  planters: [8, (i) => { R('#8a6a48', -16, -16, 32, 16); for (let k = 0; k < 5; k++) E(pk(['#e5484d', '#f2b544', '#e48fb0', '#ffffff', '#b48af2'], i + k), -12 + k * 6, -20 - hsh(i + k) * 4, 4, 4); E('#5f8a44', 0, -16, 16, 4); }],
  benchArc: [12, (i) => { R('#8a6a48', -24, -16, 48, 4); R('#8a6a48', -24, -26, 48, 3); L('#5a5a5a', 2, [-20, -12, -20, 0]); L('#5a5a5a', 2, [20, -12, 20, 0]); if (i % 2) put(8, -14, .9, () => sitter(i)); }],
  hydrant: [17, () => { R('#c0392b', -6, -20, 12, 20); E('#c0392b', 0, -20, 6, 4); R('#a82a1f', -9, -16, 18, 4); R('#c0392b', -8, -2, 16, 2); }],
  hotdog: [41, (i) => { RR('#c8ccd0', -30, -34, 60, 30, 3); R('#f2c230', -30, -34, 60, 6); TF('HOT DOGS', 0, -24, 6, '#c0392b', FA, 900); for (const x of [-20, 20]) { E('#2a2a2a', x, -4, 5, 5); } L('#888', 2, [0, -34, 0, -66]); c.fillStyle = pk(['#2f7fd6', '#c0392b', '#f2c230'], i); c.beginPath(); c.moveTo(-34, -60); c.quadraticCurveTo(0, -82, 34, -60); c.fill(); }],
  phonebox: [19, () => { R('#c8102e', -11, -78, 22, 78); E('#c8102e', 0, -78, 11, 4, Math.PI, TAU); R('#1c1c1c', -9, -72, 18, 5); TF('TELEPHONE', 0, -69.5, 3.5, '#fff', FA, 700); for (let y = -62; y < -12; y += 9) for (const x of [-8, 0]) R('#dfe8ee', x + 1, y, 6, 7); }],
  postUK: [29, () => { RR('#c8102e', -9, -50, 18, 50, 3); E('#c8102e', 0, -50, 11, 6); R('#1c1c1c', -6, -40, 12, 2); R('#e2b23a', -3, -32, 6, 4); R('#1c1c1c', -10, -2, 20, 2); }],
  metro: [43, () => { L('#2f5a3a', 3, [-20, 0, -20, -70]); L('#2f5a3a', 3, [20, 0, 20, -70]); E('#e86a2a', -20, -74, 4, 6); E('#e86a2a', 20, -74, 4, 6); RR('#f2e6b8', -26, -68, 52, 10, 3); TF('MÉTROPOLITAIN', 0, -63, 4, '#2f5a3a', FS, 700); R('#2f5a3a', -24, -30, 48, 2); }],
  stonepines: [12, (i) => stonePine(0, 0, .9 + hsh(i) * .3)],
  cactus: [10, (i) => { if (i % 2) saguaro(0, 0, .7 + hsh(i) * .3); else { E('#a8552d', 0, -8, 16 + hsh(i) * 12, 10); E('#c46a3a', -4, -12, 10, 6); } }],
  surfboards: [17, (i) => { for (let k = 0; k < 4; k++) RR(pk(['#e5484d', '#f2b544', '#2f7fd6', '#ffffff', '#2fb5c8'], i + k), -18 + k * 10, -60 + hsh(i + k) * 8, 8, 56, 4); R('#8a6a48', -22, -22, 44, 3); }],
  olivesN: [12, (i) => olive(0, 0, .8 + hsh(i) * .3)],
  hanokWall: [5, () => { R('#6a6e74', -14, -18, 28, 18); for (let y = -16; y < 0; y += 5) L('#8a8e92', 1, [-14, y, 14, y]); R('#4a4e54', -16, -22, 32, 4); }],
  flowers: [5, (i) => { for (let k = 0; k < 4; k++) { L('#5f8a3a', 1.5, [-8 + k * 5, 0, -8 + k * 5, -10]); E(pk(['#e5484d', '#f2b544', '#ffffff', '#e48fb0', '#b48af2'], i + k), -8 + k * 5, -12, 3, 3); } }],
  roosign: [47, () => { L('#8a8f99', 3, [0, 0, 0, -60]); c.save(); c.translate(0, -72); c.rotate(Math.PI / 4); RR('#f2c230', -14, -14, 28, 28, 3); c.restore(); put(0, -72, .4, () => { E('#1c1c1c', 0, 0, 14, 9); E('#1c1c1c', 12, -12, 5, 7); L('#1c1c1c', 4, [-10, 4, -24, 10]); L('#1c1c1c', 3, [4, 6, 12, 16]); }); }],
  spinifex: [6, (i) => { for (let k = 0; k < 7; k++) L(k % 2 ? '#b8a040' : '#9a8a38', 1.5, [0, 0, -14 + k * 4.5, -14 - hsh(i + k) * 8]); }],
  fenceW: [6, () => { R('#a8885a', -2, -30, 4, 30); L('#a8885a', 2, [-30, -24, 30, -24]); L('#a8885a', 2, [-30, -12, 30, -12]); }],
});

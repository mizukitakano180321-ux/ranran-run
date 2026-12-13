// おばけ迷路：夜の 共通講義棟B から にげだす、一人称の 3D 鬼ごっこ。
// もとは「ESCAPE GHOST 3D」。迷路の 作りかた・お化けの 動き（CPU）・カメラの 動きの 読みかた・お化けの 絵は そのまま つかう。
// らんらんRUN に 入れるため、かべを 夜の 講義棟（ろうか・教室の ドア・まど・けいじ板・消火栓）に して、出口を「非常口」に した。
// ひとりで（お化けは コンピューター）か、へや番号で 2人 オンライン（逃げる人 と お化け。ラウンドごとに 役わり こうたい）。
// openGhost(opts, onExit)：opts.reward(ec, ep)、onExit(res, hide) は 画面を もどす 側が よぶ。
import { Room, NET_OK } from './net.js';

// ===== 設定（もとの ゲームと 同じ） =====
const CFG = {
  SPEED: .65, GRACE: 5, TIME: 180, STEP: 60, MAXS: 150, GHOSTBOOST: .92, AI: 95, AI_VAR: .5, SIGHT: 8, SIGHT_ANG: 1.2, LOSE: 3,
  THRESH: 3, COOLDOWN: 220, WALK: 60, TURN: 2.6, TURN_DEAD: .25, FULLMAP: true, RADAR: 4,
};
const PRIZE_SOLO = { ec: 30, ep: 15 }, PRIZE_NET = { ec: 20, ep: 10 };
const $ = s => document.querySelector(s);
let W = 800, H = 600, PS = 600, fs = 1; // 画面の 大きさ（スマホの たて画面では 正方形）。PS は かべの 高さの もと、fs は 文字の 大きさ
const fz = n => Math.round(n * fs);
const CW = 12, CH = 9, GW = CW * 2 + 1, GH = CH * 2 + 1, T = 30, R = 8, EX = (GW - 2) * T + T / 2, EY = (GH - 2) * T + T / 2;
const inArtifact = () => { try { return !!(window.claude && window.claude.use) || /claude\.ai$|claudeusercontent\.com$/.test(location.hostname); } catch (e) { return false; } };
const KEY = 'ranran-ghost';

let C, g, V, sm, sg, wired = false, raf = 0, opts = null, onExit = null, open = false;
let tc = 0, ai = {}, ang = 0, seen = new Uint8Array(GW * GH), M = null, mud = [], seed = 0, role = 'run', net = false, isHost = false, st = 'off', t = 0, win = '', endT = 0, flash = 0;
let me = { x: 0, y: 0, s: 0 }, op = { x: 0, y: 0, tx: 0, ty: 0 }, lastSide = -1, last = [0, 0], sendT = 0, beatT = 0;
let cam = false, camOn = false, prev = null, en = [0, 0], th = CFG.THRESH, ac = null, netMsg = '', muted = false, kscale = 1;
let room = null, round = 0, peerId = '', autoT = 0, rounds = 0, wins = 0, got = null, lastTs = 0, sumEc = 0, sumEp = 0;
const keys = {}, pad = { L: false, R: false };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) camOn = !!s.cam; } catch (e) { /* ignore */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ cam: camOn })); } catch (e) { /* ignore */ } };

// ===== 迷路（seed が 同じなら 同じ 迷路。オンラインでは 2人に 同じ seed を わたす） =====
function rng(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function genMaze(sd) {
  const r = rng(sd);
  M = Array.from({ length: GH }, () => Array(GW).fill(1));
  const stk = [[1, 1]]; M[1][1] = 0;
  while (stk.length) {
    const [x, y] = stk[stk.length - 1];
    const d = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => { const nx = x + a, ny = y + b; return nx > 0 && ny > 0 && nx < GW - 1 && ny < GH - 1 && M[ny][nx]; });
    if (!d.length) { stk.pop(); continue; }
    const [a, b] = d[r() * d.length | 0]; M[y + b / 2][x + a / 2] = 0; M[y + b][x + a] = 0; stk.push([x + a, y + b]);
  }
  for (let i = 0; i < 40; i++) { // かべを 少し こわして 行き止まりだけに ならないように
    const x = 1 + (r() * (GW - 2) | 0), y = 1 + (r() * (GH - 2) | 0);
    if (M[y][x] && (x + y) % 2 === 1 && ((M[y][x - 1] === 0 && M[y][x + 1] === 0) || (M[y - 1][x] === 0 && M[y + 1][x] === 0))) M[y][x] = 0;
  }
  mud = [];
  for (let i = 0; i < 18; i++) { // 雨もりの 水たまり（ふむと 半分の 速さ）
    const x = 1 + (r() * (GW - 2) | 0), y = 1 + (r() * (GH - 2) | 0);
    if (!M[y][x] && !(x < 4 && y < 4) && !(x > GW - 5 && y > GH - 5)) mud.push([x, y]);
  }
}
const tile = p => [p.x / T | 0, p.y / T | 0];
const inMud = p => { const [a, b] = tile(p); return mud.some(([x, y]) => x === a && y === b); };
const isOpen = (x, y) => { const tx = x / T | 0, ty = y / T | 0; return M[ty] && M[ty][tx] === 0; };
function tryMove(p, dx, dy) {
  const ok = (x, y) => isOpen(x - R, y - R) && isOpen(x + R, y - R) && isOpen(x - R, y + R) && isOpen(x + R, y + R);
  if (ok(p.x + dx, p.y)) p.x += dx;
  if (ok(p.x, p.y + dy)) p.y += dy;
}
function nextTile(sx, sy, tx, ty) { // CPU お化け用：はば優先 探索
  const k = (x, y) => y * GW + x, q = [[sx, sy]], par = {}; par[k(sx, sy)] = -1;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]; if (x === tx && y === ty) break;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + a, ny = y + b;
      if (M[ny] && M[ny][nx] === 0 && par[k(nx, ny)] === undefined) { par[k(nx, ny)] = k(x, y); q.push([nx, ny]); }
    }
  }
  let c = k(tx, ty); if (par[c] === undefined || par[c] === -1) return [tx, ty];
  while (par[c] !== k(sx, sy)) c = par[c];
  return [c % GW, (c / GW) | 0];
}

// ===== 夜の 講義棟の かべ（128×128 の 絵を 縦 1列ずつ はる） =====
const TEX = [];
function mkTex(fn) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); base(x); fn(x); return c; }
function base(x) {
  x.fillStyle = '#d9d3c2'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, 128, 6); // 天じょうの かげ
  x.fillStyle = '#6f8293'; x.fillRect(0, 86, 128, 36); x.fillStyle = '#56697a'; x.fillRect(0, 86, 128, 4); // こしかべ
  x.fillStyle = '#3b4652'; x.fillRect(0, 122, 128, 6); // はばき
  for (let i = 0; i < 220; i++) { x.fillStyle = `rgba(0,0,0,${.02 + (i % 5) * .012})`; x.fillRect((i * 53) % 128, (i * 97) % 86, 2, 2); }
  x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, 1, 128); // 目地
}
function makeTex() {
  if (TEX.length) return;
  TEX.push(mkTex(() => {})); // 0 ふつうの かべ
  for (const n of ['B103', 'B104', 'B105', 'B106']) TEX.push(mkTex(x => { // 1-4 教室の ドア
    x.fillStyle = '#5d6670'; x.fillRect(28, 16, 72, 112); x.fillStyle = '#8a6a4a'; x.fillRect(32, 20, 64, 108);
    x.fillStyle = '#7a5c3e'; for (let k = 0; k < 6; k++) x.fillRect(32, 30 + k * 17, 64, 1);
    x.fillStyle = '#16202c'; x.fillRect(46, 32, 36, 28); x.fillStyle = 'rgba(150,180,210,.25)'; x.fillRect(48, 34, 8, 24);
    x.fillStyle = '#c9c9c4'; x.fillRect(84, 74, 8, 4); // とって
    x.fillStyle = '#f4f1ea'; x.fillRect(42, 4, 44, 11); x.fillStyle = '#2b3445'; x.font = '900 10px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 64, 10);
  }));
  TEX.push(mkTex(x => { // 5 まど（夜）
    x.fillStyle = '#9aa3ab'; x.fillRect(10, 14, 108, 74); const gr = x.createLinearGradient(0, 18, 0, 84); gr.addColorStop(0, '#0b1424'); gr.addColorStop(1, '#1b2a40'); x.fillStyle = gr; x.fillRect(14, 18, 100, 66);
    x.fillStyle = '#9aa3ab'; x.fillRect(62, 18, 4, 66); x.fillStyle = 'rgba(200,220,255,.18)'; x.beginPath(); x.moveTo(20, 80); x.lineTo(40, 22); x.lineTo(48, 22); x.lineTo(28, 80); x.fill();
    x.fillStyle = 'rgba(255,250,220,.75)'; x.beginPath(); x.arc(92, 34, 7, 0, 7); x.fill();
  }));
  TEX.push(mkTex(x => { // 6 けいじ板
    x.fillStyle = '#8a6136'; x.fillRect(12, 18, 104, 64); x.fillStyle = '#a77a4c'; x.fillRect(15, 21, 98, 58);
    [['#fffdf5', 20, 26, 26, 32], ['#fff4c2', 52, 24, 24, 26], ['#ffe6ec', 82, 28, 26, 30], ['#e6f4ff', 46, 54, 30, 22], ['#f6d2d2', 20, 62, 20, 16]].forEach(([c, a, b, w2, h2]) => { x.fillStyle = c; x.fillRect(a, b, w2, h2); x.fillStyle = 'rgba(43,52,69,.6)'; for (let k = 0; k < 3; k++) x.fillRect(a + 3, b + 6 + k * 6, w2 - 6, 2); x.fillStyle = '#e5484d'; x.fillRect(a + w2 / 2 - 1, b + 1, 3, 3); });
    x.fillStyle = '#7a1010'; x.font = '900 9px sans-serif'; x.fillText('うしろを 見るな', 84, 78);
  }));
  TEX.push(mkTex(x => { // 7 消火栓
    x.fillStyle = '#ff5a4a'; x.beginPath(); x.arc(64, 22, 6, 0, 7); x.fill();
    x.fillStyle = '#b72a22'; x.fillRect(38, 34, 52, 56); x.fillStyle = '#d63a30'; x.fillRect(41, 37, 46, 50);
    x.fillStyle = '#fff'; x.font = '900 12px sans-serif'; x.textAlign = 'center'; x.fillText('消火栓', 64, 66);
  }));
}
// かべの 面ごとに 絵を きめる（同じ 迷路なら いつも 同じ）
function texOf(mx, my, face) {
  const h = Math.abs(Math.sin((mx * 73.1 + my * 19.7 + face * 5.3 + seed % 997) * 12.9898) * 43758.5453) % 1;
  return h < .58 ? 0 : h < .74 ? 1 + ((mx + my + face) & 3) : h < .86 ? 5 : h < .95 ? 6 : 7;
}

// ===== カメラ（画面の 左右の 動きを 足ぶみ・うでふりと して 読む） =====
async function startCam() {
  if (cam || !camOn) return;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 320, height: 240 } });
    if (!open || !camOn) { s.getTracks().forEach(k => k.stop()); return; }
    V.srcObject = s; await V.play(); cam = true; netMsg = '';
  } catch (e) { cam = false; netMsg = 'カメラが つかえません（きょかを たしかめてね）。ボタンや キーで あそべます'; }
}
function stopCam() { cam = false; prev = null; en = [0, 0]; const s = V && V.srcObject; if (s) s.getTracks().forEach(k => k.stop()); if (V) V.srcObject = null; }
function sense() {
  if (!cam || !V || V.readyState < 2) return;
  sg.save(); sg.scale(-1, 1); sg.drawImage(V, -64, 0, 64, 48); sg.restore();
  const d = sg.getImageData(0, 0, 64, 48).data, cur = new Uint8Array(3072), a = [0, 0];
  for (let i = 0; i < 3072; i++) {
    cur[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    if (prev && Math.abs(cur[i] - prev[i]) > 28) a[(i % 64) < 32 ? 0 : 1]++; // 画面ぜんたいの 左右の 動き（うででも 足でも OK）
  }
  prev = cur; en = a.map(n => n / 1536 * 100);
}
function kick(side) {
  const gb = role === 'ghost' ? CFG.GHOSTBOOST : 1;
  me.s = Math.min(CFG.MAXS * gb * CFG.SPEED, me.s + CFG.STEP * gb * CFG.SPEED * (side === lastSide ? .5 : 1)); // 左右 こうごだと まんがく
  lastSide = side;
}

// ===== 音 =====
function initAudio() { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } }
function beat() {
  if (!ac || muted) return; const o = ac.createOscillator(), n = ac.createGain();
  o.frequency.value = 55; o.connect(n); n.connect(ac.destination);
  n.gain.setValueAtTime(.5, ac.currentTime); n.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .25);
  o.start(); o.stop(ac.currentTime + .26);
}
function scream() {
  if (!ac || muted) return; const n = ac.sampleRate * .9, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass';
  f.frequency.setValueAtTime(600, ac.currentTime); f.frequency.linearRampToValueAtTime(2400, ac.currentTime + .5);
  const n2 = ac.createGain(); n2.gain.value = .8; s.connect(f); f.connect(n2); n2.connect(ac.destination); s.start();
}
function chime() { if (!ac || muted) return; [523, 659, 784, 1046].forEach((f, i) => { const o = ac.createOscillator(), n = ac.createGain(), t0 = ac.currentTime + i * .08; o.type = 'triangle'; o.frequency.value = f; o.connect(n); n.connect(ac.destination); n.gain.setValueAtTime(.1, t0); n.gain.exponentialRampToValueAtTime(.001, t0 + .2); o.start(t0); o.stop(t0 + .21); }); }

// ===== ラウンドの 開始・終わり =====
function begin() {
  genMaze(seed); t = 0; win = ''; flash = 0; lastSide = -1; last = [0, 0]; beatT = 0; seen = new Uint8Array(GW * GH); got = null; endT = 0; netMsg = cam || !camOn ? '' : netMsg;
  ai = { mode: 'wander', lost: 0, goal: null, seen: null, face: 0, mult: 1, mt: 0, mtar: 1 };
  const rs = { x: 1 * T + T / 2, y: 1 * T + T / 2 }, gs = { x: 13 * T + T / 2, y: 9 * T + T / 2 }; // 逃げる人は 左上、お化けは まん中
  const a = role === 'run' ? rs : gs, b = role === 'run' ? gs : rs;
  me = { x: a.x, y: a.y, s: 0 }; op = { x: b.x, y: b.y, tx: b.x, ty: b.y };
  const [ax, ay] = tile(me);
  ang = [0, 1, 2, 3].map(k => k * Math.PI / 2).find(a2 => M[ay + Math.round(Math.sin(a2))][ax + Math.round(Math.cos(a2))] === 0) || 0; // あいている 方を 向いて はじめる
  menu(false); endUI(false); st = 'play'; rounds++;
  startCam();
}
function endGame(w, broadcast) {
  if (st !== 'play') return;
  st = 'end'; win = w; endT = 0; flash = w === 'ghost' ? 1 : 0; if (w === 'ghost') scream(); else chime();
  if (broadcast && net && room) room.cast('ge', { w, n: round });
  if (w === role) { wins++; const p = net ? PRIZE_NET : PRIZE_SOLO; got = { ...p }; sumEc += p.ec; sumEp += p.ep; if (opts && opts.reward) opts.reward(p.ec, p.ep); }
  setTimeout(() => { if (st === 'end') endUI(true); }, 900);
}
function solo() { initAudio(); leaveRoom(); net = false; isHost = false; role = 'run'; seed = Math.random() * 1e9 | 0; begin(); }

// ===== オンライン（net.js の へや。へや番号 4けた・2人まで） =====
function myName() { try { const s = JSON.parse(localStorage.getItem('ranran-online') || 'null'); if (s && s.n) return String(s.n).slice(0, 10); } catch (e) { /* ignore */ } return 'プレイヤー'; }
function ensureRoom() {
  if (room) return room;
  room = new Room({ n: myName(), lk: { d: 'hero' } }, () => true, { kind: 'g', max: 2 });
  room.on(onRoom); room.connect(); return room;
}
function leaveRoom() { clearTimeout(autoT); if (room) { room.close(); room = null; } net = false; peerId = ''; round = 0; }
const msg = (h, bad) => { const m = $('#gMsg'); m.textContent = h || ''; m.classList.toggle('bad', !!bad); };
function whenOnline(fn, tries = 0) {
  const r = ensureRoom();
  if (r.online) { fn(r); return; }
  if (tries > 20) { msg('サーバーに つながりません。インターネットを たしかめてね', true); return; }
  msg('サーバーに つないでいます…'); setTimeout(() => { if (open && room === r) whenOnline(fn, tries + 1); }, 500);
}
function make() {
  initAudio(); isHost = true;
  whenOnline(r => {
    const code = String(1000 + Math.floor(Math.random() * 9000)); r.enter(code); round = 0;
    $('#gCodeV').textContent = code; show('#gWait', true); show('#gOn', false);
    msg('この へや番号を 相手に 教えてね。相手が 入ると はじまります');
  });
}
function join() {
  initAudio(); isHost = false;
  const code = $('#gCode').value.trim();
  if (!/^\d{4}$/.test(code)) { msg('へや番号は 4けたの 数字だよ', true); return; }
  whenOnline(r => { r.enter(code); round = 0; $('#gCodeV').textContent = code; show('#gWait', true); show('#gOn', false); msg('へやに 入りました。ホストが はじめるのを まっています…'); });
}
function cancelWait() { leaveRoom(); show('#gWait', false); show('#gOn', true); msg(''); }
function onRoom(what, x) {
  if (!room) return;
  if (what === 'x') { onCast(x); return; }
  if (what !== 'room' && what !== 'peer') return;
  if (room.full()) { leaveRoom(); show('#gWait', false); show('#gOn', true); msg('このへやは もう 2人 いるよ（満員）', true); return; }
  const seats = room.seats(), other = seats.find(s => !s.me);
  isHost = room.isHost();
  if (other) peerId = other.id;
  if (st !== 'menu' && net && peerId && !room.peers.has(peerId)) { netMsg = '相手が へやを 出ました'; if (st === 'end') endUI(true); }
  if (st === 'menu' && room.code) {
    if (!other) { msg(isHost ? 'この へや番号を 相手に 教えてね。相手が 入ると はじまります' : 'ホストを まっています…'); return; }
    msg(`${other.n} さんが 来た！ まもなく はじまります…`);
    if (isHost && !autoT) autoT = setTimeout(() => { autoT = 0; if (room && st === 'menu' && room.seats().length === 2) hostStart(true); }, 1800);
  }
}
function hostStart(first) {
  if (!room || !isHost) return;
  role = first ? (Math.random() < .5 ? 'run' : 'ghost') : (role === 'run' ? 'ghost' : 'run');
  seed = Math.random() * 1e9 | 0; round++; net = true;
  room.cast('gs', { seed, role: role === 'run' ? 'ghost' : 'run', n: round });
  begin();
}
function onCast({ from, e, d }) {
  if (e === 'gs') { // ホストからの 開始
    if (from !== room.host() || isHost) return;
    const n = d.n | 0; if (n <= round) return;
    round = n; seed = (+d.seed) >>> 0; role = d.role === 'ghost' ? 'ghost' : 'run'; net = true; peerId = from; begin();
  } else if (e === 'gp') { // 相手の 位置
    if (from !== peerId || !Number.isFinite(+d.x) || !Number.isFinite(+d.y)) return;
    op.tx = Math.max(0, Math.min(GW * T, +d.x)); op.ty = Math.max(0, Math.min(GH * T, +d.y));
  } else if (e === 'ge') { // 勝ち負け（逃げる人が きめる）
    if (from !== peerId || (d.n | 0) !== round || role === 'run') return;
    if (d.w === 'run' || d.w === 'ghost') endGame(d.w, false);
  }
}

// ===== CPU お化け（うろうろ → 見つけたら おいかける → 見失って 3秒で うろうろに もどる） =====
function sees(a, b, face) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d / T > CFG.SIGHT) return false;
  if (d > T * .8) { const df = Math.atan2(dy, dx) - face; if (Math.abs(Math.atan2(Math.sin(df), Math.cos(df))) > CFG.SIGHT_ANG) return false; }
  for (let i = 1; i < d / 6; i++) if (!isOpen(a.x + dx * i * 6 / d, a.y + dy * i * 6 / d)) return false;
  return true;
}
function randCell() { return { x: (1 + 2 * (Math.random() * CW | 0)) * T + T / 2, y: (1 + 2 * (Math.random() * CH | 0)) * T + T / 2 }; }
function aiStep(dt) {
  const A = ai;
  A.mt -= dt;
  if (A.mt <= 0) { A.mt = .6 + Math.random() * 1.2; A.mtar = 1 - CFG.AI_VAR + Math.random() * 2 * CFG.AI_VAR; }
  A.mult += (A.mtar - A.mult) * Math.min(1, dt * 4);
  if (sees(op, me, A.face)) { A.mode = 'chase'; A.lost = 0; A.seen = { x: me.x, y: me.y }; }
  else if (A.mode === 'chase') { A.lost += dt; if (A.lost > CFG.LOSE) { A.mode = 'wander'; A.goal = null; } }
  let gx, gy;
  if (A.mode === 'chase') { gx = A.seen.x; gy = A.seen.y; }
  else { if (!A.goal || Math.hypot(op.x - A.goal.x, op.y - A.goal.y) < T * .6) A.goal = randCell(); gx = A.goal.x; gy = A.goal.y; }
  const [ox, oy] = tile(op), [tx, ty] = tile({ x: gx, y: gy }), [nx, ny] = nextTile(ox, oy, tx, ty);
  const same = nx === tx && ny === ty;
  const a = (same ? gx : nx * T + T / 2) - op.x, b = (same ? gy : ny * T + T / 2) - op.y, l = Math.hypot(a, b) || 1;
  const v = CFG.AI * CFG.SPEED * A.mult * (inMud(op) ? .5 : 1) * dt;
  tryMove(op, a / l * v, b / l * v);
  if (l > 2) A.face = Math.atan2(b, a);
}

// ===== 更新 =====
function update(dt) {
  t += dt;
  for (const s of [0, 1]) if (en[s] > th && t - last[s] > CFG.COOLDOWN / 1000) { last[s] = t; kick(s); }
  me.s *= Math.pow(.25, dt);
  const tot = en[0] + en[1], r = tot > th ? (en[1] - en[0]) / tot : 0; // かた方の うでだけ ふる → その 方へ 曲がる／りょう方 → まっすぐ
  const tgt = Math.sign(r) * Math.min(1, Math.max(0, (Math.abs(r) - CFG.TURN_DEAD) / .4));
  tc += (tgt - tc) * Math.min(1, dt * 10);
  const turn = Math.max(-1, Math.min(1, (keys.ArrowRight || keys.d || pad.R ? 1 : 0) - (keys.ArrowLeft || keys.a || pad.L ? 1 : 0) + tc));
  ang += turn * CFG.TURN * dt;
  if (keys.ArrowUp || keys.w) me.s = Math.max(me.s, CFG.WALK * CFG.SPEED);
  const frozen = role === 'ghost' && t < CFG.GRACE;
  const sp = frozen ? 0 : me.s * (inMud(me) ? .5 : 1) * dt;
  tryMove(me, Math.cos(ang) * sp, Math.sin(ang) * sp);
  if (!net) { if (t > CFG.GRACE) aiStep(dt); }
  else {
    op.x += (op.tx - op.x) * .35; op.y += (op.ty - op.y) * .35;
    if (room && t - sendT > .1) { sendT = t; room.cast('gp', { x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10 }); }
    if (room && peerId && !room.peers.has(peerId)) netMsg = '相手との 通信が 切れました';
  }
  if (role === 'run') { // 勝ち負けは 逃げる 側が きめる
    const d = Math.hypot(me.x - op.x, me.y - op.y);
    beatT -= dt; if (d < 170 && beatT <= 0) { beat(); beatT = Math.max(.3, d / 170); }
    if (d < 16) endGame('ghost', true);
    else if (Math.hypot(me.x - EX, me.y - EY) < 14) endGame('run', true);
    else if (t > CFG.TIME) endGame('run', true);
  }
}

// ===== お化けの 絵（もとの まま） =====
function ghost(x, y, s, mo) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = '#050505'; g.beginPath(); g.ellipse(0, -10, 54, 72, 0, 0, 7); g.fill();
  g.fillStyle = '#d8d8d0'; g.beginPath(); g.moveTo(-40, 50); g.quadraticCurveTo(-62, 150, -72, 210); g.lineTo(72, 210); g.quadraticCurveTo(62, 150, 40, 50); g.fill();
  g.fillStyle = '#e8e6dc'; g.beginPath(); g.ellipse(0, -2, 34, 46, 0, 0, 7); g.fill();
  g.fillStyle = '#050505';
  g.beginPath(); g.moveTo(-36, -30); g.quadraticCurveTo(0, -62, 36, -30); g.quadraticCurveTo(10, -18, 6, -4); g.quadraticCurveTo(-8, -28, -36, -30); g.fill();
  g.beginPath(); g.ellipse(-14, 0, 9, 13, 0, 0, 7); g.ellipse(14, 0, 9, 13, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(-14, 0, 2, 0, 7); g.arc(14, 0, 2, 0, 7); g.fill();
  g.fillStyle = '#200'; g.beginPath(); g.ellipse(0, 28, mo ? 9 : 5, mo ? 20 : 3, 0, 0, 7); g.fill();
  g.restore();
}
// 非常口（緑に 光る 看板と ドア。遠くからでも 見える）
function exitSign(X, fy, u, al) {
  const dw = u * .42, dh = u * .74, pulse = .75 + .25 * Math.sin(t * 3);
  g.globalAlpha = Math.max(.4, al);
  g.fillStyle = '#1f3a2c'; g.fillRect(X - dw / 2, fy - dh, dw, dh);
  g.fillStyle = '#2d5a42'; g.fillRect(X - dw / 2 + u * .02, fy - dh + u * .02, dw - u * .04, dh - u * .02);
  g.fillStyle = '#c9c9c4'; g.fillRect(X + dw * .3, fy - dh * .5, u * .03, u * .015);
  const sw = u * .36, sh = u * .12, sy = fy - dh - sh - u * .04;
  g.globalAlpha = Math.max(.45, al) * pulse; g.shadowColor = '#7fff9f'; g.shadowBlur = 25;
  g.fillStyle = '#21b357'; g.fillRect(X - sw / 2, sy, sw, sh); g.shadowBlur = 0;
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = Math.max(1, u * .012); g.lineCap = 'round';
  const fx = X - sw * .28, fy0 = sy + sh * .5, k = sh * .32; // 走る 人
  g.beginPath(); g.arc(fx + k * .3, fy0 - k * .9, k * .28, 0, 7); g.fill();
  g.beginPath(); g.moveTo(fx, fy0 - k * .5); g.lineTo(fx - k * .2, fy0 + k * .3); g.lineTo(fx - k * .7, fy0 + k * .9); g.moveTo(fx - k * .2, fy0 + k * .3); g.lineTo(fx + k * .4, fy0 + k * .9); g.moveTo(fx, fy0 - k * .4); g.lineTo(fx + k * .6, fy0 - k * .1); g.moveTo(fx, fy0 - k * .4); g.lineTo(fx - k * .6, fy0); g.stroke();
  if (sh > 9) { g.font = `900 ${Math.round(sh * .62)}px "M PLUS Rounded 1c",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('非常口', X + sw * .12, fy0 + 1); g.textBaseline = 'alphabetic'; }
  g.globalAlpha = 1;
}

// ===== 描画（レイキャスティングで 作る 3D 一人称） =====
const FOV = Math.PI / 3, NR = 400;
function draw() {
  g.setTransform(kscale, 0, 0, kscale, 0, 0);
  g.fillStyle = '#050608'; g.fillRect(0, 0, W, H / 2);
  const fg = g.createLinearGradient(0, H / 2, 0, H); fg.addColorStop(0, '#000'); fg.addColorStop(1, '#22262b');
  g.fillStyle = fg; g.fillRect(0, H / 2, W, H / 2);
  if (!M) return;
  const px = me.x / T, py = me.y / T, cw = W / NR, zb = [];
  const lit = (role === 'run' ? 8 : 6.5) * (.95 + Math.random() * .1); // かい中電とうの とどく きょり（タイル数）
  // ゆかを てらす 光
  const fl = g.createRadialGradient(W / 2, H * 1.05, 10, W / 2, H * 1.05, H * .62); fl.addColorStop(0, 'rgba(255,238,200,.13)'); fl.addColorStop(1, 'rgba(255,238,200,0)'); g.fillStyle = fl; g.fillRect(0, H / 2, W, H / 2);
  // かべ
  for (let i = 0; i < NR; i++) {
    const a = ang + (i / NR - .5) * FOV, dx = Math.cos(a) || 1e-9, dy = Math.sin(a) || 1e-9;
    let mx = px | 0, my = py | 0, side = 0, d = 0;
    const ddx = Math.abs(1 / dx), ddy = Math.abs(1 / dy), sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    let sdx = (dx < 0 ? px - mx : mx + 1 - px) * ddx, sdy = (dy < 0 ? py - my : my + 1 - py) * ddy;
    for (;;) {
      if (sdx < sdy) { d = sdx; sdx += ddx; mx += sx; side = 0; } else { d = sdy; sdy += ddy; my += sy; side = 1; }
      if (!M[my] || M[my][mx] === undefined) break;
      if (d < lit) seen[my * GW + mx] = 1;
      if (M[my][mx] !== 0) break;
    }
    const dist = Math.max(.05, d * Math.cos(a - ang)); zb[i] = dist;
    const v = Math.max(0, 1 - dist / lit) * (side ? .8 : 1);
    if (v <= 0) continue;
    const lh = PS / dist, y0 = (H - lh) / 2;
    let u = side ? px + d * dx : py + d * dy; u -= Math.floor(u);
    const face = side ? (sy > 0 ? 0 : 1) : (sx > 0 ? 2 : 3);
    if (face === 0 || face === 3) u = 1 - u; // 字が 左右 はんたいに ならないように
    const tx = TEX[texOf(mx, my, face)];
    g.drawImage(tx, Math.min(127, u * 128 | 0), 0, 1, 128, i * cw, y0, cw + 1, lh);
    g.fillStyle = `rgba(2,4,8,${(1 - v * .84).toFixed(3)})`; g.fillRect(i * cw, y0, cw + 1, lh);
  }
  // もの（水たまり・非常口・相手）
  const sp = [];
  for (const [x, y] of mud) sp.push({ k: 'm', x: x + .5, y: y + .5 });
  sp.push({ k: 'e', x: EX / T, y: EY / T });
  sp.push({ k: role === 'run' ? 'g' : 'h', x: op.x / T, y: op.y / T });
  for (const s of sp) { const rx = s.x - px, ry = s.y - py; s.d = rx * Math.cos(ang) + ry * Math.sin(ang); s.l = -rx * Math.sin(ang) + ry * Math.cos(ang); }
  sp.filter(s => s.d > .15).sort((a, b) => b.d - a.d).forEach(s => {
    const X = W / 2 + (s.l / s.d) / Math.tan(FOV / 2) * W / 2, col = X / cw | 0;
    if (col < 0 || col >= NR || zb[col] < s.d) return;
    const u = PS / s.d, fy = H / 2 + u / 2, al = Math.max(0, 1 - s.d / lit);
    if (s.k === 'm') {
      if (al <= 0) return; g.globalAlpha = al; g.fillStyle = '#18222e';
      g.beginPath(); g.ellipse(X, fy - u * .03, u * .4, u * .1, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(150,180,210,.35)'; g.beginPath(); g.ellipse(X - u * .1, fy - u * .05, u * .14, u * .025, 0, 0, 7); g.fill();
    } else if (s.k === 'e') exitSign(X, fy, u, al);
    else if (s.k === 'g') {
      if (al <= 0 && st !== 'end') return;
      g.globalAlpha = Math.min(1, al * 1.3);
      const sc = u * .9 / 290; ghost(X, fy - 210 * sc - u * .06 + Math.sin(t * 4) * u * .02, sc, s.d < 2);
    } else { // 逃げる人（お化けから 見たとき）：オレンジの パーカー
      if (al <= 0) return; g.globalAlpha = al;
      g.fillStyle = '#ffe1c4'; g.beginPath(); g.arc(X, fy - u * .78, u * .09, 0, 7); g.fill();
      g.fillStyle = '#ef6c22'; g.fillRect(X - u * .12, fy - u * .68, u * .24, u * .45);
      g.fillStyle = '#3b3e46'; g.fillRect(X - u * .1, fy - u * .23, u * .08, u * .23); g.fillRect(X + u * .02, fy - u * .23, u * .08, u * .23);
    }
    g.globalAlpha = 1;
  });
  g.globalAlpha = 1;
  // お化け側：5秒ごとに 逃げる人の 方向が 一しゅん わかる
  if (role === 'ghost' && st === 'play' && (t % 5) < .8) {
    let df = Math.atan2(op.y - me.y, op.x - me.x) - ang; df = Math.atan2(Math.sin(df), Math.cos(df));
    const X = Math.abs(df) < FOV / 2 ? W / 2 + Math.tan(df) / Math.tan(FOV / 2) * W / 2 : (df < 0 ? 30 : W - 30);
    g.fillStyle = 'rgba(255,60,60,.85)'; g.beginPath(); g.moveTo(X, 90); g.lineTo(X - 14, 60); g.lineTo(X + 14, 60); g.fill();
    g.fillStyle = '#f66'; g.font = `${fz(14)}px sans-serif`; g.textAlign = 'center'; g.fillText('逃げる人は あっち', Math.max(70, Math.min(W - 70, X)), 52);
  }
  // 逃げる側：お化けが 近いと 画面が 赤く なる
  if (role === 'run') { const d = Math.hypot(me.x - op.x, me.y - op.y); if (d < 170) { g.fillStyle = 'rgba(140,0,0,' + ((170 - d) / 170 * .4) + ')'; g.fillRect(0, 0, W, H); } }
  // ミニマップ（右上。お化けが 近いと 赤い 点で わかる）
  const ms = 6, x0 = W - GW * ms - 10, y0 = 10;
  g.save(); g.globalAlpha = .75;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (CFG.FULLMAP || seen[y * GW + x]) { g.fillStyle = M[y][x] ? '#18201c' : '#4a4036'; g.fillRect(x0 + x * ms, y0 + y * ms, ms, ms); }
  g.fillStyle = '#fff'; g.fillRect(x0 + px * ms - 1.5, y0 + py * ms - 1.5, 3, 3);
  g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(x0 + px * ms, y0 + py * ms); g.lineTo(x0 + px * ms + Math.cos(ang) * 8, y0 + py * ms + Math.sin(ang) * 8); g.stroke();
  if (CFG.FULLMAP || seen[(GH - 2) * GW + GW - 2]) { g.fillStyle = '#7fff9f'; g.fillRect(x0 + (GW - 2) * ms, y0 + (GH - 2) * ms, ms, ms); }
  if (role === 'run') {
    const od = Math.hypot(op.x - me.x, op.y - me.y) / T;
    g.strokeStyle = 'rgba(255,80,80,.35)'; g.beginPath(); g.arc(x0 + px * ms, y0 + py * ms, CFG.RADAR * ms, 0, 7); g.stroke();
    if (od < CFG.RADAR && st === 'play') { const k = 1 - od / CFG.RADAR, bl = .5 + .5 * Math.sin(t * (6 + 14 * k)); g.fillStyle = 'rgba(255,50,50,' + (.5 + .5 * k) * (.5 + .5 * bl) + ')'; g.beginPath(); g.arc(x0 + op.x / T * ms, y0 + op.y / T * ms, 3 + 3 * k, 0, 7); g.fill(); }
  }
  g.restore();
  // 文字
  g.font = `${fz(15)}px "M PLUS Rounded 1c",sans-serif`; g.textAlign = 'left';
  const who = role === 'run' ? (W < 700 ? 'あなた：逃げる人' : 'あなた：逃げる人（緑の 非常口が 出口）') : (W < 700 ? 'あなた：お化け' : 'あなた：お化け（逃げる人を つかまえろ）');
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(8, 6, g.measureText(who).width + 16, fz(26) + fz(22) - 2);
  g.fillStyle = '#ddd'; g.fillText(who, 16, fz(26));
  g.fillText('のこり ' + Math.max(0, CFG.TIME - t | 0) + '秒', 16, fz(26) + fz(22));
  if (!net && role === 'run' && st === 'play' && ai.mode === 'chase') { g.fillStyle = '#f33'; g.textAlign = 'center'; g.font = `900 ${fz(24)}px "M PLUS Rounded 1c",sans-serif`; g.fillText('見つかった！', W / 2, H - fz(60)); g.textAlign = 'left'; }
  if (st === 'play' && t < CFG.GRACE) { g.textAlign = 'center'; g.font = `${fz(20)}px "M PLUS Rounded 1c",sans-serif`; g.fillStyle = '#fa0'; g.fillText(role === 'ghost' ? 'お化けは ' + Math.ceil(CFG.GRACE - t) + ' 秒後に 動きだす…' : '今の うちに 逃げろ！', W / 2, H - 30); }
  if (cam && st === 'play') {
    g.save(); g.globalAlpha = .8; g.drawImage(sm, 16, H - 120, 128, 96); g.globalAlpha = 1;
    g.strokeStyle = '#0f0'; g.beginPath(); g.moveTo(80, H - 120); g.lineTo(80, H - 24); g.stroke();
    g.fillStyle = '#0f0'; g.font = '11px sans-serif'; g.textAlign = 'left'; g.fillText('左 ' + en[0].toFixed(0) + ' 右 ' + en[1].toFixed(0) + ' 感度 ' + th, 16, H - 8); g.restore();
  }
  if (st === 'play' && Math.abs(tc) > .25) { g.fillStyle = 'rgba(255,255,255,.6)'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText(tc < 0 ? '◀' : '▶', W / 2 + tc * 120, H - 90); }
  if (netMsg) { g.fillStyle = '#fa0'; g.font = `${fz(14)}px "M PLUS Rounded 1c",sans-serif`; g.textAlign = 'center'; g.fillText(netMsg, W / 2, H - 10, W - 20); }
  // 結果
  if (st === 'end') {
    g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.82)'; g.fillRect(0, 0, W, H);
    if (win === 'ghost') { const k = Math.max(0, 1 - endT) * 10; ghost(W / 2 + (Math.random() - .5) * k, H * .38 + (Math.random() - .5) * k, 3 * Math.min(1, W / 800 + .1), true); }
    g.fillStyle = 'rgba(255,0,0,' + flash + ')'; g.fillRect(0, 0, W, H);
    if (win === 'ghost' || endT > .6) {
      const yy = win === 'ghost' ? H * .78 : H * .4;
      g.fillStyle = win === 'run' ? '#7fff9f' : '#e33'; g.font = `900 ${fz(44)}px "M PLUS Rounded 1c",sans-serif`;
      g.fillText(win === 'run' ? (role === 'run' ? 'にげきった…！' : '逃げられた…') : (role === 'run' ? 'つかまった…' : 'つかまえた…！'), W / 2, yy);
      if (got) { g.fillStyle = '#ffd76a'; g.font = `800 ${fz(20)}px "M PLUS Rounded 1c",sans-serif`; g.fillText(`ごほうび　コイン +${got.ec}　ポイント +${got.ep}`, W / 2, yy + fz(40), W - 20); }
    }
  }
}

// ===== 画面 =====
const show = (s, on) => $(s).classList.toggle('hide', !on);
function menu(on) {
  show('#gMenu', on); if (!on) return;
  st = 'menu'; endUI(false);
  const can = NET_OK && !inArtifact();
  show('#gOnWrap', true); show('#gOn', can && !(room && room.code)); show('#gWait', can && !!(room && room.code)); show('#gAway', !can);
  camBtn(); msg(room && room.code ? $('#gMsg').textContent : '');
  setTimeout(() => $('#gSolo').focus(), 30);
}
function endUI(on) {
  show('#gEnd', on); if (!on) return;
  const nb = $('#gNext');
  if (!net) { nb.textContent = 'もう一回'; nb.disabled = false; }
  else if (isHost) { nb.textContent = 'つぎの ラウンド（役わり こうたい）'; nb.disabled = !(room && room.peers.has(peerId)); }
  else { nb.textContent = 'ホストを まっています…'; nb.disabled = true; }
  if (!nb.disabled) nb.focus();
}
function camBtn() { const b = $('#gCamT'); b.textContent = camOn ? 'カメラで うごく：オン' : 'カメラで うごく：オフ'; b.setAttribute('aria-pressed', String(camOn)); b.classList.toggle('on', camOn); }
function next() { if (st !== 'end') return; if (!net) solo(); else if (isHost && room && room.peers.has(peerId)) hostStart(false); }
function resize() {
  const stage = $('#gStage'); if (!stage || !C) return;
  const w = stage.clientWidth, h = stage.clientHeight; if (w < 2 || h < 2) return;
  if (h > w * 1.05) { W = 640; H = 640; } else { W = 800; H = 600; } // たて長の 画面では 正方形に して 大きく 見せる
  PS = W * .75; const ar = H / W;
  let cw = w, ch = w * ar; if (ch > h) { ch = h; cw = h / ar; }
  C.style.width = cw + 'px'; C.style.height = ch + 'px';
  const dpr = Math.min(window.devicePixelRatio || 1, 2), pw = Math.max(400, Math.min(1600, Math.round(cw * dpr)));
  if (C.width !== pw || C.height !== Math.round(pw * ar)) { C.width = pw; C.height = Math.round(pw * ar); }
  kscale = C.width / W; fs = Math.max(1, Math.min(1.8, .8 / (cw / W))); // 小さい 画面では 文字を 大きく
}
function loop(ts) {
  if (!open) return;
  raf = requestAnimationFrame(loop);
  const dt = Math.min(.05, (ts - (lastTs || ts)) / 1000); lastTs = ts;
  try {
    sense();
    if (st === 'play') update(dt);
    else if (st === 'end') { endT += dt; flash = Math.max(0, flash - dt * 1.2); }
    draw();
  } catch (e) { console.error(e); }
}
function wire() {
  if (wired) return; wired = true;
  C = $('#gC'); g = C.getContext('2d'); V = $('#gV');
  sm = document.createElement('canvas'); sm.width = 64; sm.height = 48; sg = sm.getContext('2d', { willReadFrequently: true });
  $('#gSolo').onclick = solo;
  $('#gMake').onclick = make;
  $('#gJoin').onclick = join;
  $('#gCode').addEventListener('input', () => { const v = $('#gCode').value.replace(/\D/g, '').slice(0, 4); if (v !== $('#gCode').value) $('#gCode').value = v; });
  $('#gCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); join(); } });
  $('#gCancel').onclick = cancelWait;
  $('#gBack').onclick = () => close();
  $('#gQuit').onclick = () => { if (st === 'menu') close(); else { leaveRoom(); stopCam(); menu(true); } };
  $('#gNext').onclick = next;
  $('#gToMenu').onclick = () => { leaveRoom(); stopCam(); menu(true); };
  $('#gCamT').onclick = () => { camOn = !camOn; keep(); camBtn(); if (!camOn) stopCam(); };
  $('#gMute').onclick = () => { muted = !muted; $('#gMute').classList.toggle('off', muted); $('#gMute').setAttribute('aria-pressed', String(muted)); };
  const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); pad[k] = true; b.classList.add('hit'); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { pad[k] = false; b.classList.remove('hit'); }); };
  hold('#gTL', 'L'); hold('#gTR', 'R');
  const step = (id, s) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); if (st === 'play') kick(s); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 110); }); };
  step('#gSL', 0); step('#gSR', 1);
  addEventListener('keydown', e => {
    if (!open) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) { if (e.key === 'Escape') e.target.blur(); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys[e.key] = true; keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' && st === 'play' && !e.repeat) kick(lastSide === 0 ? 1 : 0);
    if (e.key === 'Enter' && st === 'end' && endT > .8 && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#gEnd'))) next();
    if (e.key === '+' || e.key === '=') th = Math.min(50, th + 1);
    if (e.key === '-') th = Math.max(1, th - 1);
    if (e.key === 'Escape') { e.preventDefault(); if (st === 'menu') close(); else { leaveRoom(); stopCam(); menu(true); } }
  }, true);
  addEventListener('keyup', e => { keys[e.key] = false; keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; pad.L = pad.R = false; });
  addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe($('#gStage'));
}
export function openGhost(o, exit) {
  opts = o || {}; onExit = exit; wire(); makeTex();
  open = true; rounds = 0; wins = 0; sumEc = sumEp = 0; M = null; st = 'menu'; netMsg = '';
  $('#ghost').classList.remove('hide');
  menu(true); resize(); lastTs = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}
function close() {
  if (!open) return;
  open = false; cancelAnimationFrame(raf); leaveRoom(); stopCam(); st = 'off';
  for (const k in keys) keys[k] = false; pad.L = pad.R = false;
  const res = { played: rounds > 0, rounds, wins, ec: sumEc, ep: sumEp };
  const hide = () => $('#ghost').classList.add('hide');
  const cb = onExit; onExit = null; if (cb) cb(res, hide); else hide();
}
// テスト・動画用：'exit' 出口へ、'face' 長い ろうかを 向く、'near' お化けを 前の ろうかに 出す、'catch' お化けを となりへ
export const ghostDebug = cmd => { if (st === 'play' && cmd === 'exit') { me.x = EX; me.y = EY; } if (st === 'play' && cmd === 'face') { const [x, y] = tile(me); let best = 0, bl = -1; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; let n = 0; while (M[y + Math.round(Math.sin(a)) * (n + 1)] && M[y + Math.round(Math.sin(a)) * (n + 1)][x + Math.round(Math.cos(a)) * (n + 1)] === 0) n++; if (n > bl) { bl = n; best = a; } } ang = best; }
  if (st === 'play' && cmd === 'near') { const [x, y] = tile(me), sx = Math.round(Math.cos(ang)), sy = Math.round(Math.sin(ang)); let n = 0; while (n < 6 && M[y + sy * (n + 1)] && M[y + sy * (n + 1)][x + sx * (n + 1)] === 0) n++; if (n > 1) { op.x = op.tx = (x + sx * n) * T + T / 2; op.y = op.ty = (y + sy * n) * T + T / 2; t = Math.max(t, CFG.GRACE + .1); ai.mode = 'chase'; ai.lost = 0; ai.seen = { x: me.x, y: me.y }; ai.face = Math.atan2(-sy, -sx); } }
  if (st === 'play' && cmd === 'catch') { op.x = op.tx = me.x + 6; op.y = op.ty = me.y; } return ghostState(); };
const ghostState = () => ({ st, role, net, isHost, t, seed, win, me, op, round, room: room && { code: room.code, seats: room.seats().length }, got });

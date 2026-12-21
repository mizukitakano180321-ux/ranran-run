// かけっこステージ：左右の足を交互にふんで走る、横から見た陸上トラックのレース。
// 描画とスピードの計算は「STEP DASH!」の競技場ステージをもとにしている。
// openRace(cfg, onExit) で開き、終わると onExit({ played, won, time }) を呼ぶ。
// cfg: goal, kidKmh, name（相手の名前）, sub（上の小さい文字）, look（相手の服の色）, mods（自分の強さ・save.js の raceMods）,
//      net（オンライン対戦。online.js が わたす：opps(), state(R), board(), lanes）
//      items（使えるもちもの）, ready()（はじめから えらんでおく もちもの）, onPick(id, on), onStart(ids)（使ったもちものを減らす）, modsFor(ids)（使ったあとの強さ）, onResult(res)（1レースごと。ごほうびを返す）, reward, talk, say, me（自分の服）

const TH = 540, HZ = 232, SL = 36, PXM = 16;
const LN = [290, 338, 392, 456, 532], LF = [328, 382, 446, 524], LS = [.4, .47, .55, .64];
const SKY = { s0: '#1560d8', s1: '#6fc0ff', s2: '#ffeec2', g0: '#86cf5a', g1: '#2c8a30', t0: '#e0694a', t1: '#a02a16', hz: '255,238,200', sun: .3 };
const ME = { shirt: '#f7931e', shorts: '#24345a', shoe: '#ffffff', hair: '#3a2418', bag: '#2b3a5e', tag: '#f7931e' };
const KIDL0 = { shirt: '#f6f6f2', shorts: '#2a4fa3', shoe: '#ffffff', hair: '#1c1a1a', trim: '#2a5bbf', tag: '#2a6fd6' };
let KIDL = KIDL0, MEL = ME;
const BASE_M = { pow: 1, loss: .027, slow: .022, slowAt: 140, cap: .6, per: .03, keep: 900, rocket: false, spurt: false, recover: false, boost: false };
// 相手のセリフ（ハルト用。ほかの人は cfg.talk で上書き）
const TALK0 = { go: '左・右・左・右！ いくよー！', same: '同じ足が続いてるよ！ 左右こうごに！', combo: 'いいリズム！ その調子！', pass: 'うわっ、はやい！', passFin: 'よし、その調子！', behind: 'こっちだよー！ もっと こうごに！', last: 'ラストスパート！', kidfin: 'ゴール！ ほら、あと少し！', lose: 'まけたー！ はやすぎるよ！' };
const SAY0 = { winGood: '「はやっ！ 足の運びもカンペキだね。ぼくの負け！」', win: '「まけたー！ でも同じ足が続くときがあったよ。こうごにふむと、もっと速くなるよ！」', lose: '「へへっ、ぼくの勝ち！ 左・右・左・右って、こうごにリズムよくふむのがコツだよ。もう一回やる？」' };
let TALK = TALK0, SAY = SAY0, picked = new Set();
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
import { camAttach, camDetach } from './camera.js';
import { drawTrip, drawItems, drawTripHud, segAt, fmtKm } from './trip.js';
import { designOf } from './chars.js';
import { portrait, buildOf } from './designs.js';
import { oppAt } from './net.js';
const $ = s => document.querySelector(s);
let TW = 960, PX = TW * .34;
let cv = null, tc = null, cfg = null, onExit = null, raf = 0, last = 0, acc = 0, wired = false;
let st = null;

const hsh = i => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
function shade(hex, a) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + a)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
function circ(x, y, r, c) { tc.fillStyle = c; tc.beginPath(); tc.arc(x, y, r, 0, 6.2832); tc.fill(); }
function gP(c, a) { tc.fillStyle = c; tc.beginPath(); tc.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) tc.lineTo(a[i], a[i + 1]); tc.closePath(); tc.fill(); }
function gR(c, x, y, w, h) { tc.fillStyle = c; tc.fillRect(x, y, w, h); }
function gE(c, x, y, rx, ry) { tc.fillStyle = c; tc.beginPath(); tc.ellipse(x, y, rx, ry, 0, 0, 6.2832); tc.fill(); }
function gL(c, w, a) { tc.strokeStyle = c; tc.lineWidth = w; tc.beginPath(); tc.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) tc.lineTo(a[i], a[i + 1]); tc.stroke(); }
const fmtD = m => cfg && cfg.trip ? fmtKm(m) : m.toFixed(1) + 'm';
const goalTxt = () => cfg.trip ? cfg.trip.km + 'km' : cfg.goal + 'm';
const fmtT = t => t < 60 ? t.toFixed(2) + '秒' : Math.floor(t / 60) + '分' + (t % 60).toFixed(1) + '秒';

// ---------------------------------------------------------------- sound
let ac = null, muted = false;
function tone(f, d, type = 'triangle', vol = .08, slide = 0, delay = 0) {
  if (muted) return;
  try {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + d);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d); o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + d);
  } catch (e) { /* sound is optional */ }
}
const sfxStep = (foot, c) => { const p = (foot === 'L' ? 320 : 410) + Math.min(260, c * 14); tone(p, .065, 'triangle', .09, p * 1.25); };
const sfxFinish = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .2, 'triangle', .11, 0, i * .08));

// ---------------------------------------------------------------- state
function fresh() {
  return { phase: 'ready', t: 0, cd: 3, cdAcc: 0, steps: 0, alts: 0, same: 0, dist: 0, spd: 0, kmh: 0, maxKmh: 0, combo: 0, lastFoot: null, lastStepAt: 0, ivl: 200, stride: 0, preStep: 0,
    lF: 0, rF: 0, btL: 0, btR: 0, sparks: [], idle: 0, kid: { d: 0, prev: 0, spd: 0, stride: 0, fin: null, boostT: 0 }, said: {}, coachT: 0, lead: 0, endT: 0, M: { ...BASE_M, ...(cfg.mods || {}) }, boostT: 0, used: [],
    tripB: 0, tripIcon: '', myGot: [], kidGot: [], seg: null, T: 0, opp: [] };
}
const comboMul = () => 1 + Math.min(st.M.cap, st.combo * st.M.per);
// 旅行レースの ご当地アイテム：ふつうは 30秒 3倍。コースごとに かえられる（cfg.trip.boost）
const TB = () => (cfg && cfg.trip && cfg.trip.boost) || { sec: 30, mul: 3 };
const boostMul = () => (st.boostT > 0 ? 1.3 : 1) * (st.tripB > 0 ? TB().mul : 1);

// src: 'key'（キー・ボタン）か 'cam'（カメラ）。STEP DASH! と同じく、手で押す一歩は連打よけをして加速を9割にする
function stepFoot(foot, src = 'key') {
  if (!st || st.phase === 'off' || st.phase === 'result') return;
  const n = performance.now(), manual = src !== 'cam';
  if (manual) { if (n - (st['bt' + foot] || 0) < 133) return; st['bt' + foot] = n; }
  const M = st.M; let kk = (manual ? .9 : 1) * M.pow;
  if (foot === 'L') st.lF = 14; else st.rF = 14;
  footUI(foot);
  if (st.phase !== 'running') {
    sfxStep(foot, 0); st.preStep = n; st.stride += .9;
    if (st.phase === 'ready') countdown();
    return;
  }
  if (st.steps) st.ivl = st.ivl * .6 + Math.min(700, n - st.lastStepAt) * .4; // ふむ間かく（スタミナの計算に使う）
  st.steps++; st.lastStepAt = n;
  const alt = st.lastFoot !== foot;
  if (alt && st.lastFoot) st.alts++;
  st.lastFoot = foot;
  if (M.rocket && st.t < 2) kk *= 1.5;
  if (M.spurt && cfg.goal - st.dist < 20) kk *= 1.25;
  const cs = 1 + (M.pow - 1) * .7; // 強くなるほど 上限も少し上がる
  if (alt) {
    st.combo++; st.spd = Math.min((10 + Math.min(5, st.combo * .22)) * cs, st.spd + (1.7 + Math.min(1.6, st.combo * .1)) * kk);
    if (M.boost && st.combo % 30 === 0) { st.boostT = 2; banner('⚡ブースト！', 900); tone(660, .3, 'sawtooth', .06, 1320); }
  }
  else { st.combo = M.recover ? Math.floor(st.combo / 2) : 0; st.spd = Math.min(8.5 * cs, st.spd + 1.25 * kk); st.same++; coach(TALK.same, 2.4, 'same', 4); }
  sfxStep(foot, st.combo);
  const bx = sxl(st.dist, LF[3]) + (foot === 'L' ? -6 : 6);
  for (let i = 0; i < (alt ? 8 : 4); i++) st.sparks.push({ x: bx + (Math.random() - .5) * 20, y: LF[3] - 4, vx: -(1 + Math.random() * 3.5), vy: -1.5 - Math.random() * 3, life: 18, c: alt ? '#f1d9a0' : '#cbb89a' });
}

// ハルトのひとこと。key を渡すと同じ内容は gap 秒あくまで出さない
function coach(text, sec = 2.4, key = '', gap = 0) {
  if (key) { const t0 = st.said[key]; if (t0 !== undefined && (gap <= 0 || st.t - t0 < gap)) return; st.said[key] = st.t; }
  const b = $('#rCoach'); b.querySelector('span').textContent = text; b.classList.add('on'); st.coachT = sec;
}

function countdown() {
  st.phase = 'countdown'; st.cd = 3; st.cdAcc = 0; banner('3', 750); tone(440, .13); $('#rReady').classList.add('hide'); resize();
  // 選んだもちものを ここで使う
  const ids = [...picked].filter(id => (cfg.items || []).some(i => i.id === id && i.n > 0));
  if (ids.length && cfg.onStart) {
    const ok = cfg.onStart(ids) || ids;
    for (const id of ok) { const it = cfg.items.find(i => i.id === id); if (it) { it.n--; if (it.apply && !cfg.modsFor) it.apply(st.M); st.used.push(it); } }
    if (cfg.modsFor) st.M = { ...BASE_M, ...cfg.modsFor(st.used.map(i => i.id)) };
  }
  picked = new Set(); // もちものは 1回ずつ
}

function tick() {
  const k = st.kid, dt = 1 / 60;
  if (st.lF > 0) st.lF--; if (st.rF > 0) st.rF--;
  if (st.coachT > 0) { st.coachT -= dt; if (st.coachT <= 0) $('#rCoach').classList.remove('on'); }
  if (st.phase === 'ready') { k.stride += .1; return; }
  if (st.phase === 'countdown') {
    k.stride += .1; st.cdAcc += dt; for (const o of st.opp) o.stride += .1;
    if (st.cdAcc >= .85) {
      st.cdAcc = 0; st.cd--;
      if (st.cd > 0) { banner(String(st.cd), 750); tone(440, .13); }
      else { st.phase = 'running'; st.t = 0; banner('GO!!', 800); tone(880, .25, 'triangle', .11); coach(TALK.go, 2.2, 'go'); }
    }
    return;
  }
  if (st.phase === 'finish') { st.endT -= dt; if (st.endT <= 0) showResult(); }
  if (st.phase !== 'running' && st.phase !== 'finish') return;
  // 相手は時速 cfg.kidKmh くらいで一定に走る（はじめの1秒で加速）。オンライン対戦は 通信で 来た 走りを うつす
  k.prev = k.d;
  if (cfg.net) netOpp(dt);
  else if (k.d < cfg.goal) {
    const v = ((cfg.kidKmh / 3.6) * Math.min(1, .45 + st.t * .7) + Math.sin(st.t * 1.7) * .12) * (k.boostT > 0 ? TB().mul : 1);
    k.d += v * dt; k.stride += v * .13 / (k.boostT > 0 ? 2 : 1);
    if (k.boostT > 0) k.boostT -= dt;
    if (cfg.trip) cfg.trip.items.forEach((it, i) => { if (!st.kidGot[i] && k.d >= it.pos) { st.kidGot[i] = true; k.boostT = TB().sec; if (st.phase === 'running') coach(`${it.icon} ${it.name}、いただき！`, 2, 'kidItem' + i); } });
    if (k.d >= cfg.goal) { k.d = cfg.goal; if (k.fin === null && st.phase === 'running') { k.fin = st.t; coach(TALK.kidfin, 2.6, 'kidfin'); } }
  }
  k.spd = (k.d - k.prev) * 60;
  if (st.phase !== 'running') return;
  st.t += dt;
  // ふむペースが落ちる（間かくが あく）ほど スピードが へる。スタミナが高いと へり方が ゆるい
  const gap = performance.now() - st.lastStepAt, I = Math.max(st.ivl, gap);
  st.spd *= 1 - (st.M.loss + st.M.slow * Math.min(1.6, Math.max(0, (I - st.M.slowAt) / 260)));
  if (gap > st.M.keep) st.combo = 0;
  if (st.spd < .05) { st.spd = 0; st.combo = 0; }
  if (st.boostT > 0) st.boostT -= dt;
  if (st.tripB > 0) st.tripB -= dt;
  if (cfg.trip) {
    cfg.trip.items.forEach((it, i) => { if (!st.myGot[i] && st.dist >= it.pos) { st.myGot[i] = true; st.tripB = TB().sec; st.tripIcon = it.icon; banner(`${it.icon} ${it.name}！ ${TB().sec}秒 ${TB().mul}倍速！`, 1500); [660, 880, 1175, 1568].forEach((f, j) => tone(f, .16, 'triangle', .1, 0, j * .06)); } });
    const sg = segAt(cfg.trip, st.dist); if (sg !== st.seg) { if (st.seg) banner('📍 ' + sg.name, 1300); st.seg = sg; }
  }
  const v = st.spd * comboMul() * boostMul();
  st.dist += v * dt; st.stride += st.spd * .13 * (st.tripB > 0 ? 1.4 : 1);
  st.kmh += (v * 3.6 - st.kmh) * .12; if (v * 3.6 > st.maxKmh) st.maxKmh = v * 3.6;
  for (let i = st.sparks.length - 1; i >= 0; i--) { const s = st.sparks[i]; s.x += s.vx; s.y += s.vy; s.vy += .25; if (--s.life <= 0) st.sparks.splice(i, 1); }
  // コーチング
  st.idle = st.spd === 0 ? st.idle + dt : 0;
  if (st.idle > 2) coach(document.body.classList.contains('touch') ? '「左足」「右足」を こうごに タップしてみて！' : 'A と D（← と →）を こうごに おしてみて！', 2.6, 'idle', 5);
  if (st.combo >= 10) coach(TALK.combo, 2.2, 'combo');
  const rel = st.dist - k.d;
  if (st.t > 1 && st.lead <= 0 && rel > .5) coach(k.fin === null ? TALK.pass : TALK.passFin, 2, 'pass', 6);
  if (rel < -8 && k.fin === null) coach(TALK.behind, 2.4, 'behind', 8);
  if (cfg.goal - st.dist < 20) coach(TALK.last, 1.8, 'last');
  st.lead = rel;
  if (cfg.net && st.phase === 'running') cfg.net.state({ t: st.t, d: st.dist, v });
  if (st.dist >= cfg.goal) {
    st.dist = cfg.goal; st.phase = 'finish'; st.endT = 1.2; st.spd = 0; sfxFinish();
    if (cfg.net) { st.won = false; cfg.net.state({ t: st.t, d: cfg.goal, v: 0, f: st.t }); banner('ゴール！ ' + fmtT(st.t), 1300); return; }
    const won = st.won = k.fin === null;
    banner(won ? 'ゴール！ 1着！' : 'ゴール！', 1100);
    if (won && k.fin === null) coach(TALK.lose, 2.4, 'lose');
  }
}

// オンライン対戦：相手の 走りを 自分の レース時間に あわせて 動かす（なめらかに）
function netOpp(dt) {
  if (st.phase === 'running') st.T = st.t; else st.T += dt;
  let lead = 0;
  for (const o of st.opp) {
    const tg = oppAt(o.src, st.T, cfg.goal); o.prev = o.dd;
    o.dd = o.src.out && o.src.f == null ? o.dd : Math.max(o.dd - .05, o.dd + (tg - o.dd) * .25);
    o.spd = Math.max(0, (o.dd - o.prev) * 60); o.stride += o.spd * .13;
    if (o.dd > lead) lead = o.dd;
  }
  st.kid.d = lead; st.kid.fin = null;
}
// ---------------------------------------------------------------- drawing (陸上競技場)
const sxw = d => PX + (d - st.dist) * PXM;                         // 距離 → 画面のx（いちばん下の端）
const sxl = (d, y) => sxw(d) + SL * (TH - y) / (TH - LN[0]);       // 同じ距離をレーン上で（線は奥にかたむく）

function drawSky(vy) {
  const t = performance.now() / 1000, g = tc.createLinearGradient(0, 0, 0, vy + 10);
  g.addColorStop(0, SKY.s0); g.addColorStop(.5, SKY.s1); g.addColorStop(1, SKY.s2);
  tc.fillStyle = g; tc.fillRect(0, 0, TW, vy + 8);
  const sx = TW * .78, sy = vy * SKY.sun, sg = tc.createRadialGradient(sx, sy, 2, sx, sy, 190);
  sg.addColorStop(0, 'rgba(255,255,245,.95)'); sg.addColorStop(.12, `rgba(${SKY.hz},.6)`); sg.addColorStop(1, `rgba(${SKY.hz},0)`);
  tc.fillStyle = sg; tc.fillRect(0, 0, TW, vy + 8);
  tc.save(); tc.globalCompositeOperation = 'lighter';
  for (let ry = 0; ry < 7; ry++) { const an = 1.2 + ry * .28 + Math.sin(t * .25 + ry) * .04; tc.fillStyle = 'rgba(255,240,200,.05)'; tc.beginPath(); tc.moveTo(sx, sy); tc.lineTo(sx + Math.cos(an) * 900, sy + Math.sin(an) * 900); tc.lineTo(sx + Math.cos(an + .08) * 900, sy + Math.sin(an + .08) * 900); tc.fill(); }
  tc.restore();
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 190 + t * (4 + i)) % (TW + 400)) - 200, cy = vy * (.15 + .12 * ((i * 5) % 4)), r = 60 + (i * 23) % 50;
    const cg = tc.createRadialGradient(cx, cy, 4, cx, cy, r); cg.addColorStop(0, 'rgba(255,255,255,.6)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
    tc.save(); tc.translate(cx, cy); tc.scale(2.2, .55); tc.translate(-cx, -cy); tc.fillStyle = cg; tc.beginPath(); tc.arc(cx, cy, r, 0, 6.2832); tc.fill(); tc.restore();
  }
  // スタンド・屋根・照明塔
  const sg2 = tc.createLinearGradient(0, vy - 74, 0, vy + 2); sg2.addColorStop(0, '#3b4658'); sg2.addColorStop(1, '#1f2735');
  tc.fillStyle = sg2; tc.fillRect(0, vy - 74, TW, 76);
  const cols = ['#c0504d', '#d9b44a', '#4a86c8', '#8a6bbf', '#4aa37a', '#d8dde6'];
  tc.globalAlpha = .75;
  for (let rr = 0; rr < 5; rr++) for (let k = 0; k < TW / 10 + 1; k++) { tc.fillStyle = cols[(k * 7 + rr * 3) % 6]; tc.fillRect(k * 10 + (rr % 2) * 5, vy - 64 + rr * 13 + Math.sin(t * 2.5 + k * 1.7 + rr) * 1.2, 5, 6); }
  tc.globalAlpha = 1;
  const rg = tc.createLinearGradient(0, vy - 112, 0, vy - 70); rg.addColorStop(0, '#e8edf3'); rg.addColorStop(1, '#8794a6');
  tc.fillStyle = rg; tc.beginPath(); tc.moveTo(0, vy - 72); tc.lineTo(0, vy - 100); tc.quadraticCurveTo(TW / 2, vy - 128, TW, vy - 100); tc.lineTo(TW, vy - 72); tc.quadraticCurveTo(TW / 2, vy - 98, 0, vy - 72); tc.fill();
  for (const f of [.16, .84]) {
    const fx = TW * f, lg = tc.createRadialGradient(fx, vy - 154, 2, fx, vy - 154, 80);
    tc.fillStyle = '#64748b'; tc.fillRect(fx - 3, vy - 150, 6, 82); tc.fillStyle = '#fffbe6'; tc.fillRect(fx - 24, vy - 160, 48, 12);
    lg.addColorStop(0, 'rgba(255,250,220,.55)'); lg.addColorStop(1, 'rgba(255,250,220,0)'); tc.fillStyle = lg; tc.fillRect(fx - 80, vy - 234, 160, 160);
  }
}

const FANC = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#a855f7', '#f97316', '#ffffff'];
function drawFan(x, y, s, col, ph, t) {
  const up = Math.max(0, Math.sin(t * 6 + ph));
  tc.save(); tc.translate(x, y); tc.scale(s, s); tc.lineCap = 'round';
  tc.fillStyle = '#1f2937'; tc.fillRect(-12, -52, 10, 52); tc.fillRect(2, -52, 10, 52);
  tc.strokeStyle = '#e8b894'; tc.lineWidth = 8; tc.beginPath(); tc.moveTo(-14, -108); tc.lineTo(-27, -140 - up * 34); tc.moveTo(14, -108); tc.lineTo(27, -140 - up * 27); tc.stroke();
  tc.fillStyle = col; tc.beginPath(); tc.roundRect(-15, -122, 30, 72, 8); tc.fill();
  circ(-27, -144 - up * 34, 8, col); circ(27, -144 - up * 27, 8, col);
  circ(0, -140, 15, '#e8b894'); tc.fillStyle = '#2b1d14'; tc.beginPath(); tc.arc(0, -144, 15, Math.PI, 0); tc.fill();
  tc.restore();
}
function drawFlag(x, y, s, q, t) {
  tc.save(); tc.translate(x, y); tc.scale(s, s);
  const w = Math.sin(t * 3 + q) * 10; tc.fillStyle = '#cbd5e1'; tc.fillRect(-4, -540, 8, 540);
  tc.fillStyle = FANC[Math.floor(hsh(q) * 6)]; tc.beginPath(); tc.moveTo(4, -540); tc.quadraticCurveTo(60, -540 + w, 112, -530); tc.lineTo(112, -470); tc.quadraticCurveTo(60, -480 + w, 4, -470); tc.fill();
  tc.restore();
}
const DRC = ['#fb7185', '#38bdf8'], MSG = ['ガンバ!', 'いけー!', 'GO GO!', 'ファイト!'];
function drawDrone(x, y, s, col, t, ph, msg, hot) {
  tc.save(); tc.translate(x, y); tc.scale(s, s); tc.translate(0, Math.sin(t * 3 + ph) * 4); tc.lineCap = 'round';
  tc.save(); tc.globalCompositeOperation = 'lighter'; const gl = tc.createRadialGradient(0, 0, 6, 0, 0, 80);
  gl.addColorStop(0, shade(col, 0).replace('rgb', 'rgba').replace(')', ',.35)')); gl.addColorStop(1, 'rgba(0,0,0,0)'); tc.fillStyle = gl; tc.fillRect(-90, -90, 180, 180); tc.restore();
  tc.strokeStyle = '#475569'; tc.lineWidth = 5; tc.beginPath(); tc.moveTo(-18, -12); tc.lineTo(-44, -24); tc.moveTo(18, -12); tc.lineTo(44, -24); tc.stroke();
  const rw = 26 * (.7 + .3 * Math.abs(Math.cos(t * 40 + ph))); tc.fillStyle = 'rgba(226,232,240,.55)'; tc.beginPath(); tc.ellipse(-44, -28, rw, 4, 0, 0, 6.2832); tc.ellipse(44, -28, rw, 4, 0, 0, 6.2832); tc.fill();
  const sa = Math.sin(t * (hot ? 14 : 7) + ph); tc.strokeStyle = '#cbd5e1'; tc.lineWidth = 5; tc.beginPath(); tc.moveTo(-24, 8); tc.lineTo(-44, 26 + sa * 14); tc.moveTo(24, 8); tc.lineTo(44, 26 - sa * 14); tc.stroke();
  for (let k = 0; k < 6; k++) { circ(-44 + Math.cos(k) * 9, 26 + sa * 14 + Math.sin(k * 1.047) * 9, 6, col); circ(44 + Math.cos(k) * 9, 26 - sa * 14 + Math.sin(k * 1.047) * 9, 6, col); }
  const bg = tc.createRadialGradient(-8, -10, 3, 0, 0, 30); bg.addColorStop(0, '#ffffff'); bg.addColorStop(.55, col); bg.addColorStop(1, shade(col, -80));
  tc.fillStyle = bg; tc.beginPath(); tc.arc(0, 0, 28, 0, 6.2832); tc.fill();
  tc.fillStyle = '#0f172a'; tc.beginPath(); tc.roundRect(-20, -12, 40, 22, 11); tc.fill();
  tc.fillStyle = '#7df9ff'; tc.beginPath(); tc.ellipse(-8, -2, 4.5, 6, 0, 0, 6.2832); tc.ellipse(8, -2, 4.5, 6, 0, 0, 6.2832); tc.fill();
  tc.strokeStyle = '#7df9ff'; tc.lineWidth = 2.5; tc.beginPath(); tc.arc(0, 3, 7, .2 * Math.PI, .8 * Math.PI); tc.stroke();
  tc.strokeStyle = '#cbd5e1'; tc.lineWidth = 3; tc.beginPath(); tc.moveTo(0, -27); tc.lineTo(0, -42); tc.stroke(); circ(0, -46, 5, '#fde047');
  if (msg) {
    tc.font = '900 20px "M PLUS Rounded 1c",sans-serif'; const w = tc.measureText(msg).width + 22;
    tc.fillStyle = 'rgba(255,255,255,.95)'; tc.beginPath(); tc.roundRect(-w / 2, -96, w, 30, 14); tc.fill();
    tc.beginPath(); tc.moveTo(-6, -67); tc.lineTo(6, -67); tc.lineTo(0, -56); tc.fill();
    tc.fillStyle = '#0f172a'; tc.textAlign = 'center'; tc.textBaseline = 'middle'; tc.fillText(msg, 0, -81);
  }
  tc.restore();
}

// 横向きのランナー（右向き、足もとが y=0）。o: 服の色など
function drawSideHuman(x, fy, s, ph, o, run) {
  if (o.d) return drawSideHi(x, fy, s, ph, o, run);
  const lean = run ? .2 : .04, bob = run ? Math.abs(Math.cos(ph)) * 7 : 0, sk = '#f3c9a6', skd = '#d79f7b';
  tc.save(); tc.translate(x, fy); tc.scale(s, s); tc.lineCap = 'round'; tc.lineJoin = 'round';
  gE('rgba(0,0,0,.28)', 0, 2, 44, 8);
  tc.translate(0, -bob);
  const hx = 0, hy = -100, shx = Math.sin(lean) * 72, shy = hy - Math.cos(lean) * 72;
  const sLeg = (p, col, near) => {
    const th = run ? .85 * Math.sin(p) : 0, bend = run ? .3 + 1.3 * Math.max(0, Math.sin(p - 1.9)) : .05;
    const kx = hx + Math.sin(th) * 50, ky = hy + Math.cos(th) * 50, sa = th - bend, fx = kx + Math.sin(sa) * 50, fy2 = ky + Math.cos(sa) * 50;
    gL(col, 15, [hx, hy, kx, ky, fx, fy2]); gE(near ? o.shoe : shade(o.shoe, -40), fx + 7, fy2 + 2, 13, 6);
    if (o.trim) gE(o.trim, fx + 7, fy2 + 6, 13, 2.5);
  };
  const sArm = (p, col) => {
    const ua = run ? -.9 * Math.sin(p) : .12, fa = ua + (run ? 1.5 : .35);
    const ex = shx + Math.sin(ua) * 36, ey = shy + Math.cos(ua) * 36, wx = ex + Math.sin(fa) * 32, wy = ey + Math.cos(fa) * 32;
    gL(col, 11, [shx, shy, ex, ey, wx, wy]); gE(col, wx, wy, 6, 6);
  };
  sLeg(ph + Math.PI, skd, false); sArm(ph, skd);
  if (o.bag) { tc.save(); tc.translate((hx + shx) / 2 - Math.cos(lean) * 19, (hy + shy) / 2 - Math.sin(lean) * 19); tc.rotate(lean); tc.fillStyle = o.bag; tc.beginPath(); tc.roundRect(-9, -26, 18, 46, 7); tc.fill(); tc.restore(); }
  gL(o.shirt, 32, [hx, hy - 8, shx, shy + 10]); gL('rgba(255,255,255,.45)', 4, [hx + 9, hy - 12, shx + 9, shy + 12]);
  if (o.trim) gL(o.trim, 6, [shx - 4, shy + 2, shx + 10, shy + 6]);
  gE(o.shorts, hx, hy, 19, 14);
  sLeg(ph, sk, true);
  if (o.trim) { const ua = run ? -.9 * Math.sin(ph + Math.PI) : .12; gL(o.trim, 13, [shx, shy, shx + Math.sin(ua) * 12, shy + Math.cos(ua) * 12]); }
  sArm(ph + Math.PI, sk);
  const hdx = shx + Math.sin(lean) * 27, hdy = shy - Math.cos(lean) * 27;
  gE(sk, hdx, hdy, 17, 19);
  tc.fillStyle = o.hair; tc.beginPath(); tc.arc(hdx - 2, hdy - 2, 18, Math.PI * .85, Math.PI * 1.9); tc.closePath(); tc.fill();
  if (o.cap) { tc.fillStyle = o.cap; tc.beginPath(); tc.arc(hdx - 1, hdy - 4, 19, Math.PI * 1.02, Math.PI * 1.98); tc.closePath(); tc.fill(); gE(o.cap, hdx + 17, hdy - 6, 13, 4); }
  gE('#111', hdx + 9, hdy - 1, 2.2, 2.8); gE(sk, hdx + 16, hdy + 3, 4, 3);
  tc.restore();
}
// イラストの デザインどおりの 横向きランナー（右向き・足もとが y=0）。o.d = デザインの 名前（designs.js）
const OLC = 'rgba(30,22,32,.92)';
const ptOn = (P, u) => { const i = u <= 1 ? 0 : 2, t = u <= 1 ? u : u - 1; return [P[i] + (P[i + 2] - P[i]) * t, P[i + 1] + (P[i + 3] - P[i + 1]) * t]; };
const segOn = (P, u0, u1) => { const r = ptOn(P, u0); if (u0 < 1 && u1 > 1) r.push(P[2], P[3]); r.push(...ptOn(P, u1)); return r; };
function oL(c, w, a) { gL(OLC, w + 3.2, a); gL(c, w, a); }
function oE(c, x, y, rx, ry) { gE(OLC, x, y, rx + 1.6, ry + 1.6); gE(c, x, y, rx, ry); }
function glowL(c, w, a) { tc.save(); tc.shadowColor = c; tc.shadowBlur = 9; gL(c, w, a); gL('#ffffff', w * .4, a); tc.restore(); }
function band(P, u, w, c, lw = 3) { // 手足に まく 輪（すそ・リストバンドなど）
  const [x, y] = ptOn(P, u), i = u <= 1 ? 0 : 2, dx = P[i + 2] - P[i], dy = P[i + 3] - P[i + 1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
  gL(c, lw, [x - nx, y - ny, x + nx, y + ny]);
}
function drawSideHi(x, fy, s, ph, o, run) {
  const d = o.__d || (o.__d = designOf(o.d, o.wear)), t = d.top || {}, b = d.bot || {}, sh = d.shoe || {}, acc = d.acc || [], fem = d.sex === 'f';
  const hasA = k => acc.find(a => a.t === k), G = d.glow, sk = d.skin || '#f3c9a6', hc = d.hair.c, hs = d.hair.s;
  const B = buildOf(d), mu = B.mus - 1, tk = (fem ? .93 : 1) * B.sh * (1 + mu * .5); // 体つき（身長・筋肉・肩はば）
  const lean = run ? .2 : .04, bob = run ? Math.abs(Math.cos(ph)) * 7 : 0;
  tc.save(); tc.translate(x, fy); tc.scale(s * B.h, s * B.h); tc.lineCap = 'round'; tc.lineJoin = 'round';
  gE('rgba(0,0,0,.28)', 0, 2, 44, 8);
  tc.translate(0, -bob);
  const hx = 0, hy = -100, shx = Math.sin(lean) * 72, shy = hy - Math.cos(lean) * 72;
  const hdx = shx + Math.sin(lean) * 28, hdy = shy - Math.cos(lean) * 28;
  const suit = t.t === 'suit', pantsT = b.t === 'pants' || b.t === 'wide', shortT = b.t === 'shorts' || b.t === 'run';
  const shoe = (fx, fy2, near) => { // くつ（かかと → つま先）
    const f = c => near ? c : shade(c, -38), hi = sh.t === 'high', k = fem ? .95 : 1;
    tc.save(); tc.translate(fx, fy2); tc.scale(k, k);
    tc.beginPath(); tc.moveTo(-9, 5); tc.lineTo(-10, hi ? -13 : -6); tc.quadraticCurveTo(-4, hi ? -15 : -9, 4, -8); tc.quadraticCurveTo(14, -6, 21, 0); tc.quadraticCurveTo(23, 5, 18, 6); tc.closePath();
    tc.lineWidth = 3.2; tc.strokeStyle = OLC; tc.stroke(); tc.fillStyle = f(sh.c || '#ffffff'); tc.fill();
    gL(f(sh.s || '#f2f2f2'), 3.4, [-9, 4.2, 19, 4.2]);
    if (sh.t === 'spike') for (let i = 0; i < 3; i++) gP(OLC, [2 + i * 6, 6, 5 + i * 6, 10, 7 + i * 6, 6]);
    if (sh.a && sh.a !== sh.c) { if (sh.t === 'canvas' || hi) gL(f(sh.a), 2, [-6, 1, 13, 1]); else gL(f(sh.a), 2.6, [-5, 1.5, 2, -1.5, 10, -6]); }
    if (hi) gE(f('#ffffff'), -4, -4, 3.5, 3.5);
    if (G || d.glowShoe) glowL(d.glowShoe || G, 1.6, [-8, 2.6, 18, 2.6]);
    tc.restore();
  };
  const leg = (p, near) => {
    const th = run ? .85 * Math.sin(p) : 0, bend = run ? .3 + 1.3 * Math.max(0, Math.sin(p - 1.9)) : .05;
    const kx = hx + Math.sin(th) * 50, ky = hy + Math.cos(th) * 50, sa = th - bend, fx = kx + Math.sin(sa) * 50, fy2 = ky + Math.cos(sa) * 50, P = [hx, hy, kx, ky, fx, fy2];
    const f = c => near ? c : shade(c, -34), W = (fem ? 13 : 14) * (1 + mu * .7);
    oL(f(sk), W, P);
    if (d.tights) oL(f(d.tights.c), W + .6, segOn(P, 0, Math.min(1.97, d.tights.len)));
    if (d.socks) oL(f(d.socks.c), W + .8, segOn(P, 2 - d.socks.h * 2.2, 1.98));
    if (b.t === 'tights') { oL(f(b.c), W + 1, segOn(P, 0, b.len)); if (b.side) gL(f(b.side), 2.4, segOn(P, .05, b.len - .03)); if (b.gold) band(P, b.len - .04, W + 1, f(b.gold), 2.6); if (b.trim) band(P, b.len - .03, W + 1, f(b.trim), 2.4); }
    if (suit) {
      oL(f(t.c), W + 1.4, segOn(P, 0, 1.94));
      if (t.v === 'silver' || t.v === 'jacket') gL(f(t.c2), 3.4, segOn(P, .04, 1.9));
      const kp = hasA('kneepad'); if (kp) oE(f(kp.c), kx + 2, ky, 8, 7);
      if (G) glowL(G, 1.6, segOn(P, .1, 1.85));
    }
    if (pantsT) { const w = b.t === 'wide' ? W + 9 : W + 4; oL(f(b.c), w, segOn(P, 0, 1.97)); if (b.cuff) band(P, 1.9, w, f(b.cuff), 4); }
    shoe(fx, fy2, near);
    if (shortT) { const w = W + (b.loose ? 9 : 5); oL(f(b.c), w, segOn(P, 0, b.len)); if (b.stripe || b.side) gL(f(b.stripe || b.side), 2.4, segOn(P, .04, b.len - .02)); if (b.trim) band(P, b.len - .02, w, f(b.trim), 2.4); }
    return P;
  };
  const sleeveC = t.t === 'raglan' ? t.c2 : t.c;
  const arm = (p, near, side) => {
    const ua = run ? -.9 * Math.sin(p) : .12, fa = ua + (run ? 1.5 : .35);
    const ex = shx + Math.sin(ua) * 36, ey = shy + Math.cos(ua) * 36, wx = ex + Math.sin(fa) * 32, wy = ey + Math.cos(fa) * 32, P = [shx, shy, ex, ey, wx, wy];
    const f = c => near ? c : shade(c, -34), W = (fem ? 9.5 : 10.5) * (1 + mu * 1.1);
    oL(f(sk), W, P);
    const sl = suit ? t.sl : t.t === 'tank' ? 'none' : t.sl || 'short';
    if (sl === 'short') { oL(f(sleeveC), W + 5, segOn(P, 0, .5)); if (t.trim) band(P, .47, W + 5, f(t.trim), 2.4); }
    else if (sl === 'rolled') { oL(f(sleeveC), W + 4.5, segOn(P, 0, 1.4)); band(P, 1.33, W + 6, f(shade(sleeveC, -26)), 5); }
    else if (sl === 'long') { oL(f(sleeveC), W + 3.5, segOn(P, 0, 1.9)); band(P, 1.86, W + 4, f(shade(sleeveC, -22)), 3.5); if (t.t === 'track' && t.stripe) gL(f(t.stripe), 2.4, segOn(P, .05, 1.8)); }
    const as = hasA('armsleeve'); if (as) oL(f(as.c), W + 2, segOn(P, .1, 1.85));
    if (suit && t.v === 'jacket') gL(f(t.c2), 3, segOn(P, .05, 1.8));
    if (G && sl !== 'none') glowL(G, 1.5, segOn(P, .1, 1.8));
    const gl = hasA('gloves'); oE(f(gl ? gl.c : sk), wx, wy, 5.6, 5.6);
    for (const a of acc) if ((a.t === 'wrist' || a.t === 'watch') && (a.side || 'L') === side) band(P, 1.84, W + 3, f(a.c), a.t === 'watch' ? 4 : 5);
    return P;
  };
  // かみの毛の うしろ側（ポニーテール・ロングなど）
  const sw = run ? Math.sin(ph * 2) : Math.sin(performance.now() / 600) * .3, tail = (x0, y0, len, w, c) => {
    const ex = x0 - len * (run ? .92 : .45), ey = y0 + len * (run ? .25 : .9) + sw * 5, mx = (x0 + ex) / 2, my = (y0 + ey) / 2 - (run ? 8 : 0);
    tc.beginPath(); tc.moveTo(x0, y0 - w); tc.quadraticCurveTo(mx, my - w, ex, ey); tc.quadraticCurveTo(mx + 4, my + w * 1.2, x0, y0 + w); tc.closePath();
    tc.lineWidth = 3.2; tc.strokeStyle = OLC; tc.stroke(); tc.fillStyle = c; tc.fill();
    tc.strokeStyle = shade(c, 30); tc.lineWidth = 1.4; tc.beginPath(); tc.moveTo(x0 - 2, y0 - w * .3); tc.quadraticCurveTo(mx, my - w * .2, ex + 3, ey - 1); tc.stroke();
  };
  const backHair = () => {
    if (hs === 'pony' || hs === 'slick' && d.hair.tie) { tail(hdx - 15, hdy - 10, 30, 6.5, hc); if (d.hair.tie) oE(d.hair.tie, hdx - 15, hdy - 10, 3.4, 4); }
    else if (hs === 'low') { tail(hdx - 14, hdy + 8, 18, 6, hc); oE(shade(hc, -20), hdx - 14, hdy + 7, 4, 4); }
    else if (hs === 'braid') { for (let i = 0; i < 6; i++) { const k = i / 5, bx = hdx - 15 - k * (run ? 16 : 4) - sw * k * 3, by = hdy + 4 + k * 30; oE(i % 2 ? shade(hc, 14) : hc, bx, by, 5.4 - k * 1.4, 4.6); } oE(d.hair.tie || '#d9a92f', hdx - 15 - (run ? 16 : 4), hdy + 38, 3, 2.4); }
    else if (hs === 'long') { const fl = run ? -8 : 0; tc.beginPath(); tc.moveTo(hdx - 4, hdy - 14); tc.quadraticCurveTo(hdx - 26 + fl, hdy - 6, hdx - 24 + fl + sw * 2, hdy + 40); tc.lineTo(hdx - 6 + fl * .5, hdy + 34); tc.quadraticCurveTo(hdx - 4, hdy + 10, hdx + 2, hdy + 2); tc.closePath(); tc.lineWidth = 3.2; tc.strokeStyle = OLC; tc.stroke(); tc.fillStyle = shade(hc, -6); tc.fill(); }
    else if (hs === 'bob') { tc.beginPath(); tc.moveTo(hdx + 2, hdy - 14); tc.quadraticCurveTo(hdx - 26, hdy - 12, hdx - 20, hdy + 16); tc.quadraticCurveTo(hdx - 8, hdy + 20, hdx + 2, hdy + 12); tc.closePath(); tc.lineWidth = 3.2; tc.strokeStyle = OLC; tc.stroke(); tc.fillStyle = hc; tc.fill(); }
  };
  const hairCap = () => {
    const cx = hdx - 1, cy = hdy - 2, r = 19.5;
    if (hs === 'curly') { for (const k of [0, 1]) for (let i = 0; i <= 7; i++) { const a = -.22 * Math.PI - i * .145 * Math.PI, rr = r + (i % 2 ? 1 : 3); if (k) gE(i % 2 ? hc : shade(hc, 10), cx + Math.cos(a) * rr * .86, cy + Math.sin(a) * rr * .86, 7.4, 6.6); else gE(OLC, cx + Math.cos(a) * rr * .86, cy + Math.sin(a) * rr * .86, 9, 8.2); } }
    tc.beginPath();
    if (hs === 'spiky') { const n = 7; tc.moveTo(cx + Math.cos(-.16 * Math.PI) * r, cy + Math.sin(-.16 * Math.PI) * r); for (let i = 0; i <= n; i++) { const a = -.16 * Math.PI - (i + .5) / (n + 1) * 1.12 * Math.PI, a2 = -.16 * Math.PI - (i + 1) / (n + 1) * 1.12 * Math.PI; tc.lineTo(cx + Math.cos(a - .1) * (r + 9), cy + Math.sin(a - .1) * (r + 9) - 2); tc.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r); } }
    else tc.arc(cx, cy, r, -.17 * Math.PI, -1.3 * Math.PI, true);
    tc.lineTo(hdx - 4, hdy + 2); tc.quadraticCurveTo(hdx - 1, hdy - 6, hdx + 4, hdy - 8);
    if (hs !== 'slick') { tc.lineTo(hdx + 9, hdy - 6); tc.lineTo(hdx + 11, hdy - 11); tc.lineTo(hdx + 15, hdy - 7); tc.lineTo(hdx + 16, hdy - 12); }
    tc.closePath(); tc.lineWidth = 3.2; tc.strokeStyle = OLC; tc.stroke(); tc.fillStyle = hc; tc.fill();
    tc.strokeStyle = shade(hc, 38); tc.lineWidth = 1.6; tc.beginPath(); tc.arc(cx - 2, cy - 1, r - 6, -.75 * Math.PI, -.95 * Math.PI, true); tc.stroke(); // つや
    if (hs === 'long' || hs === 'bob') gP(hc, [hdx + 1, hdy - 10, hdx + 6, hdy - 8, hdx + 2, hdy + (hs === 'bob' ? 12 : 16), hdx - 3, hdy + 6]);
    if (hs === 'bun') { oE(hc, hdx - 12, hdy - 20, 8, 7.5); gE(shade(hc, 30), hdx - 14, hdy - 23, 2.5, 1.6); }
  };
  const headAcc = () => {
    for (const a of acc) {
      if (a.t === 'headband' || a.t === 'visor' || a.t === 'goggles') {
        const c = a.t === 'goggles' ? '#1b2034' : a.c; tc.lineWidth = 6.4; tc.strokeStyle = OLC; tc.beginPath(); tc.moveTo(hdx + 15, hdy - 10); tc.quadraticCurveTo(hdx, hdy - 16, hdx - 18, hdy - 6); tc.stroke(); tc.lineWidth = 4; tc.strokeStyle = c; tc.stroke();
        if (a.tails) { const w = run ? Math.sin(ph * 2) * 3 : 0; oL(c, 2.6, [hdx - 18, hdy - 6, hdx - 30, hdy - 2 + w]); oL(c, 2.6, [hdx - 18, hdy - 6, hdx - 28, hdy + 5 - w]); }
        if (a.t === 'visor') { tc.beginPath(); tc.moveTo(hdx + 12, hdy - 12); tc.quadraticCurveTo(hdx + 26, hdy - 12, hdx + 30, hdy - 8); tc.lineTo(hdx + 13, hdy - 7); tc.closePath(); tc.lineWidth = 3; tc.strokeStyle = OLC; tc.stroke(); tc.fillStyle = a.c; tc.fill(); }
        if (a.t === 'goggles') { tc.save(); tc.shadowColor = G || '#3fe6f0'; tc.shadowBlur = 8; tc.fillStyle = OLC; tc.beginPath(); tc.roundRect(hdx + 5, hdy - 8, 14, 9, 4); tc.fill(); tc.fillStyle = G || '#3fe6f0'; tc.beginPath(); tc.roundRect(hdx + 7, hdy - 6.5, 10.5, 6, 3); tc.fill(); tc.restore(); }
      } else if (a.t === 'cap') { tc.fillStyle = OLC; tc.beginPath(); tc.arc(hdx - 1, hdy - 4, 21.4, Math.PI * 1.02, Math.PI * 1.98); tc.closePath(); tc.fill(); tc.fillStyle = a.c; tc.beginPath(); tc.arc(hdx - 1, hdy - 4, 19.6, Math.PI * 1.02, Math.PI * 1.98); tc.closePath(); tc.fill(); oE(a.c, hdx + 18, hdy - 6, 12, 3.4); }
      else if (a.t === 'clip') { tc.fillStyle = OLC; tc.fillRect(hdx - 1, hdy - 16, 10, 5); tc.fillStyle = a.c; tc.fillRect(hdx, hdy - 15, 8, 3); }
    }
  };
  // ---- かく（おく → 手前）
  if (d.hair) backHair();
  leg(ph + Math.PI, false); arm(ph, false, 'L');
  // 胴（こしを 原点に、前に かたむける）
  tc.save(); tc.translate(hx, hy); tc.rotate(lean);
  oL(sk, 9, [1, -74, 2, -84]); // くび
  const hemY = { hoodie: 13, sweater: 12, cardigan: 13, flannel: 12, jacket: 6, track: 5 }[t.t] || (t.t === 'tank' ? 0 : 3);
  const torso = () => { tc.save(); tc.scale(tk, 1); tc.beginPath(); tc.moveTo(-15, hemY); tc.lineTo(-14, -40); tc.quadraticCurveTo(-16, -70, -6, -77); tc.lineTo(6, -78); tc.quadraticCurveTo(fem ? 19 : 17, -70, fem ? 18 : 17, -50); tc.quadraticCurveTo(fem ? 13 : 16, -26, 16, hemY); tc.closePath(); tc.restore(); };
  // こし（パンツの 上の ほう）
  if (shortT || b.t === 'tights' || pantsT || suit) oE(suit ? t.c : b.c, 0, 2, 16, 11);
  tc.restore();
  leg(ph, true);
  if (b.t === 'skirt') { const sw2 = run ? Math.sin(ph) * 6 : 0, L = b.len * 30; tc.save(); tc.translate(hx, hy); tc.rotate(lean * .5); tc.beginPath(); tc.moveTo(-15, -8); tc.lineTo(16, -8); tc.lineTo(26 + sw2, L); tc.quadraticCurveTo(2, L + 5, -24 - sw2 * .5, L - 2); tc.closePath(); tc.lineWidth = 3.2; tc.strokeStyle = OLC; tc.stroke(); tc.fillStyle = b.c; tc.fill(); tc.strokeStyle = shade(b.c, -24); tc.lineWidth = 1.6; for (const k of [-8, 3, 14]) { tc.beginPath(); tc.moveTo(k * .6, -4); tc.lineTo(k * 1.3 + sw2 * .5, L); tc.stroke(); } tc.restore(); }
  tc.save(); tc.translate(hx, hy); tc.rotate(lean);
  if (t.hood) { oE(t.hood, -13, -72, 11, 8); gE(t.lining || shade(t.hood, -30), -10, -75, 6.5, 3.2); }
  torso(); tc.lineWidth = 3.2; tc.strokeStyle = OLC; tc.stroke();
  if (t.t === 'tank' && t.c2) { const g = tc.createLinearGradient(0, -76, 0, hemY); g.addColorStop(0, t.c); g.addColorStop(1, t.c2); tc.fillStyle = g; } else tc.fillStyle = t.c || '#ffffff';
  tc.fill();
  tc.save(); torso(); tc.clip();
  if (t.t === 'flannel') { tc.globalAlpha = .55; for (let i = -20; i < 24; i += 9) { gR(t.c2, i, -80, 3, 100); gR(t.c3, i + 5, -80, 1, 100); } for (let j = -80; j < 20; j += 9) { gR(t.c2, -20, j, 40, 3); gR(t.c3, -20, j + 5, 40, 1); } tc.globalAlpha = 1; }
  if (t.t === 'sweater' || t.t === 'hoodie' || t.t === 'cardigan') { tc.globalAlpha = .18; for (let i = -14; i < 18; i += 4) gL(shade(t.c, -60), 1, [i, -76, i, hemY]); tc.globalAlpha = 1; }
  if (t.side && !suit) { const w = (t.sideLow ? .09 : t.sideW || .055) * 200; if (t.sideLow) gP(t.side, [-w / 2, hemY + 2, w / 2, hemY + 2, w / 6, -34, -w / 6, -34]); else gR(t.side, -w / 2, -76, w, 90); }
  if (t.pipe) gR(t.pipe, -1.2, -76, 2.4, 90);
  if (t.dots) for (let i = 0; i < 9; i++) gE(t.dots, 6 + (i % 3) * 4, -60 + (i / 3 | 0) * 14 + (i % 3) * 3, 1.3, 1.3);
  if (t.chev) { gL(t.chev, 4.5, [-2, -76, 18, -60]); gL(t.chev, 2, [4, -76, 18, -66]); }
  if (t.t === 'raglan') { gP(t.c2, [-10, -80, 8, -80, 9, -52, -9, -52]); if (t.stripe) gL(t.stripe, 1.6, [-9, -66, 9, -66]); }
  if (t.inner) { const top = t.t === 'track' ? -78 : -78, bot = t.t === 'track' ? -64 : hemY + 2; gP(t.inner, [11, top, 20, top, 20, bot, 13, bot]); }
  if (t.zip) gL(t.zip, 1.6, [t.t === 'track' ? 15 : 11, t.t === 'track' ? -64 : -76, t.t === 'track' ? 16 : 12, hemY]);
  if (t.c2 && t.t === 'jacket') gL(t.c2, 2.4, [11.5, -78, 13, hemY]);
  if (t.btn) for (let i = 0; i < 4; i++) oE(t.btn, 12.5, -66 + i * 18, 1.6, 1.6);
  if (t.cord) { gL(t.cord, 1.8, [13, -76, 14, -56]); gE(t.cord, 14, -55, 1.8, 2.4); }
  if (t.t === 'hoodie') gL(shade(t.c, -30), 1.6, [-2, -20, 10, -24, 16, -12]);
  if (suit) {
    if (t.v === 'armor') { gP(t.c2, [-4, -76, 8, -77, 18, -58, 16, -38, 2, -40, -6, -58]); gR(t.c2, -14, -30, 30, 8); }
    else if (t.v === 'silver' || t.v === 'jacket') gR(t.c2, -6, -76, 12, 92);
    if (t.v === 'jacket') { gL(shade(t.c, -30), 1.6, [14, -76, 15, hemY]); }
    if (G) { glowL(G, 1.8, [0, -74, 0, hemY]); glowL(G, 1.8, [14, -70, 15, -40, 12, -8]); }
  }
  if (t.trim && t.t !== 'raglan') { gL(t.trim, 3.2, [-7, -77, 7, -78]); if (t.t === 'tank') gL(t.trim, 2.4, [-10, -72, -8, -56, 4, -50, 10, -60]); }
  // かげ（せなか側）
  tc.globalAlpha = .16; gR('#000', -20, -80, 10, 100); tc.globalAlpha = 1;
  tc.restore();
  if (hemY > 4) gL(shade(t.c, -26), 3, [-14, hemY - 1, 15, hemY - 1]);
  tc.restore();
  arm(ph + Math.PI, true, 'R');
  // 頭
  oE(sk, hdx, hdy, 17.5, 19.5);
  gE(shade(sk, -26), hdx - 4, hdy + 2, 4.2, 5.4); gE(sk, hdx - 3.4, hdy + 1.6, 3.4, 4.6); // 耳
  if (d.hair) hairCap();
  const F = d.face || {}, ex = hdx + 10, ey = hdy + 1;
  // 目（白目・ひとみ・ハイライト・太い まぶたの 線）
  const A = F.brow === 'angry', eh = A ? 3.4 : 4;
  gE('#fbf8f4', ex + .2, ey + .6, 2.9, eh);
  const ig = tc.createLinearGradient(0, ey - eh, 0, ey + eh); ig.addColorStop(0, shade(F.iris || '#2b1d16', -30)); ig.addColorStop(1, F.iris2 || '#5e4230'); gE(ig, ex + 1.1, ey + .9, 2.1, eh * .86);
  gE('#120a08', ex + 1.3, ey + .7, .9, 1.6); gE('#ffffff', ex + .5, ey - .9, .9, 1.1); gE('rgba(255,255,255,.7)', ex + 1.8, ey + 2.2, .5, .5);
  gL('#1c110d', 1.9, [ex - 2.8, ey - eh + .8, ex + .6, ey - eh - .3, ex + 3.2, ey - eh + 1]); gL('#1c110d', 1.4, [ex - 2.8, ey - eh + .8, ex - 4.4, ey - eh + 2.2]); // まぶた
  if (fem) { gL('#1c110d', 1, [ex - 3.2, ey - eh + .6, ex - 4.8, ey - eh - .6]); gL('#1c110d', 1, [ex - 1.6, ey - eh, ex - 2.8, ey - eh - 1.6]); }
  gL('rgba(112,60,48,.6)', .8, [ex - 2, ey - eh - 1.6, ex + 2.4, ey - eh - 1.2]); gL('rgba(96,50,40,.55)', .8, [ex - 2.4, ey + eh - .6, ex + 1.8, ey + eh]);
  tc.fillStyle = shade(hc, -14); tc.beginPath(); // まゆ（太く）
  if (A) { tc.moveTo(ex - 4.5, ey - 10.5); tc.lineTo(ex + 4.6, ey - 7.2); tc.lineTo(ex + 4, ey - 5.6); tc.lineTo(ex - 4.2, ey - 8.6); } else { tc.moveTo(ex - 4.5, ey - 9.6); tc.quadraticCurveTo(ex, ey - 11.4, ex + 4.6, ey - 9.4); tc.lineTo(ex + 4.2, ey - 8); tc.quadraticCurveTo(ex, ey - 9.6, ex - 4.2, ey - 8); }
  tc.closePath(); tc.fill();
  gL(shade(sk, -40), 1.4, [hdx + 17, hdy + 4, hdx + 18.4, hdy + 6]); // はな
  const mx = hdx + 13, my = hdy + 11;
  if (F.mouth === 'grin' || F.mouth === 'open') { gP('#7a2a2a', [mx - 3, my - 1, mx + 4, my - 1.6, mx + 2, my + 3]); if (F.mouth === 'grin') gP('#ffffff', [mx - 2.4, my - .9, mx + 3.6, my - 1.4, mx + 3, my]); }
  else gL('#8a3a32', 1.5, [mx - 3, my, mx, my + 1.2, mx + 3, my - .6]);
  if (F.blush || fem) { tc.globalAlpha = .35; gE('#ff8a8a', hdx + 7, hdy + 7, 3.6, 2); tc.globalAlpha = 1; }
  headAcc();
  tc.restore();
}
// 横向きの どうぶつ（右向き、足もとが y=0）。kind: turtle / rabbit / shiba / horse / cheetah
const ANIM_H = { turtle: 80, rabbit: 125, shiba: 118, horse: 245, cheetah: 112 }, ANIM_F = { turtle: 2, rabbit: 1, shiba: .9, horse: .55, cheetah: .65 };
function qLeg(hx, hy, L, th, bend, col, w, foot) { // つけね → ひざ → 足先
  const kx = hx + Math.sin(th) * L * .5, ky = hy + Math.cos(th) * L * .5, sa = th + bend, fx = kx + Math.sin(sa) * L * .5, fy = ky + Math.cos(sa) * L * .5;
  gL(col, w, [hx, hy, kx, ky, fx, fy]); if (foot) gE(foot, fx + 2, fy - 1, w * .62, w * .4);
}
function drawSideAnimal(x, fy, s, ph, kind, run) {
  tc.save(); tc.translate(x, fy); tc.scale(s, s); tc.lineCap = 'round'; tc.lineJoin = 'round';
  const a = run ? Math.sin(ph) : 0, b = run ? Math.sin(ph + Math.PI) : 0, bd = p => run ? Math.max(0, Math.sin(p)) * 1.1 : 0;
  gE('rgba(0,0,0,.28)', 0, 2, kind === 'horse' ? 96 : kind === 'turtle' ? 58 : 66, 8);
  if (kind === 'turtle') {
    tc.translate(0, -(run ? Math.abs(Math.sin(ph)) * 2 : 0));
    qLeg(-32, -20, 26, .55 * b, 0, '#7f9a52', 13); qLeg(26, -20, 26, .55 * a, 0, '#7f9a52', 13);
    gP('#a7bf72', [-54, -22, -70, -14, -52, -12]);
    gL('#a7bf72', 17, [38, -26, 58, -40 + (run ? Math.sin(ph * 2) * 2 : 0)]); gE('#a7bf72', 68, -42, 16, 13); gE('#111', 74, -46, 2.6, 3.2); gL('#6b8a40', 2, [72, -36, 82, -38]);
    tc.fillStyle = '#5f8a35'; tc.beginPath(); tc.ellipse(0, -22, 58, 44, 0, Math.PI, 0); tc.fill();
    tc.strokeStyle = '#3f6424'; tc.lineWidth = 4; for (const [cx, cy, r] of [[0, -46, 13], [-28, -36, 11], [28, -36, 11], [-14, -30, 0], [14, -30, 0]]) if (r) { tc.beginPath(); for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283; tc[i ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * r, cy + Math.sin(t) * r * .8); } tc.closePath(); tc.stroke(); }
    gR('#46692a', -60, -26, 120, 8); qLeg(-24, -16, 26, .55 * a, 0, '#a7bf72', 15); qLeg(34, -16, 26, .55 * b, 0, '#a7bf72', 15);
  } else if (kind === 'rabbit') {
    const hop = run ? Math.max(0, Math.sin(ph)) * 36 : 0, tl = run ? Math.cos(ph) * .14 : 0, kick = run ? Math.cos(ph) * 14 : 0;
    tc.translate(0, -hop); tc.rotate(-tl);
    gE('#e6e1d6', -14 - kick * .5, -6, 24, 7); gE('#e6e1d6', -20, -24, 22, 17);
    gE('#f6f3ec', -4, -42, 40, 30); gE('#ffffff', -44, -50, 11, 11);
    gL('#f6f3ec', 10, [26, -30, 34 + kick * .6, -6]);
    for (const [dx, c1] of [[-6, '#e9e4da'], [4, '#f6f3ec']]) { tc.save(); tc.translate(24 + dx, -84); tc.rotate(-.55 - (run ? Math.sin(ph) * .2 : 0)); gE(c1, 0, -26, 8, 28); gE('#f4b6c4', 1, -24, 3.5, 19); tc.restore(); }
    gE('#f6f3ec', 32, -68, 23, 19); gE('#c0303c', 40, -72, 3.6, 4.2); gE('#f08aa0', 54, -64, 3.2, 2.6); gL('#d9d2c6', 1.5, [52, -60, 66, -58]);
    gE('#f6f3ec', -10 - kick, -4, 24, 7); gE('#f6f3ec', -16, -22, 21, 16);
  } else if (kind === 'shiba') {
    tc.translate(0, -(run ? Math.abs(Math.cos(ph)) * 5 : 0));
    qLeg(-32, -44, 46, .75 * b, -.6 * bd(ph + Math.PI), '#b56f2b', 12, '#f4e2c8'); qLeg(36, -44, 46, .75 * a, .5 * bd(ph), '#b56f2b', 12, '#f4e2c8');
    tc.strokeStyle = '#d98b3a'; tc.lineWidth = 11; tc.beginPath(); tc.arc(-50, -74, 13, Math.PI * .4, Math.PI * 2.1); tc.stroke(); gE('#fff4e4', -38, -78, 5, 5);
    gE('#d98b3a', 0, -56, 50, 22); gE('#fff4e4', 6, -42, 36, 9);
    gE('#d98b3a', 52, -80, 21, 19); gE('#fff4e4', 66, -72, 13, 9); gE('#111', 78, -75, 4.2, 3.4); gE('#111', 56, -86, 2.8, 3.2);
    gP('#d98b3a', [40, -92, 44, -112, 56, -95]); gP('#f2c9a0', [44, -95, 46, -105, 52, -96]);
    qLeg(-28, -40, 46, .75 * a, -.6 * bd(ph), '#d98b3a', 13, '#fff4e4'); qLeg(40, -40, 46, .75 * b, .5 * bd(ph + Math.PI), '#d98b3a', 13, '#fff4e4');
  } else if (kind === 'horse') {
    tc.translate(0, -(run ? Math.abs(Math.cos(ph)) * 8 : 0));
    qLeg(-58, -118, 116, .6 * b, -.7 * bd(ph + Math.PI), '#6d4428', 16, '#2a2a2a'); qLeg(60, -118, 116, .6 * a, .6 * bd(ph), '#6d4428', 16, '#2a2a2a');
    gL('#3a2a20', 15, [-84, -134, -104 - (run ? 6 : 0), -112 + (run ? Math.sin(ph) * 6 : 0), -110, -76]);
    gE('#8b5a34', 0, -134, 88, 34);
    gP('#8b5a34', [48, -156, 72, -214, 104, -206, 88, -138]);
    tc.save(); tc.translate(112, -196); tc.rotate(.55); gE('#8b5a34', 0, 0, 32, 16); gL('#ffffff', 5, [-6, -9, 22, -6]); gE('#3a2420', 24, 4, 6, 5); tc.restore();
    gL('#3a2a20', 11, [54, -164, 72, -210, 86, -220]); gP('#8b5a34', [82, -216, 88, -236, 96, -214]); gE('#111', 104, -208, 3.2, 3.6);
    qLeg(-50, -110, 116, .6 * a, -.7 * bd(ph), '#8b5a34', 18, '#2a2a2a'); qLeg(70, -110, 116, .6 * b, .6 * bd(ph + Math.PI), '#8b5a34', 18, '#2a2a2a');
  } else { // cheetah
    const sx = run ? Math.sin(ph) * 7 : 0; tc.translate(0, -(run ? Math.abs(Math.cos(ph)) * 5 : 0));
    qLeg(-46, -64, 64, .95 * a, -.8 * bd(ph), '#c9953a', 10, '#c9953a'); qLeg(46, -64, 64, .95 * a, .6 * bd(ph + .5), '#c9953a', 10, '#c9953a');
    gL('#e7b44c', 8, [-68, -72, -104, -60, -126, -76 + (run ? Math.sin(ph) * 5 : 0)]); gE('#2a1f14', -126, -76 + (run ? Math.sin(ph) * 5 : 0), 5, 5);
    gE('#e7b44c', 0, -72, 64 + sx, 20); gE('#fbe7b8', 0, -60, 48, 8);
    for (const [px, py] of [[-46, -78], [-30, -86], [-16, -76], [0, -86], [14, -78], [30, -86], [44, -76], [-38, -68], [-6, -68], [24, -68], [-22, -88], [8, -90]]) gE('#2a1f14', px * (1 + sx / 64), py, 3.6, 3);
    gE('#e7b44c', 70 + sx, -84, 16, 13); gE('#fbe7b8', 82 + sx, -79, 8, 6); gE('#222', 88 + sx, -82, 3, 2.5); gE('#222', 74 + sx, -88, 2.4, 2.4); gL('#222', 2.5, [76 + sx, -86, 80 + sx, -74]); gE('#e7b44c', 62 + sx, -96, 5.5, 5.5);
    qLeg(-40, -60, 64, .95 * b, -.8 * bd(ph + Math.PI), '#e7b44c', 11, '#e7b44c'); qLeg(54, -60, 64, .95 * b, .6 * bd(ph + Math.PI + .5), '#e7b44c', 11, '#e7b44c');
  }
  tc.restore();
}
function tagAt(x, ty, c, txt) {
  tc.save(); tc.font = '900 13px "M PLUS Rounded 1c",sans-serif'; const tw = Math.max(60, tc.measureText(txt).width + 18);
  x = Math.max(tw / 2 + 4, Math.min(TW - tw / 2 - 4, x));
  tc.fillStyle = 'rgba(27,40,71,.86)'; tc.strokeStyle = c; tc.lineWidth = 2.5;
  tc.beginPath(); tc.roundRect(x - tw / 2, ty - 12, tw, 24, 12); tc.fill(); tc.stroke();
  tc.fillStyle = '#fff'; tc.textAlign = 'center'; tc.textBaseline = 'middle'; tc.fillText(txt, x, ty + 1); tc.restore();
}
function drawGoalGate(x, base) {
  gR('#e5e7eb', x - 72, base - 150, 8, 150); gR('#e5e7eb', x + 64, base - 150, 8, 150);
  gR('#1b2847', x - 78, base - 162, 156, 34); gR('#f7931e', x - 78, base - 132, 156, 4);
  tc.fillStyle = '#fff'; tc.font = '900 18px "M PLUS Rounded 1c",sans-serif'; tc.textAlign = 'center'; tc.textBaseline = 'middle'; const gt = cfg.trip ? 'GOAL ' + cfg.trip.goalName : 'GOAL ' + cfg.goal + 'm'; tc.font = `900 ${gt.length > 12 ? 13 : 18}px "M PLUS Rounded 1c",sans-serif`; tc.fillText(gt, x, base - 145);
}
function drawStands(t) {
  const top = LN[0], g = tc.createLinearGradient(0, HZ, 0, top);
  g.addColorStop(0, SKY.g0); g.addColorStop(1, SKY.g1); tc.fillStyle = g; tc.fillRect(0, HZ, TW, top - HZ);
  let base = st.dist * .6;
  for (let q = Math.floor((base - (PX + 40) / PXM) / 14) * 14; q < base + (TW - PX + 40) / PXM; q += 14) drawFlag(PX + (q - base) * PXM, HZ + 18, .16, q, t);
  base = st.dist * .85; const stepM = 1.4;
  for (let q = Math.floor((base - (PX + 40) / PXM) / stepM) * stepM; q < base + (TW - PX + 40) / PXM; q += stepM) {
    const k = Math.round(q / stepM); if (hsh(k * 1.3) < .1) continue;
    drawFan(PX + (q - base) * PXM + hsh(k) * 6, HZ + 52 + hsh(k * 7) * 4, .27, FANC[Math.floor(hsh(k * 3) * 7)], hsh(k * 5) * 6, t);
  }
  const gx = sxw(cfg.goal) + SL; if (gx > -160 && gx < TW + 160) drawGoalGate(gx, top);
  const words = ['らんらんRUN', '👣 こうごに ふめ！', 'がんばれ！', 'GO! GO!', '🏃 RUN!', 'ナイスペース！'], cols = ['#1b2847', '#e5484d', '#059669', '#7c3aed', '#ea580c', '#0891b2'];
  for (let b = Math.floor((st.dist - (PX + 60) / PXM) / 10); b < (st.dist + (TW - PX) / PXM) / 10 + 1; b++) {
    const x = sxw(b * 10) + SL, w = 10 * PXM - 6, n = ((b % 6) + 6) % 6;
    gR(cols[n], x, top - 24, w, 22); gR('rgba(255,255,255,.25)', x, top - 24, w, 3);
    tc.fillStyle = '#fff'; tc.font = '900 13px "M PLUS Rounded 1c",sans-serif'; tc.textAlign = 'center'; tc.textBaseline = 'middle'; tc.fillText(words[n], x + w / 2, top - 13);
  }
}
function drawTrack() {
  const top = LN[0], g = tc.createLinearGradient(0, top, 0, TH); g.addColorStop(0, SKY.t0); g.addColorStop(1, SKY.t1); tc.fillStyle = g; tc.fillRect(0, top, TW, TH - top);
  const span0 = st.dist - (PX + SL) / PXM - 5, span1 = st.dist + (TW - PX) / PXM + 5;
  for (let d = Math.floor(span0 / 5) * 5; d < span1; d += 5) { if (Math.floor(d / 5) % 2) continue; const xa = sxw(d), xb = sxw(d + 5); gP('rgba(0,0,0,.07)', [xa + SL, top, xb + SL, top, xb, TH, xa, TH]); }
  LN.forEach((y, n) => gR('rgba(255,255,255,.92)', 0, y - 2, TW, n === 0 || n === LN.length - 1 ? 4 : 3));
  for (let d = Math.ceil(span0 / 10) * 10; d < span1; d += 10) {
    if (d <= 0 || d >= cfg.goal) continue; const x = sxw(d);
    gL('rgba(255,255,255,.35)', 2, [x + SL, top, x, TH]);
    tc.fillStyle = d % 50 ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.95)'; tc.font = `900 ${d % 50 ? 13 : 17}px "M PLUS Rounded 1c",sans-serif`; tc.textAlign = 'left'; tc.textBaseline = 'alphabetic'; tc.fillText(d + 'm', x + 6, TH - 8);
  }
  for (const dd of [0, cfg.goal]) {
    const x = sxw(dd); if (x < -60 || x > TW + 60) continue;
    for (let c2 = 0; c2 < 2; c2++) for (let r2 = 0; r2 < 12; r2++) {
      const y0 = top + (TH - top) * r2 / 12, y1 = top + (TH - top) * (r2 + 1) / 12, o0 = SL * (1 - r2 / 12), o1 = SL * (1 - (r2 + 1) / 12);
      gP((r2 + c2) % 2 ? '#111827' : '#f8fafc', [x + o0 + c2 * 8, y0, x + o0 + c2 * 8 + 8, y0, x + o1 + c2 * 8 + 8, y1, x + o1 + c2 * 8, y1]);
    }
  }
}
function drawNetOpps(pre) {
  for (const o of [...st.opp].sort((a, b) => a.lane - b.lane)) {
    const ks = LS[o.lane] * .92, kf = LF[o.lane], rel = o.dd - st.dist, kx = sxl(o.dd, kf), run = pre || o.spd > .3;
    const fin = o.src.f != null && o.dd >= cfg.goal - .01, nm = o.src.n + (fin ? ' ' + fmtT(o.src.f) : o.src.out ? ' リタイア' : '');
    if (kx > TW + 30) tagAt(TW - 90, kf - 40 * ks, o.col, '▶ ' + nm + ' +' + fmtD(rel));
    else if (kx < -30) tagAt(90, kf - 40 * ks, o.col, '◀ ' + nm + ' -' + fmtD(-rel));
    else {
      if (o.src.out && !fin) tc.globalAlpha = .45;
      drawSideHuman(kx, kf, ks, o.stride * .18, o.lk, run && !(o.src.out && !fin)); tc.globalAlpha = 1;
      tagAt(kx, kf - 215 * ks - 12, o.col, pre || fin ? nm : nm + ' ' + (rel >= 0 ? '+' : '-') + fmtD(Math.abs(rel)));
    }
  }
}
function drawRunners() {
  const pre = st.phase === 'ready' || st.phase === 'countdown', k = st.kid;
  const ks = LS[1] * .92, kf = LF[1], rel = k.d - st.dist, kx = sxl(k.d, kf), krun = pre || k.spd > .3;
  if (cfg.net) drawNetOpps(pre); else {
  const nm = cfg.name;
  if (kx > TW + 30) tagAt(TW - 90, kf - 40 * ks, KIDL.tag, '▶ ' + nm + ' +' + fmtD(rel));
  else if (kx < -30) tagAt(90, kf - 40 * ks, KIDL.tag, '◀ ' + nm + ' -' + fmtD(-rel));
  else {
    if (cfg.animal) drawSideAnimal(kx, kf, ks, k.stride * .18 * (ANIM_F[cfg.animal] || 1), cfg.animal, krun); else drawSideHuman(kx, kf, ks, k.stride * .18, KIDL, krun);
    tagAt(kx, kf - (cfg.animal ? ANIM_H[cfg.animal] || 120 : 215) * ks - 12, KIDL.tag, pre ? nm : nm + ' ' + (rel >= 0 ? '+' : '-') + fmtD(Math.abs(rel)));
  }
  }
  const ps = LS[3], prun = st.phase === 'running' ? st.spd > .3 : performance.now() - st.preStep < 350, px = sxl(st.dist, LF[3]);
  if (st.tripB > 0) { // ご当地アイテムの 3倍速：金色に 光る
    const t = performance.now() / 1000, g = tc.createRadialGradient(px, LF[3] - 100 * ps, 10, px, LF[3] - 100 * ps, 170 * ps);
    g.addColorStop(0, 'rgba(255,214,90,.6)'); g.addColorStop(1, 'rgba(255,214,90,0)'); tc.fillStyle = g; tc.fillRect(px - 190 * ps, LF[3] - 280 * ps, 380 * ps, 320 * ps);
    for (let i = 0; i < 5; i++) { const a = t * 6 + i * 1.26; circ(px + Math.cos(a) * 80 * ps, LF[3] - 110 * ps + Math.sin(a) * 110 * ps, 4, 'rgba(255,250,200,.9)'); }
  }
  if (cfg.trip && !cfg.net && st.kid.boostT > 0 && kx > -40 && kx < TW + 40) { const g = tc.createRadialGradient(kx, kf - 90 * ks, 6, kx, kf - 90 * ks, 130 * ks); g.addColorStop(0, 'rgba(255,214,90,.45)'); g.addColorStop(1, 'rgba(255,214,90,0)'); tc.fillStyle = g; tc.fillRect(kx - 150 * ks, kf - 240 * ks, 300 * ks, 260 * ks); }
  if (st.boostT > 0) { // エレクトロブースト中は 電気をまとう
    const t = performance.now() / 1000, g = tc.createRadialGradient(px, LF[3] - 110 * ps, 10, px, LF[3] - 110 * ps, 150 * ps);
    g.addColorStop(0, 'rgba(120,230,255,.55)'); g.addColorStop(1, 'rgba(120,230,255,0)'); tc.fillStyle = g; tc.fillRect(px - 170 * ps, LF[3] - 270 * ps, 340 * ps, 300 * ps);
    tc.strokeStyle = '#e9fbff'; tc.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = t * 9 + i * 2.1, r = 70 * ps; let x = px + Math.cos(a) * r, y = LF[3] - 110 * ps + Math.sin(a) * r * 1.3; tc.beginPath(); tc.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (Math.random() - .5) * 26; y += 14; tc.lineTo(x, y); } tc.stroke(); }
  }
  drawSideHuman(px, LF[3], ps, st.stride * .18, MEL, prun);
  const fx = st.phase !== 'running' ? '' : st.tripB > 0 ? ' ' + st.tripIcon + '×' + TB().mul : st.boostT > 0 ? ' ⚡' : (st.M.rocket && st.t < 2) ? ' 🚀' : (st.M.spurt && cfg.goal - st.dist < 20) ? ' 🔥' : '';
  tagAt(px, LF[3] - 215 * ps - 12, ME.tag, 'あなた' + fx);
}
function render() {
  const t = performance.now() / 1000, sn = Math.min(1, st.spd / 10.5);
  if (cfg.trip) {
    const V = { TW, TH, PX, PXM, SL, LN, LF, HZ, dist: st.dist, t, sxw, sxl };
    tc.fillStyle = '#5a5e65'; tc.fillRect(0, 0, TW, TH); // 前の コマが のこらないように
    drawTrip(tc, cfg.trip, V);
    const gx = sxw(cfg.goal) + SL; if (gx > -160 && gx < TW + 160) drawGoalGate(gx, LN[0]);
    drawItems(tc, cfg.trip, V, st.myGot, cfg.net ? cfg.trip.items.map(() => true) : st.kidGot); drawRunners(); drawTripHud(tc, cfg.trip, V, st.tripB, st.tripIcon);
  } else { drawSky(HZ); drawStands(t); drawTrack(); drawRunners(); }
  const hot = st.combo >= 4;
  if (!cfg.trip) [[PX + 190, 112], [PX - 160, 146]].forEach((d, i) => {
    const ph = t * .5 + i * .7, msg = (ph % 3.5) < 1.6 ? (hot ? 'ナイス!' : MSG[Math.floor(ph / 3.5) % 4]) : '';
    drawDrone(d[0] + Math.sin(t * .9 + i) * 30, d[1] + Math.sin(t * 1.3 + i) * 8, .8, DRC[i], t, i * 1.7, msg, hot);
  });
  const rel = cfg.net ? st.opp.reduce((m, o) => o.dd < st.dist && o.dd - st.dist > m ? o.dd - st.dist : m, -99) : st.kid.d - st.dist;
  if (st.phase === 'running' && rel < -.5 && rel > -12) { // 後ろから追いつかれそう
    const urg = (12 + rel) / 12, pu = .5 + .5 * Math.sin(t * 14), rg = tc.createLinearGradient(0, 0, 150, 0);
    rg.addColorStop(0, `rgba(244,63,94,${(.35 * urg * (.6 + .4 * pu)).toFixed(3)})`); rg.addColorStop(1, 'rgba(244,63,94,0)');
    tc.fillStyle = rg; tc.fillRect(0, LN[0], 150, TH - LN[0]);
  }
  const es = st.spd * (st.tripB > 0 ? 2.2 : 1);
  if (es > 5.8) {
    const it = Math.min(1, (es - 5.8) / 6); tc.strokeStyle = `rgba(255,255,255,${(.3 * it).toFixed(2)})`; tc.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = LN[0] + 10 + hsh(i + 1) * (TH - LN[0] - 20), len = 60 + hsh(i * 2) * 80 + it * 60, x = TW + 100 - ((t * (900 + 700 * it) + hsh(i * 3) * 2000) % (TW + 300));
      tc.beginPath(); tc.moveTo(x, y); tc.lineTo(x + len, y); tc.stroke();
    }
  }
  if (!cfg.trip) {
    tc.save(); tc.globalCompositeOperation = 'lighter';
    const sx = TW * .78, sy = HZ * SKY.sun, bl = tc.createRadialGradient(sx, sy, 10, sx, sy, 420);
    bl.addColorStop(0, 'rgba(255,240,200,.28)'); bl.addColorStop(1, 'rgba(255,240,200,0)'); tc.fillStyle = bl; tc.fillRect(0, 0, TW, TH);
    tc.restore();
  }
  const vg = tc.createRadialGradient(TW / 2, TH / 2, TH * .45, TW / 2, TH / 2, TW * .65);
  vg.addColorStop(0, 'rgba(10,15,30,0)'); vg.addColorStop(1, `rgba(10,15,30,${(.16 + .14 * sn).toFixed(2)})`);
  tc.fillStyle = vg; tc.fillRect(0, 0, TW, TH);
  for (const s of st.sparks) { tc.globalAlpha = s.life / 22; circ(s.x, s.y, 5, s.c); }
  tc.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD
let banT = 0;
function banner(text, ms) { const b = $('#rBanner'); b.textContent = text; b.classList.remove('hide'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); clearTimeout(banT); banT = setTimeout(() => b.classList.add('hide'), ms); }
function footUI(foot) {
  const a = $(foot === 'L' ? '#rL' : '#rR'), b = $(foot === 'L' ? '#rR' : '#rL');
  a.classList.add('hit'); setTimeout(() => a.classList.remove('hit'), 110);
  a.classList.remove('next', 'both'); b.classList.remove('both'); b.classList.add('next');
}
// カメラ枠を 小さくする（今の 位置から すっと 動かす）
function shrinkCam() {
  const el = $('#rCam'), a = el.getBoundingClientRect(); st.camMini = true; resize();
  const b = el.getBoundingClientRect(); if (!a.width || !b.width || (a.width === b.width && a.top === b.top)) return;
  el.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function hud() {
  if (st && !st.camMini && st.phase === 'running' && st.t > 2.5) shrinkCam();
  $('#rTime').textContent = st.t.toFixed(2);
  $('#rSteps').textContent = st.steps;
  $('#rKmh').textContent = (st.phase === 'running' ? st.kmh : 0).toFixed(1);
  $('#rMe').style.left = (st.dist / cfg.goal * 100) + '%';
  if (cfg.net) { st.opp.forEach(o => { if (o.mk) o.mk.style.left = (o.dd / cfg.goal * 100) + '%'; }); if (st.phase === 'result') netResult(); }
  else $('#rKid').style.left = (st.kid.d / cfg.goal * 100) + '%';
  const cb = $('#rCombo'), on = st.combo >= 4 && st.phase === 'running';
  cb.classList.toggle('hide', !on); if (on) cb.textContent = `🔥 ${st.combo}連続 ×${comboMul().toFixed(2)}`;
}
function resize() {
  const stage = $('#rStage'); if (!stage || !cv) return;
  const w = stage.clientWidth, h = stage.clientHeight; if (w < 2 || h < 2) return;
  let a = w / h, cw = w, ch = h;
  if (a < 1.6) { a = 1.6; ch = w / a; } else if (a > 2.6) { a = 2.6; cw = h * a; }
  TW = Math.round(TH * a); PX = TW * .34;
  // カメラ枠：縦長の画面ではトラックの下、それ以外はトラック右上の空に重ねる
  const free = h - ch, below = free >= 150, cx = (w - cw) / 2, cy = below ? 0 : (h - ch) / 2;
  stage.style.setProperty('--cx', cx + 'px'); stage.style.setProperty('--cy', cy + 'px'); stage.style.setProperty('--cw', cw + 'px'); stage.style.setProperty('--ch', ch + 'px');
  // 走りだして しばらくすると（st.camMini）、カメラは トラックの 右上に 小さく
  const mini = !!(st && st.camMini), big = below && !mini;
  const cam = $('#rCam'), bh = big ? Math.min(free - 12, w * .6) : Math.max(84, ch * (below ? .42 : .36)), bw = bh * 4 / 3;
  Object.assign(cam.style, big ? { left: (w - bw) / 2 + 'px', top: ch + 12 + 'px' } : { left: cx + cw - bw - 10 + 'px', top: cy + 10 + 'px' }, { width: bw + 'px', height: bh + 'px' });
  cam.classList.toggle('big', big);
  // 縦長で 準備画面が 長いときは、カメラを 画面の いちばん下に 横長で おき、準備画面は その上で スクロール
  const rd = $('#rReady'), rTop = cy + 10;
  if (big && rd && !rd.classList.contains('hide') && rTop + rd.scrollHeight + 8 > ch + 12) {
    const sh = Math.max(132, Math.min(bh, 190, h - rTop - rd.scrollHeight - 20)), sw = Math.min(w - 20, 460), top = h - sh - 8;
    Object.assign(cam.style, { left: (w - sw) / 2 + 'px', top: top + 'px', width: sw + 'px', height: sh + 'px' });
    rd.style.maxHeight = Math.max(120, top - rTop - 8) + 'px';
  } else if (rd) rd.style.maxHeight = '';
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  const dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(cw * dpr), H = Math.round(ch * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  tc.setTransform(W / TW, 0, 0, H / TH, 0, 0);
}

// ---------------------------------------------------------------- flow
function loop(ts) {
  if (!st || st.phase === 'off') return;
  raf = requestAnimationFrame(loop);
  if (!last) last = ts;
  acc += Math.min(.05, (ts - last) / 1000); last = ts;
  try { while (acc >= 1 / 60) { tick(); acc -= 1 / 60; } render(); hud(); } catch (e) { acc = 0; console.error(e); }
}
function begin() {
  const prev = st, done = prev && (prev.phase === 'result' || prev.phase === 'finish');
  st = fresh(); acc = 0; last = 0;
  st.runs = prev ? (prev.runs || 0) + (done ? 1 : 0) : 0; st.wins = prev ? (prev.wins || 0) + (done && prev.won ? 1 : 0) : 0;
  readyUI();
  $('#rEnd').classList.add('hide'); $('#rReady').classList.remove('hide'); $('#rBanner').classList.add('hide'); $('#rCoach').classList.remove('on');
  for (const id of ['#rL', '#rR']) { $(id).classList.remove('next', 'hit'); $(id).classList.add('both'); }
  if (cfg.net) netSetup();
  resize(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  if (cfg.net) countdown(); // オンライン対戦は ホストの 合図で すぐ カウントダウン
}
const OPPC = ['#2a6fd6', '#22a565', '#e5484d'];
function netSetup() {
  const src = cfg.net.opps(), lanes = src.length === 1 ? [1] : src.length === 2 ? [1, 2] : [0, 1, 2], bar = $('.rBar');
  bar.querySelectorAll('.rOpp').forEach(e => e.remove());
  st.opp = src.slice(0, 3).map((o, i) => {
    const mk = document.createElement('i'); mk.className = 'rOpp'; mk.style.background = OPPC[i]; bar.insertBefore(mk, $('#rMe'));
    return { src: o, lane: lanes[i], col: OPPC[i], lk: { ...o.lk, wear: o.lk.wear ? { ...o.lk.wear } : undefined }, dd: 0, prev: 0, spd: 0, stride: i * 1.7, mk };
  });
  st.endSig = '';
}
// オンライン対戦の 結果（みんなが ゴールするまで 毎フレーム 書きかえる）
function netResult() {
  const b = cfg.net.board(), sig = JSON.stringify(b); if (sig === st.endSig) return; st.endSig = sig;
  $('#rEndTitle').textContent = !b.done ? 'ゴール！ みんなを まっています…' : b.place === 1 ? '1着！ おめでとう！' : b.place ? b.place + '着！' : 'レース終了';
  $('#rEndCard').classList.toggle('lose', b.done && b.place !== 1);
  const box = $('#rRank'); box.textContent = '';
  for (const r of b.rows) {
    const li = document.createElement('li'); if (r.me) li.className = 'me';
    const pl = document.createElement('b'); pl.textContent = r.place ? r.place + '着' : r.out ? '—' : '…';
    const nm = document.createElement('span'); nm.textContent = r.me ? r.n + '（あなた）' : r.n; if (r.col) nm.style.setProperty('--c', r.col);
    const tm = document.createElement('i'); tm.textContent = r.t != null ? fmtT(r.t) : r.out ? 'リタイア' : '走っています…';
    li.append(pl, nm, tm); box.append(li);
  }
  const rw = $('#rReward'), g = b.got, ic = cfg.icons || {};
  if (g && (g.ec || g.ep) && ic.coin) { rw.className = 'rReward'; rw.innerHTML = `<span class="rwL">ごほうび</span><span class="rwI">${ic.coin}<b>+${g.ec | 0}</b><small>エレクトロコイン</small></span><span class="rwI">${ic.pt}<b>+${g.ep | 0}</b><small>電気ポイント</small></span>`; }
  else rw.className = 'rReward hide';
  if (b.done && b.place) st.won = b.place === 1;
}
function showResult() {
  st.phase = 'result';
  if (cfg.net) {
    const altPct = st.steps > 1 ? Math.round(st.alts / (st.steps - 1) * 100) : 0;
    $('#rEndBadge').textContent = 'オンライン対戦 ' + (cfg.trip ? cfg.trip.course.name || goalTxt() : goalTxt());
    $('#rEndSay').textContent = `タイム ${fmtT(st.t)}・${st.steps}歩・最高時速 ${st.maxKmh.toFixed(1)}km・こうごに ${altPct}%`;
    $('#rAgain').classList.remove('hide'); $('#rAgain').textContent = 'へやに もどる'; $('#rHome').textContent = cfg.homeTxt || 'キャンパスに もどる';
    st.endSig = ''; netResult(); $('#rEnd').classList.remove('hide'); $('#rAgain').focus();
    return;
  }
  const k = st.kid, won = st.won, kidT = k.fin !== null ? k.fin : cfg.trip ? st.t + (cfg.goal - k.d) / (cfg.kidKmh / 3.6) : cfg.goal / (cfg.kidKmh / 3.6) + .5;
  const altPct = st.steps > 1 ? Math.round(st.alts / (st.steps - 1) * 100) : 0;
  const got = report();
  $('#rEndBadge').textContent = won ? (cfg.badgeWin || 'チュートリアル クリア！') : (cfg.sub || 'チュートリアル');
  $('#rEndTitle').textContent = won ? `1着！ ${cfg.name}に勝った！` : `${cfg.name}の勝ち…`;
  const rw = $('#rReward');
  if (got && (got.ec || got.ep)) { rw.className = 'rReward'; rw.innerHTML = `<span class="rwL">ごほうび</span><span class="rwI">${cfg.icons.coin}<b>+${got.ec}</b><small>エレクトロコイン</small></span><span class="rwI">${cfg.icons.pt}<b>+${got.ep}</b><small>電気ポイント</small></span>`; }
  else if (cfg.reward && cfg.icons) { rw.className = 'rReward off'; rw.innerHTML = `<span class="rwL">勝つと</span><span class="rwI">${cfg.icons.coin}<b>${cfg.reward.ec}</b></span><span class="rwI">${cfg.icons.pt}<b>${cfg.reward.ep}</b></span><span class="rwL">もらえるよ</span>`; }
  else rw.className = 'rReward hide';
  $('#rResKidL').textContent = cfg.name;
  $('#rEndCard').classList.toggle('lose', !won);
  $('#rResTime').textContent = fmtT(st.t);
  $('#rResKid').textContent = fmtT(kidT);
  $('#rResSteps').textContent = st.steps + '歩';
  $('#rResMax').textContent = st.maxKmh.toFixed(1) + 'km/h';
  $('#rResAlt').textContent = altPct + '%';
  $('#rEndSay').textContent = won ? (altPct >= 90 ? SAY.winGood : SAY.win) : SAY.lose;
  // 旅行レース：もう一回は ない（チケットが いる）。cfg.next が あるときだけ つぎの レースへ（cfg.replay なら 同じ コースを もう一回）
  const ag = $('#rAgain'), more = cfg.trip && !cfg.replay; ag.classList.toggle('hide', !!more && !cfg.next); ag.textContent = more ? 'つぎの レースへ ▶' : 'もう一回';
  $('#rHome').textContent = cfg.homeTxt || 'キャンパスにもどる';
  $('#rEnd').classList.remove('hide'); (ag.classList.contains('hide') ? $('#rHome') : ag).focus();
}
function again() { if (cfg.net) return close('room'); if (!cfg.trip || cfg.replay) return begin(); if (cfg.next) nextLeg(); else close(); }
function nextLeg() { const n = typeof cfg.next === 'function' ? cfg.next() : cfg.next; cfg = { ...cfg, next: null, ...n }; if (cfg.trip) cfg.goal = cfg.trip.goal; st = null; applyCfg(); begin(); }
// 1レースの結果を1回だけ知らせる（ごほうびはここで受けとる）
function report() {
  if (st.reported) return st.got;
  st.reported = true;
  const altPct = st.steps > 1 ? Math.round(st.alts / (st.steps - 1) * 100) : 0;
  st.got = cfg.onResult ? cfg.onResult({ won: !!st.won, time: st.t, steps: st.steps, maxKmh: st.maxKmh, altPct }) : null;
  return st.got;
}
// how（オンライン対戦）：'room' へやに もどる／'home' キャンパスに もどる／'quit' とちゅうで やめる
function close(how) {
  if (!st) return;
  const done = st.phase === 'result' || st.phase === 'finish';
  if (cfg.net) { if (!done) cfg.net.state({ t: st.t, d: st.dist, v: 0, out: true }); st.opp.forEach(o => o.mk && o.mk.remove()); }
  else if (done) report();
  const res = { played: done || st.runs > 0, won: done ? !!st.won : false, wins: st.wins + (done && st.won ? 1 : 0), time: st.t, how: typeof how === 'string' ? how : 'quit' };
  st.phase = 'off'; cancelAnimationFrame(raf); camDetach();
  const hide = () => $('#race').classList.add('hide');
  const cb = onExit; onExit = null; if (cb) cb(res, hide); else hide(); // 呼び出し側が画面を切りかえてから消す
}

function wire() {
  if (wired) return; wired = true;
  cv = $('#rCv'); tc = cv.getContext('2d');
  const press = (id, foot) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); stepFoot(foot); });
  press('#rL', 'L'); press('#rR', 'R');
  $('#rQuit').onclick = () => close('quit'); $('#rHome').onclick = () => close('home'); $('#rAgain').onclick = again;
  $('#rStartBtn').onclick = () => { if (st && st.phase === 'ready') countdown(); };
  $('#rMute').onclick = () => { muted = !muted; $('#rMute').classList.toggle('off', muted); $('#rMute').setAttribute('aria-pressed', String(muted)); };
  addEventListener('keydown', e => {
    if (!st || st.phase === 'off' || $('#race').classList.contains('hide')) return;
    if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') stepFoot('L');
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') stepFoot('R');
    else if (e.code === 'Escape') close('quit');
    else if ((e.code === 'Enter' || e.code === 'Space') && st.phase === 'result') { if (document.activeElement && document.activeElement.id === 'rHome') close('home'); else again(); }
  }, true);
  addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe($('#rStage'));
}

// スタート前のカード：相手・ごほうび・もちもの
function readyUI() {
  const r = cfg.reward, ic = cfg.icons || {};
  if (cfg.ready) picked = new Set((cfg.ready() || []).filter(id => (cfg.items || []).some(i => i.id === id && i.n > 0)));
  const pa = MEL.d && portrait(MEL.d), pb = KIDL.d && portrait(KIDL.d);
  $('#rVs').innerHTML = (pa && pb ? `<span class="rvPics"><img src="${pa}" alt="">VS<img src="${pb}" alt=""></span>` : '') + `<b>${esc(cfg.name)}</b> 時速${cfg.kidKmh}km・${goalTxt()}` + (r && ic.coin ? `<span class="rvR">勝つと ${ic.coin}${r.ec} ${ic.pt}${r.ep}</span>` : '')
    + (cfg.trip ? `<span class="rvTrip">🗺️ ${esc(cfg.trip.segs.map(s => s.name).join(' → '))}<br>${cfg.trip.items.length ? `とちゅうの ご当地アイテム ${cfg.trip.items.map(i => i.icon).join(' ')} を とると <b>${TB().sec}秒 ${TB().mul}倍速！</b>` : 'ゴールまで 走りきろう！'}</span>` : '');
  const box = $('#rItems'), list = (cfg.items || []).filter(i => i.n > 0);
  box.classList.toggle('hide', !list.length);
  box.innerHTML = list.length ? '<span class="riL">もちものを使う：</span>' + list.map(i => `<button class="riB${picked.has(i.id) ? ' on' : ''}" data-id="${esc(i.id)}" aria-pressed="${picked.has(i.id)}" title="${esc(i.desc || '')}"><i>${i.icon}</i>${esc(i.name)}<small>×${i.n}</small></button>`).join('') : '';
  box.querySelectorAll('.riB').forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.id; if (picked.has(id)) picked.delete(id); else picked.add(id); b.classList.toggle('on', picked.has(id)); b.setAttribute('aria-pressed', String(picked.has(id))); if (cfg.onPick) cfg.onPick(id, picked.has(id)); });
}

let midHTML = '';
function applyCfg() {
  KIDL = { ...KIDL0, ...(cfg.look || {}) }; MEL = { ...ME, ...(cfg.me || {}) }; TALK = { ...TALK0, ...(cfg.talk || {}) }; SAY = { ...SAY0, ...(cfg.say || {}) }; picked = new Set();
  const mid = $('.rMid'); if (!midHTML) midHTML = mid.innerHTML;
  if (cfg.net) mid.textContent = `${cfg.net.opps().length + 1}人で 対戦`; else if (!$('#rKidKmh')) mid.innerHTML = midHTML;
  $('#rGoal').textContent = goalTxt(); if (!cfg.net) { $('#rKidKmh').textContent = cfg.kidKmh; $('#rOppMid').textContent = cfg.name; }
  $('#rSub').textContent = cfg.sub; $('#rName').textContent = cfg.title || cfg.name + 'と かけっこ'; $('#rOppLg').textContent = cfg.net ? 'ライバル' : cfg.name; $('#rCoachName').textContent = cfg.net ? 'ナビ' : cfg.name;
  $('#race').classList.toggle('trip', !!cfg.trip); $('#race').classList.toggle('net', !!cfg.net);
  document.querySelectorAll('.rBar .rOpp').forEach(e => e.remove());
}
// cfg.trip: 旅行レース（trip.js の makeLeg）。cfg.next があると ゴールのあと つぎの レースに すすめる
export function openRace(c, exit) {
  cfg = { goal: 100, kidKmh: 10, name: 'ハルト', sub: 'チュートリアル', ...c }; onExit = exit; st = null;
  if (cfg.trip) cfg.goal = cfg.trip.goal;
  if (cfg.next && cfg.next.trip) cfg.next.goal = cfg.next.trip.goal;
  wire(); applyCfg();
  camAttach($('#rCam'), { step: cameraStep });
  $('#race').classList.remove('hide');
  begin();
}
// カメラ（camera.js）から一歩を入れる口。スタート前は 左右 2歩 つづけて ふんだら はじまる（立ち位置を 直すときの ゆれで 始まらないように）
export const cameraStep = foot => {
  if (!st) return;
  if (st.phase === 'ready') { const n = performance.now(); st.camPre = (n - (st.camPreT || 0) < 2200 ? st.camPre || 0 : 0) + 1; st.camPreT = n; st.camPreF = foot; if (st.camPre < 2) { footUI(foot); sfxStep(foot, 0); return; } }
  stepFoot(foot, 'cam');
};
export const raceDebug = () => st;

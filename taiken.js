// らんらんRUN 体験版：かけっこ対戦だけを あそべる ページ（taiken.html）。
// ・ひとりで 対戦（CPU）：陸上トラック 50/100/200m か、オリジナルコース「愛大キャンパスラン」（campusrun.js）
// ・オンライン対戦：本編と 同じ へや番号の しくみ（online.js / net.js）。へやの しゅるいは 't' なので 本編の へやとは まざらない
// レースの 画面は 本編と 同じ race.js。コインや 能力は なし（みんな 同じ 強さ）
import { openRace } from './race.js';
import { openOnline } from './online.js';
import { CAMPUS_RUN, campusLeg } from './campusrun.js';
import { drawTrip } from './trip.js';
import { DESIGNS, portrait } from './designs.js';

const $ = s => document.querySelector(s);
const show = (s, on) => $(s).classList.toggle('hide', !on);
const isTouch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', isTouch);
const PAGES = 'https://mizukitakano180321-ux.github.io/ranran-run/';
const CAMPUS = 700; // 愛大キャンパスラン（1.4km）の レースでの きょり。オンラインの へやでは この 数で コースを 表す
const GOALS = [50, 100, 200, CAMPUS];
const KEY = 'ranran-taiken', OKEY = 'ranran-online';
const CHARS = ['hero', 'haruto', 'c0', 'c1', 's0', 's1', 'r0', 'r1', 'p0', 'p1', 'j0', 'j1'];

// CPU の 相手（つよさ 3だん）
const LV = [
  { id: 0, lab: 'かんたん', name: 'ハルト', d: 'haruto', track: 20, trip: 22, talk: { go: 'よーい、どん！ いっしょに 走ろう！', kidfin: 'ゴール！ あと少しだよ！', lose: 'まけた〜！ はやいね！' } },
  { id: 1, lab: 'ふつう', name: 'さくら', d: 'c1', track: 32, trip: 34, talk: { go: 'まけないよー！', kidfin: 'ゴール！ わたしの 勝ちかな？', lose: 'うそ、まけちゃった！' } },
  { id: 2, lab: 'つよい', name: 'たろう', d: 'r0', track: 44, trip: 50, talk: { go: '本気で いくぞ！', kidfin: 'ゴール！ まだまだ だな！', lose: 'まじか！ おまえ はやいな！' } },
];
const COURSE_SAY = { winGood: '「はやい！ 正門から 工学部まで 完ぺきな 走りだったね！」', win: '「まけた〜！ キャンパスの 道、楽しかったね！」', lose: '「とちゅうの 🍊みかんと 🍙おにぎりを とると スピードアップ！ 左右 こうごに ふむのも わすれずに！」' };
const TRIP_TALK = { same: '同じ足ばっかりだよ？', combo: 'いいリズムだね！', pass: 'えっ、ぬかれた！？', passFin: 'まだまだ これから！', behind: 'おさきに〜！', last: 'ゴールの 工学部は もうすぐ！' };

let pref = { course: CAMPUS, lv: 1, d: 'hero' };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') { if (GOALS.includes(s.course)) pref.course = s.course; if (LV[s.lv]) pref.lv = s.lv; } } catch (e) { /* ignore */ }
try { const o = JSON.parse(localStorage.getItem(OKEY) || 'null'); if (o && CHARS.includes(o.d) && DESIGNS[o.d]) pref.d = o.d; } catch (e) { /* ignore */ }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ course: pref.course, lv: pref.lv })); } catch (e) { /* ignore */ }
  try { const o = JSON.parse(localStorage.getItem(OKEY) || 'null') || {}; o.d = pref.d; localStorage.setItem(OKEY, JSON.stringify(o)); } catch (e) { /* ignore */ }
};
const goalLab = g => g === CAMPUS ? `${CAMPUS_RUN.name}（${CAMPUS_RUN.km}km）` : `トラック ${g}m`;

// ---------------------------------------------------------------- 背景：キャンパスの コースを ゆっくり 流す（レース画面と 同じ 絵）
const bg = $('#c'), bx = bg.getContext('2d'), BG = { leg: campusLeg(), on: true, d: 0, last: 0 };
const TH = 540, HZ = 232, SL = 36, PXM = 16, LN = [290, 338, 392, 456, 532], LF = [328, 382, 446, 524];
function bgFrame(now) {
  requestAnimationFrame(bgFrame);
  if (!BG.on || document.hidden) { BG.last = now; return; }
  const dt = Math.min(.05, (now - (BG.last || now)) / 1000); BG.last = now;
  const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (bg.width !== Math.round(W * dpr) || bg.height !== Math.round(H * dpr)) { bg.width = Math.round(W * dpr); bg.height = Math.round(H * dpr); }
  const s = Math.max(H / 430, W / 1100), TW = W / s, PX = TW * .34, oy = Math.min(0, H * .6 - 300 * s);
  BG.d += dt * 5.2; const L0 = BG.leg.goal; if (BG.d > L0 + 60) BG.d = -40;
  const dist = BG.d, sxw = d => PX + (d - dist) * PXM, sxl = (d, y) => sxw(d) + SL * (TH - y) / (TH - LN[0]);
  bx.setTransform(s * dpr, 0, 0, s * dpr, 0, oy * dpr);
  bx.fillStyle = '#5a5e65'; bx.fillRect(0, 0, TW, TH);
  try { drawTrip(bx, BG.leg, { TW, TH, PX, PXM, SL, LN, LF, HZ, dist, t: now / 1000, sxw, sxl }); } catch (e) { BG.on = false; }
}
requestAnimationFrame(bgFrame);

// ---------------------------------------------------------------- ひとりで 対戦
function drawSolo() {
  const cb = $('#soCourse'); cb.textContent = '';
  for (const g of [CAMPUS, 50, 100, 200]) {
    const b = document.createElement('button'); b.type = 'button'; const on = g === pref.course;
    b.className = 'soC' + (on ? ' on' : '') + (g === CAMPUS ? ' big' : ''); b.setAttribute('aria-pressed', String(on));
    if (g === CAMPUS) b.innerHTML = `<b>🏫 ${CAMPUS_RUN.name}</b><small>${CAMPUS_RUN.from} → ${CAMPUS_RUN.goalName}・${CAMPUS_RUN.km}km・オリジナルコース</small>`;
    else b.innerHTML = `<b>🏟️ トラック ${g}m</b><small>陸上競技場</small>`;
    b.onclick = () => { pref.course = g; keep(); drawSolo(); };
    cb.append(b);
  }
  const lb = $('#soLv'); lb.textContent = '';
  for (const L of LV) {
    const b = document.createElement('button'); b.type = 'button'; const on = L.id === pref.lv;
    b.className = 'soL' + (on ? ' on' : ''); b.setAttribute('aria-pressed', String(on));
    const src = portrait(L.d); if (src) { const im = document.createElement('img'); im.src = src; im.alt = ''; b.append(im); }
    const t = document.createElement('span'); t.innerHTML = `<b>${L.lab}</b><small>${L.name}・時速${pref.course === CAMPUS ? L.trip : L.track}km</small>`; b.append(t);
    b.onclick = () => { pref.lv = L.id; keep(); drawSolo(); };
    lb.append(b);
  }
  const ch = $('#soChars'); ch.textContent = '';
  for (const d of CHARS) {
    if (!DESIGNS[d]) continue;
    const b = document.createElement('button'), src = portrait(d); b.type = 'button'; b.className = 'olCh' + (d === pref.d ? ' on' : ''); b.setAttribute('aria-pressed', String(d === pref.d));
    b.setAttribute('aria-label', d === 'hero' ? 'しゅじんこう' : 'キャラ ' + d);
    if (src) { const im = document.createElement('img'); im.src = src; im.alt = ''; b.append(im); }
    b.onclick = () => { pref.d = d; keep(); drawSolo(); };
    ch.append(b);
  }
  $('#soNote').textContent = pref.course === CAMPUS ? 'とちゅうの 🍊みかん・🍙おにぎりを とると 5秒間 スピードアップ！' : 'ゴールまで 左右 こうごに ふんで 走りきろう！';
}
function openSolo() { BG.on = true; drawSolo(); show('#solo', true); $('#soGo').focus(); }
function soloCfg() {
  const L = LV[pref.lv], g = pref.course, me = { d: pref.d };
  const base = { name: L.name, look: { d: L.d }, me, mods: {}, replay: true, homeTxt: 'メニューに もどる', talk: { ...(g === CAMPUS ? TRIP_TALK : {}), ...L.talk } };
  if (g === CAMPUS) return { ...base, trip: campusLeg(), kidKmh: L.trip, sub: `体験版・${L.lab}`, title: CAMPUS_RUN.name, badgeWin: `${CAMPUS_RUN.name} 1着！`, say: COURSE_SAY };
  return { ...base, goal: g, kidKmh: L.track, sub: `体験版・${L.lab}`, title: `${L.name}と ${g}m 対戦`, badgeWin: `${g}m 対戦 勝利！` };
}
function fadeTo(fn) { const f = $('#fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 60); }, 380); }
function backToMenu(hideRace, then) {
  $('#fade').classList.add('on');
  setTimeout(() => { hideRace(); BG.on = true; show('#title', true); then && then(); setTimeout(() => $('#fade').classList.remove('on'), 60); }, 380);
}
function startSolo() {
  show('#solo', false);
  fadeTo(() => { show('#title', false); BG.on = false; openRace(soloCfg(), (res, hide) => backToMenu(hide, () => openSolo())); });
}

// ---------------------------------------------------------------- オンライン対戦
function online(code) {
  openOnline({
    code, kind: 't', goals: GOALS, pages: PAGES + 'taiken.html', homeTxt: 'メニューに もどる',
    wear: () => ({}),
    raceCfg: g => g === CAMPUS ? { trip: campusLeg(), title: CAMPUS_RUN.name, sub: '体験版 オンライン対戦' } : { sub: '体験版 オンライン対戦' },
    race: (cfg, after) => fadeTo(() => { show('#title', false); BG.on = false; openRace(cfg, after); }),
    back: (hideRace, then) => backToMenu(hideRace, then),
    done: () => { BG.on = true; $('#olTitleBtn').focus(); },
  });
}
const inviteCode = () => { const m = /^#r(\d{4})$/.exec(location.hash || ''); return m ? m[1] : ''; };

// ---------------------------------------------------------------- ボタン
$('#soloBtn').onclick = openSolo;
$('#olTitleBtn').onclick = () => online('');
$('#howBtn').onclick = () => { show('#howto', true); $('#howto [data-close]').focus(); };
$('#soGo').onclick = startSolo;
$('#soBack').onclick = () => { show('#solo', false); $('#soloBtn').focus(); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { b.closest('.modal').classList.add('hide'); $('#soloBtn').focus(); });
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#howto').classList.contains('hide')) { show('#howto', false); $('#soloBtn').focus(); }
  else if (!$('#solo').classList.contains('hide')) { show('#solo', false); $('#soloBtn').focus(); }
});
$('#olGoal').innerHTML = GOALS.map(g => `<button data-g="${g}">${g === CAMPUS ? '🏫 キャンパス 1.4km' : g + 'm'}</button>`).join('');
$('#fullA').href = PAGES;
show('#title', true);
const ic = inviteCode();
if (ic) { history.replaceState(null, '', location.pathname + location.search); online(ic); } else $('#soloBtn').focus();
// テスト用
window.TK = { soloCfg, pref, BG, goalLab };

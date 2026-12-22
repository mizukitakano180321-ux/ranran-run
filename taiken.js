// らんらんRUN 体験版（taiken.html）：うしろで 3D の キャンパス（game.js）を 回して、かけっこ対戦だけを あそべる メニュー。
// ・ひとりで 対戦（CPU）：3D「愛大キャンパスラン」（crun.js）／ 世界の ラン「フランス」（race.js の 旅行レース）／ 陸上トラック 50・100・200m
// ・松山城 脱出ラン（chase.js）：武将から にげる 3D の ラン
// ・オンライン対戦（online.js / net.js）：本編と 同じ へや番号の しくみ。へやの しゅるいは 't' なので 本編の へやとは まざらない
// コインや 能力は なし（みんな 同じ 強さ）。game.js が 読みこみの おわりに initTrial(api) を 呼ぶ
import { openRace } from './race.js';
import { openOnline } from './online.js';
import { COURSES, makeLeg } from './trip.js';
import { DESIGNS, portrait } from './designs.js';
import { CR_INFO, CR_LEN } from './crun.js';

const $ = s => document.querySelector(s);
const show = (s, on) => $(s).classList.toggle('hide', !on);
const isTouch = matchMedia('(pointer: coarse)').matches;
const PAGES = 'https://mizukitakano180321-ux.github.io/ranran-run/';
const CAMPUS = 700; // 3D の 愛大キャンパスラン。オンラインの へやでは この 数で コースを 表す
const WORLD = 'fr'; // 世界の ラン：フランス（体験版むけに みじかく）
const GOALS = [50, 100, 200, CAMPUS];
const COURSE_IDS = [CAMPUS, WORLD, 50, 100, 200];
const KEY = 'ranran-taiken', OKEY = 'ranran-online';
const CHARS = ['hero', 'haruto', 'c0', 'c1', 's0', 's1', 'r0', 'r1', 'p0', 'p1', 'j0', 'j1'];
const FR = { ...COURSES.tFrance, km: 1.6, boost: { sec: 5, mul: 1.6 }, items: [{ km: .4, icon: '🥐', name: 'クロワッサン' }, { km: .8, icon: '🥖', name: 'バゲット' }, { km: 1.2, icon: '🧀', name: 'チーズ' }] };

// CPU の あいて（つよさ 3だん）。時速は コースごと
const LV = [
  { id: 0, lab: 'かんたん', name: 'ハルト', d: 'haruto', kmh: { track: 20, campus: 22, world: 24 }, talk: { go: 'よーい、どん！ いっしょに 走ろう！', kidfin: 'ゴール！ あと少しだよ！', lose: 'まけた〜！ はやいね！' } },
  { id: 1, lab: 'ふつう', name: 'さくら', d: 'c1', kmh: { track: 32, campus: 34, world: 36 }, talk: { go: 'まけないよー！', kidfin: 'ゴール！ わたしの 勝ちかな？', lose: 'うそ、まけちゃった！' } },
  { id: 2, lab: 'つよい', name: 'たろう', d: 'r0', kmh: { track: 44, campus: 50, world: 52 }, talk: { go: '本気で いくぞ！', kidfin: 'ゴール！ まだまだ だな！', lose: 'まじか！ おまえ はやいな！' } },
];
const kind = g => g === CAMPUS ? 'campus' : g === WORLD ? 'world' : 'track';
const CAMPUS_TALK = { same: '同じ足ばっかりだよ？', combo: 'いいリズムだね！', pass: 'えっ、ぬかれた！？', passFin: 'まだまだ これから！', behind: 'おさきに〜！', last: 'ゴールの 工学部は もうすぐ！' };
const WORLD_TALK = { ...CAMPUS_TALK, last: 'ラベンダー畑の ゴールは もうすぐ！' };
const WORLD_SAY = { winGood: '「はやい！ パリから プロヴァンスまで 完ぺきな 走りだったね！」', win: '「まけた〜！ フランスの けしき、きれいだったね！」', lose: '「とちゅうの 🥐🥖🧀 を とると スピードアップ！ 左右 こうごに ふむのも わすれずに！」' };

let api = null;
let pref = { course: CAMPUS, lv: 1, d: 'hero' };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') { if (COURSE_IDS.includes(s.course)) pref.course = s.course; if (LV[s.lv]) pref.lv = s.lv; } } catch (e) { /* ignore */ }
try { const o = JSON.parse(localStorage.getItem(OKEY) || 'null'); if (o && CHARS.includes(o.d) && DESIGNS[o.d]) pref.d = o.d; } catch (e) { /* ignore */ }
const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ course: pref.course, lv: pref.lv })); } catch (e) { /* ignore */ }
  try { const o = JSON.parse(localStorage.getItem(OKEY) || 'null') || {}; o.d = pref.d; localStorage.setItem(OKEY, JSON.stringify(o)); } catch (e) { /* ignore */ }
};

// ---------------------------------------------------------------- ひとりで 対戦
function drawSolo() {
  const cb = $('#soCourse'); cb.textContent = '';
  for (const g of COURSE_IDS) {
    const b = document.createElement('button'); b.type = 'button'; const on = g === pref.course;
    b.className = 'soC' + (on ? ' on' : '') + (kind(g) === 'track' ? '' : ' big'); b.setAttribute('aria-pressed', String(on));
    if (g === CAMPUS) b.innerHTML = `<b>🏫 ${CR_INFO.name} <i class="soNew">3D</i></b><small>${CR_INFO.from} → ${CR_INFO.to}・約${CR_LEN}m・本物の キャンパスを 走る オリジナルコース</small>`;
    else if (g === WORLD) b.innerHTML = `<b>🗼 世界の ラン：フランス</b><small>${FR.from} → ${FR.goalName}・${FR.km}km・${FR.segs.map(s => s.name).join('・')}</small>`;
    else b.innerHTML = `<b>🏟️ トラック ${g}m</b><small>陸上競技場</small>`;
    b.onclick = () => { pref.course = g; keep(); drawSolo(); };
    cb.append(b);
  }
  const lb = $('#soLv'); lb.textContent = '';
  for (const L of LV) {
    const b = document.createElement('button'); b.type = 'button'; const on = L.id === pref.lv;
    b.className = 'soL' + (on ? ' on' : ''); b.setAttribute('aria-pressed', String(on));
    const src = portrait(L.d); if (src) { const im = document.createElement('img'); im.src = src; im.alt = ''; b.append(im); }
    const t = document.createElement('span'); t.innerHTML = `<b>${L.lab}</b><small>${L.name}・時速${L.kmh[kind(pref.course)]}km</small>`; b.append(t);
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
  const k = kind(pref.course);
  $('#soNote').textContent = k === 'campus' ? `とちゅうの 🍊みかん・🍙おにぎりを とると ${CR_INFO.boost.sec}秒間 スピードアップ！ 道は 自動で まがるよ` : k === 'world' ? `とちゅうの 🥐🥖🧀 を とると ${FR.boost.sec}秒間 スピードアップ！` : 'ゴールまで 左右 こうごに ふんで 走りきろう！';
}
function openSolo() { drawSolo(); show('#solo', true); $('#soGo').focus(); }
function soloCfg() {
  const L = LV[pref.lv], g = pref.course, k = kind(g), me = { d: pref.d };
  const base = { name: L.name, look: { d: L.d }, me, mods: {}, replay: true, homeTxt: 'メニューに もどる', kidKmh: L.kmh[k], sub: `体験版・${L.lab}` };
  if (k === 'campus') return { ...base, goal: CAMPUS, title: CR_INFO.name, badgeWin: `${CR_INFO.name} 1着！`, talk: { ...CAMPUS_TALK, ...L.talk } };
  if (k === 'world') return { ...base, trip: makeLeg(FR), title: '世界の ラン：フランス', badgeWin: 'フランス ラン 1着！', talk: { ...WORLD_TALK, ...L.talk }, say: WORLD_SAY };
  return { ...base, goal: g, title: `${L.name}と ${g}m 対戦`, badgeWin: `${g}m 対戦 勝利！`, talk: L.talk };
}
function fadeTo(fn) { const f = $('#fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 60); }, 380); }
function backToMenu(hide, then) {
  $('#fade').classList.add('on');
  setTimeout(() => { hide(); api.pause(false); show('#title', true); then && then(); setTimeout(() => $('#fade').classList.remove('on'), 60); }, 380);
}
// 3D の コースラン（goal が CAMPUS）か 2D の レース画面か
function run(cfg, after) {
  show('#title', false);
  if (cfg.goal === CAMPUS && !cfg.trip) api.crun(cfg, after);
  else { api.pause(true); openRace(cfg, after); }
}
function startSolo() { show('#solo', false); const cfg = soloCfg(); fadeTo(() => run(cfg, (res, hide) => backToMenu(hide, () => openSolo()))); }
// ---------------------------------------------------------------- 松山城 脱出ラン
function startChase() {
  fadeTo(() => { show('#title', false); api.chase({ d: pref.d, homeTxt: 'メニューに もどる' }, (res, hide) => backToMenu(hide, () => $('#chaseBtn').focus())); });
}

// ---------------------------------------------------------------- オンライン対戦
function online(code) {
  openOnline({
    code, kind: 't', goals: GOALS, pages: PAGES + 'taiken.html', homeTxt: 'メニューに もどる',
    wear: () => ({}),
    raceCfg: g => g === CAMPUS ? { title: CR_INFO.name, sub: '体験版 オンライン対戦' } : { sub: '体験版 オンライン対戦' },
    race: (cfg, after) => fadeTo(() => run(cfg, after)),
    back: (hide, then) => backToMenu(hide, then),
    done: () => $('#olTitleBtn').focus(),
  });
}
const inviteCode = () => { const m = /^#r(\d{4})$/.exec(location.hash || ''); return m ? m[1] : ''; };

// ---------------------------------------------------------------- はじめに（game.js から）
export function initTrial(a) {
  api = a;
  document.body.classList.toggle('touch', isTouch);
  $('#soloBtn').onclick = openSolo;
  $('#chaseBtn').onclick = startChase;
  $('#olTitleBtn').onclick = () => online('');
  $('#howBtn').onclick = () => { show('#howto', true); $('#howto [data-close]').focus(); };
  $('#soGo').onclick = startSolo;
  $('#soBack').onclick = () => { show('#solo', false); $('#soloBtn').focus(); };
  document.querySelectorAll('#howto [data-close]').forEach(b => b.addEventListener('click', () => $('#soloBtn').focus()));
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!$('#solo').classList.contains('hide')) { show('#solo', false); $('#soloBtn').focus(); }
  });
  $('#olGoal').innerHTML = GOALS.map(g => `<button data-g="${g}">${g === CAMPUS ? '🏫 キャンパス 3D' : g + 'm'}</button>`).join('');
  $('#fullA').href = PAGES;
  for (const e of document.querySelectorAll('.crLen')) e.textContent = CR_LEN;
  show('#title', true);
  const ic = inviteCode();
  if (ic) { history.replaceState(null, '', location.pathname + location.search); online(ic); } else $('#soloBtn').focus();
  window.TK = { soloCfg, pref, api, startSolo, startChase, online, CAMPUS, WORLD };
}

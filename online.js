// オンライン対戦の へや（ロビー）画面。
// へやを つくる → 4けたの へや番号を 友だちに 教える → 友だちが 番号を 入れて 入る → ホスト（つくった人）が スタート。
// レースは race.js の かけっこ画面を つかう（cfg.net）。通信は net.js。
import { Room, NET_OK, GOALS, MAXP } from './net.js';
import { DESIGNS, portrait } from './designs.js';

const $ = s => document.querySelector(s);
const CHARS = ['hero', 'haruto', 'c0', 'c1', 's0', 's1', 'r0', 'r1', 'p0', 'p1', 'j0', 'j1'];
const okD = d => CHARS.includes(d) && !!DESIGNS[d];
const PAGES = 'https://mizukitakano180321-ux.github.io/ranran-run/';
const KEY = 'ranran-online';
const MEC = '#f7931e', OPPC = ['#2a6fd6', '#22a565', '#e5484d']; // じぶんは オレンジ、ほかの 人は 入った じゅんに 青・緑・赤（レース画面と 同じ）
const PRIZE = [{ ec: 20, ep: 10 }, { ec: 10, ep: 5 }, { ec: 6, ep: 3 }, { ec: 4, ep: 2 }];
const NET_TALK = { go: 'よーい、どん！', same: '同じ足が 続いてるよ！ 左右 こうごに！', combo: 'いいリズム！ その調子！', pass: 'トップに 立った！', passFin: 'その調子！', behind: 'トップと 差が ついてる！ こうごに ふもう！', last: 'ラストスパート！', kidfin: '', lose: '' };
// claude.ai の ページの 中では 外の サーバーに つなげない
const inArtifact = () => { try { return !!(window.claude && window.claude.use) || /claude\.ai$|claudeusercontent\.com$/.test(location.hostname); } catch (e) { return false; } };

let O = null, room = null, wired = false, racing = false, netT = 0, makeT = 0, joinT = 0;
let pref = { n: '', d: 'hero' };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') pref = { n: String(s.n || '').slice(0, 10), d: okD(s.d) ? s.d : 'hero' }; } catch (e) { /* ignore */ }
if (!pref.n) pref.n = 'プレイヤー' + (10 + Math.floor(Math.random() * 90));
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) { /* ignore */ } };
const myLook = () => pref.d === 'hero' ? { d: 'hero', wear: (O && O.wear && O.wear()) || {} } : { d: pref.d };
const show = (s, on) => $(s).classList.toggle('hide', !on);
const msg = (t, bad) => { const m = $('#olMsg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); };

// opts: { code, icons, wear(), mods(), reward(ec, ep), race(cfg, after), back(hideRace, then), done() }
//       体験版など：kind（へやの しゅるい）、goals（えらべる きょり）、raceCfg(g)（きょりごとの レース設定）、pages（外で ひらく ページ）、homeTxt
export function openOnline(opts) {
  O = opts; wire();
  show('#online', true); msg('');
  $('#olName').value = pref.n; drawChars();
  if (!NET_OK || inArtifact()) { show('#olAway', true); show('#olEntry', false); show('#olRoom', false); $('#olNet').textContent = ''; $('#olClose').focus(); return; }
  show('#olAway', false);
  if (!room) { room = new Room({ n: pref.n, lk: myLook() }, okD, { kind: opts.kind, goals: opts.goals }); if (!room.goals.includes(room.g)) room.g = room.goal0(); room.on(onRoom); room.connect(); }
  room.me.lk = myLook();
  netStatus(); clearTimeout(netT); netT = setTimeout(netStatus, 9000);
  if (room.code) toRoom(); else toEntry();
  if (opts.code && /^\d{4}$/.test(opts.code) && !room.code) { $('#olCode').value = opts.code; msg(`さそわれた へや番号（${opts.code}）が 入っています。なまえと キャラを えらんで「へやに 入る」を おしてね`); $('#olJoin').focus(); }
  else (room.code ? $('#olStart') : $('#olMake')).focus();
}

function wire() {
  if (wired) return; wired = true;
  $('#olName').addEventListener('input', () => { const v = $('#olName').value.replace(/[\u0000-\u001f]/g, '').slice(0, 10); pref.n = v.trim() || pref.n; keep(); if (room) room.me.n = pref.n; });
  $('#olMake').onclick = make;
  $('#olJoin').onclick = () => join($('#olCode').value.trim());
  $('#olCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); join($('#olCode').value.trim()); } });
  $('#olCode').addEventListener('input', () => { const v = $('#olCode').value.replace(/\D/g, '').slice(0, 4); if (v !== $('#olCode').value) $('#olCode').value = v; });
  $('#olStart').onclick = () => { if (room && room.start()) { $('#olStart').disabled = true; $('#olWait').textContent = 'スタート！'; } };
  $('#olLeave').onclick = () => { if (room) room.leave(); toEntry(); };
  $('#olClose').onclick = closeAll;
  $('#olCopy').onclick = copyLink;
  $('#olAwayA').href = (O && O.pages) || PAGES;
  document.querySelectorAll('#olGoal button').forEach(b => b.onclick = () => room && room.isHost() && room.setCfg(+b.dataset.g, room.eq));
  document.querySelectorAll('#olEq button').forEach(b => b.onclick = () => room && room.isHost() && room.setCfg(room.g, b.dataset.eq === '1'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#online').classList.contains('hide')) { e.preventDefault(); closeAll(); } });
}
function drawChars() {
  const box = $('#olChars'); box.textContent = '';
  for (const d of CHARS) {
    const b = document.createElement('button'), src = portrait(d); b.type = 'button'; b.className = 'olCh' + (d === pref.d ? ' on' : ''); b.setAttribute('aria-pressed', String(d === pref.d)); b.title = d === 'hero' ? 'じぶん（そうびの 服）' : '';
    if (src) { const im = document.createElement('img'); im.src = src; im.alt = ''; b.append(im); }
    b.setAttribute('aria-label', d === 'hero' ? 'じぶん' : 'キャラ ' + d);
    b.onclick = () => { pref.d = d; keep(); if (room) { room.me.lk = myLook(); if (room.code) room.send({ k: 'p' }); } drawChars(); if (room && room.code) drawRoom(); };
    box.append(b);
  }
}
function netStatus() {
  const el = $('#olNet'); if (!room) { el.textContent = ''; return; }
  const ok = room.online; el.className = 'olNet' + (ok ? ' ok' : '');
  el.textContent = ok ? 'つながりました' : 'サーバーに つないでいます…';
  if (!ok && room.conns && performance.now() - (room.t0 || (room.t0 = performance.now())) > 8000) { el.className = 'olNet bad'; el.textContent = 'つながりません。インターネットを たしかめてね'; }
}
function toEntry() { show('#olEntry', true); show('#olRoom', false); $('#olClose').textContent = 'とじる'; }
function toRoom() { show('#olEntry', false); show('#olRoom', true); $('#olClose').textContent = 'へやを出て とじる'; drawRoom(); }

function make() {
  if (!room) return;
  if (!room.online) { msg('まだ サーバーに つながっていません。少し まってね', true); return; }
  const code = String(1000 + Math.floor(Math.random() * 9000));
  room.enter(code); toRoom(); msg('');
  // 同じ 番号を もう だれかが 使っていたら、べつの 番号に する
  let tries = 0; clearTimeout(makeT);
  const check = () => { if (!room || room.code !== code) return; if (room.list().some(p => !p.me && p.j < room.j) && tries++ < 3) { const c = String(1000 + Math.floor(Math.random() * 9000)); room.enter(c); drawRoom(); makeT = setTimeout(check, 1600); } };
  makeT = setTimeout(check, 1600);
}
function join(code) {
  if (!room) return;
  if (!/^\d{4}$/.test(code)) { msg('へや番号は 4けたの 数字だよ', true); $('#olCode').focus(); return; }
  if (!room.online) { msg('サーバーに つないでいます… つながったら 入ります'); clearTimeout(joinT); joinT = setTimeout(() => join(code), 1200); return; }
  msg(''); room.enter(code); toRoom();
}
function closeAll() {
  clearTimeout(makeT); clearTimeout(joinT); clearTimeout(netT);
  if (room) { room.close(); room = null; }
  show('#online', false); const o = O; O = null; if (o && o.done) o.done();
}
async function copyLink() {
  if (!room || !room.code) return;
  const url = location.origin + location.pathname + '#r' + room.code;
  try { await navigator.clipboard.writeText(url); $('#olCopy').textContent = 'コピーしました！'; setTimeout(() => { $('#olCopy').textContent = 'さそう リンクを コピー'; }, 1800); }
  catch (e) { $('#olWait').textContent = 'リンク：' + url; }
}

function onRoom(what) {
  if (!room) return;
  if (what === 'net') { netStatus(); return; }
  if (what === 'go') { goRace(); return; }
  if (what === 'room' || what === 'peer') { if (room.code && !racing) drawRoom(); }
}
function drawRoom() {
  if (!room || !room.code) return;
  $('#olCodeV').textContent = room.code;
  if (room.full()) { room.leave(); toEntry(); msg('このへやは 満員です（4人まで）', true); return; }
  const seats = room.seats(), host = room.host(), cfg = room.hostCfg(), me = room.isHost();
  const ul = $('#olList'); ul.textContent = ''; let oi = 0;
  for (let i = 0; i < MAXP; i++) {
    const s = seats[i], li = document.createElement('li');
    if (!s) { li.className = 'empty'; li.textContent = 'あき'; ul.append(li); continue; }
    li.style.setProperty('--c', s.me ? MEC : OPPC[oi++ % 3]);
    if (s.me) li.className = 'me';
    if (s.id === host) { const hb = document.createElement('em'); hb.textContent = 'ホスト'; li.append(hb); }
    const src = portrait(s.lk && s.lk.d) || portrait('hero');
    const im = document.createElement('img'); im.src = src; im.alt = ''; li.append(im);
    const nm = document.createElement('b'); nm.textContent = s.n + (s.me ? '（あなた）' : ''); li.append(nm);
    const tg = document.createElement('small'); tg.textContent = s.ph === 'race' ? 'レース中…' : 'じゅんびOK'; li.append(tg);
    ul.append(li);
  }
  document.querySelectorAll('#olGoal button').forEach(b => { const on = +b.dataset.g === cfg.g; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = !me; });
  document.querySelectorAll('#olEq button').forEach(b => { const on = (b.dataset.eq === '1') === !!cfg.eq; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = !me; });
  const ready = seats.filter(s => s.me || s.ph === 'lobby').length;
  show('#olStart', me); $('#olStart').disabled = ready < 2;
  $('#olWait').textContent = seats.length < 2 ? 'へや番号を 友だちに 教えて、入ってもらおう！' : me ? (ready < 2 ? 'みんなが へやに もどるのを まっています…' : `${ready}人で 走れます。じゅんびが できたら スタート！`) : 'ホストが スタートするのを まっています…';
  $('#olSetNote').textContent = me ? '' : '（きょりと のうりょくは ホストが きめます）';
}

// ---------------------------------------------------------------- レース
function goRace() {
  const R = room && room.race; if (!R || racing || !O) return;
  racing = true; R.t0 = performance.now(); R.got = null; R.done = false;
  show('#online', false);
  const lk = myLook(), me = { ...lk };
  if (lk.d === 'hero' && lk.wear) { if (lk.wear.shirt) me.shirt = lk.wear.shirt; if (lk.wear.cap) me.cap = lk.wear.cap; }
  const cfg = {
    goal: R.g, kidKmh: 0, name: 'ライバル', sub: 'へや ' + room.code, title: 'オンライン対戦', me, icons: O.icons,
    mods: R.eq ? {} : (O.mods ? O.mods() : {}), talk: NET_TALK,
    net: { opps: () => [...R.opp.values()], state: x => room && room.race === R && room.state(x), board: () => board(R) },
  };
  if (O.raceCfg) { const x = O.raceCfg(R.g) || {}; delete x.net; Object.assign(cfg, x); }
  if (O.homeTxt) cfg.homeTxt = O.homeTxt;
  O.race(cfg, (res, hideRace) => afterRace(R, res, hideRace));
}
// 順位：ゴールした 人を タイム順に。みんな ゴールするか、やめるか、切れたら 決まり
function board(R) {
  const now = Date.now(), M = R.mine, rows = [];
  const myFin = M.f != null ? M.f : null; if (myFin != null && !R.finAt) R.finAt = now;
  rows.push({ n: pref.n, t: myFin, out: !!M.out && myFin == null, me: true, col: MEC });
  let i = 1;
  for (const o of R.opp.values()) {
    const late = R.finAt && now - R.finAt > 45000, lost = now - o.at > 9000;
    rows.push({ n: o.n, t: o.f, out: o.f == null && (o.out || lost || late), me: false, col: OPPC[(i - 1) % 3] }); i++;
  }
  const fin = rows.filter(r => r.t != null).sort((a, b) => a.t - b.t);
  fin.forEach((r, k) => { r.place = k + 1; });
  const done = rows.every(r => r.t != null || r.out);
  const order = [...fin, ...rows.filter(r => r.t == null && !r.out), ...rows.filter(r => r.out)];
  const meRow = rows[0], place = done && meRow.place ? meRow.place : null;
  if (done && !R.done) { R.done = true; if (place && rows.length >= 2 && fin.length >= 2 && O && O.reward) { R.got = { ...PRIZE[Math.min(3, place - 1)] }; O.reward(R.got.ec, R.got.ep); } }
  return { done, place, got: R.got, rows: order.map(r => ({ n: r.n, t: r.t, out: r.out, me: r.me, col: r.col, place: r.place || null })) };
}
function afterRace(R, res, hideRace) {
  racing = false;
  if (room && room.race === R) room.endRace();
  if (res.how === 'home' || !room) {
    O.back(hideRace, () => closeAll());
    return;
  }
  O.back(hideRace, () => { show('#online', true); toRoom(); $('#olStart').focus(); });
}

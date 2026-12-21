// オンライン対戦の通信。
// 無料で だれでも 使える 公開の 中つぎサーバー（MQTT）に WebSocket で つなぎ、同じ「へや番号」の 人どうしで メッセージを やりとりする。
// サーバーは 2つに 同時に つなぎ、両方に 送る（片方が 止まっていても 遊べるように）。同じ メッセージは 1回だけ 使う。
// 送るのは ゲームの 名前・見た目・走った きょり だけ。へや番号を 知っている 人には 見えるので、個人の 情報は 送らない。

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const PREFIX = 'ranranrun/v1/'; // + しゅるい（r：かけっこ／g：おばけ迷路）+ '/' + へや番号
// テスト用：?mqtt=ws://127.0.0.1:8883 で 手もとの サーバーに つなぐ（この 端末の 中だけ）
function brokerList() {
  try {
    const q = new URLSearchParams(location.search).get('mqtt');
    if (q) { const l = q.split(',').filter(u => /^wss?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/[\w./-]*)?$/.test(u)); if (l.length) return l; }
  } catch (e) { /* ignore */ }
  return BROKERS;
}
export const NET_OK = typeof WebSocket === 'function';

// ---------------------------------------------------------------- 小さな MQTT 3.1.1 クライアント（QoS 0 だけ）
const enc = new TextEncoder(), dec = new TextDecoder();
function str(s) { const b = enc.encode(s), o = new Uint8Array(b.length + 2); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; }
function packet(type, ...parts) {
  let n = 0; for (const p of parts) n += p.length;
  const len = []; let x = n; do { let d = x % 128; x = Math.floor(x / 128); if (x > 0) d |= 128; len.push(d); } while (x > 0);
  const o = new Uint8Array(1 + len.length + n); o[0] = type; o.set(len, 1); let i = 1 + len.length;
  for (const p of parts) { o.set(p, i); i += p.length; }
  return o;
}
const u16 = v => new Uint8Array([v >> 8, v & 255]);

class Conn {
  constructor(url, onMsg, onState) { this.url = url; this.onMsg = onMsg; this.onState = onState; this.ws = null; this.ok = false; this.want = false; this.subs = new Set(); this.pid = 1; this.buf = new Uint8Array(0); this.retry = 0; this.tmr = 0; this.ping = 0; }
  open() {
    this.want = true; if (this.ws) return;
    let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { this.later(); return; }
    this.ws = ws; ws.binaryType = 'arraybuffer';
    const cid = 'rr' + Math.random().toString(36).slice(2, 12);
    ws.onopen = () => ws.send(packet(0x10, str('MQTT'), new Uint8Array([4, 2]), u16(60), str(cid)));
    ws.onmessage = e => this.feed(new Uint8Array(e.data));
    ws.onerror = () => { /* onclose が よばれる */ };
    ws.onclose = () => { const was = this.ok; this.ws = null; this.ok = false; this.buf = new Uint8Array(0); clearInterval(this.ping); if (was) this.onState(); if (this.want) this.later(); };
    clearTimeout(this.tmr); this.tmr = setTimeout(() => { if (this.ws === ws && !this.ok) try { ws.close(); } catch (e) { /* ignore */ } }, 9000);
  }
  later() { clearTimeout(this.tmr); const ms = Math.min(15000, 1000 * 2 ** this.retry++); this.tmr = setTimeout(() => { if (this.want) this.open(); }, ms); }
  close() { this.want = false; clearTimeout(this.tmr); clearInterval(this.ping); const ws = this.ws; if (ws) { try { if (this.ok) ws.send(new Uint8Array([0xE0, 0])); ws.close(); } catch (e) { /* ignore */ } } this.ws = null; if (this.ok) { this.ok = false; this.onState(); } }
  send(p) { if (this.ok && this.ws && this.ws.readyState === 1) { try { this.ws.send(p); return true; } catch (e) { /* ignore */ } } return false; }
  sub(t) { this.subs.add(t); this.send(packet(0x82, u16(this.pid++ & 0xffff || 1), str(t), new Uint8Array([0]))); }
  unsub(t) { this.subs.delete(t); this.send(packet(0xA2, u16(this.pid++ & 0xffff || 1), str(t))); }
  pub(t, s) { return this.send(packet(0x30, str(t), enc.encode(s))); }
  feed(chunk) {
    let b = this.buf.length ? new Uint8Array(this.buf.length + chunk.length) : chunk; if (this.buf.length) { b.set(this.buf); b.set(chunk, this.buf.length); }
    let i = 0;
    while (i + 2 <= b.length) {
      let mul = 1, n = 0, j = i + 1, d;
      do { if (j >= b.length) { this.buf = b.slice(i); return; } d = b[j++]; n += (d & 127) * mul; mul *= 128; } while (d & 128 && mul < 268435456);
      if (j + n > b.length) break;
      this.packet(b[i], b.subarray(j, j + n)); i = j + n;
    }
    this.buf = b.slice(i);
  }
  packet(h, body) {
    const type = h >> 4;
    if (type === 2) { // CONNACK
      clearTimeout(this.tmr);
      if (body[1] !== 0) { try { this.ws.close(); } catch (e) { /* ignore */ } return; }
      this.ok = true; this.retry = 0; for (const t of this.subs) this.sub(t);
      clearInterval(this.ping); this.ping = setInterval(() => this.send(new Uint8Array([0xC0, 0])), 25000);
      this.onState();
    } else if (type === 3) { // PUBLISH
      const tl = (body[0] << 8) | body[1], qos = (h >> 1) & 3; let p = 2 + tl; if (qos) p += 2;
      if (tl > 200 || body.length - p > 8192) return;
      this.onMsg(dec.decode(body.subarray(2, 2 + tl)), dec.decode(body.subarray(p)));
    }
  }
}

// ---------------------------------------------------------------- へや（だれが いるか・ホスト・レースの 開始）
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁯﻿]/g, '').trim().slice(0, n);
const num = (v, lo, hi, d = 0) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const HEX = /^#[0-9a-fA-F]{6}$/;
// 見た目は 決まった 形だけ 受けとる
export function cleanLook(lk, okD) {
  const o = { d: 'hero' };
  if (lk && typeof lk === 'object') {
    if (typeof lk.d === 'string' && okD(lk.d)) o.d = lk.d;
    if (o.d === 'hero' && lk.wear && typeof lk.wear === 'object') {
      const w = {}; for (const k of ['shirt', 'sleeve', 'cap', 'shoe', 'sole', 'sock']) if (typeof lk.wear[k] === 'string' && HEX.test(lk.wear[k])) w[k] = lk.wear[k];
      o.wear = w;
    }
  }
  return o;
}
export const GOALS = [50, 100, 200];
export const MAXP = 4;
const LOBBY_MS = 1500, RACE_MS = 200, GONE_MS = 9000;

export class Room {
  // me: { n: 名前, lk: 見た目 }。okD(id): 使ってよい キャラか。opt: { kind: へやの しゅるい, max: 何人まで }
  constructor(me, okD, opt = {}) {
    this.id = Math.random().toString(36).slice(2, 10); this.q = 0; this.me = me; this.okD = okD;
    this.kind = /^[a-z]$/.test(opt.kind || '') ? opt.kind : 'r'; this.max = opt.max || MAXP;
    this.goals = Array.isArray(opt.goals) && opt.goals.length ? opt.goals.slice() : GOALS; // えらべる きょり（体験版は コースも）
    this.code = ''; this.j = Date.now(); this.peers = new Map(); this.seen = new Set(); this.seenQ = [];
    this.g = 100; this.eq = false; this.r = 0; this.ph = 'lobby'; this.race = null; this.ls = new Set();
    this.conns = brokerList().map(u => new Conn(u, (t, s) => this.recv(t, s), () => this.emit('net')));
    this.tick = setInterval(() => this.beat(), 500); this.lastP = 0;
  }
  goal0() { return this.goals.includes(100) ? 100 : this.goals[0]; }
  on(f) { this.ls.add(f); return () => this.ls.delete(f); }
  emit(what, x) { for (const f of this.ls) { try { f(what, x); } catch (e) { console.error(e); } } }
  get online() { return this.conns.some(c => c.ok); }
  connect() { for (const c of this.conns) c.open(); }
  topic() { return PREFIX + this.kind + '/' + this.code; }
  enter(code) {
    if (this.code) this.leave(true);
    this.code = code; this.j = Date.now(); this.peers.clear(); this.r = 0; this.ph = 'lobby'; this.race = null;
    for (const c of this.conns) c.sub(this.topic());
    this.send({ k: 'p' }); this.emit('room');
  }
  leave(quiet) {
    if (!this.code) return;
    this.send({ k: 'bye' }); for (const c of this.conns) c.unsub(this.topic());
    this.code = ''; this.peers.clear(); this.race = null; this.ph = 'lobby'; if (!quiet) this.emit('room');
  }
  close() { this.leave(true); clearInterval(this.tick); setTimeout(() => this.conns.forEach(c => c.close()), 150); this.ls.clear(); }
  // 4人までの 席（入った じゅん）。ホストは いちばん はじめに 入った人
  list() {
    const a = [{ id: this.id, n: this.me.n, lk: this.me.lk, j: this.j, ph: this.ph, me: true }];
    for (const [id, p] of this.peers) a.push({ id, n: p.n, lk: p.lk, j: p.j, ph: p.ph, me: false });
    a.sort((x, y) => x.j - y.j || (x.id < y.id ? -1 : 1));
    return a;
  }
  seats() { return this.list().slice(0, this.max); }
  full() { return !this.seats().some(s => s.me); }
  host() { const s = this.seats()[0]; return s ? s.id : this.id; }
  isHost() { return this.host() === this.id; }
  hostCfg() { const h = this.host(); if (h === this.id) return { g: this.g, eq: this.eq }; const p = this.peers.get(h); return p ? { g: p.g, eq: p.eq } : { g: this.g, eq: this.eq }; }
  setCfg(g, eq) { if (this.goals.includes(g)) this.g = g; this.eq = !!eq; this.send({ k: 'p' }); this.emit('room'); }
  // ---- 送る
  send(m) {
    if (!this.code) return;
    m.i = this.id; m.q = ++this.q;
    if (m.k === 'p') {
      Object.assign(m, { n: this.me.n, lk: this.me.lk, j: this.j, ph: this.ph, r: this.r });
      if (this.isHost()) { m.g = this.g; m.eq = this.eq ? 1 : 0; }
      if (this.race) { const R = this.race.mine; m.t = +R.t.toFixed(2); m.d = +R.d.toFixed(2); m.v = +R.v.toFixed(2); if (R.f != null) m.f = +R.f.toFixed(3); if (R.out) m.out = 1; }
      this.lastP = performance.now();
    }
    const s = JSON.stringify(m); let sent = false;
    for (const c of this.conns) if (c.pub(this.topic(), s)) sent = true;
    return sent;
  }
  beat() {
    if (!this.code) return;
    const n = performance.now(), racing = this.race && this.ph === 'race';
    if (n - this.lastP > (racing ? RACE_MS : LOBBY_MS)) this.send({ k: 'p' });
    let ch = false;
    for (const [id, p] of this.peers) if (Date.now() - p.at > GONE_MS) { this.peers.delete(id); ch = true; }
    if (ch) this.emit('room');
    if (this.race) this.emit('race');
  }
  // レース中の 自分の ようす（race.js から ふやす）
  state(R) {
    if (!this.race) return;
    const M = this.race.mine, fin = R.f != null && M.f == null; Object.assign(M, R);
    if (fin || R.out) this.send({ k: 'p' }); else if (performance.now() - this.lastP > RACE_MS) this.send({ k: 'p' });
  }
  // ホストが スタート
  start() {
    if (!this.isHost()) return false;
    const ids = this.seats().filter(s => s.me || s.ph === 'lobby').map(s => s.id); if (ids.length < 2) return false;
    const r = Math.max(this.r, ...[...this.peers.values()].map(p => p.r || 0)) + 1;
    this.send({ k: 'go', r, g: this.g, eq: this.eq ? 1 : 0, ids });
    // 中つぎサーバーから もどってくるのを 待つ（みんなと 同じくらい おくれて はじまる）。もどらなければ 1.5秒で はじめる
    clearTimeout(this.goT); this.goT = setTimeout(() => { if (this.r < r) this.begin({ r, g: this.g, eq: this.eq, ids }); }, 1500);
    return true;
  }
  begin(m) {
    clearTimeout(this.goT);
    this.r = m.r; this.ph = 'race';
    const opp = new Map();
    for (const id of m.ids) if (id !== this.id) { const p = this.peers.get(id); opp.set(id, { id, n: p ? p.n : '？', lk: p ? p.lk : { d: 'hero' }, s: [], f: null, out: false, at: Date.now() }); }
    this.race = { r: m.r, g: m.g, eq: !!m.eq, opp, mine: { t: 0, d: 0, v: 0, f: null, out: false }, t0: performance.now() };
    this.send({ k: 'p' });
    this.emit('go', this.race);
  }
  // ゲームごとの メッセージ（e：しゅるい、d：中身）。受けとった 側は 'x' で 知る（中身は かならず たしかめて 使う）
  cast(e, d) { return this.send({ k: 'x', e, d }); }
  endRace() { this.race = null; this.ph = 'lobby'; this.send({ k: 'p' }); this.emit('room'); }
  // ---- 受けとる
  seenAdd(k) { this.seen.add(k); this.seenQ.push(k); if (this.seenQ.length > 600) this.seen.delete(this.seenQ.shift()); }
  recv(t, s) {
    if (!this.code || t !== this.topic() || s.length > 4096) return;
    let m; try { m = JSON.parse(s); } catch (e) { return; }
    if (!m || typeof m !== 'object' || typeof m.i !== 'string' || !/^[a-z0-9]{4,16}$/.test(m.i)) return;
    const key = m.i + ':' + (m.q | 0); if (this.seen.has(key)) return; this.seenAdd(key);
    if (m.k === 'go') { // ホストの スタート（自分が ホストなら、もどってきた 自分の メッセージで はじめる）
      const r = m.r | 0, ids = Array.isArray(m.ids) ? m.ids.filter(x => typeof x === 'string').slice(0, MAXP) : [];
      if (r <= this.r || !ids.includes(this.id) || (m.i !== this.id && m.i !== this.host())) return;
      this.begin({ r, g: this.goals.includes(+m.g) ? +m.g : this.goal0(), eq: !!m.eq, ids });
      return;
    }
    if (m.i === this.id) return;
    if (m.k === 'x') { if (typeof m.e === 'string' && m.e.length < 16 && m.d && typeof m.d === 'object' && !Array.isArray(m.d)) this.emit('x', { from: m.i, e: m.e, d: m.d }); return; }
    if (m.k === 'bye') { if (this.peers.delete(m.i)) this.emit('room'); if (this.race && this.race.opp.has(m.i)) { this.race.opp.get(m.i).out = true; this.emit('race'); } return; }
    if (m.k !== 'p') return;
    const old = this.peers.get(m.i), p = old || {};
    const nw = !old;
    p.n = clean(m.n, 10) || 'だれか'; p.lk = cleanLook(m.lk, this.okD); p.j = num(m.j, 0, 9e15, Date.now()); p.ph = ['lobby', 'race'].includes(m.ph) ? m.ph : 'lobby'; p.r = num(m.r, 0, 1e6) | 0; p.at = Date.now();
    if (m.g !== undefined) { p.g = this.goals.includes(+m.g) ? +m.g : this.goal0(); p.eq = !!m.eq; }
    this.peers.set(m.i, p);
    // レース中の 相手の 走り
    const R = this.race, o = R && R.opp.get(m.i);
    if (o && p.r === R.r) {
      o.n = p.n; o.lk = p.lk; o.at = Date.now();
      if (m.t !== undefined) { const tt = num(m.t, 0, 3600), dd = num(m.d, 0, R.g), vv = num(m.v, 0, 60); const L = o.s[o.s.length - 1]; if (!L || tt > L.t) { o.s.push({ t: tt, d: dd, v: vv }); if (o.s.length > 80) o.s.splice(0, o.s.length - 80); } }
      if (m.f !== undefined && o.f == null) o.f = num(m.f, .5, 3600);
      if (m.out) o.out = true;
    } else if (o && p.ph === 'lobby' && p.r >= R.r) { o.out = o.f == null; } // もう もどった
    if (nw || !old || old.n !== p.n) this.emit('room'); else this.emit('peer');
  }
}

// 相手の 走りを 自分の レース時間 T に あわせて 見る（スタートの ずれを なくす）
export function oppAt(o, T, goal) {
  if (o.f != null && T >= o.f) return goal;
  const s = o.s; if (!s.length) return 0;
  if (T <= s[0].t) return s[0].d * Math.max(0, T / Math.max(.01, s[0].t));
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i].t <= T) {
      const a = s[i], b = s[i + 1];
      if (b) return a.d + (b.d - a.d) * (T - a.t) / Math.max(.001, b.t - a.t);
      return Math.min(goal - (o.f == null ? .05 : 0), a.d + a.v * Math.min(.8, T - a.t));
    }
  }
  return 0;
}

// せいせき・お金・能力の記録。
// エレクトロコイン（ec）はショップ、電気ポイント（ep）はトレーニングで使う。どちらもバトルに勝つともらえる。
// 記録はこの端末（localStorage）に保存し、claude.ai で開いているときは本人だけのクラウド保存（db）にも書く。

export const ICON = {
  coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffcc33" stroke="#b97a00" stroke-width="2"/><circle cx="12" cy="12" r="6.8" fill="none" stroke="#f0a800" stroke-width="1.4"/><path d="M13.2 5.6 8.6 12.6h3.3l-1.1 5.8 4.6-7h-3.3z" fill="#fff" stroke="#b97a00" stroke-width="1.1" stroke-linejoin="round"/></svg>',
  pt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8 21.2 7v10L12 22.2 2.8 17V7z" fill="#3cc8ff" stroke="#1268a8" stroke-width="2" stroke-linejoin="round"/><path d="M13.3 5.2 8.4 12.8h3.4l-1.2 6 4.9-7.6h-3.4z" fill="#fff" stroke="#1268a8" stroke-width="1.1" stroke-linejoin="round"/></svg>',
};
export const CUR = { ec: 'エレクトロコイン', ep: '電気ポイント' };

// ---------------------------------------------------------------- 能力（トレーニング）
// どの能力も 1〜100。パワプロのように 数字で ランク（G〜S）と 色が かわる
export const STATS = [
  { id: 'spd', name: 'スピード', desc: '1回 ふむごとに 進むきょりが のびる', col: '#f7931e' },
  { id: 'sta', name: 'スタミナ', desc: 'ふむペースが 落ちたときに スピードが 落ちにくい', col: '#22a565' },
  { id: 'rhy', name: 'リズム', desc: '左右こうごに ふんだときの 連続ボーナスが 大きくなる', col: '#8a5cf6' },
];
export const MAXLV = 100;
export const statCost = lv => 3 + Math.floor(lv / 5); // lv → lv+1 にかかる電気ポイント
export const statCostN = (lv, n) => { let c = 0; for (let i = 0; i < n && lv + i < MAXLV; i++) c += statCost(lv + i); return c; };
export const RANKS = [[90, 'S', '#f2b705'], [80, 'A', '#ff4f8b'], [70, 'B', '#ff5a36'], [60, 'C', '#ff9a1f'], [50, 'D', '#f2d21b'], [40, 'E', '#7cc93a'], [20, 'F', '#39aee8'], [0, 'G', '#9aa0a8']];
export const rank = v => { for (const [min, r, c] of RANKS) if (v >= min) return { r, c }; return { r: 'G', c: '#9aa0a8' }; };

export const SKILLS = [
  { id: 'rocket', name: 'ロケットスタート', cost: 30, icon: '🚀', desc: 'スタートから2秒間、一歩の力が 1.5倍' },
  { id: 'keep', name: 'コンボキープ', cost: 40, icon: '⏱️', desc: '連続が切れるまでの時間が 0.9秒 → 1.5秒' },
  { id: 'recover', name: 'ふんばり', cost: 40, icon: '🦵', desc: '同じ足でふんでも、連続が半分のこる' },
  { id: 'spurt', name: 'ラストスパート', cost: 60, icon: '🔥', desc: 'ゴールまで あと20mで、一歩の力が 1.25倍' },
  { id: 'boost', name: 'エレクトロブースト', cost: 120, icon: '⚡', desc: '30連続ごとに 2秒間、スピード 1.3倍', need: 2 },
];

// ---------------------------------------------------------------- ショップの品物
// kind: use（つぎのレースで1回つかう）/ gear（そうびすると 能力が上がる）/ wear（着がえ）/ key（だいじなもの：お店では 売っていない）
// debug: true は デバッグ用（お店に 出さない。工学部本館の 地下室で 手に入る）
// st: 能力に たす数。gear と wear は slot（そうびする場所）に 1つずつ つけられる
export const SLOTS = [['head', 'あたま'], ['body', 'からだ'], ['wrist', 'うで'], ['knee', 'ひざ'], ['feet', 'あし']];
export const ITEMS = [
  { id: 'mikan', kind: 'use', name: 'みかんジュース', price: 20, icon: '🍊', bg: '#ffe2b8', desc: 'つぎのレースだけ スピード +8', st: { spd: 8 } },
  { id: 'drink', kind: 'use', name: 'スポーツドリンク', price: 20, icon: '🥤', bg: '#d4ecff', desc: 'つぎのレースだけ スタミナ +10', st: { sta: 10 } },
  { id: 'jelly', kind: 'use', name: 'エナジーゼリー', price: 30, icon: '🧃', bg: '#e8dcff', desc: 'つぎのレースだけ リズム +8', st: { rhy: 8 } },
  { id: 'shoes', kind: 'gear', name: 'ランニングシューズ', price: 150, icon: '👟', bg: '#ffe0d6', desc: 'あしに そうび：スピード +5', slot: 'feet', st: { spd: 5 } },
  { id: 'spike', kind: 'gear', name: '陸上スパイク', price: 450, icon: '👟', bg: '#ffd1d1', desc: 'あしに そうび：スピード +12', slot: 'feet', st: { spd: 12 } },
  { id: 'band', kind: 'gear', name: 'リストバンド', price: 120, icon: '🎽', bg: '#d8f3e3', desc: 'うでに そうび：リズム +6', slot: 'wrist', st: { rhy: 6 } },
  { id: 'knee', kind: 'gear', name: 'ひざサポーター', price: 130, icon: '🩹', bg: '#fff1c9', desc: 'ひざに そうび：スタミナ +6', slot: 'knee', st: { sta: 6 } },
  { id: 'tBlue', kind: 'wear', name: '愛大Tシャツ（ブルー）', price: 100, icon: '👕', bg: '#d6e6ff', desc: 'からだに そうび：見た目が かわる', slot: 'body', wear: { shirt: '#2f7fd6', sleeve: '#2f7fd6', sole: '#2f7fd6' } },
  { id: 'tGreen', kind: 'wear', name: '愛大Tシャツ（グリーン）', price: 100, icon: '👕', bg: '#d6f2df', desc: 'からだに そうび：見た目が かわる', slot: 'body', wear: { shirt: '#2f9d5c', sleeve: '#2f9d5c', sole: '#2f9d5c' } },
  { id: 'jet', kind: 'gear', debug: true, name: 'ジェットブーツ', icon: '🚀', bg: '#cfe9ff', desc: 'デバッグ用・あしに そうび：外のマップを 走る はやさが 1.8倍（かけっこには えいきょうしない）', slot: 'feet', st: {}, wear: { shoe: '#e3e9f0', sole: '#3cc8ff', sock: '#3cc8ff' } },
  { id: 'hana', kind: 'key', name: '花束', icon: '💐', bg: '#ffe0ec', desc: 'ロボット「エヒメ1号」に もらった 花束。工学部本館1階の 青い自販機が 気になる…' },
  { id: 'cap', kind: 'wear', name: 'ランニングキャップ', price: 80, icon: '🧢', bg: '#e3e7ef', desc: 'あたまに そうび：見た目が かわる', slot: 'head', wear: { cap: '#1b2847' } },
  // 旅行チケット（生協ショップで 売っている。生協ショップの「出発ゲート」で 使うと 旅行レースが はじまる）
  { id: 'chase', kind: 'trip', chase: true, name: '松山城 脱出きっぷ', price: 80, icon: '⚔️', bg: '#ffe0d0', km: 1, desc: '3Dの 町を 走る！ 武将から にげて 松山城 本丸 → 道後温泉本館へ。とちゅうで 道が 何回も わかれる（つかまったら チケットは へらない）' },
  { id: 'tDogo', kind: 'trip', name: '道後温泉 きっぷ', price: 50, icon: '♨️', bg: '#ffe2d2', km: 5, desc: '5kmコース：キャンパス → 道後公園 → ハイカラ通り → 道後温泉本館' },
  { id: 'tCastle', kind: 'trip', name: '松山城 きっぷ', price: 50, icon: '🏯', bg: '#e6ecf7', km: 5, desc: '5kmコース：電車通り → 大街道 → ロープウェー街 → 松山城' },
  { id: 'tUsa', kind: 'trip', name: 'アメリカ旅行 チケット', price: 120, icon: '🗽', bg: '#dce8ff', km: 10, desc: '10kmコース：自由の女神 → マンハッタン → グランドキャニオン → サンフランシスコ → ロサンゼルス' },
  { id: 'tItaly', kind: 'trip', name: 'イタリア旅行 チケット', price: 120, icon: '🍕', bg: '#ffe6d9', km: 10, desc: '10kmコース：ローマ → トスカーナの丘 → ピサ → ベネチア → フィレンツェ' },
  { id: 'tFrance', kind: 'trip', name: 'フランス旅行 チケット', price: 120, icon: '🥐', bg: '#e3e6ff', km: 10, desc: '10kmコース：エッフェル塔 → シャンゼリゼ通り → ルーブル美術館 → モン・サン・ミシェル → ラベンダー畑' },
  { id: 'tUk', kind: 'trip', name: 'イギリス旅行 チケット', price: 120, icon: '💂', bg: '#ffe0e0', km: 10, desc: '10kmコース：ビッグ・ベン → ロンドン・アイ → バッキンガム宮殿 → タワーブリッジ → ストーンヘンジ' },
  { id: 'tChina', kind: 'trip', name: '中国旅行 チケット', price: 120, icon: '🐼', bg: '#ffe0d6', km: 10, desc: '10kmコース：万里の長城 → 天安門と故宮 → 北京の胡同 → 上海 → 桂林' },
  { id: 'tKorea', kind: 'trip', name: '韓国旅行 チケット', price: 120, icon: '🌶️', bg: '#ffe3ea', km: 10, desc: '10kmコース：ソウル・明洞 → 景福宮 → 釜山・海雲台 → 甘川文化村 → 済州島' },
  { id: 'tAus', kind: 'trip', name: 'オーストラリア旅行 チケット', price: 120, icon: '🦘', bg: '#fff0cf', km: 10, desc: '10kmコース：オペラハウス → ハーバーブリッジ → ウルル → グレートバリアリーフ → カンガルーの草原' },
];
export const item = id => ITEMS.find(i => i.id === id);
const stacks = it => it.kind === 'use' || it.kind === 'trip'; // 買うと 数が ふえるもの

// ---------------------------------------------------------------- 主人公の ランク（キャンパスに 出てくる 相手の レベルの 上限が きまる）
// ランクアップは 生協食堂の「ランクアップ戦」で ひとつ上の ライバルに 勝つ
export const PRANKS = [
  { name: '初心者', max: 2, col: '#8aa0b4' }, { name: '経験者', max: 3, col: '#4aa37a' }, { name: '地区代表', max: 4, col: '#2f9d5c' },
  { name: '市代表', max: 5, col: '#2f7fd6' }, { name: '県代表', max: 6, col: '#7c4dff' }, { name: '四国代表', max: 7, col: '#e5484d' },
  { name: '日本代表', max: 8, col: '#d63a32' }, { name: '世界代表', max: 9, col: '#e0a400' }, { name: '宇宙代表', max: 10, col: '#3a2f7a' },
];
export const prank = (r = P.rank) => PRANKS[Math.max(0, Math.min(PRANKS.length - 1, r | 0))];
export const MAXMONEY = 99999; // エレクトロコイン・電気ポイントの 上限（カンスト）

// ---------------------------------------------------------------- データ
const KEY = 'ranranrun.save.v1';
const SLOT0 = () => ({ head: null, body: null, wrist: null, knee: null, feet: null });
const blank = () => ({ v: 2, t: 0, ec: 0, ep: 0, st: { spd: 1, sta: 1, rhy: 1 }, sk: {}, inv: {}, gear: {}, eq: SLOT0(), ready: [], dbg: {}, rank: 0, trips: {}, meals: 0, tut: false, kidWins: 0, kidPlays: 0, beat: {}, wins: 0, races: 0, earned: { ec: 0, ep: 0 }, lec: { n: 0, best: 0 } });
export const P = blank();
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? JSON.parse(JSON.stringify(v)) : {};
function merge(src) {
  if (!src || typeof src !== 'object') return false;
  const b = blank();
  for (const k of Object.keys(b)) {
    if (src[k] === undefined) { if (k === 'v') P.v = 1; continue; }
    if (Array.isArray(b[k])) P[k] = Array.isArray(src[k]) ? src[k].filter(x => typeof x === 'string') : [];
    else if (typeof b[k] === 'object' && b[k] !== null) P[k] = { ...b[k], ...obj(src[k]) };
    else P[k] = src[k];
  }
  for (const k of ['ec', 'ep', 'kidWins', 'kidPlays', 'wins', 'races', 'meals']) P[k] = Math.max(0, Math.floor(+P[k] || 0));
  P.ec = Math.min(MAXMONEY, P.ec); P.ep = Math.min(MAXMONEY, P.ep);
  P.rank = Math.max(0, Math.min(PRANKS.length - 1, Math.floor(+P.rank || 0)));
  let moved = false;
  if ((+P.v || 1) < 2) { // 10段階だったころの記録：使った電気ポイントを返して、そうびを うつす
    let back = 0; for (const s of STATS) { const L = Math.max(1, Math.min(10, Math.floor(+P.st[s.id] || 1))); back += 5 * L * (L - 1); P.st[s.id] = 1; }
    P.ep += back;
    const w = obj(src.wear); P.eq = SLOT0();
    if (w.body && P.gear[w.body]) P.eq.body = w.body;
    if (w.head && P.gear[w.head]) P.eq.head = w.head;
    P.eq.feet = P.gear.spike ? 'spike' : P.gear.shoes ? 'shoes' : null;
    P.eq.wrist = P.gear.band ? 'band' : null;
    P.v = 2; moved = true;
  }
  delete P.wear;
  for (const s of STATS) P.st[s.id] = Math.max(1, Math.min(MAXLV, Math.floor(+P.st[s.id] || 1)));
  for (const [sl] of SLOTS) { const it = P.eq[sl] && item(P.eq[sl]); if (!it || it.slot !== sl || !P.gear[it.id]) P.eq[sl] = null; }
  for (const k of Object.keys(P.eq)) if (!SLOTS.some(s => s[0] === k)) delete P.eq[k];
  P.ready = [...new Set(P.ready)].filter(id => { const it = item(id); return it && it.kind === 'use' && P.inv[id] > 0; });
  return moved;
}
let moved0 = false;
try { const s = localStorage.getItem(KEY); if (s) moved0 = merge(JSON.parse(s)); } catch (e) { /* 保存できない環境 */ }

const subs = new Set();
export const onChange = f => subs.add(f);
let cloud = null, cloudBusy = false, cloudAgain = false, saveT = 0;
export function save() {
  P.t = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* ignore */ }
  for (const f of subs) { try { f(); } catch (e) { console.error(e); } }
  clearTimeout(saveT); saveT = setTimeout(pushCloud, 1200);
}
async function pushCloud() {
  if (!cloud) return;
  if (cloudBusy) { cloudAgain = true; return; }
  cloudBusy = true;
  try { await cloud.set(JSON.parse(JSON.stringify(P))); } catch (e) { if (e && (e.code === 'invalid_argument' || e.code === 'revoked' || e.code === 'not_granted')) cloud = null; }
  cloudBusy = false; if (cloudAgain) { cloudAgain = false; pushCloud(); }
}
// claude.ai の中で開いていれば、本人だけが読めるクラウドの記録とそろえる（あたらしいほうを使う）
export async function connectCloud() {
  try {
    if (!window.claude || !window.claude.use) return false;
    const timeout = new Promise(r => setTimeout(() => r(null), 10000));
    const [db, user] = await Promise.race([Promise.all([window.claude.use('db'), window.claude.use('user')]), timeout.then(() => [null, null])]);
    if (!db || !user) return false;
    const id = await user.id(); if (!id) return false;
    const ref = db.doc('data/users/' + id + '/save');
    const snap = await Promise.race([ref.get(), timeout]);
    cloud = ref;
    if (snap && snap.exists) { const d = snap.data(); if (d && (+d.t || 0) > P.t) { if (merge(d)) P.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* ignore */ } for (const f of subs) f(); return true; } }
    if (P.t) pushCloud();
    return true;
  } catch (e) { return false; }
}

// ---------------------------------------------------------------- 買う・きたえる
export function buy(id) {
  const it = item(id); if (!it || it.debug || it.kind === 'key') return 'ない';
  if (!stacks(it) && P.gear[id]) return 'もうもっている';
  if (P.ec < it.price) return 'コインがたりない';
  P.ec -= it.price;
  if (stacks(it)) P.inv[id] = Math.min(99, (P.inv[id] || 0) + 1);
  else { // 買ったら すぐ そうび（あしは スパイクのほうが強いので 入れかえない）
    P.gear[id] = true;
    const cur = P.eq[it.slot] && item(P.eq[it.slot]);
    if (!cur || statSum(it) >= statSum(cur)) P.eq[it.slot] = id;
  }
  save(); return '';
}
const statSum = it => Object.values(it.st || {}).reduce((a, b) => a + b, 0);
export const equipped = id => { const it = item(id); return !!(it && it.slot && P.eq[it.slot] === id); };
// そうびの つけはずし（同じ場所の ほかのものは はずれる）
export function equip(id, on = !equipped(id)) {
  const it = item(id); if (!it || !it.slot || !P.gear[id]) return;
  if (on) P.eq[it.slot] = id; else if (P.eq[it.slot] === id) P.eq[it.slot] = null;
  save();
}
export function unequip(slot) { if (P.eq[slot]) { P.eq[slot] = null; save(); } }
export function trainStat(id, n = 1) {
  const lv = P.st[id]; if (lv >= MAXLV) return 'もう最大';
  n = Math.min(n, MAXLV - lv);
  const c = statCostN(lv, n); if (P.ep < c) return 'ポイントがたりない';
  P.ep -= c; P.st[id] = lv + n; save(); return '';
}
export function skillLocked(s) { return s.need ? Object.keys(P.sk).filter(k => P.sk[k]).length < s.need : false; }
export function learn(id) {
  const s = SKILLS.find(k => k.id === id); if (!s) return 'ない';
  if (P.sk[id]) return 'もうおぼえた';
  if (skillLocked(s)) return `ほかのスキルを${s.need}つ おぼえてから`;
  if (P.ep < s.cost) return 'ポイントがたりない';
  P.ep -= s.cost; P.sk[id] = true; save(); return '';
}
// つぎのレースで使う もちもの（レース前のカードでも かえられる）
export const isReady = id => P.ready.includes(id);
export function setReady(id, on = !isReady(id)) {
  const it = item(id); if (!it || it.kind !== 'use') return;
  P.ready = P.ready.filter(x => x !== id); if (on && P.inv[id] > 0) P.ready.push(id);
  save();
}
export function useItem(id) { if (!P.inv[id]) return false; P.inv[id]--; if (!P.inv[id]) delete P.inv[id]; P.ready = P.ready.filter(x => x !== id); save(); return true; }
// だいじなもの（花束など）：P.inv に 1つだけ もつ
export const hasKey = id => (P.inv[id] || 0) > 0;
export function giveKey(id) { P.inv[id] = 1; save(); }
export function takeKey(id) { if (!P.inv[id]) return false; delete P.inv[id]; save(); return true; }
// デバッグ用（工学部本館 地下室）：そうびを もらう・能力を 全部 100 に（もとの数字は P.dbg.st に のこす）
export function giveGear(id, on = true) { const it = item(id); if (!it || !it.slot) return; P.gear[id] = true; if (on) P.eq[it.slot] = id; save(); }
export function debugMax() { if (!P.dbg.st) P.dbg.st = { ...P.st }; for (const s of STATS) P.st[s.id] = MAXLV; save(); }
export function debugRestore() { const b = P.dbg.st; if (!b) return false; for (const s of STATS) P.st[s.id] = Math.max(1, Math.min(MAXLV, Math.floor(+b[s.id] || 1))); delete P.dbg.st; save(); return true; }
export const isMaxed = () => STATS.every(s => P.st[s.id] >= MAXLV);
// コイン・ポイントを カンスト（99999）に。ふやした分を P.dbg.money に おぼえておく
export function debugMoney() {
  const m = P.dbg.money || (P.dbg.money = { ec: 0, ep: 0 });
  m.ec += MAXMONEY - P.ec; m.ep += MAXMONEY - P.ep; P.ec = MAXMONEY; P.ep = MAXMONEY; save();
}
// もとに もどす：ふやした分だけ へらす。使ってしまって たりなくても 0より下には しない
export function debugMoneyRestore() {
  const m = P.dbg.money; if (!m) return false;
  P.ec = Math.max(0, P.ec - Math.max(0, m.ec | 0)); P.ep = Math.max(0, P.ep - Math.max(0, m.ep | 0));
  delete P.dbg.money; save(); return true;
}
export const isRich = () => !!P.dbg.money;
// 食堂の ごはんなど：コインを はらう
export function spend(n) { if (P.ec < n) return false; P.ec -= n; save(); return true; }
export function reward(ec, ep) { P.ec = Math.min(MAXMONEY, P.ec + ec); P.ep = Math.min(MAXMONEY, P.ep + ep); P.earned.ec += ec; P.earned.ep += ep; save(); }

// 着ている服（3Dのキャラとレースの絵の両方で使う）
export function wearLook() {
  const o = {};
  for (const sl of ['body', 'head', 'feet']) { const it = P.eq[sl] && item(P.eq[sl]); if (it && it.wear && P.gear[it.id]) Object.assign(o, it.wear); }
  return o;
}

// そうび（と つかう もちもの）で ふえる 能力
export function bonus(extra = []) {
  const b = { spd: 0, sta: 0, rhy: 0 };
  const add = it => { if (it && it.st) for (const k in it.st) b[k] += it.st[k]; };
  for (const [sl] of SLOTS) { const it = P.eq[sl] && item(P.eq[sl]); if (it && P.gear[it.id]) add(it); }
  for (const id of extra) add(item(id));
  return b;
}
export function effStats(extra = []) { const b = bonus(extra), o = {}; for (const s of STATS) o[s.id] = P.st[s.id] + b[s.id]; return o; }
// 能力の数字 → レースの計算（race.js）
//  スピード：一歩で ふえる速さ（pow）／ スタミナ：ふむ間かくが あいたときの へり方（slow）／ リズム：連続ボーナス（per と cap）
export function mechanics(s) {
  return {
    pow: 1 + .005 * (s.spd - 1),
    loss: .027, slow: .022 * Math.max(.2, 1 - .0065 * (s.sta - 1)), slowAt: 140,
    cap: .6 + .006 * (s.rhy - 1), per: .03 + .0003 * (s.rhy - 1),
  };
}
// レースでの強さ。race.js の計算にそのまま使う。extra はそのレースで使う もちもの
export function raceMods(extra = []) {
  const m = { ...mechanics(effStats(extra)), keep: 900, rocket: !!P.sk.rocket, spurt: !!P.sk.spurt, recover: !!P.sk.recover, boost: !!P.sk.boost };
  if (P.sk.keep) m.keep = 1500;
  return m;
}
export function resetSave() { const b = blank(); for (const k of Object.keys(P)) delete P[k]; Object.assign(P, b); save(); }
if (moved0) save();

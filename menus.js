// 愛大ショップ（エレクトロコインで買う）・トレーニング施設（電気ポイントで きたえる）・もちもの／そうび の画面
import { P, ICON, ITEMS, STATS, SKILLS, SLOTS, RANKS, MAXLV, statCostN, rank, item, buy, equip, equipped, unequip, trainStat, learn, skillLocked, setReady, isReady, bonus, effStats, onChange } from './save.js';

const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let cur = null; // { kind, tab, onClose }

let ac = null;
export function tone(f, d, delay = 0, type = 'triangle', vol = .08) {
  try {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + d);
  } catch (e) { /* sound is optional */ }
}
const sfxBuy = () => [880, 1320].forEach((f, i) => tone(f, .14, i * .07));
const sfxUp = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .16, i * .06));
const sfxNo = () => tone(196, .18, 0, 'square', .05);

const SHOP = {
  title: '愛大ショップ', who: '店員さん', av: '店', avBg: '#2f9d5c', cur: 'ec', shop: true,
  hello: 'いらっしゃいませ！\nエレクトロコインで お買い物できますよ。',
  tabs: [['use', 'のみもの'], ['gear', 'どうぐ'], ['wear', 'ふく']],
};
const COOP = {
  title: '生協ショップ', who: 'ミカさん', av: '生', avBg: '#e8742a', cur: 'ec', shop: true,
  hello: 'いらっしゃいませ！ 新しく「松山城 脱出きっぷ」も 入りました！\n買ったチケットは 入口の左の「出発ゲート」で 使えますよ。',
  tabs: [['trip', '旅行チケット'], ['use', 'のみもの']],
};
const GYM = {
  title: 'トレーニングルーム', who: 'タケダ コーチ', av: '練', avBg: '#e5484d', cur: 'ep',
  hello: 'よく来たな！\n電気ポイントを使って、能力を上げたり スキルをおぼえたりできるぞ。',
  tabs: [['stat', '能力アップ'], ['skill', 'スキル']],
};
const BAG = {
  title: 'もちもの・そうび', who: 'じぶんの にもつ', av: '🎒', avBg: '#ffd9a8', cur: '',
  hello: 'のみものを「使う」にすると、つぎの かけっこで 使えるよ。\nそうびを つけると 能力が 上がる！',
  tabs: [['items', 'もちもの'], ['equip', 'そうび']],
};

// ---------------------------------------------------------------- 能力の表示（パワプロ風：ランク文字＋数字＋色）
const nextRank = v => { let n = null; for (const [min, r] of RANKS) if (min > v) n = { min, r }; return n; };
export const rankHTML = (v, cls = '') => { const k = rank(v); return `<span class="rkV ${cls}" style="--rc:${k.c}"><i class="rk">${k.r}</i><b>${v}</b></span>`; };
const stText = it => it.st ? Object.entries(it.st).map(([k, n]) => `${STATS.find(s => s.id === k).name}+${n}`).join(' ') : '見た目';
// 画面左上の 能力（そうびを ふくめた 強さ）
export function fillAbil(el) {
  const e = effStats(), b = bonus();
  const key = JSON.stringify([e, b]); if (el.dataset.k === key) return; el.dataset.k = key;
  el.innerHTML = STATS.map(s => { const v = e[s.id], k = rank(v); return `<div class="ab" style="--rc:${k.c}" title="${s.name} ${v}${b[s.id] ? `（そうびで +${b[s.id]}）` : ''}"><small>${s.name}</small><span><i class="rk">${k.r}</i><b>${v}</b>${b[s.id] ? `<sup>+${b[s.id]}</sup>` : ''}</span><em><u style="width:${Math.min(100, v)}%"></u></em></div>`; }).join('');
}

function build() {
  if ($('#menu')) return;
  const d = document.createElement('div');
  d.id = 'menu'; d.className = 'layer modal hide';
  d.innerHTML = `<div class="card mCard" role="dialog" aria-labelledby="mTitle">
    <div class="mHead"><span class="mAv" id="mAv"></span><div class="mWho"><b id="mTitle"></b><small id="mName"></small></div>
      <div class="mWal"><span class="mW" id="mWec">${ICON.coin}<b></b></span><span class="mW" id="mWep">${ICON.pt}<b></b></span></div></div>
    <p class="mSay" id="mSay" aria-live="polite"></p>
    <div class="mTabs" id="mTabs" role="tablist"></div>
    <div class="mList" id="mList"></div>
    <div class="row" style="margin-top:12px"><button class="btn sub" id="mClose">とじる<kbd class="pcOnly">Esc</kbd></button></div>
  </div>`;
  document.body.appendChild(d);
  $('#mClose').onclick = closeMenu;
  d.addEventListener('click', e => { if (e.target === d) closeMenu(); });
  addEventListener('keydown', e => { if (cur && (e.code === 'Escape' || (cur.kind === 'bag' && e.code === 'KeyB' && !e.repeat))) { e.preventDefault(); e.stopPropagation(); closeMenu(); } }, true);
  onChange(() => { if (cur) { wallet(); list(); } });
}
function wallet() {
  $('#mWec b').textContent = P.ec; $('#mWep b').textContent = P.ep;
  $('#mWec').classList.toggle('main', !cur.def.cur || cur.def.cur === 'ec'); $('#mWep').classList.toggle('main', !cur.def.cur || cur.def.cur === 'ep');
}
function say(t, mood = '') { const s = $('#mSay'); s.textContent = t; s.className = 'mSay ' + mood; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); }
function tabs() {
  $('#mTabs').innerHTML = cur.def.tabs.map(([k, n]) => `<button role="tab" class="mTab${cur.tab === k ? ' on' : ''}" aria-selected="${cur.tab === k}" data-k="${k}">${n}</button>`).join('');
  $('#mTabs').querySelectorAll('.mTab').forEach(b => b.onclick = () => { cur.tab = b.dataset.k; tabs(); list(); });
}
const price = (n, icon) => `<span class="mPr">${icon}<b>${n}</b></span>`;
const eqBtn = it => { const on = equipped(it.id); return `<button class="mBtn ${on ? 'done' : 'alt'}" data-eq="${it.id}" aria-pressed="${on}">${on ? 'そうび中 ✓<span>はずす</span>' : '<span>そうびする</span>'}</button>`; };
const row = (it, btn, extra = '', cls = '') => `<div class="mItem${cls}"><i class="mIc" style="background:${it.bg}">${it.icon}</i><div class="mTx"><b>${esc(it.name)}</b><small>${esc(it.desc)}</small>${extra}</div>${btn}</div>`;
function shopList() {
  let h = '';
  for (const it of ITEMS.filter(i => i.kind === cur.tab && !i.debug)) {
    const stack = it.kind === 'use' || it.kind === 'trip', own = !stack && !!P.gear[it.id], n = P.inv[it.id] || 0, poor = P.ec < it.price;
    const btn = stack || !own ? `<button class="mBtn" data-buy="${it.id}"${poor ? ' disabled' : ''}>${price(it.price, ICON.coin)}<span>買う</span></button>` : eqBtn(it);
    const km = it.km ? `<span class="mKm${it.km >= 10 ? ' far' : ''}">${it.km}km</span>` : '';
    h += row(it, btn, km + (stack && n ? `<span class="mOwn">もっている ×${n}</span>` : own ? '<span class="mOwn">もっている</span>' : ''), own ? ' own' : '');
  }
  if (cur.tab === 'trip') h += '<p class="mNote">チケットは 入口の左にある「出発ゲート」で 使います。旅行は とちゅうの ご当地アイテムで 30秒だけ 3倍速！ 「松山城 脱出きっぷ」は 武将から にげる 3Dの 追いかけっこ！</p>';
  else if (cur.tab === 'use') h += '<p class="mNote">のみものは「もちもの」画面か、かけっこの スタート前に えらぶと 使えます。</p>';
  else h += '<p class="mNote">そうびは「もちもの」画面の「そうび」で いつでも つけかえられます（ひとつの場所に 1つ）。</p>';
  return h;
}
function statList() {
  let h = '';
  for (const s of STATS) {
    const v = P.st[s.id], k = rank(v), max = v >= MAXLV, nr = nextRank(v), b = bonus()[s.id];
    const c1 = statCostN(v, 1), c5 = statCostN(v, 5), n5 = Math.min(5, MAXLV - v);
    const btns = max ? '<button class="mBtn done" disabled>MAX ✓</button>'
      : `<button class="mBtn" data-stat="${s.id}" data-n="1"${P.ep < c1 ? ' disabled' : ''}>${price(c1, ICON.pt)}<span>+1</span></button>` + (n5 > 1 ? `<button class="mBtn sm" data-stat="${s.id}" data-n="${n5}"${P.ep < c5 ? ' disabled' : ''}>${price(c5, ICON.pt)}<span>+${n5}</span></button>` : '');
    h += `<div class="mItem stRow" style="--rc:${k.c}"><div class="stBadge"><i class="rk">${k.r}</i><b>${v}</b></div>
      <div class="mTx"><b>${s.name}${b ? `<span class="stEq">そうびで +${b}</span>` : ''}</b><small>${s.desc}</small>
      <span class="stBar" role="img" aria-label="${s.name} ${v} / ${MAXLV}"><u style="width:${v}%"></u></span>
      <span class="stNext">${nr ? `あと <b>${nr.min - v}</b> で <i class="rk" style="--rc:${rank(nr.min).c}">${nr.r}</i> ランク` : max ? 'さいこう！' : 'さいこうランク！ 100まで きたえよう'}</span></div>
      <div class="stBtns">${btns}</div></div>`;
  }
  return h + '<p class="mNote">能力は 1〜100。G→F→E→D→C→B→A→S の順に ランクが 上がります。電気ポイントは かけっこバトルに 勝つと もらえます。</p>';
}
function skillList() {
  let h = '';
  for (const s of SKILLS) {
    const got = !!P.sk[s.id], lock = !got && skillLocked(s);
    h += `<div class="mItem${got ? ' own' : ''}${lock ? ' lock' : ''}"><i class="mIc" style="background:${got ? '#ffe6a8' : '#eef1f6'}">${s.icon}</i><div class="mTx"><b>${s.name}</b><small>${s.desc}</small>${lock ? `<span class="mOwn">ほかのスキルを ${s.need}つ おぼえると 解放</span>` : ''}</div>${got ? '<button class="mBtn done" disabled>おぼえた ✓</button>' : `<button class="mBtn" data-skill="${s.id}"${P.ep < s.cost || lock ? ' disabled' : ''}>${price(s.cost, ICON.pt)}<span>おぼえる</span></button>`}</div>`;
  }
  return h + '<p class="mNote">おぼえたスキルは、かけっこで いつも 発動します。</p>';
}
function itemList() {
  let h = '<h4 class="mSec">のみもの</h4>';
  const use = ITEMS.filter(i => i.kind === 'use' && P.inv[i.id]);
  for (const it of use) {
    const on = isReady(it.id);
    h += row(it, `<button class="mBtn ${on ? 'done' : 'alt'}" data-ready="${it.id}" aria-pressed="${on}">${on ? '使う ✓<span>やめる</span>' : '<span>つぎのレースで<br>使う</span>'}</button>`, `<span class="mOwn">×${P.inv[it.id]}</span>`, on ? ' own' : '');
  }
  if (!use.length) h += '<p class="mEmpty">のみものは まだ もっていません。<br>愛大ショップで 買えるよ。</p>';
  h += '<h4 class="mSec">どうぐ・ふく</h4>';
  const gear = ITEMS.filter(i => i.kind !== 'use' && P.gear[i.id]);
  for (const it of gear) h += row(it, eqBtn(it), '', equipped(it.id) ? ' own' : '');
  if (!gear.length) h += '<p class="mEmpty">どうぐや ふくは まだ もっていません。</p>';
  const trips = ITEMS.filter(i => i.kind === 'trip' && P.inv[i.id]);
  if (trips.length) { h += '<h4 class="mSec">旅行チケット</h4>'; for (const it of trips) h += row(it, `<span class="mKey trip">×${P.inv[it.id]}</span>`, '<span class="mOwn">生協ショップの 出発ゲートで 使えます</span>'); }
  const keyIt = ITEMS.filter(i => i.kind === 'key' && P.inv[i.id]);
  if (keyIt.length) { h += '<h4 class="mSec">だいじなもの</h4>'; for (const it of keyIt) h += row(it, '<span class="mKey">だいじ</span>'); }
  return h + '<p class="mNote">「使う」にした のみものは、つぎの かけっこの スタートで 1つ 使われます（スタート前のカードでも えらべます）。</p>';
}
function equipList() {
  const e = effStats(), b = bonus();
  let h = '<div class="eqSum">' + STATS.map(s => `<div class="eqS" style="--rc:${rank(e[s.id]).c}"><small>${s.name}</small>${rankHTML(e[s.id])}<span>${P.st[s.id]}${b[s.id] ? `<em>+${b[s.id]}</em>` : ''}</span></div>`).join('') + '</div>';
  for (const [sl, nm] of SLOTS) {
    const own = ITEMS.filter(i => i.slot === sl && P.gear[i.id]);
    h += `<div class="mItem eqRow"><i class="mIc eqSl">${nm}</i><div class="eqOpts">`;
    if (own.length) {
      h += `<button class="eqO${P.eq[sl] ? '' : ' on'}" data-unslot="${sl}" aria-pressed="${!P.eq[sl]}">なし</button>`;
      for (const it of own) { const on = P.eq[sl] === it.id; h += `<button class="eqO${on ? ' on' : ''}" data-put="${it.id}" aria-pressed="${on}"><i>${it.icon}</i><span>${esc(it.name)}<small>${stText(it)}</small></span></button>`; }
    } else h += `<span class="eqNone">まだ もっていない <small>（${ITEMS.filter(i => i.slot === sl && !i.debug).map(i => esc(i.name)).join('・')}）</small></span>`;
    h += '</div></div>';
  }
  return h + '<p class="mNote">そうびは 愛大ショップの「どうぐ」「ふく」で 買えます。上の数字は「きたえた能力」＋「そうび」。</p>';
}
function list() {
  const L = $('#mList'), top = L.scrollTop;
  L.innerHTML = cur.def.shop ? shopList() : cur.tab === 'stat' ? statList() : cur.tab === 'skill' ? skillList() : cur.tab === 'items' ? itemList() : equipList();
  L.scrollTop = top;
  L.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const it = item(b.dataset.buy), err = buy(it.id);
    if (err) { sfxNo(); say(err === 'コインがたりない' ? 'あら、エレクトロコインが たりないみたい。\nかけっこバトルで かせいできてね！' : err, 'ng'); return; }
    sfxBuy(); say(it.kind === 'trip' ? `まいどあり！\n${it.name}を 買いました。\n入口の左の 出発ゲートで 使ってくださいね。` : it.kind === 'use' ? `まいどあり！\n${it.name}を 買いました。` : `まいどあり！\n${it.name}、さっそく そうびしておきますね！`, 'ok');
  });
  L.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { const it = item(b.dataset.eq), on = !equipped(it.id); equip(it.id, on); tone(on ? 880 : 520, .08); if (cur.kind === 'bag') say(on ? `${it.name}を そうびした！` : `${it.name}を はずした。`, on ? 'ok' : ''); });
  L.querySelectorAll('[data-put]').forEach(b => b.onclick = () => { const it = item(b.dataset.put); if (equipped(it.id)) return; equip(it.id, true); tone(880, .08); say(`${it.name}を そうびした！${it.st ? '\n' + stText(it) : ''}`, 'ok'); });
  L.querySelectorAll('[data-unslot]').forEach(b => b.onclick = () => { if (!P.eq[b.dataset.unslot]) return; unequip(b.dataset.unslot); tone(520, .08); say('そうびを はずした。'); });
  L.querySelectorAll('[data-ready]').forEach(b => b.onclick = () => { const it = item(b.dataset.ready), on = !isReady(it.id); setReady(it.id, on); tone(on ? 880 : 520, .08); say(on ? `つぎの かけっこで ${it.name}を 使う！\n${it.desc.replace('つぎのレースだけ ', '')}` : `${it.name}は 使わないことにした。`, on ? 'ok' : ''); });
  L.querySelectorAll('[data-stat]').forEach(b => b.onclick = () => {
    const s = STATS.find(k => k.id === b.dataset.stat), r0 = rank(P.st[s.id]).r, err = trainStat(s.id, +b.dataset.n || 1);
    if (err) { sfxNo(); say(err === 'ポイントがたりない' ? '電気ポイントが たりないな。\nバトルに勝って ためてこい！' : err, 'ng'); return; }
    const r1 = rank(P.st[s.id]).r; sfxUp();
    say(r1 !== r0 ? `やったな！ ${s.name}が ${r1}ランク（${P.st[s.id]}）に 上がった！` : `いいぞ！ ${s.name}が ${P.st[s.id]} に 上がった！`, 'ok');
  });
  L.querySelectorAll('[data-skill]').forEach(b => b.onclick = () => {
    const s = SKILLS.find(k => k.id === b.dataset.skill), err = learn(s.id);
    if (err) { sfxNo(); say(err === 'ポイントがたりない' ? '電気ポイントが たりないな。\nバトルに勝って ためてこい！' : err, 'ng'); return; }
    sfxUp(); say(`「${s.name}」を おぼえた！\n${s.desc}。`, 'ok');
  });
  wallet();
}
function open(kind, onClose, tab) {
  build();
  const def = kind === 'shop' ? SHOP : kind === 'coop' ? COOP : kind === 'bag' ? BAG : GYM;
  cur = { kind, def, tab: tab || def.tabs[0][0], onClose };
  $('#mAv').textContent = def.av; $('#mAv').style.background = def.avBg;
  $('#mTitle').textContent = def.title; $('#mName').textContent = def.who;
  say(def.hello); $('#mSay').classList.remove('pop');
  $('#menu').classList.toggle('bag', kind === 'bag');
  tabs(); list(); $('#mList').scrollTop = 0;
  $('#menu').classList.remove('hide');
  setTimeout(() => { const b = $('#mList .mBtn:not([disabled])') || $('#mClose'); b.focus({ preventScroll: true }); }, 30);
}
export const openShop = f => open('shop', f);
export const openCoop = f => open('coop', f);
export const openGym = f => open('gym', f);
export const openBag = (f, tab) => open('bag', f, tab);
export function closeMenu() { if (!cur) return; const f = cur.onClose; cur = null; $('#menu').classList.add('hide'); if (f) f(); }
export const menuOpen = () => !!cur;

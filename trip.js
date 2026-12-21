// 旅行レース（生協ショップの 旅行チケットで 走る）のコースと 背景の 組み立て。race.js から使う（絵は tripart.js）。
// きょりは「時間を早回し」している：レースの中の 1m = 表示の K m（2倍。5km コースは 4〜6分、10km は 7〜10分くらい）
// 背景は 4〜5つの 区間に わかれていて、進むと 空・遠くの 山や街・名所・街なみ・車や人・道ばた・道路が かわる。
import { c, setC, TAU, hsh, R, E, Pg, L, RR, T, mix, sh, put, MID, FILL, NEAR, ROW, MW, BACK, BAND, person } from './tripart.js';
export const K = 2;
const EXT = 400; // スタートの 手前・ゴールの 先にも 道を のばす（m）

// ---------------------------------------------------------------- 空
const SKIES = {
  day: { s: ['#3b8ee0', '#8fcaf3', '#e6f3f8'], haze: '#e6f1f4', sun: [.8, .2] },
  warm: { s: ['#4a86d0', '#a6cdea', '#fbe5c2'], haze: '#f6e6cc', sun: [.72, .28] },
  clear: { s: ['#1f6fd0', '#6cb6f0', '#d9eef9'], haze: '#dcecf4', sun: [.85, .16] },
  desert: { s: ['#2a78cf', '#86bfe9', '#f7dcb8'], haze: '#f3dcc0', sun: [.75, .18] },
  grey: { s: ['#7d93ab', '#b8c6d4', '#e4e9ee'], haze: '#dfe5ea', sun: [.7, .25] },
  sunset: { s: ['#3a4a8a', '#d9876c', '#ffd39a'], haze: '#f6c99c', sun: [.66, .62] },
  tropic: { s: ['#1784d8', '#5cc3f2', '#d6f4fb'], haze: '#d8eff6', sun: [.82, .15] },
  dusk: { s: ['#2b2f6b', '#8a5fa6', '#f3a886'], haze: '#e8a891', sun: [.6, .7] },
};
const GROUND = {
  grass: ['#9cc672', '#6e9f4c'], city: ['#cfc8bb', '#b2aba0'], water: ['#5aa7d6', '#2c79b0'], sand: ['#efdcae', '#d8bf8a'], red: ['#cf7a45', '#a8552d'],
  lavender: ['#8f7cc4', '#6a58a2'], yellow: ['#e9d54a', '#b9b23c'], savanna: ['#cdbd68', '#a69847'], plain: ['#a7c77a', '#7fa457'], wall: ['#9fb383', '#6f8c55'], snow: ['#eef3f7', '#cfd9e2'],
};
const FARC = { sea: '#5aa7d6', hills: '#6f9a7c', mountains: '#7f93a8', city: '#9aa6b6', tall: '#8e9cb0', mesa: '#c98a62', karst: '#6f9a86', volcano: '#7d8f86', flat: '#a9b8a0', none: '#a9b8a0' };

// ---------------------------------------------------------------- コース
// segs の 中身：
//   name 区間の 名前 / sky 空 / far 遠景 / ground 地面の 帯 / road 道路
//   back 遠くの 大きな 名所 [種類, 区間の中の 場所 0〜1]
//   mid  名所 [種類, 場所, うごく速さ]（row の はんいに あれば 街なみの 中に たつ）
//   row  街なみ（種類 か [種類, はじめ, おわり]）/ street 車道（row に あわせる。false で なし）
//   band 行きかう 車・人・船（種類 か [種類, はじめ, おわり]）/ near 道ばた（ひとつ か 配列）/ roof アーケードの 屋根 [はじめ, おわり]
const rivals = {
  tDogo: { name: 'ユズキ', sub: '道後の 案内人', look: { shirt: '#f08a24', shorts: '#2b2f3a', hair: '#2a1e18', shoe: '#ffffff', trim: '#ffffff', tag: '#f08a24' } },
  tCastle: { name: 'シロウ', sub: '松山っ子', look: { shirt: '#2f6fb0', shorts: '#f2efe6', hair: '#141414', shoe: '#ffffff', tag: '#2f6fb0' } },
  tUsa: { name: 'マイク', sub: 'ニューヨークの ランナー', look: { shirt: '#1d3f8a', shorts: '#c0392b', hair: '#d9a441', shoe: '#ffffff', trim: '#ffffff', tag: '#1d3f8a' } },
  tItaly: { name: 'マルコ', sub: 'ローマの ランナー', look: { shirt: '#2a8f4a', shorts: '#ffffff', hair: '#3a2416', shoe: '#c0392b', trim: '#c0392b', tag: '#2a8f4a' } },
  tFrance: { name: 'ソフィー', sub: 'パリの ランナー', look: { shirt: '#2b4fb8', shorts: '#ffffff', hair: '#8a5a2b', shoe: '#e5484d', trim: '#e5484d', tag: '#2b4fb8' } },
  tUk: { name: 'オリバー', sub: 'ロンドンの ランナー', look: { shirt: '#c8102e', shorts: '#012169', hair: '#c9823c', shoe: '#ffffff', trim: '#ffffff', tag: '#c8102e' } },
  tChina: { name: 'リン', sub: '北京の ランナー', look: { shirt: '#d62f2f', shorts: '#f2c230', hair: '#141414', shoe: '#ffffff', trim: '#f2c230', tag: '#d62f2f' } },
  tKorea: { name: 'ジウ', sub: 'ソウルの ランナー', look: { shirt: '#ffffff', shorts: '#1f3f8f', hair: '#1a1414', shoe: '#e5484d', trim: '#e5484d', tag: '#1f3f8f' } },
  tAus: { name: 'ジャック', sub: 'シドニーの ランナー', look: { shirt: '#f2b705', shorts: '#1f6b3a', hair: '#e0b25a', shoe: '#ffffff', trim: '#1f6b3a', tag: '#1f6b3a' } },
};
const NEARJP = ['poles', 'vend', 'bikesJP', 'postJP', 'busStopJP'];
export const COURSES = {
  tDogo: {
    name: '道後温泉', from: '城北キャンパス', goalName: '道後温泉本館', km: 5, kmh: 24, reward: { ec: 80, ep: 40 },
    segs: [
      { name: '城北・電車通り', sky: 'day', far: 'hills', ground: 'city', road: 'tram', back: [['shiroyama', .62]], mid: [['ehimeU', .07]], row: ['machiJP', .22, 1], street: [0, 1], band: ['tramJP', 'carsJP', 'walkJP', 'bikeJP'], near: NEARJP },
      { name: '道後公園', sky: 'day', far: 'hills', ground: 'grass', road: 'asphalt', mid: [['moat', .18], ['yuzuki', .48], ['sakuraGrove', .8]], band: ['walkJP'], near: ['pinesS', 'sakuraS', 'lanternJP'] },
      { name: 'ハイカラ通り', sky: 'warm', far: 'hills', ground: 'city', road: 'tile', back: [['kanmuri', .85]], mid: [['dogoSta', .1], ['botchan', .2], ['karakuri', .3], ['ashiyu', .38]], row: ['haikara', .47, 1], street: false, band: ['yukata', 'tourists'], near: ['planters', 'retroLamp'], roof: [.48, 1], roofTxt: 'ハイカラ通り' },
      { name: '道後温泉本館', sky: 'warm', far: 'hills', ground: 'city', road: 'stone', back: [['kanmuri', .4]], mid: [['dogo', .55], ['asuka', .9]], row: ['dogoInn', 0, .3], street: false, band: ['yukata', 'rickshaw', 'tourists'], near: ['lanternJP'] },
    ],
    items: [{ km: 2, icon: '🍡', name: '坊っちゃん団子' }, { km: 4, icon: '🥚', name: '温泉たまご' }],
  },
  tCastle: {
    name: '松山城', from: '城北キャンパス', goalName: '松山城 天守', km: 5, kmh: 25, reward: { ec: 80, ep: 40 },
    segs: [
      { name: '電車通り', sky: 'day', far: 'hills', ground: 'city', road: 'tram', back: [['shiroyama', .7]], row: 'machiJP', band: ['tramJP', 'carsJP', 'walkJP', 'bikeJP'], near: NEARJP },
      { name: '大街道', sky: 'day', far: 'hills', ground: 'city', road: 'tile', mid: [['depart', .04], ['okaido', .12]], row: 'arcadeJP', street: false, band: ['walkCity', 'tourists'], near: ['benchArc', 'planters'], roof: [.2, 1], roofTxt: '大街道' },
      { name: 'ロープウェー街', sky: 'clear', far: 'hills', ground: 'city', road: 'stone', back: [['shiroyama', .5]], mid: [['bansuiso', .32], ['ropeSta', .9]], row: 'ropewayJP', band: ['walkCity', 'tourists', 'carsJP'], near: ['retroLamp', 'planters', 'trees'] },
      { name: '松山城', sky: 'clear', far: 'city', ground: 'grass', road: 'stone', mid: [['ropeway', .12], ['ishigaki', .38], ['castleGate', .6], ['castle', .86]], band: ['tourists'], near: ['pinesS', 'sakuraS'] },
    ],
    items: [{ km: 2, icon: '🍊', name: '愛媛みかん' }, { km: 4, icon: '🐟', name: 'じゃこ天' }],
  },
  tUsa: {
    name: 'アメリカ', from: 'ニューヨーク', goalName: 'ロサンゼルス', km: 10, kmh: 30, reward: { ec: 220, ep: 110 },
    segs: [
      { name: '自由の女神', sky: 'clear', far: 'tall', ground: 'water', road: 'asphalt', back: [['manhattan', .75]], mid: [['liberty', .3], ['brooklyn', .8]], band: ['ferryNY', 'sail'], near: ['lamps', 'rail'] },
      { name: 'マンハッタン', sky: 'clear', far: 'tall', ground: 'city', road: 'asphalt', back: [['manhattan', .5]], mid: [['timesq', .3], ['empire', .72]], row: 'nyc', band: ['taxiNY', 'walkCity'], near: ['lamps', 'hydrant', 'hotdog'] },
      { name: 'グランドキャニオン', sky: 'desert', far: 'mesa', ground: 'red', road: 'dirt', mid: [['canyon', .15], ['route66', .36], ['saguaros', .52], ['eagle', .5, 3], ['canyonR', .72], ['saguaros', .92]], street: [0, 1], band: ['rv'], near: ['cactus', 'rocks'] },
      { name: 'サンフランシスコ', sky: 'grey', far: 'hills', ground: 'water', road: 'asphalt', back: [['sfhills', .25]], mid: [['sealions', .52], ['alcatraz', .64], ['goldengate', .86]], row: ['sf', 0, .42], band: [['cableCar', 0, .42], ['carsUS', 0, .42], ['walkCity', 0, .42], ['sail', .45, 1]], near: ['lamps', 'rail'] },
      { name: 'ロサンゼルス', sky: 'tropic', far: 'sea', ground: 'sand', road: 'asphalt', back: [['hollywood', .18]], mid: [['lifeguard', .55], ['pier', .74], ['lifeguard', .94]], row: ['la', 0, .42], band: [['carsUS', 0, .42], 'surf'], near: ['palms', 'surfboards'] },
    ],
    items: [{ km: 2, icon: '🍔', name: 'ハンバーガー' }, { km: 4, icon: '🌭', name: 'ホットドッグ' }, { km: 6, icon: '🍩', name: 'ドーナツ' }, { km: 8, icon: '🥞', name: 'パンケーキ' }],
  },
  tItaly: {
    name: 'イタリア', from: 'ローマ', goalName: 'フィレンツェ', km: 10, kmh: 30, reward: { ec: 220, ep: 110 },
    segs: [
      { name: 'ローマ', sky: 'warm', far: 'city', ground: 'city', road: 'stone', back: [['stpeter', .12]], mid: [['forum', .28], ['colosseum', .52], ['trevi', .86]], row: ['rome', .7, 1], street: [0, 1], band: ['vespa', 'tourists'], near: ['stonepines', 'lamps'] },
      { name: 'トスカーナの 丘', sky: 'clear', far: 'hills', ground: 'grass', road: 'asphalt', back: [['tuscan', .3], ['tuscan', .85]], mid: [['vineyard', .18], ['villa', .42], ['vineyard', .66], ['farm', .88]], near: ['cypressS', 'sunflower'] },
      { name: 'ピサ', sky: 'clear', far: 'hills', ground: 'grass', road: 'stone', mid: [['pisaDuomo', .28], ['pisa', .6], ['posers', .68]], band: ['tourists'], near: ['flowers', 'lamps'] },
      { name: 'ベネチア', sky: 'warm', far: 'none', ground: 'water', road: 'stone', mid: [['rialto', .3], ['sanmarco', .76]], row: 'venice', street: false, band: ['gondolas', 'vaporetto'], near: ['lamps'] },
      { name: 'フィレンツェ', sky: 'warm', far: 'hills', ground: 'city', road: 'stone', back: [['florenceSky', .15]], mid: [['duomo', .34], ['palazzoV', .62], ['pontevecchio', .9]], row: ['florence', 0, .76], band: [['vespa', 0, .76], 'tourists'], near: ['lamps', 'planters'] },
    ],
    items: [{ km: 2, icon: '🍕', name: 'ピザ' }, { km: 4, icon: '🍝', name: 'パスタ' }, { km: 6, icon: '🍨', name: 'ジェラート' }, { km: 8, icon: '☕', name: 'エスプレッソ' }],
  },
  tFrance: {
    name: 'フランス', from: 'パリ', goalName: 'プロヴァンス', km: 10, kmh: 30, reward: { ec: 220, ep: 110 },
    segs: [
      { name: 'エッフェル塔', sky: 'clear', far: 'city', ground: 'water', road: 'stone', back: [['eiffelFar', .08]], mid: [['pontAlex', .14], ['eiffel', .45], ['pontAlex', .86]], band: ['bateau'], near: ['lamps', 'rail', 'trees'] },
      { name: 'シャンゼリゼ通り', sky: 'day', far: 'city', ground: 'city', road: 'stone', mid: [['concorde', .1], ['arc', .86]], row: 'paris', band: ['carsEU', 'walkCity'], near: ['trees', 'lamps', 'metro'] },
      { name: 'ルーブル美術館', sky: 'day', far: 'city', ground: 'city', road: 'stone', back: [['montmartre', .72]], mid: [['carrousel', .14], ['louvre', .44]], band: ['tourists'], near: ['trees', 'lamps'] },
      { name: 'モン・サン・ミシェル', sky: 'grey', far: 'sea', ground: 'plain', road: 'asphalt', mid: [['sheep', .2], ['msm', .55], ['sheep', .86]], near: ['fenceW', 'flowers'] },
      { name: 'ラベンダー畑', sky: 'warm', far: 'hills', ground: 'lavender', road: 'dirt', mid: [['farm', .14], ['senanque', .44], ['olives', .7], ['farm', .92]], near: ['lavender', 'sunflower'] },
    ],
    items: [{ km: 2, icon: '🥐', name: 'クロワッサン' }, { km: 4, icon: '🥖', name: 'バゲット' }, { km: 6, icon: '🧀', name: 'チーズ' }, { km: 8, icon: '🍮', name: 'クレームブリュレ' }],
  },
  tUk: {
    name: 'イギリス', from: 'ロンドン', goalName: 'ストーンヘンジ', km: 10, kmh: 30, reward: { ec: 220, ep: 110 },
    segs: [
      { name: 'ビッグ・ベン', sky: 'grey', far: 'city', ground: 'water', road: 'asphalt', back: [['londonSky', .85]], mid: [['bigben', .4]], band: ['thames'], near: ['lamps', 'phonebox'] },
      { name: 'ロンドン・アイ', sky: 'day', far: 'city', ground: 'water', road: 'asphalt', back: [['bigbenFar', .12]], mid: [['eye', .5]], band: ['thames'], near: ['trees', 'lamps'] },
      { name: 'バッキンガム宮殿', sky: 'day', far: 'city', ground: 'grass', road: 'asphalt', mid: [['abbey', .46], ['buckingham', .76]], row: ['london', 0, .34], street: [0, 1], band: ['london', ['guards', .4, 1], 'tourists'], near: ['trees', 'lamps', 'postUK'] },
      { name: 'タワーブリッジ', sky: 'grey', far: 'city', ground: 'water', road: 'bridge', back: [['londonSky', .55]], mid: [['towerLondon', .2], ['towerbridge', .62]], band: ['thames'], near: ['rail'] },
      { name: 'ストーンヘンジ', sky: 'grey', far: 'hills', ground: 'plain', road: 'dirt', mid: [['cottage', .12], ['sheep', .32], ['stonehenge', .6], ['sheep', .86]], near: ['hedge', 'flowers'] },
    ],
    items: [{ km: 2, icon: '☕', name: '紅茶' }, { km: 4, icon: '🍟', name: 'フィッシュ＆チップス' }, { km: 6, icon: '🍪', name: 'スコーン' }, { km: 8, icon: '🍳', name: 'イギリスの 朝ごはん' }],
  },
  tChina: {
    name: '中国', from: '万里の長城', goalName: '桂林', km: 10, kmh: 30, reward: { ec: 220, ep: 110 },
    segs: [
      { name: '万里の長城', sky: 'clear', far: 'mountains', ground: 'wall', road: 'wall', back: [['greatRidge', .3], ['greatRidge', .85]], mid: [['greatwall', .2], ['greatwall', .58], ['greatwall', .92]], band: ['tourists'], near: 'none' },
      { name: '天安門と 故宮', sky: 'warm', far: 'city', ground: 'city', road: 'stone', back: [['forbidden', .72]], mid: [['tiananmen', .25], ['hall', .7]], band: ['tourists'], near: 'lanternCN' },
      { name: '北京の 胡同', sky: 'warm', far: 'city', ground: 'city', road: 'stone', mid: [['drumTower', .5]], row: 'hutong', street: false, band: ['bikesCN', 'walkCity'], near: ['lanternCN', 'trees'] },
      { name: '上海', sky: 'dusk', far: 'tall', ground: 'water', road: 'asphalt', back: [['pudong', .6]], mid: [['pearl', .22]], band: ['huangpu'], near: ['lamps', 'rail'] },
      { name: '桂林', sky: 'day', far: 'karst', ground: 'water', road: 'dirt', mid: [['cormorant', .15, 1.5], ['buffalo', .35], ['pagodas', .56], ['terraces', .82]], band: ['rafts'], near: 'bambooS' },
    ],
    items: [{ km: 2, icon: '🥟', name: 'ショーロンポー' }, { km: 4, icon: '🥮', name: '月餅' }, { km: 6, icon: '🍜', name: '中華そば' }, { km: 8, icon: '🐼', name: 'パンダまん' }],
  },
  tKorea: {
    name: '韓国', from: 'ソウル', goalName: '済州島', km: 10, kmh: 30, reward: { ec: 220, ep: 110 },
    segs: [
      { name: 'ソウル・明洞', sky: 'clear', far: 'mountains', ground: 'city', road: 'asphalt', back: [['namsanB', .5]], row: 'seoul', band: ['seoulBus', 'walkCity'], near: ['lamps', 'flowers'] },
      { name: '景福宮', sky: 'day', far: 'mountains', ground: 'city', road: 'stone', back: [['bukhansan', .5]], mid: [['gate', .2], ['geunjeong', .55], ['gyeonghoeru', .88]], band: ['hanbok', ['guardKR', 0, .4]], near: ['pines', 'hanokWall'] },
      { name: '釜山・海雲台', sky: 'tropic', far: 'mountains', ground: 'water', road: 'asphalt', back: [['marineCity', .28]], mid: [['kbridge', .48], ['haeundae', .82]], band: ['yachts'], near: 'palms' },
      { name: '甘川文化村', sky: 'clear', far: 'hills', ground: 'city', road: 'stone', back: [['gamcheon', .5]], mid: [['gamHouses', .25], ['gamHouses', .75]], band: ['tourists'], near: ['flowers', 'planters'] },
      { name: '済州島', sky: 'day', far: 'volcano', ground: 'yellow', road: 'dirt', back: [['seongsan', .3]], mid: [['canola', .14], ['harubang', .4], ['coastJeju', .66], ['harubang', .92]], near: ['stonewall', 'mikan'] },
    ],
    items: [{ km: 2, icon: '🍢', name: 'トッポッキ' }, { km: 4, icon: '🍙', name: 'キンパ' }, { km: 6, icon: '🍲', name: 'チゲ' }, { km: 8, icon: '🍗', name: 'ヤンニョムチキン' }],
  },
  tAus: {
    name: 'オーストラリア', from: 'シドニー', goalName: 'カンガルーの 草原', km: 10, kmh: 30, reward: { ec: 220, ep: 110 },
    segs: [
      { name: 'オペラハウス', sky: 'clear', far: 'city', ground: 'water', road: 'asphalt', back: [['harbourFar', .08], ['sydneyCBD', .7]], mid: [['opera', .4]], band: ['ferrySyd', 'yachts'], near: ['lamps', 'trees'] },
      { name: 'ハーバーブリッジ', sky: 'clear', far: 'city', ground: 'water', road: 'asphalt', back: [['sydneyCBD', .2]], mid: [['harbour', .64]], row: ['rocks', 0, .36], band: [['walkCity', 0, .36], ['ferrySyd', .38, 1], ['yachts', .38, 1]], near: ['lamps', 'rail'] },
      { name: 'ウルル', sky: 'desert', far: 'flat', ground: 'red', road: 'dirt', back: [['olgas', .2]], mid: [['camel', .35, 1.5], ['uluru', .6], ['roo', .86, 5]], near: ['spinifex', 'rocks'] },
      { name: 'グレートバリアリーフ', sky: 'tropic', far: 'sea', ground: 'water', road: 'board', back: [['islands', .5]], mid: [['coralCay', .18], ['turtle', .4, 1.2], ['boat', .5, 3], ['whale', .7], ['lighthouse', .9]], band: ['yachts'], near: 'palms' },
      { name: 'カンガルーの 草原', sky: 'warm', far: 'hills', ground: 'savanna', road: 'dirt', mid: [['homestead', .14], ['roo', .34, 6], ['windmill', .55], ['emu', .7, 3], ['koala', .88]], near: ['gum', 'roosign', 'fenceW'] },
    ],
    items: [{ km: 2, icon: '🥧', name: 'ミートパイ' }, { km: 4, icon: '🥩', name: 'オージービーフ' }, { km: 6, icon: '🍰', name: 'パブロバ' }, { km: 8, icon: '🐨', name: 'コアラの ぬいぐるみ' }],
  },
};
for (const [id, co] of Object.entries(COURSES)) { co.id = id; co.rival = rivals[id]; co.rival.look.d = id; } // あいての 絵は designs.js（名前に あわせた 男女）

// コースを レースの中の きょり（m）に なおす
export function makeLeg(co) {
  const km = co.km, goal = km * 1000 / K, n = co.segs.length;
  const segs = co.segs.map((s, i) => ({ ...s, a: goal * i / n, b: goal * (i + 1) / n }));
  const items = co.items.filter(it => it.km < km).map(it => ({ ...it, pos: it.km * 1000 / K }));
  const f = Math.max(.22, Math.min(.5, 100 / (goal / n)));
  return { K, km, goal, segs, items, f, goalName: co.goalName, course: co, boost: co.boost || { sec: 30, mul: 3 } };
}
export const fmtKm = m => (m * K / 1000).toFixed(m * K < 10000 ? 2 : 1) + 'km';
export function segAt(leg, d) { for (const s of leg.segs) if (d < s.b) return s; return leg.segs[leg.segs.length - 1]; }

// ---------------------------------------------------------------- 遠景
function far(type, off, col, base, TW, light) {
  c.fillStyle = col;
  if (type === 'hills' || type === 'mountains') {
    const m = type === 'mountains';
    for (const [k, dy, cc] of [[0, 0, mix(col, light, .35)], [1, 14, col]]) {
      c.fillStyle = cc; c.beginPath(); c.moveTo(0, base + 20);
      for (let x = 0; x <= TW + 8; x += 8) {
        const u = x + off * (1 + k * .4) + k * 300;
        const h = m ? 70 + 55 * Math.abs(Math.sin(u * .0042)) + 22 * Math.abs(Math.sin(u * .013 + 2)) : 34 + 22 * Math.sin(u * .0055) + 12 * Math.sin(u * .017 + 1);
        c.lineTo(x, base + dy - h * (k ? .7 : 1));
      }
      c.lineTo(TW, base + 20); c.closePath(); c.fill();
    }
    if (m) { c.globalAlpha *= .7; c.fillStyle = light; for (let x = 0; x <= TW; x += 8) { const u = x + off; const h = 70 + 55 * Math.abs(Math.sin(u * .0042)) + 22 * Math.abs(Math.sin(u * .013 + 2)); if (h > 130) c.fillRect(x, base - h, 8, (h - 130) * .5 + 3); } c.globalAlpha /= .7; }
  } else if (type === 'city' || type === 'tall') {
    const tall = type === 'tall', w0 = 34;
    for (let i = Math.floor(off / w0) - 1; i < (off + TW) / w0 + 1; i++) {
      const x = i * w0 - off, h = (tall ? 60 : 26) + hsh(i) * (tall ? 150 : 60), w = w0 * (.7 + hsh(i * 3) * .5);
      c.fillStyle = mix(col, light, hsh(i * 7) * .3); c.fillRect(x, base - h, w, h + 20);
      if (tall && hsh(i * 11) > .75) c.fillRect(x + w / 2 - 1, base - h - 24, 2, 24);
      c.fillStyle = mix(col, light, .55); for (let yy = base - h + 6; yy < base - 4; yy += 9) for (let xx = x + 4; xx < x + w - 4; xx += 7) if (hsh(xx * .7 + yy) > .45) c.fillRect(xx, yy, 3, 4);
    }
  } else if (type === 'mesa') {
    for (let i = Math.floor(off / 160) - 1; i < (off + TW) / 160 + 1; i++) {
      const x = i * 160 - off, h = 40 + hsh(i) * 60, w = 90 + hsh(i * 2) * 80;
      Pg(mix(col, light, hsh(i * 5) * .3), [x, base + 10, x + 14, base - h, x + w - 14, base - h, x + w, base + 10]);
      c.fillStyle = mix(col, '#000000', .12); c.fillRect(x + 10, base - h * .55, w - 20, 4);
    }
  } else if (type === 'karst') {
    for (let i = Math.floor(off / 70) - 2; i < (off + TW) / 70 + 2; i++) {
      const x = i * 70 - off + hsh(i) * 30, h = 80 + hsh(i * 3) * 110, w = 34 + hsh(i * 5) * 26, cc = mix(col, light, .1 + hsh(i * 9) * .35);
      c.fillStyle = cc; c.beginPath(); c.moveTo(x - w, base + 10); c.bezierCurveTo(x - w, base - h * .6, x - w * .6, base - h, x, base - h); c.bezierCurveTo(x + w * .6, base - h, x + w, base - h * .6, x + w, base + 10); c.fill();
    }
  } else if (type === 'volcano') {
    const x = TW * .55 - (off % 2400) * .2;
    for (const xx of [x, x + 900]) { Pg(col, [xx - 420, base + 10, xx - 90, base - 120, xx + 90, base - 122, xx + 420, base + 10]); Pg(mix(col, light, .3), [xx - 90, base - 120, xx - 50, base - 130, xx + 50, base - 131, xx + 90, base - 122]); }
  } else if (type === 'sea') { // 海の 水平線
    const g = c.createLinearGradient(0, base - 26, 0, base + 20); g.addColorStop(0, mix('#4f9fd0', light, .45)); g.addColorStop(1, '#3f8fc0'); c.fillStyle = g; c.fillRect(0, base - 24, TW, 46);
    c.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 22; i++) { const xx = ((hsh(i) * (TW + 200) - off * 1.6) % (TW + 200) + TW + 200) % (TW + 200) - 100; c.fillRect(xx, base - 20 + hsh(i * 3) * 38, 10 + hsh(i * 5) * 12, 1.5); }
  } else if (type === 'flat') {
    for (let i = Math.floor(off / 60) - 1; i < (off + TW) / 60 + 1; i++) { const x = i * 60 - off + hsh(i) * 30; if (hsh(i * 3) < .5) E(mix(col, light, .2), x, base - 6, 14 + hsh(i) * 10, 8 + hsh(i * 2) * 6); }
  }
}
function ground(type, x0, x1, y0, y1, t, off) {
  const g = GROUND[type] || GROUND.grass, gr = c.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, g[0]); gr.addColorStop(1, g[1]); c.fillStyle = gr; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
  if (type === 'water') { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; for (let i = 0; i < 26; i++) { const yy = y0 + 4 + hsh(i) * (y1 - y0 - 8), xx = ((hsh(i * 3) * 1400 - off * (.4 + (yy - y0) / (y1 - y0) * .5) + Math.sin(t + i) * 8) % 1400 + 1400) % 1400 - 200; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + 14 + hsh(i * 5) * 22, yy); c.stroke(); } }
  else if (type === 'lavender' || type === 'yellow') { const col = type === 'lavender' ? 'rgba(200,180,255,.5)' : 'rgba(120,160,60,.45)'; for (let yy = y0 + 4; yy < y1; yy += 7) { c.fillStyle = col; c.fillRect(x0, yy, x1 - x0, 2); } }
  else if (type === 'grass' || type === 'plain' || type === 'savanna' || type === 'wall') { c.fillStyle = 'rgba(40,70,20,.12)'; for (let i = 0; i < 60; i++) { const xx = ((hsh(i) * 1600 - off * .7) % 1600 + 1600) % 1600 - 100, yy = y0 + hsh(i * 7) * (y1 - y0); c.fillRect(xx, yy, 6 + hsh(i * 3) * 10, 2); } }
  else if (type === 'city') { c.fillStyle = 'rgba(0,0,0,.06)'; for (let xx = ((-off * .8) % 40 + 40) % 40 - 40; xx < x1; xx += 40) c.fillRect(xx, y0, 2, y1 - y0); }
  c.restore();
}

// ---------------------------------------------------------------- 背景を 描く（race.js の render から）
// V: { TW, TH, PX, PXM, SL, LN, LF, HZ, dist, t, sxw, sxl }
const lerp3 = (A, B, k) => A.map((a, i) => mix(a, B[i], k));
function weights(leg, d) {
  const s = segAt(leg, d), i = leg.segs.indexOf(s), span = Math.min(40, (s.b - s.a) * .25);
  if (i < leg.segs.length - 1 && d > s.b - span) { const k = (d - (s.b - span)) / span * .5; return [[s, 1 - k], [leg.segs[i + 1], k]]; }
  if (i > 0 && d < s.a + span) { const k = .5 + (d - s.a) / span * .5; return [[leg.segs[i - 1], 1 - k], [s, k]]; }
  return [[s, 1]];
}
// 区間の はんい [種類, はじめ, おわり]
const span = e => typeof e === 'string' ? [e, 0, 1] : [e[0], e[1] ?? 0, e[2] ?? 1];
function lohi(leg, s, a0, a1) { const S = leg.segs, len = s.b - s.a; return [a0 <= 0 && s === S[0] ? -1e9 : s.a + a0 * len, a1 >= 1 && s === S[S.length - 1] ? 1e9 : s.a + a1 * len]; }
function inSpan(leg, s, a0, a1, p) { const [lo, hi] = lohi(leg, s, a0, a1); return p >= lo && p < hi; }
function rowAt(leg, p) { const s = segAt(leg, p); if (!s.row) return null; const [k, a0, a1] = span(s.row); return inSpan(leg, s, a0, a1, p) ? k : null; }
function streetAt(leg, p) {
  const s = segAt(leg, p); let st = s.street; if (st === false || (st === undefined && !s.row)) return false;
  st = st === undefined ? span(s.row).slice(1) : st === true ? [0, 1] : st; return inSpan(leg, s, st[0], st[1], p);
}
// その場所に この 車や 人が 出るか（区間の はしでは うすく）
function bandA(leg, k, p) {
  const S = leg.segs, s = segAt(leg, p), i = S.indexOf(s), len = s.b - s.a, F = 14, has = (q, f) => q && (q.band || []).some(e => { const [kk, a0, a1] = span(e); return kk === k && f(a0, a1); });
  let a = 0;
  for (const e of s.band || []) {
    const [kk, a0, a1] = span(e); if (kk !== k) continue;
    let lo = s.a + a0 * len, hi = s.a + a1 * len;
    if (a0 <= 0 && (i === 0 || has(S[i - 1], (b0, b1) => b1 >= 1))) lo = -1e9;
    if (a1 >= 1 && (i === S.length - 1 || has(S[i + 1], b0 => b0 <= 0))) hi = 1e9;
    a = Math.max(a, Math.min(1, (p - lo) / F, (hi - p) / F));
  }
  return a;
}
const isRowMid = (s, at, mv) => { if (!s.row || mv) return false; const [, a0, a1] = span(s.row); return at >= a0 && at <= a1; };
const RPF = .42, RW = 120, BPF = .13; // 街なみ・遠くの 名所の うごく 割合
export function drawTrip(ctx, leg, V) {
  setC(ctx); const { TW, HZ, LN, dist, t, PXM } = V, top = LN[0];
  const W = weights(leg, dist);
  // 空（となりの 区間と まぜる）
  let S = SKIES[W[0][0].sky] || SKIES.day; let cols = S.s, haze = S.haze, sun = S.sun;
  if (W.length > 1) { const S2 = SKIES[W[1][0].sky] || SKIES.day, k = W[1][1]; cols = lerp3(cols, S2.s, k); haze = mix(haze, S2.haze, k); sun = [sun[0] + (S2.sun[0] - sun[0]) * k, sun[1] + (S2.sun[1] - sun[1]) * k]; }
  const g = c.createLinearGradient(0, 0, 0, HZ + 10); g.addColorStop(0, cols[0]); g.addColorStop(.55, cols[1]); g.addColorStop(1, cols[2]); c.fillStyle = g; c.fillRect(0, 0, TW, top);
  const sx = TW * sun[0], sy = HZ * sun[1], sg = c.createRadialGradient(sx, sy, 2, sx, sy, 160); sg.addColorStop(0, 'rgba(255,253,240,.95)'); sg.addColorStop(.1, 'rgba(255,245,215,.55)'); sg.addColorStop(1, 'rgba(255,245,215,0)'); c.fillStyle = sg; c.fillRect(0, 0, TW, top);
  for (let i = 0; i < 6; i++) { const cx = ((i * 230 - dist * PXM * .03 - t * (3 + i)) % (TW + 400) + TW + 400) % (TW + 400) - 200, cy = HZ * (.12 + .11 * (i % 4)), r = 50 + (i * 23) % 40; c.globalAlpha = .55; E('#ffffff', cx, cy, r * 1.8, r * .38); E('#ffffff', cx + r * .5, cy - r * .16, r, r * .32); c.globalAlpha = 1; }
  // 遠景
  const fb = HZ + 6;
  for (const [s, w] of W) { c.globalAlpha = w; far(s.far, dist * PXM * .06, mix(FARC[s.far] || FARC.hills, haze, .35), fb, TW, haze); }
  c.globalAlpha = 1;
  // 地面の 帯
  for (const [s, w] of W) { c.globalAlpha = w; ground(s.ground, 0, TW, HZ, top, t, dist * PXM); }
  c.globalAlpha = 1;
  const cx0 = TW * .55;
  // 遠くの 大きな 名所（城山の お城・摩天楼・山など）
  for (const s of leg.segs) for (const [k, at] of s.back || []) {
    const x = cx0 + (s.a + at * (s.b - s.a) - dist) * PXM * BPF; if (x < -760 || x > TW + 760) continue;
    put(x, HZ + 14, 1, () => (BACK[k] || MID[k])(t));
  }
  // 名所（中景）：区間の その場所で 画面の まん中あたりに くる
  const mb = HZ + 44;
  for (const s of leg.segs) for (const [k, at, mv] of s.mid || []) {
    if (isRowMid(s, at, mv)) continue;
    const len = s.b - s.a; let pos = s.a + at * len;
    if (mv) pos = s.a + ((((at * len + mv * t) % len) + len) % len);
    const x = cx0 + (pos - dist) * PXM * leg.f * 1.2;
    if (x < -560 || x > TW + 560) continue;
    const big = /castle|ropeway|canyon|goldengate|greatwall|eye|uluru|namsan|towerbridge|harbour|kbridge|palace|colosseum/.test(k);
    put(x, mb, big ? 1.12 : 1.2, () => { if (mv && mv < 0) c.scale(-1, 1); MID[k] && MID[k](t); });
  }
  // 中景の くり返し（むかしの 低い建物。今は 使っていない）
  const fs = 36, ff = Math.min(.7, leg.f * 1.6);
  for (let i = Math.floor((dist * ff * PXM - TW) / (fs * PXM * ff)) - 1; i < (dist * ff * PXM + TW * 2) / (fs * PXM * ff) + 1; i++) {
    const pos = i * fs, s = segAt(leg, pos); if (!s.fill || (pos < s.a && s !== leg.segs[0]) || (pos >= s.b && s !== leg.segs[leg.segs.length - 1])) continue;
    const x = cx0 + (pos - dist) * ff * PXM; if (x < -120 || x > TW + 120) continue;
    put(x, mb + 6, 1.1, () => FILL[s.fill](i));
  }
  drawRows(leg, V, cx0);
  drawBands(leg, V, cx0);
  // 道ばた（近景）：種類が いくつか あれば 少しずつ ずらして ならべる
  const nb = top + 1;
  for (const s of leg.segs) {
    const a0 = s === leg.segs[0] ? s.a - EXT : s.a, b0 = s === leg.segs[leg.segs.length - 1] ? s.b + EXT : s.b;
    const x0 = V.sxl(a0, top), x1 = V.sxl(b0, top); if (x1 < -60 || x0 > TW + 60) continue;
    (Array.isArray(s.near) ? s.near : [s.near]).forEach((ty, j) => {
      const nk = NEAR[ty] || NEAR.none, step = nk[0], o = a0 + j * 3.3;
      for (let d = o + Math.max(0, Math.ceil((dist - 40 - o) / step)) * step; d < Math.min(b0, dist + 80); d += step) { const x = V.sxl(d, top); if (x < -80 || x > TW + 80) continue; put(x, nb, 1.15, () => nk[1](Math.round(d / step) + j * 31, t)); }
    });
  }
  drawRoofs(leg, V);
  drawRoad(leg, V);
}
// 街なみ：車道と 歩道、たてものを ならべる。名所の ところは あける
function drawRows(leg, V, cx0) {
  const { TW, HZ, PXM, dist, t } = V, m = PXM * RPF, sp = RW / m, yb = HZ + 36;
  const i0 = Math.floor((dist + (-RW - 80 - cx0) / m) / sp), i1 = Math.ceil((dist + (TW + 80 - cx0) / m) / sp);
  for (let i = i0; i <= i1; i++) {
    const p = i * sp, x = cx0 + (p - dist) * m; if (!streetAt(leg, p + sp / 2)) continue;
    R('#7a7e84', x, yb, RW + 1, 16); R('#c9c4ba', x, yb + 16, RW + 1, 6); R('#a9a49a', x, yb + 16, RW + 1, 1.5);
    R('rgba(255,255,255,.75)', x + 10, yb + 7, 30, 1.6); R('rgba(255,255,255,.75)', x + 70, yb + 7, 30, 1.6);
  }
  const rm = [];
  for (const s of leg.segs) for (const [k, at, mv] of s.mid || []) if (isRowMid(s, at, mv)) rm.push([k, s.a + at * (s.b - s.a)]);
  for (let i = i0; i <= i1; i++) {
    const p = i * sp, pc = p + sp / 2, k = rowAt(leg, pc); if (!k || !ROW[k]) continue;
    if (rm.some(([mk, mp]) => Math.abs(pc - mp) < (MW[mk] || 140) / m + sp * .5)) continue;
    put(cx0 + (p - dist) * m, yb, 1, () => ROW[k](i, t));
  }
  for (const [k, mp] of rm) { const x = cx0 + (mp - dist) * m; if (x < -600 || x > TW + 600) continue; put(x, yb, 1, () => MID[k] && MID[k](t)); }
}
// 行きかう 車・人・船（おくの 列から）
function drawBands(leg, V, cx0) {
  const { TW, PXM, dist, t } = V, ks = new Set();
  for (const s of leg.segs) for (const e of s.band || []) ks.add(span(e)[0]);
  const list = [...ks].filter(k => BAND[k]).sort((a, b) => BAND[a].y - BAND[b].y);
  for (const k of list) {
    const B = BAND[k], m = PXM * B.pf;
    for (const dir of B.one ? [1] : [-1, 1]) {
      const off = B.v * dir * t + (dir < 0 ? B.sp * .5 : 0), p0 = dist + (-220 - cx0) / m, p1 = dist + (TW + 220 - cx0) / m;
      for (let i = Math.floor((p0 - off) / B.sp); i <= Math.ceil((p1 - off) / B.sp); i++) {
        const id = i * 2 + (dir < 0 ? 1 : 0); if (hsh(id * 3.7 + k.length * 1.3) > B.dens) continue;
        const p = i * B.sp + off, a = bandA(leg, k, p); if (a <= 0) continue;
        c.globalAlpha = a; put(cx0 + (p - dist) * m, B.y - (dir < 0 ? 3 : 0), B.s, () => { if (dir < 0) c.scale(-1, 1); if (B.f) B.f(id, t); else person(id, t, B.walk || 'casual'); });
      }
    }
  }
  c.globalAlpha = 1;
}
// アーケードの 屋根（大街道・ハイカラ通り）
function drawRoofs(leg, V) {
  const { TW, LN, dist, sxw, SL } = V, top = LN[0];
  for (const s of leg.segs) {
    if (!s.roof) continue; const [lo, hi] = lohi(leg, s, s.roof[0], s.roof[1]), xa = sxw(lo) + SL, xb = sxw(hi) + SL; if (xb < 0 || xa > TW) continue;
    c.save(); c.beginPath(); c.rect(Math.max(0, xa), 0, Math.min(TW, xb) - Math.max(0, xa), top); c.clip();
    c.fillStyle = 'rgba(226,240,250,.5)'; c.fillRect(0, 50, TW, 66); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, 56, TW, 8);
    for (let d = Math.floor((dist - 40) / 4) * 4; d < dist + 80; d += 4) { const x = sxw(d) + SL; L('rgba(120,130,145,.85)', 3, [x, 50, x + 12, 116]); L('rgba(150,160,175,.6)', 1.2, [x + 6, 50, x + 6, 116]); }
    L('rgba(110,120,135,.95)', 5, [0, 117, TW, 117]); L('rgba(110,120,135,.8)', 3, [0, 50, TW, 50]);
    for (let d = Math.floor((dist - 40) / 16) * 16 + 8; d < dist + 80; d += 16) {
      const x = sxw(d) + SL + 6, j = Math.round(d / 16), col = ['#c0392b', '#2c3e6b', '#2f6a4a', '#d9a441'][((j % 4) + 4) % 4];
      L('#666', 1, [x - 14, 117, x - 14, 124]); L('#666', 1, [x + 14, 117, x + 14, 124]); RR(col, x - 20, 124, 40, 52, 3); c.save(); c.font = '900 10px "M PLUS Rounded 1c",sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const txt = [...(j % 2 ? s.roofTxt || '' : ['ようこそ', 'セール', 'まつり', 'いらっしゃい'][((j >> 1) % 4 + 4) % 4])], st = Math.min(10, 46 / txt.length); c.font = `900 ${Math.round(st)}px "M PLUS Rounded 1c",sans-serif`; txt.forEach((ch, q) => c.fillText(ch, x, 150 + (q - (txt.length - 1) / 2) * st)); c.restore();
    }
    c.restore();
  }
}
function drawRoad(leg, V) {
  const { TW, TH, LN, SL, dist, sxw } = V, top = LN[0];
  const n = leg.segs.length;
  leg.segs.forEach((s, i) => {
    const xa = sxw(i === 0 ? s.a - EXT : s.a), xb = sxw(i === n - 1 ? s.b + EXT : s.b); if (xb + SL < 0 || xa > TW) return;
    c.save(); c.beginPath(); c.moveTo(Math.max(-SL, xa) + SL, top); c.lineTo(Math.min(TW + SL, xb) + SL, top); c.lineTo(Math.min(TW + SL, xb), TH); c.lineTo(Math.max(-SL, xa), TH); c.closePath(); c.clip();
    const r = s.road, base = { asphalt: ['#6a6e75', '#4a4e55'], tram: ['#6a6e75', '#4a4e55'], bridge: ['#5f636a', '#45484e'], stone: ['#b8ad9a', '#8f8574'], tile: ['#d8cfc0', '#b9ae9c'], dirt: ['#c49a6a', '#9a7448'], wall: ['#a89a82', '#857760'], board: ['#b08a5a', '#8a6a40'] }[r] || ['#6a6e75', '#4a4e55'];
    const g = c.createLinearGradient(0, top, 0, TH); g.addColorStop(0, base[0]); g.addColorStop(1, base[1]); c.fillStyle = g; c.fillRect(0, top, TW + SL, TH - top);
    const step = r === 'stone' || r === 'wall' ? 2 : r === 'tile' ? 3 : r === 'board' ? 1.2 : 5;
    for (let d = Math.floor((dist - 30) / step) * step; d < dist + 70; d += step) {
      const x = sxw(d);
      if (r === 'stone' || r === 'wall' || r === 'tile') { L('rgba(0,0,0,.12)', 1.5, [x + SL, top, x, TH]); }
      else if (r === 'board') L('rgba(60,40,20,.35)', 2, [x + SL, top, x, TH]);
      else if (r === 'dirt') { if (hsh(d) > .5) c.fillStyle = 'rgba(80,50,20,.18)', c.fillRect(x + hsh(d * 3) * 40, top + hsh(d * 7) * (TH - top), 5, 3); }
    }
    if (r === 'stone' || r === 'wall' || r === 'tile') for (let y = top + 14; y < TH; y += r === 'tile' ? 26 : 16) L('rgba(0,0,0,.1)', 1.2, [0, y, TW + SL, y]);
    if (r === 'asphalt' || r === 'tram' || r === 'bridge') {
      for (const y of [LN[1] + 2, LN[3] + 2]) for (let d = Math.floor((dist - 30) / 6) * 6; d < dist + 70; d += 6) { const x = sxw(d) + SL * (TH - y) / (TH - top); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x, y - 2, 3 * V.PXM, 3); }
      L('rgba(255,255,255,.85)', 3, [0, top + 3, TW + SL, top + 3]); L('rgba(255,255,255,.85)', 3, [0, TH - 4, TW + SL, TH - 4]);
    }
    if (r === 'tram') for (const y of [LN[2] - 10, LN[2] + 10]) L('#9aa0a6', 3, [0, y, TW + SL, y]);
    if (r === 'bridge') { R('#c0392b', 0, top - 4, TW + SL, 5); }
    if (r === 'wall') { for (let d = Math.floor((dist - 40) / 3) * 3; d < dist + 70; d += 3) { const x = V.sxl(d, top); R('#a89a82', x - 10, top - 18, 20, 18); R('rgba(0,0,0,.15)', x - 10, top - 18, 20, 3); } }
    c.restore();
  });
  // 1km ごとの 看板
  const kmStep = 1000 / K;
  for (let d = Math.ceil((dist - 40) / kmStep) * kmStep; d < dist + 80; d += kmStep) {
    if (d <= 0 || d >= leg.goal - 1) continue; const x = V.sxl(d, top);
    L('#8a9098', 3, [x, top, x, top - 44]); RR('#1f5fbf', x - 24, top - 64, 48, 22, 4); T(Math.round(d * K / 1000) + 'km', x, top - 53, 13, '#fff');
  }
  // スタートと ゴールの 線
  for (const dd of [0, leg.goal]) {
    const x = sxw(dd); if (x < -60 || x > TW + 60) continue;
    for (let c2 = 0; c2 < 2; c2++) for (let r2 = 0; r2 < 12; r2++) {
      const y0 = top + (TH - top) * r2 / 12, y1 = top + (TH - top) * (r2 + 1) / 12, o0 = SL * (1 - r2 / 12), o1 = SL * (1 - (r2 + 1) / 12);
      Pg((r2 + c2) % 2 ? '#111827' : '#f8fafc', [x + o0 + c2 * 8, y0, x + o0 + c2 * 8 + 8, y0, x + o1 + c2 * 8 + 8, y1, x + o1 + c2 * 8, y1]);
    }
  }
}
// ご当地アイテム（各レーンに ひとつずつ。とった人だけ 消える）
export function drawItems(ctx, leg, V, got, kidGot) {
  setC(ctx); const { LF, t, TW } = V;
  leg.items.forEach((it, i) => {
    for (const [lane, has] of [[1, kidGot[i]], [3, got[i]]]) {
      if (has) continue; const y = LF[lane], x = V.sxl(it.pos, y); if (x < -60 || x > TW + 60) continue;
      const s = lane === 3 ? 1 : .8, by = y - (lane === 3 ? 120 : 98) + Math.sin(t * 4 + i) * 5;
      c.save(); const gl = c.createRadialGradient(x, by, 4, x, by, 40 * s); gl.addColorStop(0, 'rgba(255,240,150,.9)'); gl.addColorStop(1, 'rgba(255,240,150,0)'); c.fillStyle = gl; c.fillRect(x - 44 * s, by - 44 * s, 88 * s, 88 * s);
      E('rgba(255,255,255,.92)', x, by, 25 * s, 25 * s); c.strokeStyle = '#f2b705'; c.lineWidth = 3; c.beginPath(); c.arc(x, by, 25 * s, 0, TAU); c.stroke();
      c.font = `${Math.round(28 * s)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.icon, x, by + 1);
      E('rgba(0,0,0,.18)', x, y - 4, 18 * s, 4 * s); c.restore();
      if (lane === 3) { c.save(); c.font = '900 12px "M PLUS Rounded 1c",sans-serif'; const w = c.measureText(it.name).width + 16; RR('rgba(27,40,71,.85)', x - w / 2, by - 50, w, 20, 10); T(it.name, x, by - 40, 12); c.restore(); }
    }
  });
}
// 左上の「いまの場所」と 3倍速の のこり時間
export function drawTripHud(ctx, leg, V, boostT, icon) {
  setC(ctx); const s = segAt(leg, V.dist);
  c.save(); c.font = '900 15px "M PLUS Rounded 1c",sans-serif'; const txt = '📍 ' + s.name, w = c.measureText(txt).width + 26;
  RR('rgba(255,255,255,.9)', 12, 12, w, 30, 15); c.fillStyle = '#1b2847'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, 25, 28);
  const km = (V.dist * K / 1000).toFixed(2), tx = `${km} / ${leg.km}km`; c.font = '900 13px "M PLUS Rounded 1c",sans-serif'; const w2 = c.measureText(tx).width + 22;
  RR('rgba(27,40,71,.82)', 18 + w, 15, w2, 24, 12); c.fillStyle = '#fff'; c.fillText(tx, 29 + w, 28);
  if (boostT > 0) {
    const B = leg.boost || { sec: 30, mul: 3 }, bw = 210, p = Math.min(1, boostT / B.sec); RR('rgba(255,247,214,.95)', 12, 48, bw, 34, 17); RR('#f2b705', 16, 74, (bw - 8) * p, 5, 3);
    c.fillStyle = '#7a4a00'; c.font = '900 15px "M PLUS Rounded 1c",sans-serif'; c.fillText(`${icon || '⚡'} ${B.mul}倍速！ あと ${Math.ceil(boostT)}秒`, 26, 63);
  }
  c.restore();
}

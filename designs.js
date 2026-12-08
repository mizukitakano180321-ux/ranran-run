// キャラクターの デザイン（もらった イラストを そのまま 写す。3Dの キャンパスと かけっこの 絵の 両方で 使う）
// hair.s: curly（くせ毛） short（さっぱり） spiky（つんつん） long（ロング） pony（ポニーテール） bob（ボブ） low（うしろで まとめる） slick（オールバック＋ヘアバンド） bun（おだんご） braid（編みこみ）
// top.t: tee raglan tank jacket track hoodie cardigan flannel sweater suit ／ sl: short long rolled none
// bot.t: shorts（ゆったり） run（ランパン） tights（スパッツ） pants skirt wide ／ len: 0〜1 太もも、1〜2 すね（2 = 足首まで）
// 左右：L = 本人の 左（イラストでは 向かって右）
export const DESIGNS = {
  // 主人公：オレンジの パーカー、黒の タイツに グレーの 短パン
  hero: { sex: 'm', b: { h: 1.0, mus: 1.08 }, skin: '#efc39f', img: 'hero', hair: { s: 'curly', c: '#3d2a1e' }, face: { iris: '#4a2f1c', iris2: '#8a5b36', brow: 'angry', mouth: 'grin' },
    top: { t: 'jacket', c: '#ef6c22', c2: '#1d2443', inner: '#f2f2ee', sl: 'rolled', hood: '#ef6c22', lining: '#1d2443', zip: '#b9bec6' },
    bot: { t: 'shorts', c: '#3b3e46', len: .5, loose: 1 }, tights: { c: '#17181d', len: 2 },
    shoe: { c: '#232a47', a: '#ef6c22', s: '#f4f4f2' }, acc: [{ t: 'wrist', side: 'L', c: '#1d2443' }] },
  // ハルト（中2・陸上部）：白と青の ラグランシャツ、紺の 短パン
  haruto: { sex: 'm', b: { h: 1.0, mus: .92 }, kid: 1, skin: '#f6d3b6', img: 'haruto', hair: { s: 'short', c: '#17171c' }, face: { iris: '#2b1d16', iris2: '#5e4230', brow: 'soft', mouth: 'smile' },
    top: { t: 'raglan', c: '#f5f6f8', c2: '#2f60c6', side: '#2f60c6', stripe: '#ffffff', sl: 'short' },
    bot: { t: 'shorts', c: '#1f2f6e', len: .5, loose: 1, stripe: '#e9edf5' }, socks: { c: '#ffffff', h: .32 },
    shoe: { c: '#f6f6f6', a: '#2f60c6', s: '#2f60c6' } },

  // ---- Lv1〜2：ふだん着
  c0: { sex: 'm', b: { h: 1.04, mus: .95 }, skin: '#efc39f', img: 'c0', hair: { s: 'curly', c: '#3d2a1e' }, face: { iris: '#4a2f1c', iris2: '#8a5b36', brow: 'soft', mouth: 'smile' },
    top: { t: 'hoodie', c: '#cbb8a4', sl: 'long', hood: '#cbb8a4', lining: '#b9a590', cord: '#efe8de' },
    bot: { t: 'pants', c: '#252b38', len: 2, cuff: '#3a4458' }, shoe: { c: '#f2f2f0', a: '#dcdcdc', s: '#e6e6e6', t: 'canvas' } },
  c1: { sex: 'f', b: { h: .93 }, skin: '#f8dcc6', img: 'c1', hair: { s: 'long', c: '#1a1a22' }, face: { iris: '#2b2b30', iris2: '#5b5c66', brow: 'soft', mouth: 'smile' },
    top: { t: 'cardigan', c: '#bfdcc5', inner: '#f6f6f4', sl: 'long', btn: '#d9b04a' },
    bot: { t: 'skirt', c: '#5279aa', len: 1.45 }, shoe: { c: '#f4f4f2', a: '#e2e2e2', s: '#e8e8e8', t: 'canvas' }, acc: [{ t: 'clip', c: '#d9dde4' }] },
  c2: { sex: 'm', b: { h: 1.06, mus: .92 }, skin: '#f6d3b6', img: 'c2', hair: { s: 'short', c: '#17171c' }, face: { iris: '#2b1d16', iris2: '#5e4230', brow: 'soft', mouth: 'smile' },
    top: { t: 'flannel', c: '#283158', c2: '#a8344a', c3: '#d9dbe6', inner: '#f6f6f4', sl: 'rolled' },
    bot: { t: 'pants', c: '#c9ad86', len: 2 }, shoe: { c: '#2b3043', a: '#2b3043', s: '#f0f0ee', t: 'canvas' } },
  c3: { sex: 'f', b: { h: .97 }, skin: '#f8dcc6', img: 'c3', hair: { s: 'low', c: '#6b4a33' }, face: { iris: '#5a3a24', iris2: '#9a6a44', brow: 'soft', mouth: 'smile', blush: 1 },
    top: { t: 'sweater', c: '#efe9dc', sl: 'long' },
    bot: { t: 'wide', c: '#232836', len: 2 }, shoe: { c: '#4a4d55', a: '#f2f2f0', s: '#f2f2f0', t: 'high' } },

  // ---- Lv3〜4：スポーツウェア
  s0: { sex: 'm', b: { h: 1.0, mus: 1.14, sh: 1.03 }, skin: '#efc39f', img: 's0', hair: { s: 'curly', c: '#1d1b1d' }, face: { iris: '#3b2416', iris2: '#7a5232', brow: 'angry', mouth: 'grin' },
    top: { t: 'raglan', c: '#f5f6f6', c2: '#8fd8bf', side: '#8fd8bf', sl: 'short' },
    bot: { t: 'shorts', c: '#1c1d21', len: .55, loose: 1 }, socks: { c: '#ffffff', h: .3 },
    shoe: { c: '#f3f3f3', a: '#ef7a35', s: '#3fb2a5' } },
  s1: { sex: 'f', b: { h: .95 }, skin: '#f8dcc6', img: 's1', hair: { s: 'pony', c: '#18181e', tie: '#e8c23a' }, face: { iris: '#2b2b30', iris2: '#5b5c66', brow: 'soft', mouth: 'open' },
    top: { t: 'track', c: '#f2786d', inner: '#f6f6f4', stripe: '#ffffff', sl: 'long', zip: '#ffffff' },
    bot: { t: 'run', c: '#22212a', len: .28, loose: 1 }, socks: { c: '#2a2a30', h: .12 },
    shoe: { c: '#f28a7e', a: '#ffffff', s: '#f6f1ea' } },
  s2: { sex: 'm', b: { h: .97, mus: 1.2, sh: 1.06 }, skin: '#efc39f', img: 's2', hair: { s: 'spiky', c: '#17171c' }, face: { iris: '#3b2416', iris2: '#7a5232', brow: 'angry', mouth: 'soft' },
    top: { t: 'tee', c: '#1f2753', pipe: '#c8303a', side: '#c8303a', trim: '#c8303a', sl: 'short' },
    bot: { t: 'shorts', c: '#232a55', len: .5, loose: 1, stripe: '#c8303a' },
    shoe: { c: '#232a47', a: '#ef6c22', s: '#f4f4f2' }, acc: [{ t: 'wrist', side: 'L', c: '#c8303a' }] },
  s3: { sex: 'f', b: { h: .93 }, skin: '#f8dcc6', img: 's3', hair: { s: 'bob', c: '#1d1a1c' }, face: { iris: '#3a2a22', iris2: '#6e5240', brow: 'soft', mouth: 'smile' },
    top: { t: 'tee', c: '#8dc5ee', sl: 'short' },
    bot: { t: 'run', c: '#1c1d22', len: .26, loose: 1, trim: '#8dc5ee' }, tights: { c: '#1f2747', len: 2 },
    shoe: { c: '#3d4f78', a: '#8dc5ee', s: '#e8edf3' } },

  // ---- Lv5〜6：陸上部
  r0: { sex: 'm', b: { h: 1.0, mus: 1.2, sh: 1.04 }, skin: '#efc39f', img: 'r0', hair: { s: 'curly', c: '#3d2a1e' }, face: { iris: '#4a2f1c', iris2: '#8a5b36', brow: 'angry', mouth: 'soft' },
    top: { t: 'tank', c: '#246b3b', side: '#f4f6f4' },
    bot: { t: 'run', c: '#246b3b', len: .3, loose: 1 }, socks: { c: '#ffffff', h: .07 },
    shoe: { c: '#eef0ee', a: '#246b3b', s: '#d8dcd8' } },
  r1: { sex: 'f', b: { h: .95, mus: 1.03 }, skin: '#f8dcc6', img: 'r1', hair: { s: 'pony', c: '#18181e', tie: '#e8c23a' }, face: { iris: '#2b2b30', iris2: '#5b5c66', brow: 'soft', mouth: 'grin' },
    top: { t: 'tank', c: '#1c2240', trim: '#e9c330', side: '#e9c330', sideW: .025 },
    bot: { t: 'tights', c: '#1a1b22', len: .2 }, socks: { c: '#f2f2f2', h: .07 },
    shoe: { c: '#22242c', a: '#e9c330', s: '#3a3c44' } },
  r2: { sex: 'm', b: { h: 1.08, mus: 1.02 }, skin: '#f6d3b6', img: 'r2', hair: { s: 'short', c: '#17171c' }, face: { iris: '#2b1d16', iris2: '#5e4230', brow: 'soft', mouth: 'grin' },
    top: { t: 'tank', c: '#d93a35', side: '#f6f6f6', sideLow: 1 },
    bot: { t: 'tights', c: '#16171c', len: .72 },
    shoe: { c: '#2a2b32', a: '#d93a35', s: '#f2f2f2' }, acc: [{ t: 'watch', side: 'L', c: '#1b1c20' }] },
  r3: { sex: 'f', b: { h: .98, mus: 1.02 }, skin: '#f8dcc6', img: 'r3', hair: { s: 'slick', c: '#1c2236' }, face: { iris: '#3a4a6a', iris2: '#6c86ae', brow: 'soft', mouth: 'smile' },
    top: { t: 'tank', c: '#2f4ec0', side: '#f4f6fa', trim: '#f4f6fa' },
    bot: { t: 'tights', c: '#2f4ec0', len: .14, side: '#f4f6fa' }, socks: { c: '#ffffff', h: .07 },
    shoe: { c: '#2f4ec0', a: '#ffffff', s: '#f2f2f6' }, acc: [{ t: 'headband', c: '#f6f6f6', tails: 1 }] },

  // ---- Lv7：県代表 ／ Lv8：日本代表
  p0: { sex: 'm', b: { h: 1.05, mus: 1.26, sh: 1.07 }, skin: '#efc39f', img: 'p0', hair: { s: 'curly', c: '#4a3020' }, face: { iris: '#4a2f1c', iris2: '#8a5b36', brow: 'soft', mouth: 'soft' },
    top: { t: 'tank', c: '#2b45b6', side: '#1b2552', trim: '#d9b347', text: { s: '神奈川', c: '#e8c55a' } },
    bot: { t: 'tights', c: '#1b2552', len: .78 },
    shoe: { c: '#2b3f9a', a: '#e8913a', s: '#f2f2f2' } },
  p1: { sex: 'f', b: { h: .97, mus: 1.06 }, skin: '#f8dcc6', img: 'p1', hair: { s: 'pony', c: '#1f3530', side: 1 }, face: { iris: '#2f4a46', iris2: '#5f8a82', brow: 'soft', mouth: 'grin' },
    top: { t: 'tank', c: '#1f8b4c', side: '#d6eee2', dots: '#9fd4b8', text: { s: '京都', c: '#ffffff' } },
    bot: { t: 'tights', c: '#23262c', len: .3, side: '#1f8b4c' },
    shoe: { c: '#1f8b4c', a: '#ffffff', s: '#f2f2f2' } },
  j0: { sex: 'm', b: { h: 1.09, mus: 1.12 }, skin: '#f6d3b6', img: 'j0', hair: { s: 'short', c: '#17171c' }, face: { iris: '#2b1d16', iris2: '#5e4230', brow: 'soft', mouth: 'grin' },
    top: { t: 'tank', c: '#d42a36', c2: '#7a1820', chev: '#ffffff', text: { s: 'JAPAN', c: '#ffffff', it: 1 }, flag: 1, trim: '#1b1b1f' },
    bot: { t: 'tights', c: '#16171c', len: .72 },
    shoe: { c: '#c8283a', a: '#ffffff', s: '#f4f4f4' } },
  j1: { sex: 'f', b: { h: 1.0, mus: 1.06 }, skin: '#f8dcc6', img: 'j1', hair: { s: 'pony', c: '#7a2a24', tie: '#d42a36' }, face: { iris: '#6a2a26', iris2: '#b05a48', brow: 'soft', mouth: 'smile' },
    top: { t: 'tank', c: '#ea5560', c2: '#b8303c', chev: '#ffffff', text: { s: 'JAPAN', c: '#ffffff', it: 1 }, flag: 1, trim: '#b8303c' },
    bot: { t: 'tights', c: '#1d1d22', len: .24 },
    shoe: { c: '#c8283a', a: '#ffffff', s: '#f4f4f4' }, acc: [{ t: 'headband', c: '#d42a36' }] },

  // ---- Lv9：世界代表（金の 輪）
  w0: { sex: 'm', b: { h: 1.07, mus: 1.4, sh: 1.09 }, skin: '#efc39f', img: 'w0', hair: { s: 'spiky', c: '#2b1d16' }, face: { iris: '#4a2f1c', iris2: '#8a5b36', brow: 'angry', mouth: 'soft' },
    top: { t: 'tank', c: '#f6f6f4', trim: '#d9a92f', side: '#d9a92f', sideW: .02 },
    bot: { t: 'tights', c: '#17181c', len: 1.5, gold: '#d9a92f' },
    shoe: { c: '#d6a93a', a: '#2a2420', s: '#f4f0e4' } },
  w1: { sex: 'f', b: { h: .97, mus: 1.08 }, skin: '#f8dcc6', img: 'w1', hair: { s: 'bun', c: '#17171e' }, face: { iris: '#2b2b30', iris2: '#5b5c66', brow: 'soft', mouth: 'smile' },
    top: { t: 'tank', c: '#1c2550', trim: '#d9a92f', side: '#d9a92f', sideW: .018 },
    bot: { t: 'tights', c: '#1c2550', len: .26, trim: '#d9a92f' },
    shoe: { c: '#2a2f46', a: '#d9a92f', s: '#f2f2f2' } },
  w2: { sex: 'm', b: { h: 1.03, mus: 1.32, sh: 1.06 }, skin: '#efc39f', img: 'w2', hair: { s: 'curly', c: '#3d2a1e' }, face: { iris: '#4a2f1c', iris2: '#8a5b36', brow: 'angry', mouth: 'grin' },
    top: { t: 'tank', c: '#1a1a1c', trim: '#d9a92f', side: '#d9a92f', sideW: .018 },
    bot: { t: 'run', c: '#2d2a1c', len: .32, loose: 1, trim: '#d9a92f' },
    shoe: { c: '#d6a93a', a: '#2a2420', s: '#2a2420', t: 'spike' } },
  w3: { sex: 'f', b: { h: 1.0, mus: 1.14 }, skin: '#b5774f', img: 'w3', hair: { s: 'braid', c: '#3a281c' }, face: { iris: '#3a2416', iris2: '#7a5232', brow: 'soft', mouth: 'grin' },
    top: { t: 'tank', c: '#f6f4f2', side: '#a3203a', trim: '#d9a92f' },
    bot: { t: 'run', c: '#a3203a', len: .26, loose: 1, side: '#f6f4f2', trim: '#d9a92f' },
    shoe: { c: '#a3203a', a: '#d9a92f', s: '#f2ece4' }, acc: [{ t: 'visor', c: '#f6f6f6' }] },

  // ---- Lv10：宇宙代表（青く 光る 輪）
  u0: { sex: 'm', b: { h: 1.08, mus: 1.3, sh: 1.07 }, skin: '#efc39f', img: 'u0', hair: { s: 'curly', c: '#17171c' }, face: { iris: '#3b2416', iris2: '#7a5232', brow: 'angry', mouth: 'soft' },
    top: { t: 'suit', v: 'armor', c: '#1b2550', c2: '#e3e8f0', sl: 'long' }, bot: { t: 'suit' }, glow: '#3fe6f0',
    shoe: { c: '#e8ecf2', a: '#1b2550', s: '#f4f6fa' }, acc: [{ t: 'goggles' }, { t: 'gloves', c: '#1b2550' }, { t: 'kneepad', c: '#1b2550' }] },
  u1: { sex: 'f', b: { h: .98, mus: 1.04 }, skin: '#f8dcc6', img: 'u1', hair: { s: 'pony', c: '#3a2a22', tie: '#3fa8e6' }, face: { iris: '#3a2a22', iris2: '#6e5240', brow: 'soft', mouth: 'soft' },
    top: { t: 'suit', v: 'silver', c: '#d9dee8', c2: '#3a4ab0', sl: 'none' }, bot: { t: 'suit' }, glow: '#3fe6f0',
    shoe: { c: '#e4e8f0', a: '#3fa8e6', s: '#f4f6fa' }, acc: [{ t: 'armsleeve', c: '#3a4ab0' }, { t: 'kneepad', c: '#3a4ab0' }] },
  u2: { sex: 'm', b: { h: 1.11, mus: 1.12 }, skin: '#f6d3b6', img: 'u2', hair: { s: 'spiky', c: '#17171c' }, face: { iris: '#3a4a6a', iris2: '#6c86ae', brow: 'angry', mouth: 'soft' },
    top: { t: 'suit', v: 'black', c: '#141821', c2: '#141821', sl: 'long' }, bot: { t: 'suit' }, glow: '#3fe6f0',
    shoe: { c: '#1b2a44', a: '#3fe6f0', s: '#2b5a8a' } },
  u3: { sex: 'f', b: { h: .96 }, skin: '#f8dcc6', img: 'u3', hair: { s: 'bob', c: '#141418' }, face: { iris: '#3a2a22', iris2: '#6e5240', brow: 'soft', mouth: 'soft' },
    top: { t: 'suit', v: 'jacket', c: '#eef0f6', c2: '#4a4fb8', sl: 'long' }, bot: { t: 'suit' }, glow: '#3fe6f0',
    shoe: { c: '#eef0f6', a: '#3fb8e6', s: '#f4f6fa' } },
  // ---- 旅行レースの あいて（名前に あわせて 男の子・女の子）
  tDogo: { sex: 'f', b: { h: .95 }, skin: '#f8dcc6', hair: { s: 'pony', c: '#2a1e18', tie: '#ffffff' }, face: { iris: '#3a2416', iris2: '#7a5232', brow: 'soft', mouth: 'smile' },
    top: { t: 'tee', c: '#f08a24', trim: '#ffffff', sl: 'short' }, bot: { t: 'run', c: '#2b2f3a', len: .3, loose: 1, trim: '#ffffff' }, socks: { c: '#ffffff', h: .1 }, shoe: { c: '#ffffff', a: '#f08a24', s: '#f2f2f2' } },
  tCastle: { sex: 'm', b: { h: .98, mus: 1.06 }, skin: '#f6d3b6', hair: { s: 'short', c: '#141414' }, face: { iris: '#2b1d16', iris2: '#5e4230', brow: 'soft', mouth: 'grin' },
    top: { t: 'tee', c: '#2f6fb0', trim: '#ffffff', sl: 'short' }, bot: { t: 'shorts', c: '#f2efe6', len: .5, loose: 1 }, shoe: { c: '#ffffff', a: '#2f6fb0', s: '#f2f2f2' } },
  tUsa: { sex: 'm', b: { h: 1.1, mus: 1.22, sh: 1.05 }, skin: '#f2c8a8', hair: { s: 'short', c: '#d9a441' }, face: { iris: '#3a5a8a', iris2: '#7aa0d0', brow: 'soft', mouth: 'grin' },
    top: { t: 'tank', c: '#1d3f8a', side: '#ffffff', trim: '#ffffff' }, bot: { t: 'run', c: '#c0392b', len: .3, loose: 1, trim: '#ffffff' }, shoe: { c: '#ffffff', a: '#c0392b', s: '#f2f2f2' } },
  tItaly: { sex: 'm', b: { h: 1.04, mus: 1.12 }, skin: '#e8b896', hair: { s: 'curly', c: '#3a2416' }, face: { iris: '#4a2f1c', iris2: '#8a5b36', brow: 'angry', mouth: 'grin' },
    top: { t: 'tee', c: '#2a8f4a', trim: '#ffffff', sl: 'short' }, bot: { t: 'shorts', c: '#ffffff', len: .45, loose: 1, stripe: '#c0392b' }, shoe: { c: '#c0392b', a: '#ffffff', s: '#f2f2f2' } },
  tFrance: { sex: 'f', b: { h: 1.0, mus: 1.04 }, skin: '#f8dcc6', hair: { s: 'bun', c: '#8a5a2b' }, face: { iris: '#3a5a7a', iris2: '#7a9ab8', brow: 'soft', mouth: 'smile' },
    top: { t: 'tank', c: '#2b4fb8', side: '#ffffff', trim: '#e5484d' }, bot: { t: 'run', c: '#ffffff', len: .28, loose: 1, trim: '#e5484d' }, socks: { c: '#ffffff', h: .08 }, shoe: { c: '#e5484d', a: '#ffffff', s: '#f2f2f2' } },
  tUk: { sex: 'm', b: { h: 1.06 }, skin: '#f4d0b8', hair: { s: 'spiky', c: '#c9823c' }, face: { iris: '#3a6a5a', iris2: '#7ab0a0', brow: 'soft', mouth: 'smile' },
    top: { t: 'raglan', c: '#c8102e', c2: '#012169', sl: 'short' }, bot: { t: 'shorts', c: '#012169', len: .45, loose: 1, stripe: '#ffffff' }, shoe: { c: '#ffffff', a: '#c8102e', s: '#f2f2f2' } },
  tChina: { sex: 'f', b: { h: .95, mus: 1.05 }, skin: '#f8dcc6', hair: { s: 'braid', c: '#141414', tie: '#f2c230' }, face: { iris: '#2b2b30', iris2: '#5b5c66', brow: 'soft', mouth: 'grin' },
    top: { t: 'tank', c: '#d62f2f', trim: '#f2c230', side: '#f2c230', sideW: .02 }, bot: { t: 'run', c: '#f2c230', len: .28, loose: 1, trim: '#d62f2f' }, shoe: { c: '#ffffff', a: '#d62f2f', s: '#f2f2f2' } },
  tKorea: { sex: 'f', b: { h: .96 }, skin: '#f8dcc6', hair: { s: 'bob', c: '#1a1414' }, face: { iris: '#2b2b30', iris2: '#5b5c66', brow: 'soft', mouth: 'smile', blush: 1 },
    top: { t: 'tee', c: '#ffffff', trim: '#1f3f8f', sl: 'short' }, bot: { t: 'run', c: '#1f3f8f', len: .28, loose: 1, trim: '#e5484d' }, shoe: { c: '#e5484d', a: '#ffffff', s: '#f2f2f2' } },
  tAus: { sex: 'm', b: { h: 1.08, mus: 1.26, sh: 1.05 }, skin: '#e8b48c', hair: { s: 'curly', c: '#e0b25a' }, face: { iris: '#3a6a8a', iris2: '#7ab0d0', brow: 'angry', mouth: 'grin' },
    top: { t: 'tank', c: '#f2b705', side: '#1f6b3a', trim: '#1f6b3a' }, bot: { t: 'run', c: '#1f6b3a', len: .3, loose: 1, trim: '#f2b705' }, shoe: { c: '#ffffff', a: '#1f6b3a', s: '#f2f2f2' } },
  // 松山城 脱出ランで 追いかけてくる 武将（よろい・かぶと・刀は chase.js で 足す。実在の 人物では ない）
  bushou: { sex: 'm', b: { h: 1.14, mus: 1.4, sh: 1.12 }, skin: '#e2a983', hair: { s: 'short', c: '#141414' }, face: { iris: '#2b1d16', iris2: '#5e4230', brow: 'angry', mouth: 'open' },
    top: { t: 'sweater', c: '#5a1418', sl: 'long' }, bot: { t: 'wide', c: '#24202c', len: 2 }, shoe: { c: '#c9a86a', a: '#a8874a', s: '#8a6a3a', t: 'canvas' } },
};
// レベル帯ごとの デザイン（TIER 0〜6）。男女で わける
export const TIER_D = [
  { m: ['c0', 'c2'], f: ['c1', 'c3'] },
  { m: ['s0', 's2'], f: ['s1', 's3'] },
  { m: ['r0', 'r2'], f: ['r1', 'r3'] },
  { m: ['p0'], f: ['p1'] },
  { m: ['j0'], f: ['j1'] },
  { m: ['w0', 'w2'], f: ['w1', 'w3'] },
  { m: ['u0', 'u2'], f: ['u1', 'u3'] },
];
export const designFor = (tier, fem, i) => { const t = TIER_D[Math.max(0, Math.min(6, tier))], a = fem ? t.f : t.m; return a[i % a.length]; };
// 立ち絵（イラストの 切りぬき）
// 体つき：h 身長（1 = ふつうの 男の子）・mus 筋肉（1 = ふつう）・sh 肩はば
export const buildOf = d => { const b = (d && d.b) || {}, f = d && d.sex === 'f'; return { h: b.h || (f ? .95 : 1), mus: b.mus || 1, sh: b.sh || 1 }; };
export const portrait = id => DESIGNS[id] && DESIGNS[id].img ? `img/${DESIGNS[id].img}.webp` : null;

// 建物の中：愛大ショップ・第1体育館のトレーニングルーム・愛大ミュージアム（どうぶつ館）・工学部本館（と地下室）・生協ショップ・生協食堂。
// それぞれ別の THREE.Scene に作る（ドールハウスのように、カメラ側のかべは自動でかくれる）。
// 座標は部屋の中心が原点。入口は doors（ふつうは 手前 +z のかべのまん中）。

import { CAMPUS } from './campus.js';

// 花束（ロボットが もっている・もらったら 自分の手に）
export function makeBouquet(THREE, s = 1) {
  const g = new THREE.Group(), L = c => new THREE.MeshLambertMaterial({ color: c });
  const wrap = new THREE.Mesh(new THREE.ConeGeometry(.12, .3, 10, 1, true).rotateX(Math.PI), new THREE.MeshLambertMaterial({ color: '#ffc2d4', side: THREE.DoubleSide })); wrap.position.y = .05; g.add(wrap);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.022, .018, .12, 6), L('#3f8f4a')); stem.position.y = -.15; g.add(stem);
  const rib = new THREE.Mesh(new THREE.TorusGeometry(.04, .014, 6, 12).rotateX(Math.PI / 2), L('#e5484d')); rib.position.y = -.08; g.add(rib);
  const fl = new THREE.SphereGeometry(.05, 8, 6), C = ['#ff4f8b', '#ffd23f', '#e5484d', '#ffffff', '#f7931e', '#9b5de5', '#ff8fab'];
  for (let i = 0; i < 7; i++) { const a = (i - 1) / 6 * Math.PI * 2, r = i ? .075 : 0, m = new THREE.Mesh(fl, L(C[i])); m.position.set(Math.cos(a) * r, .21 + (i ? 0 : .03), Math.sin(a) * r); g.add(m); }
  const lf = new THREE.SphereGeometry(.05, 6, 4); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .5, m = new THREE.Mesh(lf, L('#4caf50')); m.scale.set(1.3, .4, .7); m.position.set(Math.cos(a) * .1, .17, Math.sin(a) * .1); g.add(m); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(s); return g;
}

export function buildRooms(ctx) {
  const { THREE, makeChar, animChar, mk, tex, GRAD, isTouch } = ctx;
  const lam = o => new THREE.MeshLambertMaterial(o);
  const BOX = new THREE.BoxGeometry(1, 1, 1); BOX.translate(0, .5, 0);

  function sign(w, h, draw, px = 128) { const [c, g] = mk(Math.round(w * px), Math.round(h * px)); draw(g, c.width, c.height); const t = tex(c, 1, 1, false); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam({ map: t, transparent: true })); }
  const F = (wgt, sz, fam = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif') => `${wgt} ${sz}px ${fam}`;
  const DELA = '"Dela Gothic One","M PLUS Rounded 1c",sans-serif';
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  // 文字が はみ出さないように 小さくする
  const fit = (g, text, maxW, size, wgt = 800, fam) => { g.font = F(wgt, size, fam); const tw = g.measureText(text).width; if (tw > maxW) g.font = F(wgt, Math.floor(size * maxW / tw), fam); };

  function room(o) {
    const { hx, hz, H, bg, dw } = o;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
    const hm = o.hemi || ['#ffffff', '#cbbfa9', 1.75], sn = o.sun || ['#fff3df', 1.45];
    scene.add(new THREE.HemisphereLight(hm[0], hm[1], hm[2]));
    const dl = new THREE.DirectionalLight(sn[0], sn[1]); dl.position.set(-7, o.lightY || 16, 10); dl.castShadow = true;
    const m = Math.max(hx, hz) + 3; Object.assign(dl.shadow.camera, { left: -m, right: m, top: m, bottom: -m, near: 1, far: 50 }); dl.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048); dl.shadow.bias = -.0008; dl.shadow.normalBias = .03;
    scene.add(dl, dl.target);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2, hz * 2).rotateX(-Math.PI / 2), lam({ map: o.floor })); floor.receiveShadow = true; scene.add(floor);
    const doors = o.doors || [{ side: 'front', c: 0, dw }];
    const R = { scene, hx, hz, H, dw, doors, walls: [], boxes: [], circles: [], ramps: [], anim: [], add: (...a) => scene.add(...a) };
    const wallM = lam({ color: o.wall }), lowM = lam({ color: o.low }), capM = lam({ color: o.cap || '#ffffff' });
    const T = .3, lowH = o.lowH || 1.1;
    // かべ：side ごとにグループ。手前・横は カメラが外にあるとき かくす（低い腰かべだけ残す）
    const mkWall = (side, segs) => {
      const g = new THREE.Group(); scene.add(g);
      for (const [x0, x1, z0, z1, y0, y1] of segs) {
        const w = new THREE.Mesh(BOX, wallM); w.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2); w.scale.set(x1 - x0, y1 - y0, z1 - z0); w.receiveShadow = true; g.add(w);
        const lo = new THREE.Mesh(BOX, lowM); lo.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); lo.scale.set(x1 - x0 + .02, Math.min(lowH, y1), z1 - z0 + .02); lo.receiveShadow = true;
        if (y0 === 0) { g.add(lo); const stub = new THREE.Mesh(BOX, capM); stub.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); stub.scale.set(x1 - x0 + .04, .32, z1 - z0 + .04); scene.add(stub); }
      }
      R.walls.push({ side, g }); return g;
    };
    // かべを 入口のところだけ あける（入口の上は はり）
    const spans = (side, a0, a1) => {
      const out = []; let s = a0;
      for (const d of doors.filter(d => d.side === side).sort((p, q) => p.c - q.c)) { out.push([s, d.c - d.dw, 0, H], [d.c - d.dw, d.c + d.dw, 2.7, H]); s = d.c + d.dw; }
      out.push([s, a1, 0, H]); return out;
    };
    R.back = mkWall('back', spans('back', -hx - T, hx + T).map(([a, b, y0, y1]) => [a, b, -hz - T, -hz, y0, y1]));
    R.left = mkWall('left', spans('left', -hz - T, hz + T).map(([a, b, y0, y1]) => [-hx - T, -hx, a, b, y0, y1]));
    R.right = mkWall('right', spans('right', -hz - T, hz + T).map(([a, b, y0, y1]) => [hx, hx + T, a, b, y0, y1]));
    R.front = mkWall('front', spans('front', -hx - T, hx + T).map(([a, b, y0, y1]) => [a, b, hz, hz + T, y0, y1]));
    // 入口ごとの 位置：mat（出口マット）・tag（「外に出る」の札）・spawn（入ったときの位置と向き）
    const AT = { front: [0, 1, Math.PI], back: [0, -1, 0], right: [1, 0, -Math.PI / 2], left: [-1, 0, Math.PI / 2] };
    R.doorPos = (i, inset) => { const d = doors[i], [ax, az] = AT[d.side]; return ax ? { x: ax * (hx - inset), z: d.c } : { x: d.c, z: az * (hz - inset) }; };
    R.doorSpawn = i => ({ ...R.doorPos(i, 2.0), ry: AT[doors[i].side][2] });
    R.doorTag = i => R.doorPos(i, .2);
    // 出口マット：カメラ（手前）から 読める向きで、矢印は 出口のほうを さす
    doors.forEach((d, i) => {
      const side = d.side === 'left' || d.side === 'right', ar = { front: '▼', back: '▲', right: '▶', left: '◀' }[d.side];
      const mat = sign(side ? 1.3 : d.dw * 2 - .2, side ? d.dw * 2 - .2 : 1.3, (g, w, h) => {
        g.fillStyle = o.matCol || '#2a3a5e'; rr(g, 0, 0, w, h, 24); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 6; rr(g, 10, 10, w - 20, h - 20, 18); g.stroke();
        g.fillStyle = '#fff'; g.font = F(800, 46); g.textAlign = 'center'; g.textBaseline = 'middle';
        if (side) { g.fillText(ar, w / 2, h * .2); g.fillText('出口', w / 2, h / 2 + 2); g.fillText(ar, w / 2, h * .8); } else g.fillText(`${ar} 出口 ${ar}`, w / 2, h / 2 + 2);
      });
      mat.rotation.x = -Math.PI / 2; const p = R.doorPos(i, .75); mat.position.set(p.x, .012, p.z); scene.add(mat);
    });
    // R.box(x0, z0, x1, z1, 高さ, 色, { y0: 下の高さ, solid: ぶつかる })
    R.box = (x0, z0, x1, z1, h, col, opt = {}) => { const b = new THREE.Mesh(BOX, opt.mat || lam({ color: col })); b.position.set((x0 + x1) / 2, opt.y0 || 0, (z0 + z1) / 2); b.scale.set(x1 - x0, h, z1 - z0); b.castShadow = opt.shadow !== false; b.receiveShadow = true; (opt.parent || scene).add(b); if (opt.solid) R.boxes.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); return b; };
    // カメラの位置で かべを出したり かくしたり
    R.walls_update = cam => { for (const w of R.walls) { const out = w.side === 'back' ? cam.z < -hz + .2 : w.side === 'front' ? cam.z > hz - .2 : w.side === 'left' ? cam.x < -hx + .2 : cam.x > hx - .2; w.g.visible = !out; } };
    return R;
  }

  // ---------------------------------------------------------------- 愛大ショップ（店内）
  function shop() {
    const [fc, fg] = mk(256, 256); fg.fillStyle = '#d9d2c3'; fg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { fg.fillStyle = (i + j) % 2 ? '#f4efe4' : '#ebe4d6'; fg.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
    const R = room({ hx: 8, hz: 6, H: 3.6, dw: 1.3, bg: '#1d2638', floor: tex(fc, 8, 6), wall: '#f3efe6', low: '#2f9d5c', cap: '#25804a', lowH: .9, matCol: '#25804a' });
    R.name = '愛大ショップ'; R.id = 'shop';
    const { hx, hz } = R;
    // 奥のかべの看板
    const sg = sign(7.2, 1.25, (g, w, h) => { g.fillStyle = '#2f9d5c'; rr(g, 0, 0, w, h, 40); g.fill(); g.fillStyle = '#fff'; g.font = F(400, 96, DELA); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('愛大ショップ', w * .42, h / 2 + 4); g.fillStyle = '#ffcc33'; g.beginPath(); g.arc(w * .86, h / 2, 56, 0, 7); g.fill(); g.fillStyle = '#2f9d5c'; g.font = F(800, 30); g.fillText('⚡OK', w * .86, h / 2 + 2); });
    sg.position.set(-1.6, 2.85, -hz + .02); R.back.add(sg);
    const pos = sign(2.2, 1.4, (g, w, h) => { g.fillStyle = '#fff6d6'; rr(g, 0, 0, w, h, 22); g.fill(); g.strokeStyle = '#f7931e'; g.lineWidth = 10; rr(g, 6, 6, w - 12, h - 12, 18); g.stroke(); g.fillStyle = '#1b2847'; g.textAlign = 'center'; g.font = F(800, 30); g.fillText('エレクトロコイン', w / 2, 52); g.font = F(800, 40); g.fillStyle = '#e5484d'; g.fillText('つかえます！', w / 2, 108); g.font = F(700, 22); g.fillStyle = '#5c6578'; g.fillText('バトルに勝って ためよう', w / 2, 150); });
    pos.position.set(-hx + .02, 2.2, 2.4); pos.rotation.y = Math.PI / 2; R.left.add(pos);
    // 冷蔵ケース（左のかべ）
    const glassM = lam({ color: '#bfe6ff', transparent: true, opacity: .35 }), lightM = lam({ color: '#ffffff', emissive: '#dff2ff', emissiveIntensity: .6 });
    R.box(-hx, -5.4, -hx + .9, 1.4, 2.4, '#d9dde4', { solid: true, parent: R.left });
    R.box(-hx + .88, -5.3, -hx + .92, 1.3, 2.15, null, { mat: glassM, shadow: false, parent: R.left, y0: .15 });
    for (let z = -5.2; z < 1.3; z += 1.3) R.box(-hx + .1, z, -hx + .86, z + .06, 2.15, null, { mat: lightM, parent: R.left, y0: .15 });
    const bottles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .07, .26, 8).translate(0, .13, 0), lam({ color: '#ffffff' }), 150);
    const BC = ['#f7931e', '#e5484d', '#2f7fd6', '#2f9d5c', '#ffd23f', '#9b5de5', '#f4f1ea', '#5ac8fa'], M = new THREE.Matrix4(), C = new THREE.Color(); let bi = 0;
    for (let sh = 0; sh < 4; sh++) for (let z = -5.1; z < 1.2 && bi < 150; z += .19) { M.makeTranslation(-hx + .62 + (bi % 2) * .02, .25 + sh * .52, z); bottles.setMatrixAt(bi, M); bottles.setColorAt(bi, C.set(BC[Math.floor(Math.abs(Math.sin(bi * 7.1)) * 8)])); bi++; }
    bottles.count = bi; R.left.add(bottles);
    for (let sh = 0; sh < 4; sh++) R.box(-hx + .1, -5.3, -hx + .86, 1.3, .03, '#c2c8d0', { parent: R.left, y0: .22 + sh * .52, shadow: false });
    // 商品だな（まん中に2列、両面）
    const prod = new THREE.InstancedMesh(BOX, lam({ color: '#ffffff' }), 600); let pi = 0;
    const PC = ['#e5484d', '#f7931e', '#ffd23f', '#2f9d5c', '#2f7fd6', '#9b5de5', '#f4f1ea', '#ff8fab', '#7c4d2b', '#1b2847'];
    const gondola = (x0, x1, z) => {
      R.box(x0, z - .45, x1, z + .45, .12, '#9aa3b0', { solid: true });
      R.box(x0, z - .05, x1, z + .05, 1.75, '#c9ced6');
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
        const y = .14 + k * .42; R.box(x0, s > 0 ? z + .05 : z - .45, x1, s > 0 ? z + .45 : z - .05, .03, '#e6e9ee', { y0: y, shadow: false });
        for (let x = x0 + .12; x < x1 - .1 && pi < 600; x += .2 + Math.abs(Math.sin(pi)) * .06) {
          const h = .16 + Math.abs(Math.sin(pi * 3.3)) * .18, w = .14 + Math.abs(Math.cos(pi * 1.7)) * .05;
          M.compose(new THREE.Vector3(x, y + .03, z + s * .25), new THREE.Quaternion(), new THREE.Vector3(w, h, .26)); prod.setMatrixAt(pi, M); prod.setColorAt(pi, C.set(PC[Math.floor(Math.abs(Math.sin(pi * 2.7 + k)) * 10)])); pi++;
        }
      }
      for (const xx of [x0, x1]) R.box(xx - .04, z - .45, xx + .04, z + .45, 1.8, '#9aa3b0');
    };
    gondola(-5.4, -1.2, -2.6); gondola(-5.4, -1.2, .4);
    // 奥のかべの たな
    R.box(-hx + 1.2, -hz, 1.6, -hz + .5, .1, '#9aa3b0', { solid: true, parent: R.back });
    for (let k = 0; k < 3; k++) { R.box(-hx + 1.2, -hz, 1.6, -hz + .5, .03, '#e6e9ee', { y0: .5 + k * .45, parent: R.back, shadow: false }); for (let x = -hx + 1.35; x < 1.5 && pi < 600; x += .24) { const h = .2 + Math.abs(Math.sin(pi * 3.1)) * .16; M.compose(new THREE.Vector3(x, .53 + k * .45, -hz + .26), new THREE.Quaternion(), new THREE.Vector3(.17, h, .3)); prod.setMatrixAt(pi, M); prod.setColorAt(pi, C.set(PC[Math.floor(Math.abs(Math.sin(pi * 1.9)) * 10)])); pi++; } }
    prod.count = pi; prod.castShadow = true; scene_add(R, prod);
    // レジカウンター
    R.box(2.3, -3.7, 7.2, -2.8, 1.0, '#c98b4b', { solid: true });
    R.box(2.25, -3.75, 7.25, -2.75, .06, '#f3efe6', { y0: 1.0 });
    R.box(3.0, -3.5, 3.6, -3.0, .22, '#2b3445', { y0: 1.06 }); R.box(3.05, -3.4, 3.55, -3.35, .3, '#3cc8ff', { y0: 1.28 });
    R.box(6.2, -3.6, 6.9, -3.0, .5, '#e9e3d8', { y0: 1.06 }); R.box(6.3, -3.0, 6.8, -2.98, .3, '#1b2847', { y0: 1.12 });
    const regi = sign(1.2, .45, (g, w, h) => { g.fillStyle = '#f7931e'; rr(g, 0, 0, w, h, 20); g.fill(); g.fillStyle = '#fff'; g.font = F(800, 38); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('レジ', w / 2, h / 2 + 2); });
    regi.position.set(4.7, 2.45, -3.25); R.add(regi);
    const regiB = regi.clone(); regiB.rotation.y = Math.PI; regiB.position.z = -3.27; R.add(regiB);
    R.box(4.68, -3.27, 4.72, -3.23, .55, '#9aa3b0', { y0: 2.68 });
    // 雑誌ラック（手前右）
    R.box(4.6, 3.6, 7.6, 4.3, .9, '#8a6a4a', { solid: true });
    for (let i = 0; i < 10; i++) R.box(4.75 + i * .28, 3.75, 4.98 + i * .28, 4.0, .32, PC[i % 10], { y0: .9 });
    // 観葉植物
    for (const [x, z] of [[-hx + .6, hz - .6], [hx - .6, -hz + .6]]) { R.box(x - .25, z - .25, x + .25, z + .25, .5, '#b5643c', { solid: true }); const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), lam({ color: '#3f8f4a', flatShading: true })); bush.position.set(x, 1.0, z); bush.castShadow = true; R.add(bush); }
    // 店員さん
    const clerk = makeChar({ hair: '#3b2a22', shirt: '#f4f1ea', sleeve: '#f4f1ea', collar: '#2f9d5c', stripe: '#2f9d5c', pants: '#2b2f3a', longPants: true, long: true, outline: true });
    clerk.root.position.set(4.7, .02, -4.5); scene_add(R, clerk.root);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(.36, .5, .05), lam({ color: '#2f9d5c' })); apron.position.set(0, -.05, .14); clerk.torso.add(apron);
    R.boxes.push([3.9, -5.0, 5.5, -3.7]);
    R.npc = { c: clerk, x: 4.7, z: -4.5, ry: 0, name: '店員さん' };
    R.talk = { x: 4.7, z: -2.2, r: 1.9, act: 'お買い物する', label: '愛大ショップ', icon: '店' };
    R.anim.push((dt, t, player) => {
      const dx = player.x - clerk.root.position.x, dz = player.z - clerk.root.position.z, d = Math.hypot(dx, dz);
      const want = d < 7 ? Math.atan2(dx, dz) : 0; let da = want - clerk.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); clerk.root.rotation.y += da * Math.min(1, dt * 4);
      animChar(clerk, dt, 0, false, t + 2);
      if (d < 4.5 && d > 1) { clerk.R.sh.rotation.set(-.3, 0, -2.4 + Math.sin(t * 8) * .3); }
    });
    R.spawn = { x: 0, z: hz - 2.0, ry: Math.PI };
    return R;
  }
  function scene_add(R, o) { R.scene.add(o); }

  // ---------------------------------------------------------------- 第1体育館 トレーニングルーム
  function gym() {
    const [fc, fg] = mk(512, 512); fg.fillStyle = '#d7a86e'; fg.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 16; r++) { const off = (r % 4) * 128; for (let x = -128; x < 640; x += 512 / 2) { fg.fillStyle = ['#d9ab70', '#d2a167', '#dcb078', '#cf9c60'][(r + x / 256 + 8) % 4 | 0]; fg.fillRect(x + off, r * 32 + 1, 254, 30); } fg.fillStyle = 'rgba(90,50,20,.25)'; fg.fillRect(0, r * 32, 512, 1.5); }
    const R = room({ hx: 12, hz: 9, H: 6.5, dw: 1.6, bg: '#1d2638', floor: tex(fc, 6, 4.5), wall: '#efe9dc', low: '#b98552', cap: '#9c6c3e', lowH: 1.3, matCol: '#b4372f' });
    R.name = '第1体育館 トレーニングルーム'; R.id = 'gym';
    const { hx, hz } = R;
    // コートのライン
    const lineM = lam({ color: '#ffffff' }), lineY = lam({ color: '#f2c230' });
    const ln = (x0, z0, x1, z1, m = lineM) => { const b = new THREE.Mesh(BOX, m); b.position.set((x0 + x1) / 2, .006, (z0 + z1) / 2); b.scale.set(Math.max(.07, Math.abs(x1 - x0)), .004, Math.max(.07, Math.abs(z1 - z0))); b.receiveShadow = true; R.add(b); };
    ln(-10.5, -7.6, 10.5, -7.6); ln(-10.5, 7.6, 10.5, 7.6); ln(-10.5, -7.6, -10.5, 7.6); ln(10.5, -7.6, 10.5, 7.6); ln(0, -7.6, 0, 7.6);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.83, 48).rotateX(-Math.PI / 2), lineM); ring.position.y = .008; R.add(ring);
    for (const z of [-5, -2.5, 2.5, 5]) ln(-3, z, 3, z, lineY);
    // 高い窓（左右のかべ）
    const winM = lam({ color: '#bfe2f5', emissive: '#9fd0ef', emissiveIntensity: .35 });
    for (const s of [-1, 1]) for (let z = -7; z <= 7; z += 3.5) { const w = new THREE.Mesh(BOX, winM); w.position.set(s * (hx - .02), 4.2, z); w.scale.set(.06, 1.5, 2.4); (s < 0 ? R.left : R.right).add(w); }
    // 奥のかべの横断幕とホワイトボード
    const ban = sign(11, 1.5, (g, w, h) => { g.fillStyle = '#1b2847'; rr(g, 0, 0, w, h, 30); g.fill(); g.fillStyle = '#ffcc33'; g.font = F(400, 108, DELA); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TRAINING ⚡ ROOM', w / 2, h * .42); g.fillStyle = '#fff'; g.font = F(800, 40); g.fillText('電気ポイントで 能力アップ・スキル習得！', w / 2, h * .82); });
    ban.position.set(0, 4.9, -hz + .02); R.back.add(ban);
    const wb = sign(3.4, 1.9, (g, w, h) => { g.fillStyle = '#9aa3b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbfcfd'; g.fillRect(12, 12, w - 24, h - 24); g.fillStyle = '#1b2847'; g.font = F(800, 40); g.textAlign = 'left'; g.fillText('きょうのメニュー', 34, 64); g.font = F(700, 30); g.fillStyle = '#2f7fd6'; g.fillText('① スピード … ダッシュ10本', 34, 118); g.fillStyle = '#2f9d5c'; g.fillText('② スタミナ … ジョグ20分', 34, 162); g.fillStyle = '#8a5cf6'; g.fillText('③ リズム … ラダー5セット', 34, 206); g.fillStyle = '#e5484d'; g.font = F(800, 28); g.fillText('コーチに 話しかけてね！', 34, 222 + 0); });
    wb.position.set(-4.6, 2.05, -hz + .03); R.back.add(wb);
    // バスケットゴール（左右）
    for (const s of [-1, 1]) { const g = s < 0 ? R.left : R.right; R.box(s * (hx - .02) - .05, -.9, s * (hx - .02) + .05, .9, 1.2, '#ffffff', { y0: 3.0, parent: g, shadow: false }); const rim = new THREE.Mesh(new THREE.TorusGeometry(.26, .025, 6, 20).rotateX(Math.PI / 2), lam({ color: '#f0662a' })); rim.position.set(s * (hx - .45), 3.15, 0); g.add(rim); }
    // ランニングマシン（左のかべぞい、3台）
    const runners = [];
    for (const [i, z] of [[0, -5.5], [1, -2.6], [2, .3]]) {
      R.box(-hx + .3, z - .5, -hx + 2.5, z + .5, .25, '#3a4252', { solid: true });
      R.box(-hx + .45, z - .36, -hx + 2.35, z + .36, .02, '#1a1f29', { y0: .25 });
      R.box(-hx + .35, z - .48, -hx + .5, z - .4, 1.25, '#9aa3b0'); R.box(-hx + .35, z + .4, -hx + .5, z + .48, 1.25, '#9aa3b0');
      R.box(-hx + .3, z - .5, -hx + .6, z + .5, .3, '#2b3445', { y0: 1.2 }); R.box(-hx + .58, z - .2, -hx + .6, z + .2, .16, '#3cc8ff', { y0: 1.27, shadow: false });
      if (i < 2) {
        const c = makeChar(i ? { hair: '#4a3426', shirt: '#2f9d5c', pants: '#1b2847', long: true, outline: true } : { hair: '#2a211d', shirt: '#2f7fd6', pants: '#2b2f3a', outline: true });
        c.root.position.set(-hx + 1.45, .29, z); c.root.rotation.y = -Math.PI / 2 + Math.PI; c.root.rotation.y = Math.PI / 2; R.add(c.root); runners.push([c, 5.2 + i * 1.3]);
      }
    }
    R.anim.push((dt, t) => { for (const [c, sp] of runners) animChar(c, dt, sp, false, t); });
    // マット・ダンベル・ハードル・ラダー・コーン
    R.box(6.2, -7.6, 11.3, -3.6, .08, '#2f74c0', { solid: false }); R.box(6.3, -7.5, 11.2, -3.7, .005, '#3d86d6', { y0: .08, shadow: false });
    R.box(hx - .7, 1.2, hx - .05, 5.2, .7, '#3a4252', { solid: true, parent: R.right });
    for (let i = 0; i < 8; i++) { const z = 1.45 + i * .48; for (const y of [.72]) { const db = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .34, 10).rotateX(Math.PI / 2), lam({ color: ['#e5484d', '#f7931e', '#2f7fd6', '#2f9d5c'][i % 4] })); db.position.set(hx - .38, y + .11, z); db.rotation.y = Math.PI / 2; db.castShadow = true; R.right.add(db); } }
    for (const x of [4.2, 6.2, 8.2]) { R.box(x - .04, 3.2, x + .04, 3.28, .8, '#f4f1ea'); R.box(x - .04, 5.2, x + .04, 5.28, .8, '#f4f1ea'); R.box(x - .05, 3.2, x + .05, 5.28, .12, '#e5484d', { y0: .68 }); R.box(x - .05, 3.2, x + .05, 5.28, .06, '#ffffff', { y0: .74, shadow: false }); R.boxes.push([x - .12, 3.15, x + .12, 5.33]); }
    for (let i = 0; i < 8; i++) R.box(-5.6 + i * .55, 2.8, -5.55 + i * .55, 4.6, .015, '#ffd23f', { shadow: false });
    R.box(-5.6, 2.8, -1.2, 2.85, .015, '#ffd23f', { shadow: false }); R.box(-5.6, 4.55, -1.2, 4.6, .015, '#ffd23f', { shadow: false });
    const coneM = lam({ color: '#f7931e' });
    for (const [x, z] of [[-3, -1], [-1.5, -1], [0, -1], [1.5, -1], [3, -1]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(.16, .38, 12), coneM); c.position.set(x, .19, z); c.castShadow = true; R.add(c); }
    // ベンチ（手前）
    for (const x of [-8, 8]) { R.box(x - 1.6, 6.2, x + 1.6, 6.7, .45, '#b98552', { solid: true }); }
    // コーチ（赤いジャージ）
    const coach = makeChar({ hair: '#1f1a18', shirt: '#d63a32', sleeve: '#d63a32', stripe: '#ffffff', pants: '#d63a32', longPants: true, longSleeve: true, shoe: '#ffffff', sole: '#1b2847', cap: '#1b2847', outline: true });
    coach.root.position.set(0, .02, -6.4); R.add(coach.root);
    const whistle = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), lam({ color: '#ffd23f' })); whistle.position.set(0, .16, .17); coach.torso.add(whistle);
    R.circles.push([0, -6.4, .5]);
    R.npc = { c: coach, x: 0, z: -6.4, ry: 0, name: 'タケダ コーチ' };
    R.talk = { x: 0, z: -4.9, r: 2.0, act: 'トレーニングする', label: 'コーチ', icon: '練' };
    // ストレッチしている学生（マットの上）
    const st = makeChar({ hair: '#5a3a28', shirt: '#f2b544', pants: '#3a3f4a', long: true, outline: true }); st.root.position.set(8.6, .1, -5.6); st.root.rotation.y = -.6; R.add(st.root);
    R.circles.push([8.6, -5.6, .45]);
    R.anim.push((dt, t, player) => {
      const dx = player.x - coach.root.position.x, dz = player.z - coach.root.position.z, d = Math.hypot(dx, dz);
      const want = d < 9 ? Math.atan2(dx, dz) : 0; let da = want - coach.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); coach.root.rotation.y += da * Math.min(1, dt * 4);
      animChar(coach, dt, 0, false, t + 5);
      if (d > 2.2 && d < 8) { coach.R.sh.rotation.set(-2.6 + Math.sin(t * 6) * .25, 0, -.2); coach.R.el.rotation.x = -.4; } // 「こっちだ！」
      animChar(st, dt, 0, false, t); const k = Math.sin(t * 1.6); st.L.sh.rotation.set(-3.0, 0, .3 + k * .15); st.R.sh.rotation.set(-3.0, 0, -.3 - k * .15); st.torso.rotation.z = k * .25;
    });
    R.spawn = { x: 0, z: hz - 2.2, ry: Math.PI };
    return R;
  }

  // ---------------------------------------------------------------- どうぶつ（3D、+z が前）
  const ANM = {};
  const am = c => ANM[c] || (ANM[c] = lam({ color: c }));
  function part(geo, col, x, y, z, parent, rot) { const m = new THREE.Mesh(geo, am(col)); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); m.castShadow = true; parent.add(m); return m; }
  const sph = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz);
  const cyl = (r0, r1, h) => new THREE.CylinderGeometry(r0, r1, h, 8).translate(0, -h / 2, 0); // 上のはしが 原点（足のつけね）
  function makeAnimal(kind) {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const legs = [];
    const leg = (x, y, z, r, h, col, ph, foot) => { const g = new THREE.Group(); g.position.set(x, y, z); body.add(g); part(cyl(r, r * .85, h), col, 0, 0, 0, g); if (foot) part(new THREE.CylinderGeometry(r * 1.15, r * 1.2, .07, 8), foot, 0, -h + .03, 0, g); legs.push({ g, ph }); return g; };
    let len = 1;
    if (kind === 'turtle') {
      len = 1.3;
      part(new THREE.SphereGeometry(.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(.9, .62, 1.15), '#5f8a35', 0, .17, 0, body);
      part(new THREE.CylinderGeometry(.47, .47, .07, 16).scale(1, 1, 1.15), '#46692a', 0, .19, 0, body);
      for (const [x, z] of [[0, 0], [.2, .3], [-.2, .3], [.2, -.3], [-.2, -.3], [0, .5], [0, -.5]]) part(new THREE.CylinderGeometry(.13, .13, .04, 6), '#4d7330', x, .17 + Math.sqrt(Math.max(0, 1 - (x / .45) ** 2 - (z / .57) ** 2)) * .3, z, body, [-.25 * Math.sign(z) * (Math.abs(z) > .1), 0, .3 * Math.sign(x) * (Math.abs(x) > .1)]);
      part(sph(.15, 1, .9, 1.2), '#a7bf72', 0, .25, .66, body); part(new THREE.CylinderGeometry(.08, .09, .25, 8), '#a7bf72', 0, .2, .52, body, [1.2, 0, 0]);
      for (const sx of [-1, 1]) part(sph(.025), '#111111', sx * .08, .3, .76, body);
      part(new THREE.ConeGeometry(.05, .16, 6), '#a7bf72', 0, .14, -.62, body, [-1.7, 0, 0]);
      for (const [x, z, ph] of [[-.32, .36, 0], [.32, .36, Math.PI], [-.32, -.36, Math.PI], [.32, -.36, 0]]) leg(x, .2, z, .08, .2, '#a7bf72', ph);
    } else if (kind === 'rabbit') {
      len = .8;
      part(sph(.28, .85, .85, 1.15), '#f6f3ec', 0, .34, 0, body);
      part(sph(.19), '#f6f3ec', 0, .58, .3, body);
      for (const sx of [-1, 1]) { const e = part(new THREE.CapsuleGeometry(.05, .3, 4, 8), '#f6f3ec', sx * .07, .86, .24, body, [-.35, 0, sx * .12]); part(new THREE.CapsuleGeometry(.025, .24, 4, 6), '#f4b6c4', 0, 0, .03, e); part(sph(.03), '#c0303c', sx * .12, .62, .44, body); }
      part(sph(.035), '#f08aa0', 0, .56, .49, body);
      part(sph(.09), '#ffffff', 0, .38, -.34, body);
      for (const sx of [-1, 1]) { part(sph(.13, .55, .75, 1.35), '#ece7dc', sx * .16, .17, -.1, body); }
      for (const [x, ph] of [[-.1, 0], [.1, .4]]) leg(x, .22, .2, .045, .2, '#f6f3ec', ph);
    } else if (kind === 'shiba') {
      len = 1;
      part(new THREE.CapsuleGeometry(.18, .46, 4, 10).rotateX(Math.PI / 2), '#d98b3a', 0, .46, 0, body);
      part(new THREE.CapsuleGeometry(.12, .4, 4, 8).rotateX(Math.PI / 2), '#fff4e4', 0, .38, .03, body);
      part(sph(.17, 1, .95, 1), '#d98b3a', 0, .66, .42, body); part(sph(.09, 1, .8, 1.2), '#fff4e4', 0, .6, .56, body); part(sph(.03), '#111111', 0, .63, .67, body);
      for (const sx of [-1, 1]) { part(new THREE.ConeGeometry(.06, .14, 4), '#d98b3a', sx * .09, .82, .4, body); part(sph(.022), '#111111', sx * .07, .7, .56, body); }
      part(new THREE.TorusGeometry(.09, .035, 6, 12, Math.PI * 1.6), '#d98b3a', 0, .66, -.36, body, [0, Math.PI / 2, 0]);
      for (const [x, z, ph] of [[-.1, .25, 0], [.1, .25, Math.PI], [-.1, -.25, Math.PI], [.1, -.25, 0]]) leg(x, .36, z, .045, .34, '#d98b3a', ph, '#fff4e4');
    } else if (kind === 'horse') {
      len = 2.1;
      part(new THREE.CapsuleGeometry(.3, .9, 4, 12).rotateX(Math.PI / 2), '#8b5a34', 0, 1.22, 0, body);
      part(new THREE.BoxGeometry(.22, .75, .32), '#8b5a34', 0, 1.62, .66, body, [.62, 0, 0]);
      part(new THREE.BoxGeometry(.06, .7, .16), '#3a2a20', 0, 1.7, .56, body, [.62, 0, 0]);
      part(new THREE.BoxGeometry(.22, .24, .56), '#8b5a34', 0, 1.9, 1.02, body, [.35, 0, 0]);
      part(new THREE.BoxGeometry(.06, .02, .3), '#ffffff', 0, 2.02, 1.1, body, [.35, 0, 0]);
      for (const sx of [-1, 1]) { part(new THREE.ConeGeometry(.04, .12, 4), '#8b5a34', sx * .07, 2.08, .84, body); part(sph(.028), '#111111', sx * .11, 1.96, .98, body); }
      part(new THREE.CapsuleGeometry(.06, .5, 4, 6), '#3a2a20', 0, 1.05, -.78, body, [-.35, 0, 0]);
      for (const [x, z, ph] of [[-.17, .5, 0], [.17, .5, Math.PI], [-.17, -.5, Math.PI], [.17, -.5, 0]]) leg(x, 1.1, z, .07, 1.05, '#8b5a34', ph, '#2a2a2a');
    } else { // cheetah
      len = 1.6;
      part(new THREE.CapsuleGeometry(.17, .68, 4, 10).rotateX(Math.PI / 2), '#e7b44c', 0, .66, 0, body);
      part(new THREE.CapsuleGeometry(.1, .5, 4, 8).rotateX(Math.PI / 2), '#fbe7b8', 0, .56, .02, body);
      const spots = new THREE.SphereGeometry(.028, 6, 4);
      for (let i = 0; i < 26; i++) { const a = (i * 2.399) % (Math.PI * 2), zz = -.45 + ((i * 37) % 26) / 26 * .9; if (Math.sin(a) < -.3) continue; part(spots, '#2a1f14', Math.cos(a) * .17, .66 + Math.sin(a) * .16, zz, body); }
      part(sph(.14, 1, .9, 1.05), '#e7b44c', 0, .78, .58, body); part(sph(.07, 1, .8, 1.1), '#fbe7b8', 0, .73, .69, body); part(sph(.025), '#111111', 0, .76, .76, body);
      for (const sx of [-1, 1]) { part(sph(.045, 1, 1, .5), '#e7b44c', sx * .09, .9, .52, body); part(sph(.02), '#111111', sx * .06, .82, .7, body); part(new THREE.BoxGeometry(.012, .1, .012), '#2a1f14', sx * .065, .75, .71, body); }
      const tail = new THREE.Group(); tail.position.set(0, .7, -.5); body.add(tail); part(cyl(.035, .025, .75), '#e7b44c', 0, 0, 0, tail); part(sph(.035), '#2a1f14', 0, -.75, 0, tail); tail.rotation.x = -2.3;
      for (const [x, z, ph] of [[-.1, .34, 0], [.1, .34, .5], [-.1, -.34, Math.PI], [.1, -.34, Math.PI + .5]]) leg(x, .58, z, .04, .56, '#e7b44c', ph);
    }
    root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { root, body, legs, kind, len };
  }
  // 歩く・はねる。sp は 速さ（0 なら止まる）
  function animalStep(A, dt, sp, t) {
    A.ph = (A.ph || 0) + dt * (sp > 0 ? 3 + sp * (A.kind === 'turtle' ? 6 : A.kind === 'horse' ? 3.2 : 5) : 0);
    const k = sp > 0 ? 1 : 0; A.k = (A.k || 0) + (k - (A.k || 0)) * Math.min(1, dt * 6);
    const sw = (A.kind === 'turtle' ? .45 : A.kind === 'rabbit' ? .5 : .6) * A.k;
    for (const L of A.legs) L.g.rotation.x = Math.sin(A.ph + L.ph) * sw;
    if (A.kind === 'rabbit') A.body.position.y = Math.max(0, Math.sin(A.ph)) * .18 * A.k;
    else A.body.position.y = Math.abs(Math.sin(A.ph)) * (A.kind === 'horse' ? .05 : .025) * A.k + (A.k < .5 ? Math.sin(t * 2.2 + A.len) * .008 : 0);
  }

  // ---------------------------------------------------------------- 愛大ミュージアム（どうぶつ館）
  function museum() {
    const [fc, fg] = mk(256, 256); fg.fillStyle = '#cbbfaa'; fg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { fg.fillStyle = (i + j) % 2 ? '#ece5d6' : '#e3dac8'; fg.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
    const R = room({ hx: 15, hz: 10, H: 5.4, dw: 1.5, bg: '#1d2638', floor: tex(fc, 15, 10), wall: '#f2eee6', low: '#5b4a9a', cap: '#463a7c', lowH: 1.0, matCol: '#5b4a9a',
      doors: [{ side: 'front', c: -6, dw: 1.5 }, { side: 'right', c: 3, dw: 1.5 }] });
    R.name = '愛大ミュージアム'; R.id = 'museum'; R.enterMsg = '愛大ミュージアムに 入った';
    const { hx, hz } = R;
    // 奥のかべの 横断幕
    const ban = sign(10.5, 1.3, (g, w, h) => { g.fillStyle = '#463a7c'; rr(g, 0, 0, w, h, 30); g.fill(); g.fillStyle = '#ffcc33'; g.font = F(400, 96, DELA); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('愛大ミュージアム どうぶつ館', w / 2, h * .42); g.fillStyle = '#fff'; g.font = F(800, 34); g.fillText('おりの前で 話しかけると、どうぶつと かけっこ勝負！', w / 2, h * .82); });
    ban.position.set(0, 4.25, -hz + .02); R.back.add(ban);
    // ---- どうぶつの おり（奥のかべぞいに 5つ）
    const barG = new THREE.CylinderGeometry(.028, .028, 2.5, 6).translate(0, 1.25, 0), bars = new THREE.InstancedMesh(barG, lam({ color: '#3d3f46' }), 400), M = new THREE.Matrix4(); let bi = 0;
    const bar = (x, z) => { M.makeTranslation(x, 0, z); bars.setMatrixAt(bi++, M); };
    const z0 = -hz, z1 = -6.3, cw = 2.6;
    R.animals = [];
    ANIMALS.forEach((a, i) => {
      const cx = -11.6 + i * 5.8, x0 = cx - cw, x1 = cx + cw;
      // ゆか
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(cw * 2, z1 - z0).rotateX(-Math.PI / 2), lam({ color: a.ground })); gr.position.set(cx, .02, (z0 + z1) / 2); gr.receiveShadow = true; R.add(gr);
      for (let x = x0 + .14; x <= x1 - .1; x += .24) bar(x, z1);
      for (let z = z0 + .3; z < z1; z += .3) { bar(x0 + .02, z); bar(x1 - .02, z); }
      R.box(x0, z1 - .05, x1, z1 + .05, .07, '#2c2e35', { y0: 2.47 }); R.box(x0, z1 - .05, x1, z1 + .05, .12, '#2c2e35');
      for (const xx of [x0, x1]) { R.box(xx - .05, z0, xx + .05, z1, .07, '#2c2e35', { y0: 2.47 }); R.box(xx - .06, z1 - .06, xx + .06, z1 + .06, 2.55, '#2c2e35'); }
      R.boxes.push([x0 - .05, z0 - 1, x1 + .05, z1 + .08]);
      // 名前の札
      const pl = sign(2.7, .66, (g, w, h) => { g.fillStyle = a.col; rr(g, 0, 0, w, h, 26); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 5; rr(g, 8, 8, w - 16, h - 16, 20); g.stroke(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = F(400, 52, DELA); g.fillText(a.name, 26, h / 2 + 2); g.textAlign = 'right'; g.font = F(800, 26); g.fillText(`Lv${a.lv}`, w - 24, h * .32); g.fillText(`時速${a.kmh}km`, w - 24, h * .7); });
      pl.position.set(cx, 2.95, z1 + .07); R.add(pl); R.box(cx - .02, z1, cx + .02, z1 + .04, .35, '#2c2e35', { y0: 2.55, shadow: false });
      // おりの中の もの
      const zc = (z0 + z1) / 2;
      if (a.kind === 'turtle') { const pond = new THREE.Mesh(new THREE.CircleGeometry(.9, 20).rotateX(-Math.PI / 2), lam({ color: '#5aa9d6' })); pond.position.set(cx + 1.4, .03, zc - .9); R.add(pond); part(new THREE.DodecahedronGeometry(.35), '#8d8a82', cx - 1.8, .2, zc - 1.2, R.scene); }
      else if (a.kind === 'rabbit') { R.box(cx - 2.3, z0 + .2, cx - 1.1, z0 + 1.2, .8, '#c98b4b'); R.box(cx - 2.4, z0 + .1, cx - 1.0, z0 + 1.3, .12, '#9a5f2e', { y0: .8 }); const car = part(new THREE.ConeGeometry(.07, .4, 8), '#f08a24', cx + 1.6, .07, zc + .6, R.scene, [0, 0, Math.PI / 2]); part(new THREE.ConeGeometry(.06, .16, 5), '#3f8f4a', cx + 1.84, .07, zc + .6, R.scene, [0, 0, -Math.PI / 2]); }
      else if (a.kind === 'shiba') { R.box(cx - 2.3, z0 + .15, cx - 1.0, z0 + 1.3, .9, '#c0392b'); const roof = new THREE.Mesh(new THREE.ConeGeometry(1.0, .55, 4).rotateY(Math.PI / 4), lam({ color: '#7a2a20' })); roof.position.set(cx - 1.65, 1.17, z0 + .72); roof.scale.set(1, 1, .9); roof.castShadow = true; R.add(roof); R.box(cx - 1.85, z0 + 1.28, cx - 1.45, z0 + 1.31, .55, '#3a1a14'); part(new THREE.CylinderGeometry(.18, .14, .1, 14), '#2f7fd6', cx + 1.7, .05, zc + .7, R.scene); }
      else if (a.kind === 'horse') { R.box(cx - 2.4, z0 + .15, cx - 1.2, z0 + .95, .7, '#e3c35a'); R.box(cx + 1.2, z0 + .2, cx + 2.4, z0 + .7, .45, '#8a6a4a'); R.box(cx + 1.28, z0 + .26, cx + 2.32, z0 + .64, .02, '#5aa9d6', { y0: .44, shadow: false }); }
      else { part(new THREE.DodecahedronGeometry(.7), '#a8957a', cx + 1.6, .35, zc - .8, R.scene).scale.set(1.3, .7, 1); part(new THREE.CylinderGeometry(.16, .2, 2.2, 8), '#7a5a3a', cx - 1.5, .2, zc - .5, R.scene, [0, 0, Math.PI / 2 - .15]); }
      // どうぶつ
      const A = makeAnimal(a.kind); A.root.position.set(cx, 0, zc); A.root.rotation.y = Math.PI / 2; R.add(A.root);
      const lim = cw - A.len / 2 - .35, sp = { turtle: .22, rabbit: .9, shiba: 1.1, horse: .8, cheetah: 1.3 }[a.kind];
      const w = { x: cx + (i % 2 ? -.6 : .6), dir: i % 2 ? -1 : 1, wait: 1 + i * .7, zz: zc + .3 };
      R.anim.push((dt, t, player) => {
        const near = Math.abs(player.x - cx) < 3 && player.z < z1 + 3.2;
        let v = 0;
        if (w.wait > 0) { w.wait -= dt; if (near) w.wait = Math.max(w.wait, .3); }
        else { v = sp; w.x += w.dir * v * dt; if (w.x > cx + lim) { w.x = cx + lim; w.dir = -1; w.wait = 1.2 + Math.random() * 2; } else if (w.x < cx - lim) { w.x = cx - lim; w.dir = 1; w.wait = 1.2 + Math.random() * 2; } }
        const want = w.wait > 0 && near ? 0 : w.dir * Math.PI / 2; let da = want - A.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); A.root.rotation.y += da * Math.min(1, dt * 5);
        A.root.position.set(w.x, 0, w.zz); animalStep(A, dt, v, t);
      });
      R.animals.push({ ...a, cx, cz: zc, tx: cx, tz: z1 + 1.15, A });
    });
    bars.count = bi; bars.castShadow = true; R.add(bars);
    // ---- まん中：恐竜の ほね
    R.box(-3.6, -1.7, 3.6, 1.7, .35, '#463a7c', { solid: true }); R.box(-3.5, -1.6, 3.5, 1.6, .02, '#5b4a9a', { y0: .35, shadow: false });
    const boneM = '#efe7d2', up = new THREE.Vector3(0, 1, 0);
    const seg = (a, b, r, col = boneM) => { const A3 = new THREE.Vector3(...a), B3 = new THREE.Vector3(...b), d = B3.clone().sub(A3), L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .85, r, L, 7), am(col)); m.position.copy(A3).add(B3).multiplyScalar(.5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.castShadow = true; R.add(m); return m; };
    const spine = [[-3.3, 1.1, 0], [-2.5, 1.5, 0], [-1.6, 1.95, 0], [-.7, 2.3, 0], [.1, 2.45, 0], [.9, 2.5, 0], [1.5, 2.75, 0], [1.95, 3.15, 0]];
    for (let i = 0; i < spine.length - 1; i++) seg(spine[i], spine[i + 1], .09 - i * .004 + (i > 4 ? .01 : 0));
    for (const p of spine) part(new THREE.BoxGeometry(.16, .26, .2), boneM, p[0], p[1] + .12, 0, R.scene);
    for (let x = .2; x <= 1.3; x += .27) for (const sz of [-1, 1]) { const rib = new THREE.Mesh(new THREE.TorusGeometry(.5 - Math.abs(x - .7) * .25, .035, 5, 10, Math.PI * .75), am(boneM)); rib.position.set(x, 2.45, 0); rib.rotation.set(0, sz > 0 ? 0 : Math.PI, -Math.PI / 2 - .2); rib.scale.set(1, 1, .9); R.add(rib); }
    part(new THREE.BoxGeometry(.95, .42, .4), boneM, 2.45, 3.25, 0, R.scene, [0, 0, -.15]);
    part(new THREE.BoxGeometry(.85, .12, .32), boneM, 2.4, 2.92, 0, R.scene, [0, 0, -.35]);
    for (const sz of [-1, 1]) part(sph(.07), '#2c2e35', 2.35, 3.32, sz * .2, R.scene);
    for (const sz of [-1, 1]) { seg([-.2, 2.3, sz * .25], [.35, 1.3, sz * .32], .1); seg([.35, 1.3, sz * .32], [-.15, .45, sz * .3], .08); seg([-.15, .45, sz * .3], [.35, .38, sz * .3], .05); seg([1.4, 2.55, sz * .18], [1.65, 2.25, sz * .22], .035); }
    for (const [x, y] of [[-1.6, 1.95], [.9, 2.5]]) seg([x, .37, 0], [x, y - .05, 0], .035, '#2c2e35');
    const dino = sign(3.2, .7, (g, w, h) => { g.fillStyle = '#463a7c'; rr(g, 0, 0, w, h, 20); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = F(800, 30); g.fillText('ティラノサウルス（ほね）', w / 2, 40); g.font = F(700, 22); g.fillStyle = '#d9d2f5'; g.fillText('走るのは 時速20〜30kmくらい？', w / 2, 74); });
    dino.position.set(0, .75, 1.73); dino.rotation.x = -.35; R.add(dino);
    // ---- 左のかべ：展示ケース（化石・鉱物）
    const glassM = lam({ color: '#cfeaff', transparent: true, opacity: .28 });
    const cases = [['アンモナイト', '#a87a4a', 'ammo'], ['水晶', '#bfe4ff', 'gem'], ['恐竜の たまご', '#d9cdb5', 'egg']];
    cases.forEach(([nm, col, k], i) => {
      const z = -3.6 + i * 3.1;
      R.box(-hx + .15, z - .7, -hx + 1.35, z + .7, .9, '#463a7c', { solid: true, parent: R.left });
      R.box(-hx + .2, z - .65, -hx + 1.3, z + .65, .6, null, { mat: glassM, shadow: false, parent: R.left, y0: .9 });
      if (k === 'ammo') { const t2 = new THREE.Mesh(new THREE.TorusGeometry(.2, .1, 8, 18), am(col)); t2.position.set(-hx + .75, 1.18, z); t2.rotation.y = Math.PI / 2; R.left.add(t2); }
      else if (k === 'gem') for (let j = 0; j < 5; j++) { const c2 = new THREE.Mesh(new THREE.ConeGeometry(.07, .35 + j * .04, 6), lam({ color: col, emissive: '#8fd0ff', emissiveIntensity: .3 })); c2.position.set(-hx + .6 + (j % 3) * .15, 1.05, z - .25 + j * .12); c2.rotation.z = (j - 2) * .25; R.left.add(c2); }
      else for (let j = 0; j < 3; j++) { const e = new THREE.Mesh(sph(.13, 1, 1.3, 1), am(col)); e.position.set(-hx + .75, 1.08, z - .3 + j * .3); R.left.add(e); }
      const lb = sign(1.1, .26, (g, w, h) => { g.fillStyle = '#fff'; rr(g, 0, 0, w, h, 10); g.fill(); g.fillStyle = '#1b2847'; g.font = F(800, 22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nm, w / 2, h / 2 + 1); });
      lb.position.set(-hx + 1.37, .62, z); lb.rotation.y = Math.PI / 2; R.left.add(lb);
    });
    const wel = sign(3.6, 1.6, (g, w, h) => { g.fillStyle = '#fffaf0'; rr(g, 0, 0, w, h, 26); g.fill(); g.strokeStyle = '#5b4a9a'; g.lineWidth = 10; rr(g, 6, 6, w - 12, h - 12, 22); g.stroke(); g.fillStyle = '#463a7c'; g.textAlign = 'center'; g.font = F(400, 44, DELA); g.fillText('ようこそ！', w / 2, 66); g.font = F(800, 28); g.fillStyle = '#1b2847'; g.fillText('どうぶつと かけっこ勝負が できます', w / 2, 120); g.font = F(700, 24); g.fillStyle = '#5c6578'; g.fillText('勝つと コインと ポイントが もらえるよ', w / 2, 164); });
    wel.position.set(-hx + .03, 2.7, 6.3); wel.rotation.y = Math.PI / 2; R.left.add(wel);
    // ---- 右のかべ：はやさくらべの パネル
    const chart = sign(4.6, 2.5, (g, w, h) => {
      g.fillStyle = '#fffaf0'; rr(g, 0, 0, w, h, 26); g.fill(); g.strokeStyle = '#5b4a9a'; g.lineWidth = 10; rr(g, 6, 6, w - 12, h - 12, 22); g.stroke();
      g.fillStyle = '#463a7c'; g.font = F(400, 40, DELA); g.textAlign = 'center'; g.fillText('どうぶつの はやさくらべ', w / 2, 62);
      const rows = [...ANIMALS.map(a => [a.name, a.kmh, a.col]), ['ヒト（世界記録）', 45, '#f7931e']].sort((p, q) => p[1] - q[1]);
      rows.forEach(([n, v, c], i) => { const y = 100 + i * 37; g.textAlign = 'right'; g.font = F(800, 24); g.fillStyle = '#1b2847'; g.fillText(n, 220, y + 18); g.fillStyle = '#ece6da'; rr(g, 236, y, 300, 26, 13); g.fill(); g.fillStyle = c; rr(g, 236, y, Math.max(26, 300 * v / 80), 26, 13); g.fill(); g.textAlign = 'left'; g.fillStyle = '#1b2847'; g.fillText(`時速${v}km`, 546, y + 19); });
    });
    chart.position.set(hx - .03, 2.6, -2.4); chart.rotation.y = -Math.PI / 2; R.right.add(chart);
    // ---- 受付（学芸員さん）・ベンチ・植木
    R.box(-12.4, 6.0, -9.4, 6.8, 1.0, '#8a6a4a', { solid: true }); R.box(-12.45, 5.95, -9.35, 6.85, .06, '#f2eee6', { y0: 1.0 });
    const rc = sign(1.6, .4, (g, w, h) => { g.fillStyle = '#5b4a9a'; rr(g, 0, 0, w, h, 14); g.fill(); g.fillStyle = '#fff'; g.font = F(800, 30); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('うけつけ', w / 2, h / 2 + 2); });
    rc.position.set(-10.9, .6, 6.82); R.add(rc);
    const cur = makeChar({ hair: '#2a2422', shirt: '#ffffff', sleeve: '#ffffff', collar: '#5b4a9a', stripe: '#5b4a9a', pants: '#2b2f3a', longPants: true, long: true, outline: true });
    cur.root.position.set(-10.9, .02, 5.2); R.add(cur.root);
    const vest = new THREE.Mesh(new THREE.BoxGeometry(.38, .46, .05), lam({ color: '#5b4a9a' })); vest.position.set(0, -.04, .14); cur.torso.add(vest);
    R.circles.push([-10.9, 5.2, .5]);
    R.npc = { c: cur, x: -10.9, z: 5.2, ry: 0, name: 'ミナミさん' };
    R.talk = { x: -10.9, z: 7.7, r: 1.9, act: '話を聞く', label: 'ミナミさん', icon: '館' };
    R.anim.push((dt, t, player) => {
      const dx = player.x - cur.root.position.x, dz = player.z - cur.root.position.z, d = Math.hypot(dx, dz);
      const want = d < 8 ? Math.atan2(dx, dz) : 0; let da = want - cur.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); cur.root.rotation.y += da * Math.min(1, dt * 4);
      animChar(cur, dt, 0, false, t + 7);
      if (d < 6 && d > 2.2) cur.R.sh.rotation.set(-.3, 0, -2.4 + Math.sin(t * 8) * .3);
    });
    for (const [x0, z0] of [[5.6, 6.4], [5.6, -2.9]]) { R.box(x0, z0, x0 + 3, z0 + .5, .45, '#8a6a4a', { solid: true }); for (const xx of [x0 + .2, x0 + 2.6]) R.box(xx, z0 + .05, xx + .2, z0 + .45, .45, '#5c4a3a'); }
    for (const [x, z] of [[-hx + .6, hz - .6], [hx - .6, hz - .6], [hx - .6, -5.6], [-hx + .6, -5.6]]) { R.box(x - .25, z - .25, x + .25, z + .25, .5, '#b5643c', { solid: true }); const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), lam({ color: '#3f8f4a', flatShading: true })); bush.position.set(x, 1.0, z); bush.castShadow = true; R.add(bush); }
    R.spawn = R.doorSpawn(0);
    return R;
  }

  // ---------------------------------------------------------------- 工学部本館（3階建て）
  // 1F ロビー・2F 講義室・3F 研究室。まん中は 吹き抜けで、2F・3F に 渡りろうか（外の つくりと おなじ）。
  // 右おくに 階段（歩いて のぼれる）、左おくに ガラスの エレベーター。
  // いまいる階より 上の階は かくして、ドールハウスのように 上から のぞきこむ。
  function kogaku() {
    const FH = 4.2, NF = 3;
    const [fc, fg] = mk(256, 256); fg.fillStyle = '#c3c8cf'; fg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { fg.fillStyle = (i + j) % 2 ? '#eceef1' : '#e0e4e9'; fg.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
    const R = room({ hx: 13, hz: 9, H: FH, dw: 1.4, bg: '#1d2638', floor: tex(fc, 13, 9), wall: '#eef0f2', low: '#4a5a72', cap: '#3a4658', lowH: 1.0, matCol: '#3a4658', lightY: 34,
      doors: [{ side: 'front', c: -4, dw: 1.4 }, { side: 'front', c: 4, dw: 1.4 }] });
    R.name = '工学部本館'; R.id = 'kogaku'; R.enterMsg = '工学部本館に 入った'; R.FH = FH; R.levels = NF;
    const { hx, hz } = R;
    const FLN = ['ロビー', '講義室', '研究室'];
    R.flNames = FLN;
    R.flOf = y => Math.max(0, Math.min(NF - 1, Math.floor((y + 1.2) / FH)));
    R.where = y => { const k = R.flOf(y); return `工学部本館 ${k + 1}F（${FLN[k]}）`; };
    // 階ごとの グループ（1F は シーンそのもの）
    const FL = [R.scene]; for (let k = 1; k < NF; k++) { const g = new THREE.Group(); R.scene.add(g); FL.push(g); }
    const ys = k => [k * FH - .6, k * FH + 2.4];
    const CB = new THREE.BoxGeometry(1, 1, 1);
    // fb：k階に 箱を おく（solid なら その階だけ ぶつかる）
    const fb = (k, x0, z0, x1, z1, h, col, opt = {}) => {
      const b = R.box(x0, z0, x1, z1, h, col, { ...opt, solid: false, y0: k * FH + (opt.y0 || 0), parent: opt.parent || FL[k] });
      if (opt.solid) R.boxes.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), ...ys(k)]);
      return b;
    };
    const put = (k, o, x, y, z) => { o.position.set(x, k * FH + y, z); FL[k].add(o); return o; };
    const label = (w, h, bg, fgc, text, size = 40, font) => sign(w, h, (g, W, H) => { g.fillStyle = bg; rr(g, 0, 0, W, H, Math.min(W, H) * .2); g.fill(); g.fillStyle = fgc; g.font = font || F(800, size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2); });

    // ---- 床（2F・3F）：吹き抜け・階段・エレベーターの ところは あける
    const VA = [-5.5, -3.2, -1.1, 2.6], VB = [1.1, -3.2, 5.5, 2.6];   // 吹き抜け（あいだの x -1.1〜1.1 が 渡りろうか）
    const STA = [8.3, -4, 10.4, 4], STB = [10.6, -4, hx, 4];            // 階段 1F→2F・2F→3F
    const SHAFT = [-hx, -hz, -10, -6];                                   // エレベーター
    R.holes = [[], [VA, VB, STA, SHAFT], [VA, VB, STB, SHAFT]];
    const inR = (q, x, z) => x > q[0] && x < q[2] && z > q[1] && z < q[3];
    const slabRects = holes => {
      const xs = [...new Set([-hx, hx, ...holes.flatMap(h => [h[0], h[2]])])].sort((a, b) => a - b);
      const zs = [...new Set([-hz, hz, ...holes.flatMap(h => [h[1], h[3]])])].sort((a, b) => a - b);
      const out = [];
      for (let j = 0; j < zs.length - 1; j++) {
        let run = null;
        for (let i = 0; i < xs.length - 1; i++) {
          const solid = !holes.some(h => inR(h, (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2));
          if (solid) { if (run) run[2] = xs[i + 1]; else run = [xs[i], zs[j], xs[i + 1], zs[j + 1]]; }
          else if (run) { out.push(run); run = null; }
        }
        if (run) out.push(run);
      }
      return out;
    };
    const floorM = lam({ map: tex(fc, 1, 1) }), slabM = lam({ color: '#d5d9df' });
    const quad = (x0, z0, x1, z1, y, m, parent, s = .5) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([x0 * s, -z0 * s, x0 * s, -z1 * s, x1 * s, -z1 * s, x1 * s, -z0 * s], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const ms = new THREE.Mesh(g, m); ms.receiveShadow = true; parent.add(ms); return ms;
    };
    for (let k = 1; k < NF; k++) for (const [x0, z0, x1, z1] of slabRects(R.holes[k])) {
      quad(x0, z0, x1, z1, k * FH + .003, floorM, FL[k]);
      const sb = new THREE.Mesh(BOX, slabM); sb.position.set((x0 + x1) / 2, k * FH - .32, (z0 + z1) / 2); sb.scale.set(x1 - x0, .32, z1 - z0); sb.castShadow = sb.receiveShadow = true; FL[k].add(sb);
    }

    // ---- 2F・3F の かべ（1F は room() が 作る）と 窓
    const wallM = lam({ color: '#eef0f2' }), lowM = lam({ color: '#4a5a72' }), capM = lam({ color: '#3a4658' });
    const winM = lam({ color: '#a9cdea', emissive: '#6d9cc4', emissiveIntensity: .35 }), mullM = lam({ color: '#8a96a6' });
    const WALL = [{ back: R.back, left: R.left, right: R.right, front: R.front }];
    for (let k = 1; k < NF; k++) {
      const y0 = k * FH, T = .3, P = FL[k];
      const w1 = (side, x0, x1, z0, z1) => {
        const g = new THREE.Group(); P.add(g);
        const w = new THREE.Mesh(BOX, wallM); w.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2); w.scale.set(x1 - x0, FH, z1 - z0); w.receiveShadow = true; g.add(w);
        const lo = new THREE.Mesh(BOX, lowM); lo.position.copy(w.position); lo.scale.set(x1 - x0 + .02, 1.0, z1 - z0 + .02); lo.receiveShadow = true; g.add(lo);
        const st = new THREE.Mesh(BOX, capM); st.position.copy(w.position); st.scale.set(x1 - x0 + .04, .32, z1 - z0 + .04); P.add(st);
        R.walls.push({ side, g }); return g;
      };
      WALL[k] = { back: w1('back', -hx - T, hx + T, -hz - T, -hz), left: w1('left', -hx - T, -hx, -hz - T, hz + T), right: w1('right', hx, hx + T, -hz - T, hz + T), front: w1('front', -hx - T, hx + T, hz, hz + T) };
    }
    // 窓：かべの内がわに 青い ガラス（かべと いっしょに かくれる）
    const pane = (k, side, a, y, w, h) => {
      const g = WALL[k][side], m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), winM), Y = k * FH + y;
      if (side === 'back') { m.position.set(a, Y, -hz + .02); }
      else if (side === 'left') { m.position.set(-hx + .02, Y, a); m.rotation.y = Math.PI / 2; }
      else { m.position.set(hx - .02, Y, a); m.rotation.y = -Math.PI / 2; }
      g.add(m);
      const bar = new THREE.Mesh(CB, mullM); bar.scale.set(side === 'back' ? .06 : .03, h, side === 'back' ? .03 : .06); bar.position.copy(m.position); g.add(bar);
    };
    for (let k = 1; k < NF; k++) for (let x = -5.3; x <= 6.3; x += 2.3) pane(k, 'back', x, 3.35, 2.0, .9); // 2F・3F：高窓
    for (let k = 0; k < NF; k++) { for (const z of [-1.8, 1.3, 4.4, 7.5]) pane(k, 'left', z, 2.65, 2.4, 1.2); pane(k, 'right', 6.6, 2.65, 2.4, 1.2); }

    // ---- 手すり（ガラス）と 渡りろうかの トラス
    const glassM = lam({ color: '#cfe8ff', transparent: true, opacity: .3, depthWrite: false });
    const railM = lam({ color: '#8f99a6' });
    const trussT = (() => { const [c, g] = mk(256, 96); g.fillStyle = 'rgba(200,226,248,.38)'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 88); g.lineWidth = 6; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(i * 64 + 2, 90); g.lineTo(i * 64 + 32, 6); g.lineTo(i * 64 + 62, 90); } g.stroke(); return tex(c, 1, 1); })();
    const trussM = lam({ map: trussT, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const rail = (k, x0, z0, x1, z1, opt = {}) => {
      const P = FL[k], y = k * FH, L = Math.hypot(x1 - x0, z1 - z0), alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      if (opt.truss) {
        const pg = new THREE.PlaneGeometry(L, 1.05); const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 2.2);
        const pl = new THREE.Mesh(pg, trussM); pl.position.set(mx, y + .525, mz); if (!alongX) pl.rotation.y = Math.PI / 2; P.add(pl);
      } else {
        const gl = new THREE.Mesh(BOX, glassM); gl.position.set(mx, y, mz); gl.scale.set(alongX ? L : .05, 1.0, alongX ? .05 : L); P.add(gl);
      }
      const tr = new THREE.Mesh(BOX, railM); tr.position.set(mx, y + 1.0, mz); tr.scale.set(alongX ? L + .06 : .09, .07, alongX ? .09 : L + .06); tr.castShadow = true; P.add(tr);
      if (opt.solid !== false) R.boxes.push([Math.min(x0, x1) - .05, Math.min(z0, z1) - .05, Math.max(x0, x1) + .05, Math.max(z0, z1) + .05, ...ys(k)]);
    };
    for (let k = 1; k < NF; k++) {
      for (const [x0, z0, x1, z1] of [VA, VB]) { rail(k, x0, z0, x1, z0); rail(k, x0, z1, x1, z1); }
      rail(k, VA[0], VA[1], VA[0], VA[3]); rail(k, VB[2], VB[1], VB[2], VB[3]);
      rail(k, VA[2], VA[1], VA[2], VA[3], { truss: true }); rail(k, VB[0], VB[1], VB[0], VB[3], { truss: true }); // 渡りろうか
      const sg = label(2.0, .34, '#3a4658', '#fff', '渡りろうか', 28); sg.rotation.x = -Math.PI / 2; put(k, sg, 0, .02, -.3);
    }

    // ---- 階段（1F→2F は x 8.3〜10.4 を 奥へ、2F→3F は x 10.6〜13 を 手前へ）
    const stepM = lam({ color: '#dde1e6' }), noseM = lam({ color: '#556070' });
    const flight = (k, x0, x1, zLo, zHi) => {
      const n = 14, run = (zHi - zLo) / n, rise = FH / n, yLo = k * FH, P = FL[k], dir = Math.sign(run);
      for (let i = 0; i < n; i++) {
        const za = zLo + run * i, zb = za + run, top = rise * (i + .5);
        const s = R.box(x0, Math.min(za, zb), x1, Math.max(za, zb), top, null, { mat: stepM, y0: yLo, parent: P });
        R.box(x0 + .02, Math.min(za, za + dir * .09), x1 - .02, Math.max(za, za + dir * .09), .045, null, { mat: noseM, y0: yLo + top - .04, parent: P, shadow: false });
        s.castShadow = true;
      }
      R.ramps.push({ x0, x1, z0: Math.min(zLo, zHi), z1: Math.max(zLo, zHi), zLo, yLo, zHi, yHi: yLo + FH, base: yLo });
      // ななめの 手すり
      for (const x of [x0 + .08, x1 - .08]) {
        const dz = zHi - zLo, L = Math.hypot(dz, FH);
        const h = new THREE.Mesh(CB, railM); h.scale.set(.07, .07, L); h.position.set(x, yLo + FH / 2 + .95, (zLo + zHi) / 2); h.rotation.x = Math.atan2(-FH, dz); h.castShadow = true; P.add(h);
        for (let t = 0; t <= 1.001; t += .25) { const z = zLo + dz * t, y = yLo + FH * t; const po = new THREE.Mesh(CB, railM); po.scale.set(.05, .95, .05); po.position.set(x, y + .475, z); P.add(po); }
      }
    };
    flight(0, STA[0], STA[2], 4, -4);
    flight(1, STB[0], STB[2], -4, 4);
    // 階段の まわり：横の手すり・しきり・1F の 階段下（そうこ）
    R.boxes.push([8.1, -4, 8.3, 3.4, -1, FH - .6]);       // 1F→2F の 西がわ
    R.boxes.push([10.4, -4, 10.6, 4]);                    // 2本の 階段の しきり（全部の階）
    fb(0, 10.4, -4, 10.6, 4, FH - .32, '#c9ced6');
    fb(0, 10.6, -4, hx, 4, FH - .32, '#d3d8df', { solid: true });
    { const d = label(1.3, .5, '#3a4658', '#fff', 'そうこ', 30); put(0, d, 11.8, 1.6, 4.01); const dr = fb(0, 11.2, 3.98, 12.4, 4.02, 2.1, '#aab3be'); dr.castShadow = false; }
    rail(1, STA[0] - .06, STA[1], STA[0] - .06, STA[3]);  // 2F：あなの まわり
    rail(1, STA[0], STA[3], STA[2], STA[3]);
    rail(1, 10.5, -4, 10.5, 4, { solid: false });
    rail(2, 10.5, -4, 10.5, 4, { solid: false });        // 3F：あなの まわり
    rail(2, STB[0], STB[1], STB[2], STB[1]);
    // 床の あんない（カメラから 読める向き）
    const mat = (k, x0, z0, x1, z1, l1, l2) => {
      const s = sign(x1 - x0, z1 - z0, (g, w, h) => { g.fillStyle = '#3a4658'; rr(g, 0, 0, w, h, 22); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; rr(g, 9, 9, w - 18, h - 18, 16); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F(800, 40); g.fillText(l1, w / 2, h * .36); g.font = F(800, 30); g.fillStyle = '#ffcc33'; g.fillText(l2, w / 2, h * .72); });
      s.rotation.x = -Math.PI / 2; put(k, s, (x0 + x1) / 2, .015, (z0 + z1) / 2);
    };
    mat(0, 8.35, 4.25, 10.35, 5.5, '▲ 階段', '2F・3F へ');
    mat(1, 8.35, -5.5, 10.35, -4.25, '▼ 1F', 'おりる');
    mat(1, 10.7, -5.5, 12.9, -4.25, '▲ 3F', 'のぼる');
    mat(2, 10.7, 4.25, 12.9, 5.5, '▼ 2F・1F', 'おりる');

    // ---- エレベーター（左おく）：ガラスの かご が 上下する
    const EX = -11.5;
    const metalM = lam({ color: '#b3bbc5' }), darkM = lam({ color: '#4a5562' }), eGlass = lam({ color: '#d8ecff', transparent: true, opacity: .26, depthWrite: false });
    const eDoors = [];
    R.boxes.push([SHAFT[0], SHAFT[1], SHAFT[2], SHAFT[3]]);
    for (let k = 0; k < NF; k++) {
      fb(k, -hx, -6.12, -12.3, -6.0, FH, null, { mat: metalM });
      fb(k, -10.7, -6.12, -10.0, -6.0, FH, null, { mat: metalM });
      fb(k, -12.3, -6.12, -10.7, -6.0, FH - 2.45, null, { mat: metalM, y0: 2.45 });
      fb(k, -10.16, -6.16, -9.94, -5.94, FH, null, { mat: darkM });
      fb(k, -10.06, -hz, -9.98, -6.12, FH, null, { mat: eGlass, shadow: false });
      fb(k, -10.16, -hz, -9.94, -hz + .2, FH, null, { mat: darkM });
      const a = fb(k, -12.31, -6.2, -11.49, -6.15, 2.42, null, { mat: darkM }), b = fb(k, -11.51, -6.2, -10.69, -6.15, 2.42, null, { mat: darkM });
      a.userData.x0 = a.position.x; b.userData.x0 = b.position.x; eDoors.push([a, b]);
      const ind = label(1.25, .34, '#1b2230', '#ffb547', `▲▼  ${k + 1}F`, 30); put(k, ind, EX, 2.8, -5.99);
      const pnl = fb(k, -10.52, -5.99, -10.22, -5.95, .42, null, { mat: darkM, y0: 1.05 });
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .04, 12).rotateX(Math.PI / 2), lam({ color: '#ffd166', emissive: '#ffb547', emissiveIntensity: .8 })); btn.position.set(-10.37, k * FH + 1.26, -5.94); FL[k].add(btn);
      const fl = label(1.5, .62, '#3a4658', '#fff', `${k + 1}F  ${FLN[k]}`, 34); put(k, fl, -8.6, 3.0, -hz + .03); WALL[k].back.add(fl);
    }
    const car = new THREE.Group(); R.scene.add(car);
    { const add = (x0, z0, x1, z1, h, m, y0 = 0) => { const b = new THREE.Mesh(BOX, m); b.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2); b.scale.set(x1 - x0, h, z1 - z0); car.add(b); return b; };
      add(-12.85, -8.85, -10.15, -6.25, .1, lam({ color: '#7d8691' }));
      add(-12.85, -8.95, -10.15, -8.85, 2.65, lam({ color: '#c9d3dd' }));
      add(-12.95, -8.85, -12.85, -6.25, 2.65, lam({ color: '#c9d3dd' }));
      add(-10.15, -8.85, -10.08, -6.25, 2.65, eGlass);
      add(-12.85, -8.85, -10.15, -6.25, .08, metalM, 2.65);
      add(-12.4, -8.6, -10.6, -6.5, .02, lam({ color: '#ffffff', emissive: '#fff6dd', emissiveIntensity: .9 }), 2.62);
      add(-12.8, -8.84, -10.2, -8.76, .05, railM, .95);
      for (const x of [-12.85, -10.25]) add(x, -6.35, x + .1, -6.25, 2.65, darkM);
    }
    R.elev = {
      x: EX, zIn: -7.55, zOut: -4.85, carY: 0,
      setCar(y) { this.carY = y; car.position.y = y; },
      door(k, v) { const [a, b] = eDoors[k]; a.position.x = a.userData.x0 - .78 * v; b.position.x = b.userData.x0 + .78 * v; },
    };
    // いまの階より 上は かくす。かごは 見えている階より 上にあるときは かくす
    R.curF = 0;
    R.setFloor = y => { const c = R.flOf(y); R.curF = c; for (let k = 1; k < NF; k++) FL[k].visible = k <= c; car.visible = car.position.y <= c * FH + .05; };

    // ---- 1F ロビー：受付・レースカー・ロボット・ベンチ・自販機
    fb(0, -8, -7.6, -3.5, -6.8, 1.05, '#3a4658', { solid: true }); fb(0, -8.05, -7.65, -3.45, -6.75, .06, '#eef0f2', { y0: 1.05 });
    R.boxes.push([-8, -hz, -3.5, -7.6, ...ys(0)]);
    { const s = label(1.7, .42, '#ffcc33', '#1b2847', 'うけつけ', 30); put(0, s, -5.75, .62, -6.74); }
    fb(0, -7.6, -7.4, -7.0, -7.0, .3, '#1b2230', { y0: 1.11 }); fb(0, -7.55, -7.38, -7.05, -7.33, .22, null, { mat: lam({ color: '#3cc8ff', emissive: '#3cc8ff', emissiveIntensity: .5 }), y0: 1.15 });
    { const s = sign(6.6, 1.25, (g, w, h) => { g.fillStyle = '#3a4658'; rr(g, 0, 0, w, h, 34); g.fill(); g.fillStyle = '#fff'; g.font = F(400, 84, DELA); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('愛媛大学 工学部', w / 2, h * .42); g.fillStyle = '#ffcc33'; g.font = F(800, 30); g.fillText('FACULTY OF ENGINEERING ・ 本館', w / 2, h * .8); }); s.position.set(2.6, 2.75, -hz + .03); R.back.add(s); }
    // 学生フォーミュラ（吹き抜けの下）
    fb(0, -5.3, -2.8, -1.3, 2.2, .22, '#2b3445', { solid: true });
    { const red = lam({ color: '#e5484d' }), blk = lam({ color: '#23272f' }), cx = -3.3, cz = -.3, y = .22;
      const part = (geo, m, x, yy, z, r = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m); o.position.set(cx + x, y + yy, cz + z); o.rotation.set(...r); o.castShadow = true; R.add(o); return o; };
      part(new THREE.BoxGeometry(2.4, .32, .62), red, 0, .42, 0);
      part(new THREE.BoxGeometry(.9, .2, .42), red, 1.5, .36, 0);
      part(new THREE.BoxGeometry(.2, .05, 1.3), blk, 1.95, .2, 0);
      part(new THREE.BoxGeometry(.12, .55, 1.0), blk, -1.3, .78, 0);
      part(new THREE.BoxGeometry(.5, .06, 1.1), red, -1.35, 1.05, 0);
      part(new THREE.BoxGeometry(.7, .22, .5), blk, -.1, .66, 0);
      part(new THREE.SphereGeometry(.17, 12, 9), lam({ color: '#ffcc33' }), -.15, .84, 0);
      for (const [x, z] of [[1.05, .55], [1.05, -.55], [-.95, .58], [-.95, -.58]]) part(new THREE.CylinderGeometry(.3, .3, .24, 16), blk, x, .3, z, [Math.PI / 2, 0, 0]);
      const s = label(2.6, .45, '#fff', '#1b2847', '学生フォーミュラ（レースカー）', 26); s.rotation.x = -.35; put(0, s, cx, .52, 2.24);
    }
    // ロボット「エヒメ1号」（吹き抜けの下）
    fb(0, 1.3, -2.8, 5.3, 2.2, .22, '#2b3445', { solid: true });
    let robotArm = null, robotHead = null;
    { const wht = lam({ color: '#f3f5f7' }), blu = lam({ color: '#2f7fd6' }), dk = lam({ color: '#2b3445' }), g = new THREE.Group(); g.position.set(3.3, .22, -.6); R.add(g);
      const part = (geo, m, x, y, z, par = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
      for (const x of [-.22, .22]) { part(new THREE.BoxGeometry(.26, .8, .3), wht, x, .4, 0); part(new THREE.BoxGeometry(.3, .12, .42), blu, x, .06, .05); }
      part(new THREE.BoxGeometry(.8, .75, .5), wht, 0, 1.2, 0); part(new THREE.BoxGeometry(.5, .3, .04), blu, 0, 1.3, .26);
      part(new THREE.CylinderGeometry(.1, .1, .1, 10), dk, 0, 1.62, 0);
      robotHead = part(new THREE.BoxGeometry(.55, .42, .45), wht, 0, 1.88, 0);
      part(new THREE.BoxGeometry(.42, .14, .02), lam({ color: '#3cc8ff', emissive: '#3cc8ff', emissiveIntensity: .8 }), 0, .02, .23, robotHead);
      part(new THREE.CylinderGeometry(.02, .02, .3, 6), dk, .18, .33, 0, robotHead);
      part(new THREE.BoxGeometry(.18, .7, .2), wht, -.52, 1.15, 0);
      robotArm = new THREE.Group(); robotArm.position.set(.52, 1.5, 0); g.add(robotArm); part(new THREE.BoxGeometry(.18, .7, .2), wht, 0, -.32, 0, robotArm);
      R.robotFlower = makeBouquet(THREE, 2.3); R.robotFlower.position.set(0, -.78, .04); R.robotFlower.rotation.z = Math.PI; robotArm.add(R.robotFlower);
      const s = label(2.2, .45, '#fff', '#1b2847', 'ロボット エヒメ1号', 28); s.rotation.x = -.35; put(0, s, 3.3, .52, 2.24);
    }
    // ベンチ・自販機・けいじばん・植木
    for (const z of [1.3, 4.3]) { fb(0, -11.8, z, -8.8, z + .55, .45, '#8a6a4a', { solid: true }); for (const x of [-11.6, -9.2]) fb(0, x, z + .05, x + .2, z + .5, .45, '#5c4a3a'); }
    [['#e5484d', 5.0], ['#2f7fd6', 6.4]].forEach(([c, z]) => { fb(0, 12.15, z, hx, z + 1.25, 1.95, c, { solid: true }); fb(0, 12.12, z + .15, 12.16, z + 1.1, .9, null, { mat: lam({ color: '#e8f4ff', emissive: '#cfe6ff', emissiveIntensity: .4 }), y0: .85 }); });
    { // 青い自販機の 花の形の あな（花束を 入れると 地下室へ…）
      const s = sign(.42, .42, (g, w, h) => { g.fillStyle = '#1b2847'; rr(g, 0, 0, w, h, 12); g.fill(); g.fillStyle = '#ff8fab'; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(w / 2 + Math.cos(a) * w * .17, h / 2 + Math.sin(a) * h * .17, w * .13, 0, 7); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w / 2, h / 2, w * .1, 0, 7); g.fill(); });
      s.material.emissive = new THREE.Color('#ff4f8b'); s.rotation.y = -Math.PI / 2; put(0, s, 12.1, .55, 7.02); R.vendSlot = s;
      R.anim.push((dt, t) => { s.material.emissiveIntensity = .15 + .25 * (.5 + .5 * Math.sin(t * 3)); });
    }
    { const s = sign(2.2, 1.3, (g, w, h) => { g.fillStyle = '#b98552'; rr(g, 0, 0, w, h, 14); g.fill(); g.fillStyle = '#efe3cf'; g.fillRect(14, 14, w - 28, h - 28); const C = ['#fff', '#ffe08e', '#cfe8ff', '#ffd1dc']; for (let i = 0; i < 6; i++) { g.fillStyle = C[i % 4]; g.fillRect(24 + (i % 3) * 88, 30 + Math.floor(i / 3) * 74, 74, 58); } g.fillStyle = '#3a4658'; g.font = F(800, 26); g.textAlign = 'center'; g.fillText('けいじばん', w / 2, h - 22); });
      s.position.set(-hx + .03, 1.95, -4.7); s.rotation.y = Math.PI / 2; R.left.add(s); }
    const plant = (k, x, z) => { fb(k, x - .25, z - .25, x + .25, z + .25, .5, '#b5643c', { solid: true }); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), lam({ color: '#3f8f4a', flatShading: true })); b.castShadow = true; put(k, b, x, 1.0, z); };
    plant(0, -12.4, 8.4); plant(0, 12.4, -8.4); plant(0, 7.4, 8.4);

    // ---- 2F 講義室：ホワイトボード・机・先生
    { const s = sign(7.2, 1.55, (g, w, h) => { g.fillStyle = '#f9fbfc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9aa4b0'; g.lineWidth = 14; g.strokeRect(0, 0, w, h); g.fillStyle = '#2a5bbf'; g.font = F(800, 46); g.fillText('きょうの テーマ：走る ロボット', 40, 70); g.fillStyle = '#1b2847'; g.font = F(700, 40); g.fillText('はやさ v = きょり ÷ 時間', 60, 140); g.fillText('ちから F = m × a', 60, 196); g.strokeStyle = '#e5484d'; g.lineWidth = 6; g.beginPath(); g.arc(780, 160, 50, 0, 7); g.stroke(); g.beginPath(); g.moveTo(740, 230); g.lineTo(820, 230); g.stroke(); });
      s.position.set(-1.6, FH + 2.05, -hz + .03); WALL[1].back.add(s); }
    fb(1, -.5, -8.45, .7, -7.95, 1.05, '#8a6a4a', { solid: true });
    for (const z of [-6.6, -5.3]) for (const [x0, x1] of [[-8.6, -6.2], [-5.6, -3.2], [-.8, 1.6], [2.4, 4.8]]) {
      fb(1, x0, z - .3, x1, z + .3, .74, '#c9a27a', { solid: true }); fb(1, x0 - .02, z - .32, x1 + .02, z + .32, .04, '#efe6d8', { y0: .74 });
      for (let x = x0 + .4; x < x1 - .2; x += .8) { fb(1, x - .2, z + .42, x + .2, z + .8, .44, '#3a4658'); fb(1, x - .2, z + .74, x + .2, z + .8, .8, '#3a4658', { y0: .44 }); }
    }
    for (let i = 0; i < 6; i++) fb(1, -12.95, -2.8 + i * .92, -12.45, -2.0 + i * .92, 1.8, ['#2f7fd6', '#5aa0e8'][i % 2], { solid: true });
    for (const x0 of [-10.6, -2.6]) { fb(1, x0, 4.6, x0 + 3, 5.6, .74, '#efe6d8', { solid: true }); for (const [dx, dz] of [[.5, -.5], [2.5, -.5], [.5, 1.5], [2.5, 1.5]]) fb(1, x0 + dx - .2, 4.6 + dz - .2 + (dz > 0 ? -.3 : .3), x0 + dx + .2, 4.6 + dz + .2 + (dz > 0 ? -.3 : .3), .45, '#ff9a1f'); }
    plant(1, -12.4, 8.4); plant(1, 7.4, 8.4);
    // ---- 3F 研究室：実験台・パソコン・ロボットアーム・3Dプリンター
    const scrM = lam({ color: '#3cc8ff', emissive: '#2a8fd0', emissiveIntensity: .7 });
    for (const [x0, x1] of [[-9.2, -5.6], [-4.2, -.6]]) {
      fb(2, x0, -7.7, x1, -6.6, .9, '#e8ebef', { solid: true }); fb(2, x0 - .03, -7.73, x1 + .03, -6.57, .05, '#2b3445', { y0: .9 });
      for (let x = x0 + .6; x < x1 - .3; x += 1.2) { fb(2, x - .35, -7.5, x + .35, -7.44, .45, '#1b2230', { y0: 1.0 }); fb(2, x - .31, -7.45, x + .31, -7.43, .37, null, { mat: scrM, y0: 1.04 }); fb(2, x - .05, -7.55, x + .05, -7.45, .1, '#1b2230', { y0: .95 }); }
    }
    let armJ = [];
    { const g = new THREE.Group(); g.position.set(2.2, 2 * FH, -7.4); FL[2].add(g); const o = lam({ color: '#f7931e' }), d2 = lam({ color: '#2b3445' });
      const seg = (par, geo, m, x, y, z) => { const ms = new THREE.Mesh(geo, m); ms.position.set(x, y, z); ms.castShadow = true; par.add(ms); return ms; };
      seg(g, new THREE.CylinderGeometry(.45, .55, .5, 16), d2, 0, .25, 0);
      const j0 = new THREE.Group(); j0.position.y = .5; g.add(j0); seg(j0, new THREE.CylinderGeometry(.25, .25, .3, 12), o, 0, .15, 0);
      const j1 = new THREE.Group(); j1.position.y = .3; j0.add(j1); seg(j1, new THREE.BoxGeometry(.22, 1.1, .22), o, 0, .55, 0);
      const j2 = new THREE.Group(); j2.position.y = 1.1; j1.add(j2); seg(j2, new THREE.BoxGeometry(.18, .9, .18), o, 0, .45, 0);
      const j3 = new THREE.Group(); j3.position.y = .9; j2.add(j3); seg(j3, new THREE.BoxGeometry(.32, .12, .14), d2, 0, .06, 0); for (const x of [-.12, .12]) seg(j3, new THREE.BoxGeometry(.05, .2, .1), d2, x, .2, 0);
      armJ = [j0, j1, j2, j3]; R.circles.push([2.2, -7.4, .65, ...ys(2)]);
    }
    fb(2, 4.4, -8.8, 5.8, -7.6, 1.3, '#dfe3e8', { solid: true }); fb(2, 4.5, -7.62, 5.7, -7.58, .7, null, { mat: glassM, y0: .4 }); fb(2, 4.9, -8.3, 5.3, -8.0, .25, '#ff4f8b', { y0: .45 });
    { const s = label(1.6, .34, '#fff', '#1b2847', '3Dプリンター', 26); put(2, s, 5.1, 1.45, -7.56); }
    for (let i = 0; i < 2; i++) { fb(2, 8.6 + i * 2.1, -hz, 10.5 + i * 2.1, -8.5, 2.2, '#8a96a6', { solid: true }); for (let r = 0; r < 4; r++) for (let j = 0; j < 5; j++) fb(2, 8.75 + i * 2.1 + j * .35, -8.95, 8.98 + i * 2.1 + j * .35, -8.6, .32, ['#e5484d', '#2f7fd6', '#ffcc33', '#2f9d5c', '#f4f1ea'][(i + r + j) % 5], { y0: .1 + r * .52 }); }
    fb(2, -11.2, 5.2, -8.0, 6.2, .5, '#5b6b88', { solid: true }); fb(2, -11.2, 5.9, -8.0, 6.2, .95, '#5b6b88');
    fb(2, -10.2, 3.7, -9.0, 4.5, .45, '#c9a27a', { solid: true });
    for (let i = 0; i < 3; i++) { fb(2, -12.95, -2.4 + i * 1.6, -12.4, -.9 + i * 1.6, 1.9, '#8a6a4a', { solid: true }); for (let r = 0; r < 3; r++) fb(2, -12.42, -2.3 + i * 1.6, -12.38, -1.0 + i * 1.6, .34, ['#e5484d', '#2f7fd6', '#ffcc33', '#2f9d5c'][(i + r) % 4], { y0: .15 + r * .5 }); }
    plant(2, 7.4, 8.4); plant(2, -12.4, 8.4);

    // ---- 人（受付・先生・大学院生）
    const person = (k, look, x, z, extra) => { const c = makeChar({ pants: '#2b2f3a', longPants: true, long: true, outline: true, ...look }); c.root.position.set(x, k * FH + .02, z); FL[k].add(c.root); if (extra) extra(c); R.circles.push([x, z, .5, ...ys(k)]); return c; };
    const rec = person(0, { hair: '#2a2422', shirt: '#ffffff', sleeve: '#ffffff', collar: '#3a4658', stripe: '#3a4658' }, -5.75, -8.3, c => { const v = new THREE.Mesh(new THREE.BoxGeometry(.38, .46, .05), lam({ color: '#3a4658' })); v.position.set(0, -.04, .14); c.torso.add(v); });
    const tea = person(1, { hair: '#5a5a5a', shirt: '#6d7a8c', sleeve: '#6d7a8c', collar: '#ffffff', stripe: '#6d7a8c' }, -1.7, -8.3);
    const sora = person(2, { hair: '#3b2a22', shirt: '#ffffff', sleeve: '#ffffff', collar: '#2f7fd6', stripe: '#ffffff' }, 1.0, -6.0, c => { const v = new THREE.Mesh(new THREE.BoxGeometry(.42, .6, .3), lam({ color: '#f9fbfc' })); v.position.set(0, -.12, 0); c.torso.add(v); });
    const st1 = person(1, { hair: '#1b1b1b', shirt: '#f7931e', sleeve: '#f7931e', collar: '#fff', stripe: '#fff', pants: '#24345a' }, 3.3, 6.2);
    const st2 = person(1, { hair: '#6b3a22', shirt: '#2f9d5c', sleeve: '#2f9d5c', collar: '#fff', stripe: '#fff', pants: '#2b2f3a' }, 4.4, 6.5);
    st1.root.rotation.y = 2.0; st2.root.rotation.y = -1.6;
    R.npc = { c: rec, x: -5.75, z: -8.3, ry: 0, name: 'アオイさん' };
    R.talk = { x: -5.75, z: -5.9, r: 1.9, act: '話を聞く', icon: '工' };
    R.talks = [
      { fl: 0, c: rec, x: -5.75, z: -8.3, tx: -5.75, tz: -5.9, r: 1.9, name: 'アオイさん', sub: '工学部 受付', col: '#3a4658', act: '話を聞く', icon: '工',
        lines: ['ようこそ、工学部本館へ！\nここでは 機械や 電気、ロボットの ことを 勉強しているのよ。', '1階は ロビー、2階は 講義室、3階は 研究室。\nまん中の 吹き抜けには 渡りろうかが かかっているわ。', '上の階へは 左おくの エレベーターか、\n右おくの 階段で どうぞ。'] },
      { fl: 1, c: tea, x: -1.7, z: -8.3, tx: -1.7, tz: -7.1, r: 1.8, name: 'ハヤシ先生', sub: '機械工学の 先生', col: '#6d7a8c', act: '話を聞く', icon: '!',
        lines: ['やあ、2階の 講義室へ ようこそ。\nいまは 休み時間だよ。', '走るのも 工学で しらべられるんだ。\n足を ふむ はやさと リズムが そろうと、むだなく 前に すすめる。', 'だから 左・右・左・右の リズムが だいじ！\n体育館の トレーニングで リズムを きたえると いいよ。'] },
      { fl: 2, c: sora, x: 1.0, z: -6.0, tx: 1.0, tz: -4.75, r: 1.8, name: 'ソラさん', sub: '大学院生・ロボットの研究', col: '#2f7fd6', act: '話を聞く', icon: '!',
        lines: ['ここは 3階の 研究室。\nわたしは となりの ロボットアームを 作っているの。', 'ロビーの レースカーは「学生フォーミュラ」。\n学生が 自分たちで 設計して 作ったのよ。', '外の 渡りろうかは、2つの たてものを つないでいるの。\n下から 見上げると かっこいいわよ。'] },
      // id つきは game.js で 特別な うごき（花束をもらう・自販機に入れる）
      { fl: 0, id: 'robot', x: 3.3, z: -.6, tx: 3.3, tz: 2.95, r: 1.5, name: 'エヒメ1号', sub: '工学部の ロボット', col: '#2f7fd6', act: '話しかける', icon: '!' },
      { fl: 0, id: 'vend', x: 12.6, z: 7.02, tx: 11.3, tz: 7.02, r: 1.15, name: '青い自販機', sub: '工学部本館 1F', col: '#2f7fd6', act: '調べる', icon: '?' },
    ];
    R.anim.push((dt, t, player) => {
      const cur = R.curF;
      for (const q of R.talks) { if (q.fl !== cur || !q.c) continue; const c = q.c, dx = player.x - c.root.position.x, dz = player.z - c.root.position.z, d = Math.hypot(dx, dz); const want = d < 8 ? Math.atan2(dx, dz) : 0; let da = want - c.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); c.root.rotation.y += da * Math.min(1, dt * 4); animChar(c, dt, 0, false, t + q.x); if (d < 6 && d > 2.2) c.R.sh.rotation.set(-.3, 0, -2.4 + Math.sin(t * 8) * .3); }
      if (cur >= 1) { animChar(st1, dt, 0, false, t + 1.3); animChar(st2, dt, 0, false, t + 2.1); st1.head.rotation.x = Math.sin(t * 9) * .05; }
      if (robotArm) { robotArm.rotation.z = 2.5 + Math.sin(t * 3) * .45; robotHead.rotation.y = Math.sin(t * .8) * .5; }
      if (armJ.length && cur === 2) { armJ[0].rotation.y = t * .6; armJ[1].rotation.z = Math.sin(t * .9) * .5; armJ[2].rotation.z = .9 + Math.sin(t * 1.3) * .4; armJ[3].rotation.y = t * 2; }
    });
    R.spawn = R.doorSpawn(0);
    R.setFloor(0);
    return R;
  }

  // ---------------------------------------------------------------- 工学部本館 地下室（ひみつの 特別指令室）
  // 青い自販機に 花束を 入れると ワープしてくる。デバッグ用の 端末とジェットブーツ、1階へ もどる ワープ装置がある
  function base() {
    const [fc, fg] = mk(256, 256); fg.fillStyle = '#070b13'; fg.fillRect(0, 0, 256, 256); fg.fillStyle = '#0f1724'; fg.fillRect(5, 5, 246, 246);
    fg.strokeStyle = 'rgba(60,200,255,.38)'; fg.lineWidth = 3; fg.strokeRect(1.5, 1.5, 253, 253);
    fg.strokeStyle = 'rgba(60,200,255,.1)'; fg.lineWidth = 2; fg.beginPath(); fg.moveTo(128, 6); fg.lineTo(128, 250); fg.moveTo(6, 128); fg.lineTo(250, 128); fg.stroke();
    const R = room({ hx: 11, hz: 8, H: 4.2, bg: '#020409', floor: tex(fc, 11, 8), wall: '#141c2a', low: '#0b111b', cap: '#3cc8ff', lowH: 1.0, doors: [], lightY: 20,
      hemi: ['#a9c8ff', '#140d1c', .55], sun: ['#b8d0ff', .5] });
    R.name = '工学部本館 地下室'; R.id = 'base'; R.enterMsg = '工学部本館 地下室に ワープした！';
    R.where = () => '工学部本館 地下室（B1）';
    const { hx, hz } = R;
    const neon = c => new THREE.MeshBasicMaterial({ color: c });
    const glow = (c, op = .35) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const CY = neon('#3cc8ff'), RD = neon('#ff3b5c'), GR = neon('#33ffa8');
    const plight = (c, i, x, y, z, d = 14) => { const l = new THREE.PointLight(c, i, d, 2); l.position.set(x, y, z); R.add(l); return l; };
    // ネオンの ライン（かべの上と 足もと）
    R.box(-hx, -hz, hx, -hz + .06, .06, null, { mat: CY, parent: R.back, y0: 3.85, shadow: false });
    R.box(-hx, -hz, hx, -hz + .06, .05, null, { mat: CY, parent: R.back, y0: .06, shadow: false });
    R.box(-hx, -hz, -hx + .06, hz, .06, null, { mat: RD, parent: R.left, y0: 3.85, shadow: false });
    R.box(hx - .06, -hz, hx, hz, .06, null, { mat: GR, parent: R.right, y0: 3.85, shadow: false });
    for (const z of [-4, 0, 4]) { R.box(-hx, z - .02, -hx + .05, z + .02, 3.8, null, { mat: glow('#ff3b5c', .5), parent: R.left, shadow: false }); R.box(hx - .05, z - .02, hx, z + .02, 3.8, null, { mat: glow('#33ffa8', .5), parent: R.right, shadow: false }); }

    // ---- 奥のかべ：モニターの かべ（まん中は キャンパスの 地図）
    const scr = (w, h, x, y, draw, px = 160) => { const m = sign(w, h, draw, px); m.material = new THREE.MeshBasicMaterial({ map: m.material.map }); m.position.set(x, y, -hz + .06); R.back.add(m); R.box(x - w / 2 - .08, -hz, x + w / 2 + .08, -hz + .05, h + .16, '#05070c', { parent: R.back, y0: y - h / 2 - .08, shadow: false }); return m; };
    scr(6.4, 2.7, 0, 2.15, (g, w, h) => {
      g.fillStyle = '#04121d'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(60,200,255,.12)'; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      // キャンパスの 建物（上から見た 形）
      const X0 = -345, Z0 = -488, S = (h - 40) / 740, ox = 30, oz = 20, P = (x, z) => [ox + (x - X0) * S, oz + (z - Z0) * S];
      g.lineWidth = 2.4; g.strokeStyle = '#3cc8ff'; g.fillStyle = 'rgba(60,200,255,.16)';
      for (const b of CAMPUS.buildings) { g.beginPath(); b.p.forEach(([x, z], i) => { const [a, c] = P(x, z); i ? g.lineTo(a, c) : g.moveTo(a, c); }); g.closePath(); g.fill(); g.stroke(); }
      const [kx, kz] = P(-182, 84.6); g.strokeStyle = '#ff3b5c'; g.lineWidth = 4; for (const r of [10, 22, 34]) { g.beginPath(); g.arc(kx, kz, r, 0, 7); g.stroke(); }
      g.fillStyle = '#ff3b5c'; g.beginPath(); g.arc(kx, kz, 6, 0, 7); g.fill();
      g.font = F(800, 26); g.fillText('工学部本館', kx + 40, kz + 8);
      const tx = ox + 760 * S + 40; g.fillStyle = '#3cc8ff'; g.font = F(800, 26); g.fillText('JOHOKU CAMPUS / 城北キャンパス', tx, 64);
      g.font = F(700, 24); g.fillStyle = '#9fe6ff';
      ['エリア ……… 愛媛県 松山市', 'たてもの …… ' + CAMPUS.buildings.length + ' 棟', 'ランナー …… かくにん中', 'じょうたい … オールクリア'].forEach((t, i) => g.fillText(t, tx, 122 + i * 40));
      g.fillStyle = '#33ffa8'; for (let i = 0; i < 14; i++) { const v = .3 + .6 * Math.abs(Math.sin(i * 1.7)); g.fillRect(tx + i * 34, h - 40 - v * 120, 22, v * 120); }
      g.strokeStyle = '#3cc8ff'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    }, 150);
    // 左右の 小さい モニター（レーダーは うごく）
    const [rc, rg] = mk(256, 256); const rt = tex(rc, 1, 1, false);
    const radar = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: rt })); radar.position.set(-5.3, 2.6, -hz + .06); R.back.add(radar);
    R.box(-6.48, -hz, -4.12, -hz + .05, 2.36, '#05070c', { parent: R.back, y0: 1.42, shadow: false });
    const blips = [[.3, .55], [-.5, .2], [.62, -.4], [-.2, -.66]];
    const drawRadar = t => {
      rg.fillStyle = '#021208'; rg.fillRect(0, 0, 256, 256); rg.strokeStyle = 'rgba(51,255,168,.45)'; rg.lineWidth = 2;
      for (const r of [40, 80, 120]) { rg.beginPath(); rg.arc(128, 128, r, 0, 7); rg.stroke(); } rg.beginPath(); rg.moveTo(8, 128); rg.lineTo(248, 128); rg.moveTo(128, 8); rg.lineTo(128, 248); rg.stroke();
      const a = t * 2.2; const gr = rg.createConicGradient ? rg.createConicGradient(a - .9, 128, 128) : null;
      if (gr) { gr.addColorStop(0, 'rgba(51,255,168,0)'); gr.addColorStop(.14, 'rgba(51,255,168,.55)'); gr.addColorStop(.1401, 'rgba(51,255,168,0)'); rg.fillStyle = gr; rg.beginPath(); rg.arc(128, 128, 122, 0, 7); rg.fill(); }
      rg.strokeStyle = '#33ffa8'; rg.lineWidth = 3; rg.beginPath(); rg.moveTo(128, 128); rg.lineTo(128 + Math.cos(a) * 122, 128 + Math.sin(a) * 122); rg.stroke();
      for (const [bx, bz] of blips) { const ba = Math.atan2(bz, bx), da = ((a - ba) % 6.283 + 6.283) % 6.283, al = Math.max(0, 1 - da / 3); rg.fillStyle = `rgba(255,80,100,${al})`; rg.beginPath(); rg.arc(128 + bx * 120, 128 + bz * 120, 6, 0, 7); rg.fill(); }
      rg.fillStyle = '#33ffa8'; rg.font = F(800, 18); rg.fillText('RADAR', 12, 24); rt.needsUpdate = true;
    };
    drawRadar(0);
    // 波形（テクスチャを 横に ながして うごかす）
    const [wc, wg] = mk(512, 128); wg.fillStyle = '#12040a'; wg.fillRect(0, 0, 512, 128); wg.strokeStyle = '#ff3b5c'; wg.lineWidth = 3; wg.beginPath();
    for (let x = 0; x <= 512; x += 2) { const k = x % 128, y = 64 + (k > 50 && k < 58 ? -44 : k >= 58 && k < 66 ? 38 : Math.sin(x * .2) * 4); x ? wg.lineTo(x, y) : wg.moveTo(x, y); } wg.stroke();
    const wt = tex(wc, 1, 1, true); wt.wrapT = THREE.ClampToEdgeWrapping;
    const wave = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .8), new THREE.MeshBasicMaterial({ map: wt })); wave.position.set(5.3, 3.2, -hz + .06); R.back.add(wave);
    R.box(4.07, -hz, 6.53, -hz + .05, .96, '#05070c', { parent: R.back, y0: 2.72, shadow: false });
    scr(2.3, 1.15, 5.3, 1.75, (g, w, h) => { g.fillStyle = '#060a10'; g.fillRect(0, 0, w, h); g.font = '700 20px monospace'; g.fillStyle = '#33ffa8'; ['> connect campus.net ...OK', '> scan runners ......OK', '> load stats ........OK', '> debug mode ........ON', '> _'].forEach((t, i) => g.fillText(t, 16, 34 + i * 30)); }, 150);
    // 看板
    { const s = sign(5.2, .62, (g, w, h) => { g.fillStyle = '#05070c'; rr(g, 0, 0, w, h, 24); g.fill(); g.strokeStyle = '#3cc8ff'; g.lineWidth = 7; rr(g, 7, 7, w - 14, h - 14, 18); g.stroke(); g.fillStyle = '#e8f8ff'; fit(g, 'B1  特別指令室', w * .52, 80, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B1  特別指令室', w * .32, h / 2 + 3); g.fillStyle = '#3cc8ff'; fit(g, 'ENGINEERING SPECIAL UNIT', w * .36, 32); g.fillText('ENGINEERING SPECIAL UNIT', w * .78, h / 2 + 3); }, 200);
      s.material = new THREE.MeshBasicMaterial({ map: s.material.map, transparent: true }); s.position.set(0, 3.8, -hz + .07); R.back.add(s); }
    // ---- 指令デスク（モニターの前）
    R.box(-4.2, -5.9, 4.2, -5.0, .78, '#1c2533', { solid: true }); R.box(-4.25, -5.95, 4.25, -4.95, .05, '#2c3a4f', { y0: .78 });
    R.box(-4.2, -5.02, 4.2, -4.98, .04, null, { mat: CY, y0: .74, shadow: false });
    for (const x of [-3, 0, 3]) { R.box(x - .55, -5.75, x + .55, -5.69, .62, '#0b0f16', { y0: .9 }); R.box(x - .5, -5.69, x + .5, -5.67, .54, null, { mat: neon(x ? '#1e6f9a' : '#7a1d2e'), y0: .94 }); R.box(x - .05, -5.8, x + .05, -5.7, .12, '#0b0f16', { y0: .8 }); R.box(x - .35, -5.35, x + .35, -5.12, .03, '#2b3445', { y0: .83 }); }
    { const f = sign(.5, .36, (g, w, h) => { g.fillStyle = '#c9a25a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5484d'; fit(g, 'TOP SECRET', w * .86, 26); g.textAlign = 'center'; g.fillText('TOP SECRET', w / 2, h / 2 + 9); }, 300); f.rotation.x = -Math.PI / 2; f.rotation.z = .3; f.position.set(1.4, .84, -5.4); R.add(f); }
    // 指令室の人「ゼロ」
    const zero = makeChar({ hair: '#141414', shirt: '#1d222b', sleeve: '#1d222b', collar: '#ffffff', stripe: '#1d222b', pants: '#14171d', longPants: true, shoe: '#111111', outline: true });
    zero.root.position.set(-.6, .02, -6.7); R.add(zero.root);
    { const gl = new THREE.Mesh(new THREE.BoxGeometry(.24, .05, .03), neon('#0a0a0a')); gl.position.set(0, .135, .152); zero.head.add(gl); const tie = new THREE.Mesh(new THREE.BoxGeometry(.05, .26, .02), lam({ color: '#b3122e' })); tie.position.set(0, .3, .16); zero.torso.add(tie); }
    R.circles.push([-.6, -6.7, .45]);
    R.npc = { c: zero, x: -.6, z: -6.7, ry: 0, name: 'ゼロ' };
    // ---- まん中：ホログラムの テーブル
    { const tb = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.2, .82, 32), lam({ color: '#182131' })); tb.position.set(0, .41, .6); tb.castShadow = tb.receiveShadow = true; R.add(tb);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42, .04, 8, 48).rotateX(Math.PI / 2), CY); ring.position.set(0, .84, .6); R.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40).rotateX(-Math.PI / 2), glow('#3cc8ff', .25)); disc.position.set(0, .85, .6); R.add(disc);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 1.9, 32, 1, true), glow('#3cc8ff', .08)); beam.position.set(0, 1.8, .6); R.add(beam);
      const holo = new THREE.Group(); holo.position.set(0, 1.85, .6); R.add(holo);
      const g1 = new THREE.Mesh(new THREE.IcosahedronGeometry(.62, 1), new THREE.MeshBasicMaterial({ color: '#3cc8ff', wireframe: true, transparent: true, opacity: .8 })); holo.add(g1);
      const g2 = new THREE.Mesh(new THREE.IcosahedronGeometry(.34, 0), new THREE.MeshBasicMaterial({ color: '#9fe6ff', wireframe: true })); holo.add(g2);
      const orb = new THREE.Mesh(new THREE.TorusGeometry(.85, .015, 6, 48), new THREE.MeshBasicMaterial({ color: '#ff3b5c' })); holo.add(orb);
      R.circles.push([0, .6, 1.55]);
      R.anim.push((dt, t) => { g1.rotation.y = t * .5; g1.rotation.x = Math.sin(t * .3) * .3; g2.rotation.y = -t * 1.3; g2.rotation.z = t * .7; orb.rotation.x = Math.PI / 2 + Math.sin(t * .8) * .5; orb.rotation.y = t * .9; holo.position.y = 1.85 + Math.sin(t * 1.6) * .06; beam.material.opacity = .07 + .03 * Math.sin(t * 5); });
      plight('#3cc8ff', 18, 0, 2.4, .6, 12);
    }
    // ---- 左のかべ：サーバーラック（ランプが ちかちか）
    const LED = new THREE.InstancedMesh(new THREE.BoxGeometry(.03, .045, .09), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 300); let li = 0; const LM = new THREE.Matrix4(), LC = new THREE.Color();
    const ledCol = ['#33ffa8', '#33ffa8', '#3cc8ff', '#ffcc33', '#ff3b5c', '#0d1a14'];
    for (let i = 0; i < 5; i++) {
      const z0 = -6.6 + i * 1.75;
      R.box(-hx, z0, -hx + .95, z0 + 1.55, 2.8, '#111824', { solid: true, parent: R.left });
      R.box(-hx + .95, z0 + .05, -hx + .97, z0 + 1.5, 2.7, '#1d2738', { parent: R.left, y0: .05, shadow: false });
      for (let r = 0; r < 12; r++) { R.box(-hx + .96, z0 + .12, -hx + .975, z0 + 1.43, .015, '#2b3a52', { parent: R.left, y0: .2 + r * .21, shadow: false });
        for (let k = 0; k < 5 && li < 300; k++) { LM.makeTranslation(-hx + .985, .28 + r * .21, z0 + .25 + k * .24); LED.setMatrixAt(li, LM); LED.setColorAt(li, LC.set(ledCol[(i * 7 + r * 3 + k * 5) % 6])); li++; } }
    }
    LED.count = li; R.left.add(LED);
    { const s = sign(2.2, .4, (g, w, h) => { g.fillStyle = '#05070c'; rr(g, 0, 0, w, h, 10); g.fill(); g.fillStyle = '#ff3b5c'; fit(g, 'SERVER ROOM', w * .9, 30); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SERVER ROOM', w / 2, h / 2 + 2); }); s.material = new THREE.MeshBasicMaterial({ map: s.material.map, transparent: true }); s.rotation.y = Math.PI / 2; s.position.set(-hx + .99, 3.2, -2.3); R.left.add(s); }
    plight('#ff3b5c', 10, -8.6, 2.6, -2.2, 9);
    // ---- 右のかべ：デバッグ端末（能力を 全部 100 に）
    { R.box(hx - 1.1, -4.2, hx, -1.4, .95, '#1a2433', { solid: true, parent: R.right });
      R.box(hx - 1.12, -4.2, hx - 1.08, -1.4, .04, null, { mat: GR, parent: R.right, y0: .9, shadow: false });
      R.box(hx - .5, -4.0, hx - .35, -1.6, 1.7, '#0b0f16', { parent: R.right, y0: .95 });
      const s = sign(2.3, 1.5, (g, w, h) => { g.fillStyle = '#03140c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#33ffa8'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#33ffa8'; g.font = '800 34px monospace'; g.fillText('DEBUG CONSOLE', 30, 58); g.font = F(800, 40); g.fillText('能力 ALL 100', 30, 124);
        g.font = F(700, 26); ['スピード', 'スタミナ', 'リズム'].forEach((t, i) => { g.fillStyle = '#9fffd5'; g.fillText(t, 30, 178 + i * 40); g.fillStyle = '#123d2a'; g.fillRect(150, 160 + i * 40, 190, 22); g.fillStyle = '#33ffa8'; g.fillRect(150, 160 + i * 40, 190, 22); }); }, 200);
      s.material = new THREE.MeshBasicMaterial({ map: s.material.map }); s.rotation.y = -Math.PI / 2; s.position.set(hx - .52, 1.9, -2.8); R.right.add(s);
      const kb = new THREE.Mesh(new THREE.BoxGeometry(.5, .04, 1.2), lam({ color: '#2b3445' })); kb.position.set(hx - .75, .97, -2.8); kb.rotation.z = .12; R.right.add(kb);
      const lab = sign(1.9, .36, (g, w, h) => { g.fillStyle = '#33ffa8'; rr(g, 0, 0, w, h, 10); g.fill(); g.fillStyle = '#03140c'; fit(g, 'デバッグ端末', w * .9, 28); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('デバッグ端末', w / 2, h / 2 + 2); }); lab.rotation.y = -Math.PI / 2; lab.position.set(hx - .05, 3.15, -2.8); R.right.add(lab);
      plight('#33ffa8', 8, hx - 2, 2.4, -2.8, 8);
    }
    // ---- 右のかべ（手前）：マネー端末（コイン・ポイントを カンストに）
    { const MZ = 1.5, gold = '#ffcc33';
      R.box(hx - 1.1, MZ - 1.1, hx, MZ + 1.1, .95, '#2a2414', { solid: true, parent: R.right });
      R.box(hx - 1.12, MZ - 1.1, hx - 1.08, MZ + 1.1, .04, null, { mat: new THREE.MeshBasicMaterial({ color: gold }), parent: R.right, y0: .9, shadow: false });
      R.box(hx - .5, MZ - .95, hx - .35, MZ + .95, 1.5, '#0b0f16', { parent: R.right, y0: .95 });
      const s = sign(1.9, 1.3, (g, w, h) => { g.fillStyle = '#171204'; g.fillRect(0, 0, w, h); g.strokeStyle = gold; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = gold; g.font = '800 30px monospace'; g.fillText('MONEY CONSOLE', 26, 52);
        g.font = F(800, 34); g.fillText('コイン・ポイント', 26, 108); g.fillText('MAX 99999', 26, 152); g.fillStyle = '#ffe9a0'; g.font = F(700, 22); g.fillText('もどすときも 0より下には ならない', 26, 200); }, 200);
      s.material = new THREE.MeshBasicMaterial({ map: s.material.map }); s.rotation.y = -Math.PI / 2; s.position.set(hx - .52, 1.75, MZ); R.right.add(s);
      const kb = new THREE.Mesh(new THREE.BoxGeometry(.5, .04, 1.0), lam({ color: '#3a3222' })); kb.position.set(hx - .75, .97, MZ); kb.rotation.z = .12; R.right.add(kb);
      for (let i = 0; i < 5; i++) { const cn = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .03, 18), lam({ color: gold, emissive: '#7a5a00', emissiveIntensity: .5 })); cn.position.set(hx - .8, .985 + i * .032, MZ + .62); R.right.add(cn); }
      const lab = sign(1.9, .36, (g, w, h) => { g.fillStyle = gold; rr(g, 0, 0, w, h, 10); g.fill(); g.fillStyle = '#2a1e00'; fit(g, 'マネー端末', w * .9, 28); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('マネー端末', w / 2, h / 2 + 2); }); lab.rotation.y = -Math.PI / 2; lab.position.set(hx - .05, 3.0, MZ); R.right.add(lab);
      plight(gold, 7, hx - 2, 2.4, MZ, 7);
    }
    // ---- 右手前：ジェットブーツの ケース
    const BX = 7.4, BZ = 3.6;
    { const ped = new THREE.Mesh(new THREE.CylinderGeometry(.6, .7, .9, 24), lam({ color: '#1a2433' })); ped.position.set(BX, .45, BZ); ped.castShadow = ped.receiveShadow = true; R.add(ped);
      const pr = new THREE.Mesh(new THREE.TorusGeometry(.61, .03, 6, 32).rotateX(Math.PI / 2), CY); pr.position.set(BX, .9, BZ); R.add(pr);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(.95, 1.0, .95), new THREE.MeshLambertMaterial({ color: '#bfe6ff', transparent: true, opacity: .22, depthWrite: false })); glass.position.set(BX, 1.42, BZ); R.add(glass);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.95, 1.0, .95)), new THREE.LineBasicMaterial({ color: '#3cc8ff' })); edges.position.copy(glass.position); R.add(edges);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.75, 2.6, 24, 1, true), glow('#3cc8ff', .07)); cone.position.set(BX, 2.2, BZ); R.add(cone);
      const boots = new THREE.Group(); boots.position.set(BX, 1.1, BZ); R.add(boots); R.bootsModel = boots;
      const bk = lam({ color: '#e3e9f0', emissive: '#3a4a60', emissiveIntensity: .35 }), bl = neon('#3cc8ff');
      for (const s of [-1, 1]) { const b = new THREE.Group(); b.position.x = s * .14; boots.add(b);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(.15, .3, .16), bk); leg.position.y = .2; b.add(leg);
        const ft = new THREE.Mesh(new THREE.BoxGeometry(.16, .12, .32), bk); ft.position.set(0, .06, .06); b.add(ft);
        const so = new THREE.Mesh(new THREE.BoxGeometry(.17, .035, .34), bl); so.position.set(0, .0, .06); b.add(so);
        const st = new THREE.Mesh(new THREE.BoxGeometry(.165, .03, .17), bl); st.position.set(0, .3, 0); b.add(st);
        const jt = new THREE.Mesh(new THREE.CylinderGeometry(.04, .055, .1, 10), lam({ color: '#8a96a6' })); jt.position.set(0, .12, -.12); jt.rotation.x = -.4; b.add(jt); }
      R.circles.push([BX, BZ, .75]);
      R.anim.push((dt, t) => { boots.rotation.y = t * 1.1; boots.position.y = 1.12 + Math.sin(t * 2) * .04; cone.material.opacity = .06 + .03 * Math.sin(t * 3); });
      const lab = sign(2.3, .36, (g, w, h) => { g.fillStyle = '#3cc8ff'; rr(g, 0, 0, w, h, 14); g.fill(); g.fillStyle = '#04121d'; fit(g, 'ジェットブーツ（試作品）', w * .9, 36); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ジェットブーツ（試作品）', w / 2, h / 2 + 2); }, 200); lab.rotation.x = -.35; lab.position.set(BX, .6, BZ + .72); R.add(lab);
      plight('#3cc8ff', 6, BX, 2.6, BZ, 6);
    }
    // ---- 左手前：ワープ装置（1階の 自販機の 前に もどる）
    const WX = -7, WZ = 4.4;
    { const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, .14, 40), lam({ color: '#1a2433' })); pad.position.set(WX, .07, WZ); pad.receiveShadow = true; R.add(pad);
      const rings = [];
      for (const [r, c] of [[1.15, '#3cc8ff'], [.8, '#ff8fab'], [.45, '#3cc8ff']]) { const m = new THREE.Mesh(new THREE.RingGeometry(r - .06, r, 40, 1, 0, Math.PI * 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(WX, .15, WZ); R.add(m); rings.push(m); }
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.6, 32, 1, true), glow('#3cc8ff', .06)); col.position.set(WX, 1.9, WZ); R.add(col);
      R.anim.push((dt, t) => { rings.forEach((m, i) => { m.rotation.y = t * (i % 2 ? -1.4 : 1) * (1 + i * .3); }); col.material.opacity = .05 + .035 * Math.sin(t * 4); });
      const lab = sign(2.4, .4, (g, w, h) => { g.fillStyle = '#ff8fab'; rr(g, 0, 0, w, h, 14); g.fill(); g.fillStyle = '#2a0a14'; fit(g, 'ワープ装置 → 工学部 1F', w * .9, 40); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ワープ装置 → 工学部 1F', w / 2, h / 2 + 2); }, 200); lab.rotation.x = -Math.PI / 2; lab.position.set(WX, .02, WZ + 1.7); R.add(lab);
      plight('#ff8fab', 6, WX, 2.4, WZ, 6);
    }
    // いす・小物
    for (const x of [-3, 3]) { const ch = new THREE.Group(); ch.position.set(x, 0, -4.4); R.add(ch); const cm = lam({ color: '#20293a' }); const seat = new THREE.Mesh(new THREE.BoxGeometry(.55, .1, .55), cm); seat.position.y = .5; ch.add(seat); const bk = new THREE.Mesh(new THREE.BoxGeometry(.55, .6, .08), cm); bk.position.set(0, .85, .26); ch.add(bk); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .45, 8), cm); pole.position.y = .25; ch.add(pole); R.circles.push([x, -4.4, .35]); }
    // 話しかけられるもの（id つきは game.js の とくべつな 動き）
    R.talks = [
      { fl: 0, c: zero, x: -.6, z: -6.7, tx: -.6, tz: -4.4, r: 1.5, name: 'ゼロ', sub: '特別指令室・コードネーム', col: '#1d222b', act: '話を聞く', icon: '!',
        lines: ['……よく来たな。ここは 工学部本館の 地下にある「特別指令室」。\n表向きには 存在しない 部屋だ。', '右の 緑の 端末では、能力を 全部 100に できる。\nとなりの 金色の マネー端末では、コインと ポイントを 99999に できる。', '手前の ケースの ジェットブーツは、外を 速く 走れる 試作品だ。', 'どちらも 開発用の デバッグ道具だよ。\n帰るときは 左手前の ワープ装置に 乗ってくれ。'] },
      { fl: 0, id: 'term', x: hx - .5, z: -2.8, tx: hx - 1.75, tz: -2.8, r: 1.4, name: 'デバッグ端末', sub: 'DEBUG CONSOLE', col: '#0f8a5f', act: '操作する', icon: '⚙' },
      { fl: 0, id: 'money', x: hx - .5, z: 1.5, tx: hx - 1.75, tz: 1.5, r: 1.2, name: 'マネー端末', sub: 'MONEY CONSOLE', col: '#9a7400', act: '操作する', icon: '¥' },
      { fl: 0, id: 'boots', x: BX, z: BZ, tx: BX, tz: BZ + 1.35, r: 1.35, name: 'ジェットブーツ', sub: 'デバッグ用の そうび', col: '#1e6f9a', act: '調べる', icon: '👟' },
      { fl: 0, id: 'warp', x: WX, z: WZ, tx: WX, tz: WZ, r: 1.25, name: 'ワープ装置', sub: '工学部本館 1F へ', col: '#c2185b', act: '1Fへ もどる', icon: '↑' },
    ];
    let led = 0, rad = 0;
    R.anim.push((dt, t, player) => {
      const dx = player.x - zero.root.position.x, dz = player.z - zero.root.position.z, d = Math.hypot(dx, dz); const want = d < 8 ? Math.atan2(dx, dz) : 0; let da = want - zero.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); zero.root.rotation.y += da * Math.min(1, dt * 3);
      animChar(zero, dt, 0, false, t + 5);
      wt.offset.x = (t * .25) % 1;
      rad += dt; if (rad > .08) { rad = 0; drawRadar(t); }
      led += dt; if (led > .16) { led = 0; for (let k = 0; k < 18; k++) { const i = Math.floor(Math.random() * LED.count); LED.setColorAt(i, LC.set(ledCol[Math.floor(Math.random() * 6)])); } LED.instanceColor.needsUpdate = true; }
    });
    R.spawn = { x: WX, z: WZ, ry: Math.PI / 2 };
    R.doorSpawn = () => R.spawn;
    R.doorTag = () => R.spawn;
    return R;
  }

  // ---------------------------------------------------------------- 生協ショップ（店内・かるめ）
  function coop() {
    const [fc, fg] = mk(256, 256); fg.fillStyle = '#d6d2c8'; fg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { fg.fillStyle = (i + j) % 2 ? '#f7f5ef' : '#eeebe3'; fg.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
    const R = room({ hx: 10, hz: 7, H: 3.6, dw: 1.5, bg: '#1d2638', floor: tex(fc, 10, 7), wall: '#f8f5ee', low: '#e8742a', cap: '#c95f1c', lowH: .9, matCol: '#c95f1c' });
    R.name = '生協ショップ'; R.id = 'coop'; R.enterMsg = '生協ショップに 入った';
    const { hx, hz } = R;
    const M = new THREE.Matrix4(), C = new THREE.Color(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
    const prod = new THREE.InstancedMesh(BOX, lam({ color: '#ffffff' }), 1400); let pi = 0;
    const put = (x, y, z, w, h, d, c) => { if (pi >= 1400) return; M.compose(V.set(x, y, z), Q, S3.set(w, h, d)); prod.setMatrixAt(pi, M); prod.setColorAt(pi, C.set(c)); pi++; };
    const pick = (arr, k) => arr[Math.floor(Math.abs(Math.sin(k * 12.9898) * 43758.5453) % arr.length)];
    const tag = (w, h, bg, fgc, text, size = 34) => sign(w, h, (g, W, H) => { g.fillStyle = bg; rr(g, 0, 0, W, H, Math.min(W, H) * .25); g.fill(); g.fillStyle = fgc; fit(g, text, W * .88, size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2); });
    // 奥のかべの 看板
    { const s = sign(6.4, 1.1, (g, w, h) => { g.fillStyle = '#e8742a'; rr(g, 0, 0, w, h, 36); g.fill(); g.fillStyle = '#fff'; g.font = F(400, 84, DELA); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('生協ショップ', w * .4, h / 2 + 4); g.font = F(800, 34); g.fillText('CO-OP', w * .84, h / 2 + 2); });
      s.position.set(-2.2, 2.95, -hz + .02); R.back.add(s); }
    // 左のかべ：お弁当・おにぎりの 冷蔵ケース（ひらいた たな）
    { R.box(-hx, -5.6, -hx + 1.0, 1.6, 1.9, '#dfe3e8', { solid: true, parent: R.left });
      R.box(-hx, -5.6, -hx + .25, 1.6, .5, '#c8cdd4', { parent: R.left, y0: 1.9 });
      const lightM = lam({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: .5 });
      R.box(-hx + .02, -5.55, -hx + .3, 1.55, .06, null, { mat: lightM, parent: R.left, y0: 2.3 });
      const BEN = ['#e5484d', '#f7931e', '#ffd23f', '#2f9d5c', '#7c4d2b', '#f4f1ea', '#ff8fab'];
      for (let sh = 0; sh < 3; sh++) { R.box(-hx + .25, -5.5, -hx + .98, 1.5, .03, '#b8bfc8', { parent: R.left, y0: .6 + sh * .45, shadow: false });
        for (let z = -5.35; z < 1.4; z += .34) { const y = .63 + sh * .45, k = z * 7 + sh; put(-hx + .62, y + .03, z, .5, .06, .28, '#ffffff'); put(-hx + .62, y + .09, z, .48, .03, .26, pick(BEN, k)); } }
      const s = tag(2.4, .45, '#e5484d', '#fff', 'お弁当・おにぎり'); s.rotation.y = Math.PI / 2; s.position.set(-hx + .03, 2.75, -2.0); R.left.add(s); }
    // 右のかべ：飲みものの 冷蔵庫（ガラスとびら）
    { R.box(hx - .95, -5.6, hx, -.4, 2.3, '#d9dde4', { solid: true, parent: R.right });
      const glassM = lam({ color: '#bfe6ff', transparent: true, opacity: .3 });
      R.box(hx - .97, -5.5, hx - .93, -.5, 2.05, null, { mat: glassM, parent: R.right, y0: .15, shadow: false });
      for (let z = -5.5; z <= -.5; z += 1.25) R.box(hx - .99, z - .03, hx - .93, z + .03, 2.05, '#9aa3b0', { parent: R.right, y0: .15, shadow: false });
      const DR = ['#f7931e', '#e5484d', '#2f7fd6', '#2f9d5c', '#ffd23f', '#f4f1ea', '#5ac8fa', '#1b1b1b'];
      for (let sh = 0; sh < 4; sh++) for (let z = -5.35; z < -.6; z += .19) put(hx - .5, .2 + sh * .5, z, .13, .28, .13, pick(DR, z * 5 + sh * 3));
      for (let sh = 0; sh < 4; sh++) R.box(hx - .9, -5.5, hx - .1, -.5, .03, '#c2c8d0', { parent: R.right, y0: .17 + sh * .5, shadow: false });
      const s = tag(1.8, .45, '#2f7fd6', '#fff', '飲みもの'); s.rotation.y = -Math.PI / 2; s.position.set(hx - .03, 2.85, -3.0); R.right.add(s); }
    // まん中の たな（お菓子・カップめん ／ 文房具）
    const PC = ['#e5484d', '#f7931e', '#ffd23f', '#2f9d5c', '#2f7fd6', '#9b5de5', '#f4f1ea', '#ff8fab', '#7c4d2b'];
    const NOTE = ['#2f7fd6', '#e5484d', '#2f9d5c', '#ffd23f', '#f4f1ea', '#9b5de5', '#1b2847'];
    const gondola = (x0, x1, z, kind) => {
      R.box(x0, z - .45, x1, z + .45, .12, '#9aa3b0', { solid: true });
      R.box(x0, z - .05, x1, z + .05, 1.6, '#c9ced6');
      for (const xx of [x0, x1]) R.box(xx - .04, z - .45, xx + .04, z + .45, 1.65, '#9aa3b0');
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
        const y = .14 + k * .38; R.box(x0, s > 0 ? z + .05 : z - .45, x1, s > 0 ? z + .45 : z - .05, .03, '#e6e9ee', { y0: y, shadow: false });
        if (kind === 'note') for (let x = x0 + .12; x < x1 - .1; x += .09) put(x, y + .03, z + s * .25, .05, .24, .3, pick(NOTE, x * 9 + k + s));
        else for (let x = x0 + .14; x < x1 - .12; x += .22) { const kk = x * 5 + k * 3 + s, cup = k === 0 && kind === 'snack'; put(x, y + .03, z + s * .25, cup ? .16 : .17, cup ? .17 : .2 + Math.abs(Math.sin(kk)) * .1, cup ? .16 : .26, pick(PC, kk)); }
      }
    };
    gondola(-6.6, -2.4, -2.4, 'snack'); gondola(-6.6, -2.4, .6, 'snack'); gondola(-.6, 3.8, -2.4, 'note');
    { const a = tag(1.7, .4, '#f7931e', '#fff', 'お菓子・パン'); a.position.set(-4.5, 2.95, -.9); R.add(a); R.box(-4.52, -.92, -4.48, -.88, .55, '#9aa3b0', { y0: 3.15 });
      const b = tag(1.7, .4, '#2f9d5c', '#fff', '文房具'); b.position.set(1.6, 2.95, -2.4); R.add(b); R.box(1.58, -2.42, 1.62, -2.38, .55, '#9aa3b0', { y0: 3.15 }); }
    // 奥のかべ（右）：本・教科書
    { for (let i = 0; i < 3; i++) { const x0 = 3.0 + i * 1.6; R.box(x0, -hz, x0 + 1.5, -hz + .5, 2.2, '#a87b52', { solid: true, parent: R.back });
        for (let r = 0; r < 5; r++) { R.box(x0 + .05, -hz + .02, x0 + 1.45, -hz + .48, .03, '#8a6a4a', { parent: R.back, y0: .1 + r * .42, shadow: false }); for (let x = x0 + .1; x < x0 + 1.4; x += .08) put(x, .13 + r * .42, -hz + .28, .06, .26 + Math.abs(Math.sin(x * 11 + r)) * .06, .32, pick(NOTE.concat(['#7c4d2b', '#c9a27a']), x * 13 + r * 2)); } }
      const s = tag(1.9, .42, '#7c4d2b', '#fff', '書籍・教科書'); s.position.set(5.4, 2.65, -hz + .03); R.back.add(s); }
    // 左手前：旅行の「出発ゲート」（チケットを 使うと 旅行レースが はじまる）と 出発案内板
    const GX = -6.6, GZ = 4.4;
    { const navy = '#1b2847', glowM = new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide });
      for (const x of [GX - 1.3, GX + 1.3]) { R.box(x - .16, GZ - .22, x + .16, GZ + .22, 2.45, '#f4f6fa'); R.box(x - .17, GZ - .23, x + .17, GZ + .23, .12, '#e8742a', { y0: 2.33 }); R.box(x - .17, GZ - .23, x + .17, GZ + .23, .1, '#e8742a'); R.circles.push([x, GZ, .3]); }
      R.box(GX - 1.5, GZ - .26, GX + 1.5, GZ + .26, .55, navy, { y0: 2.45 });
      const s = sign(2.9, .5, (g, w, h) => { g.fillStyle = navy; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd35a'; g.font = F(400, 42, DELA); g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, '✈ 出発ゲート  DEPARTURE', w * .92, 42, 400, DELA); g.fillText('✈ 出発ゲート  DEPARTURE', w / 2, h / 2 + 3); }, 160);
      s.material = new THREE.MeshBasicMaterial({ map: s.material.map }); s.position.set(GX, 2.72, GZ + .27); R.add(s);
      const portal = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), glowM); portal.position.set(GX, 1.2, GZ); R.add(portal);
      const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1.05, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3cc8ff', transparent: true, opacity: .7, depthWrite: false })); ring.position.set(GX, .03, GZ + .9); R.add(ring);
      R.anim.push((dt, t) => { portal.material.opacity = .14 + .1 * Math.sin(t * 2.4); const k = (t * .7) % 1; ring.scale.setScalar(.75 + k * .45); ring.material.opacity = .75 * (1 - k); });
      // 左のかべの 出発案内板
      const DEST = [['道後温泉', '5km', '#2f9d5c'], ['松山城', '5km', '#2f9d5c'], ['アメリカ', '10km', '#2f74c0'], ['イタリア', '10km', '#2f74c0'], ['フランス', '10km', '#2f74c0'], ['イギリス', '10km', '#2f74c0'], ['中国', '10km', '#2f74c0'], ['韓国', '10km', '#2f74c0'], ['オーストラリア', '10km', '#2f74c0']];
      const b = sign(3.6, 1.7, (g, w, h) => { g.fillStyle = '#10182a'; rr(g, 0, 0, w, h, 16); g.fill(); g.fillStyle = '#ffd35a'; g.font = F(800, 36); g.fillText('出発案内  DEPARTURES', 22, 50);
        DEST.forEach(([n, km, c], i) => { const x = 22 + (i % 2) * (w / 2 - 6), y = 92 + Math.floor(i / 2) * 36; g.fillStyle = '#e9eef8'; fit(g, n, 190, 28); g.fillText(n, x, y); g.fillStyle = c; rr(g, x + 205, y - 22, 74, 28, 8); g.fill(); g.fillStyle = '#fff'; g.font = F(800, 20); g.fillText(km, x + 214, y - 1); g.fillStyle = '#7fe08a'; g.font = F(800, 18); g.fillText('搭乗中', x + 290, y - 2); }); }, 128);
      b.rotation.y = Math.PI / 2; b.position.set(-hx + .03, 2.25, 4.5); R.left.add(b);
      const t2 = tag(2.2, .4, '#2f74c0', '#fff', '旅行チケットを 使う ▶', 30); t2.rotation.x = -.5; t2.position.set(GX, .9, GZ + 1.75); R.add(t2);
    }
    const guide = makeChar({ hair: '#2a1e18', shirt: '#2f74c0', sleeve: '#2f74c0', collar: '#ffd35a', stripe: '#2f74c0', pants: '#1b2847', longPants: true, long: true, outline: true });
    guide.root.position.set(GX - 2.25, .02, GZ + .2); R.add(guide.root); R.circles.push([GX - 2.25, GZ + .2, .42]);
    { const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .1, 16), lam({ color: '#1b2847' })); cap2.position.set(0, .31, 0); guide.head.add(cap2); }
    // 右手前：レジ
    { R.box(3.4, 2.5, 8.6, 3.3, 1.0, '#e8742a', { solid: true }); R.box(3.35, 2.45, 8.65, 3.35, .06, '#f3efe6', { y0: 1.0 });
      for (const x of [4.6, 7.2]) { R.box(x - .3, 2.6, x + .3, 3.05, .22, '#2b3445', { y0: 1.06 }); R.box(x - .25, 2.7, x + .25, 2.73, .3, '#3cc8ff', { y0: 1.28 }); }
      const s = tag(1.2, .45, '#c95f1c', '#fff', 'レジ', 38); s.position.set(5.9, 2.55, 2.9); R.add(s); R.box(5.88, 2.88, 5.92, 2.92, .45, '#9aa3b0', { y0: 2.78 });
      // うしろの たな（お茶・ガムなど）
      R.box(3.6, 1.0, 8.4, 1.35, 1.5, '#dfe3e8'); for (let r = 0; r < 3; r++) { R.box(3.6, 1.35, 8.4, 1.55, .03, '#c2c8d0', { y0: .47 + r * .4, shadow: false }); for (let x = 3.8; x < 8.3; x += .25) put(x, .5 + r * .4, 1.45, .16, .22, .14, pick(PC, x * 3 + r)); } }
    // 観葉植物
    for (const [x, z] of [[-hx + .6, hz - .6], [hx - .6, hz - .6]]) { R.box(x - .25, z - .25, x + .25, z + .25, .5, '#b5643c', { solid: true }); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), lam({ color: '#3f8f4a', flatShading: true })); b.position.set(x, 1.0, z); b.castShadow = true; R.add(b); }
    prod.count = pi; prod.castShadow = true; R.add(prod);
    // 人：店員さん（レジのうしろ）と 本を見ている学生
    const clerk = makeChar({ hair: '#2f2420', shirt: '#ffffff', sleeve: '#ffffff', collar: '#e8742a', stripe: '#ffffff', pants: '#2b2f3a', longPants: true, long: true, outline: true });
    clerk.root.position.set(5.9, .02, 1.9); R.add(clerk.root);
    { const ap = new THREE.Mesh(new THREE.BoxGeometry(.38, .5, .05), lam({ color: '#e8742a' })); ap.position.set(0, -.05, .14); clerk.torso.add(ap); }
    R.circles.push([5.9, 1.9, .45]); R.boxes.push([3.4, 1.0, 8.6, 2.5]);
    const stu = makeChar({ hair: '#1b1b1b', shirt: '#5b6b88', sleeve: '#5b6b88', collar: '#ffffff', stripe: '#5b6b88', pants: '#24345a', pack: '#2b3a5e', outline: true });
    stu.root.position.set(5.2, .02, -5.6); stu.root.rotation.y = Math.PI; R.add(stu.root); R.circles.push([5.2, -5.6, .45]);
    R.npc = { c: clerk, x: 5.9, z: 1.9, ry: 0, name: '店員さん' };
    R.talks = [
      { fl: 0, id: 'coopShop', c: clerk, x: 5.9, z: 1.9, tx: 5.9, tz: 4.15, r: 1.7, name: 'ミカさん', sub: '生協ショップの 店員', col: '#e8742a', act: '買いものする', icon: '生' },
      { fl: 0, id: 'gate', c: guide, x: GX, z: GZ, tx: GX, tz: GZ + 1.25, r: 1.35, name: '出発ゲート', sub: 'ツアーガイドの ソラさん', col: '#2f74c0', act: 'チケットを使う', icon: '✈' },
      { fl: 0, c: stu, x: 5.2, z: -5.6, tx: 5.2, tz: -4.3, r: 1.5, name: '本を見ている学生', sub: '工学部 1年', col: '#5b6b88', act: '話しかける', icon: '!', look: false,
        lines: ['あ、どうも。\n来週の 授業で つかう 教科書を さがしてるんだ。', '生協ショップは 授業の 合間に すぐ来られて べんり！\nお昼は ここの お弁当が 多いかな。'] },
    ];
    R.anim.push((dt, t, player) => {
      for (const q of R.talks) { const c = q.c, dx = player.x - c.root.position.x, dz = player.z - c.root.position.z, d = Math.hypot(dx, dz); const want = d < (q.look === false ? 2.6 : 7) ? Math.atan2(dx, dz) : q.look === false ? Math.PI : 0; let da = want - c.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); c.root.rotation.y += da * Math.min(1, dt * 4); animChar(c, dt, 0, false, t + q.x); }
      if (Math.hypot(player.x - 5.9, player.z - 1.9) < 4.5) clerk.R.sh.rotation.set(-.3, 0, -2.4 + Math.sin(t * 8) * .3);
    });
    R.spawn = R.doorSpawn(0);
    return R;
  }

  // ---------------------------------------------------------------- 生協食堂（生協ショップの 西がわ・生協前広場からの 入口）
  function cafe() {
    const [fc, fg] = mk(256, 256); fg.fillStyle = '#c9b79c'; fg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) { fg.fillStyle = i % 2 ? '#e6d6bb' : '#dfcdb0'; fg.fillRect(2, i * 64 + 2, 252, 60); }
    const R = room({ hx: 12, hz: 8, H: 3.8, dw: 1.5, bg: '#1d2638', floor: tex(fc, 12, 8), wall: '#fbf6ec', low: '#cc4b37', cap: '#a63a2a', lowH: .9, matCol: '#a63a2a' });
    R.name = '生協食堂'; R.id = 'cafe'; R.enterMsg = '生協食堂に 入った';
    const { hx, hz } = R;
    const M = new THREE.Matrix4(), C = new THREE.Color(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
    const inst = (geo, n) => { const m = new THREE.InstancedMesh(geo, lam({ color: '#ffffff' }), n); m.count = 0; m.castShadow = true; m.receiveShadow = true; R.add(m); return m; };
    const put = (m, x, y, z, sx, sy, sz, c, ry = 0) => { Q.setFromAxisAngle(V.set(0, 1, 0), ry); M.compose(V.set(x, y, z), Q, S3.set(sx, sy, sz)); m.setMatrixAt(m.count, M); m.setColorAt(m.count, C.set(c)); m.count++; };
    const boxes = inst(BOX, 900), CYL = new THREE.CylinderGeometry(.5, .42, 1, 14).translate(0, .5, 0), bowls = inst(CYL, 160);
    const tag = (w, h, bg, fgc, text, size = 34) => sign(w, h, (g, W, H) => { g.fillStyle = bg; rr(g, 0, 0, W, H, Math.min(W, H) * .25); g.fill(); g.fillStyle = fgc; fit(g, text, W * .88, size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2); });
    // ---- 奥のかべ：メニューの 黒板
    { const s = sign(9.6, 1.5, (g, w, h) => {
        g.fillStyle = '#7a5232'; rr(g, 0, 0, w, h, 18); g.fill(); g.fillStyle = '#25392f'; g.fillRect(14, 14, w - 28, h - 28);
        g.fillStyle = '#fff6d8'; fit(g, '生協食堂 きょうの メニュー', w * .45, 40); g.fillText('生協食堂 きょうの メニュー', 34, 58);
        const menu = [['日替わり定食', 43, '#ffd23f'], ['カレーライス', 33, '#ffb36b'], ['しょうゆラーメン', 38, '#fff6d8'], ['じゃこ天うどん', 30, '#9fe6b4'], ['鯛めし', 45, '#ffb3c7'], ['みかんゼリー', 10, '#ffa64d']];
        menu.forEach(([n, p, c], i) => { const x = 34 + (i % 3) * (w - 60) / 3, y = 112 + Math.floor(i / 3) * 52; g.fillStyle = c; fit(g, n, 215, 32); g.fillText(n, x, y); g.fillStyle = '#fff6d8'; g.font = F(800, 28); g.fillText(p + 'コイン', x + 222, y); });
        g.fillStyle = 'rgba(255,255,255,.5)'; g.font = F(700, 22); g.fillText('食券を 買ってから カウンターへ どうぞ', w - 420, 58);
      }, 120);
      s.position.set(-4.6, 2.75, -hz + .03); R.back.add(s); }
    { const s = tag(3.2, .6, '#cc4b37', '#fff', '生協食堂', 48); s.position.set(7.6, 2.95, -hz + .03); R.back.add(s); }
    // ---- 奥：ちゅうぼう と カウンター
    const steel = lam({ color: '#c3c9d1' }), steelD = lam({ color: '#9aa3ae' });
    R.box(-11.6, -hz, 1.4, -7.3, .95, null, { mat: steel, solid: true, parent: R.back });            // 奥の 調理台
    R.box(-11.6, -hz, 1.4, -7.3, .04, null, { mat: steelD, y0: .95, parent: R.back, shadow: false });
    for (const x of [-10, -7.6, -5.2]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(.32, .3, .45, 18), steelD); pot.position.set(x, 1.2, -7.65); pot.castShadow = true; R.add(pot); }
    R.box(-3.6, -7.95, -1.0, -7.35, .5, '#2b3445', { y0: .99 }); R.box(-3.5, -7.4, -1.1, -7.36, .3, '#ff7a3c', { y0: 1.05, mat: lam({ color: '#ff7a3c', emissive: '#ff4a1c', emissiveIntensity: .6 }) });
    R.box(-11.6, -6.3, 1.4, -5.5, .95, '#e9e1d2', { solid: true });                                   // カウンター
    R.box(-11.65, -6.35, 1.45, -5.45, .05, null, { mat: steel, y0: .95, shadow: false });
    R.box(-11.6, -6.0, 1.4, -5.96, .5, null, { mat: lam({ color: '#d9f0ff', transparent: true, opacity: .35 }), y0: 1.25, shadow: false });
    R.box(-11.6, -6.05, 1.4, -5.91, .04, null, { mat: steelD, y0: 1.75, shadow: false });
    for (let x = -11.3; x < 1.2; x += .55) { const k = Math.round(x * 3); put(boxes, x, 1.0, -5.75, .42, .03, .32, '#f0e6d2'); put(bowls, x, 1.03, -5.75, .24, .1, .24, ['#ffffff', '#f4efe4', '#ffd23f', '#c0392b'][(k % 4 + 4) % 4]); put(bowls, x - .01, 1.11, -5.75, .2, .02, .2, ['#e8a33d', '#c98b4b', '#f7d774', '#9fd36b', '#ffb3c7'][(k % 5 + 5) % 5]); }
    // 湯気
    const steam = []; { const [c, g] = mk(64, 64); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = tex(c, 1, 1, false);
      for (let i = 0; i < 9; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: .5 })); sp.userData = { x: [-10, -7.6, -5.2][i % 3], ph: i / 9 }; R.add(sp); steam.push(sp); } }
    // 食堂の人
    const cook = (look, x) => { const c = makeChar({ pants: '#2b2f3a', longPants: true, long: true, outline: true, ...look }); c.root.position.set(x, .02, -6.85); R.add(c.root);
      const ap = new THREE.Mesh(new THREE.BoxGeometry(.38, .52, .05), lam({ color: '#ffffff' })); ap.position.set(0, -.06, .14); c.torso.add(ap);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(.16, .17, .14, 14), lam({ color: '#ffffff' })); hat.position.set(0, .3, 0); c.head.add(hat); R.circles.push([x, -6.85, .35]); return c; };
    const haru = cook({ hair: '#5a4a42', shirt: '#cc4b37', sleeve: '#cc4b37', collar: '#ffffff', stripe: '#cc4b37' }, -4.8);
    const cook2 = cook({ hair: '#1b1b1b', shirt: '#cc4b37', sleeve: '#cc4b37', collar: '#ffffff', stripe: '#cc4b37' }, -9.2);
    // ---- 左のかべ：食券機
    { R.box(-hx, -4.9, -hx + .75, -3.5, 1.75, '#e9ecef', { solid: true, parent: R.left });
      const s = sign(1.25, 1.0, (g, w, h) => { g.fillStyle = '#2b3445'; g.fillRect(0, 0, w, h); const C2 = ['#ffd23f', '#ffb36b', '#fff6d8', '#9fe6b4', '#ffb3c7', '#ffa64d', '#8fd0ff', '#fff6d8']; for (let i = 0; i < 8; i++) { g.fillStyle = C2[i]; rr(g, 10 + (i % 2) * (w / 2 - 5), 34 + Math.floor(i / 2) * 22, w / 2 - 15, 18, 4); g.fill(); } g.fillStyle = '#fff'; g.font = F(800, 20); g.fillText('食券', 12, 24); }, 128);
      s.rotation.y = Math.PI / 2; s.position.set(-hx + .77, 1.25, -4.2); R.left.add(s);
      const t2 = tag(1.4, .36, '#cc4b37', '#fff', '食券機', 30); t2.rotation.y = Math.PI / 2; t2.position.set(-hx + .03, 2.15, -4.2); R.left.add(t2); }
    // ---- 右奥：返却口・お茶
    { R.box(4.0, -hz, 7.4, -7.2, 1.0, '#d9dde4', { solid: true, parent: R.back }); R.box(4.1, -7.8, 7.3, -7.25, .06, '#5c6578', { y0: 1.0, parent: R.back });
      for (let i = 0; i < 5; i++) put(boxes, 4.5 + i * .62, 1.06, -7.5, .42, .03, .32, '#e4dccb');
      const s = tag(2.2, .42, '#5c6578', '#fff', '返却口 ／ ごちそうさま！', 30); s.position.set(5.7, 2.0, -hz + .03); R.back.add(s);
      R.box(9.0, -hz, 10.6, -7.3, 1.35, '#e9ecef', { solid: true, parent: R.back }); R.box(9.2, -7.32, 10.4, -7.28, .5, '#2f7fd6', { y0: .7, parent: R.back });
      const t3 = tag(1.4, .34, '#2f7fd6', '#fff', 'お茶・お水', 28); t3.position.set(9.8, 1.75, -hz + .03); R.back.add(t3); }
    // ---- 右のかべ：テレビ・窓
    { const s = sign(2.4, 1.4, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a6fc9'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff'; g.font = F(800, 30); g.fillText('愛大ニュース', 26, 56); g.font = F(700, 22); g.fillText('城北キャンパスで', 26, 100); g.fillText('かけっこ大会 開さい中！', 26, 132); g.fillStyle = '#ffcc33'; g.fillRect(10, h - 40, w - 20, 30); g.fillStyle = '#1b2847'; g.font = F(800, 20); g.fillText('▶ きょうの 天気：はれ', 20, h - 18); }, 128);
      s.rotation.y = -Math.PI / 2; s.position.set(hx - .05, 2.3, -2.6); R.right.add(s); }
    const win = (side, z0, z1) => { const g = side === 'left' ? R.left : R.right, x = side === 'left' ? -hx + .03 : hx - .03;
      const w = sign(z1 - z0, 1.7, (gg, W, H) => { const gr = gg.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#9fd3ff'); gr.addColorStop(1, '#e3f3ff'); gg.fillStyle = gr; gg.fillRect(0, 0, W, H); gg.fillStyle = '#7fbf6a'; gg.fillRect(0, H * .72, W, H * .28); gg.strokeStyle = '#ffffff'; gg.lineWidth = 10; gg.strokeRect(5, 5, W - 10, H - 10); for (let x2 = W / 3; x2 < W - 5; x2 += W / 3) { gg.beginPath(); gg.moveTo(x2, 0); gg.lineTo(x2, H); gg.stroke(); } }, 64);
      w.rotation.y = side === 'left' ? Math.PI / 2 : -Math.PI / 2; w.position.set(x, 2.05, (z0 + z1) / 2); g.add(w); };
    win('left', -1.8, 2.8); win('left', 3.4, 7.2); win('right', .2, 3.6);
    // ---- 右手前：ランクアップ戦の けいじ板と ライバル
    const RBZ = 5.8;
    const board = sign(3.0, 1.7, () => {}, 128); board.rotation.y = -Math.PI / 2; board.position.set(hx - .04, 2.1, RBZ); R.right.add(board);
    R.setBoard = (ranks, cur, next) => {
      const [c, g] = mk(384, 218); const W = 384, H = 218;
      g.fillStyle = '#8a5a32'; rr(g, 0, 0, W, H, 14); g.fill(); g.fillStyle = '#f6eedc'; g.fillRect(10, 10, W - 20, H - 20);
      g.fillStyle = '#cc4b37'; g.fillRect(10, 10, W - 20, 40); g.fillStyle = '#fff'; g.font = F(400, 26, DELA); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ランクアップ戦', W / 2, 31);
      ranks.forEach((r, i) => { const x = 20 + (i % 3) * 118, y = 64 + Math.floor(i / 3) * 42, on = i === cur, done = i < cur;
        g.fillStyle = on ? r.col : done ? '#d9e8dc' : '#ffffff'; rr(g, x, y, 108, 34, 8); g.fill(); g.strokeStyle = r.col; g.lineWidth = 3; rr(g, x, y, 108, 34, 8); g.stroke();
        g.fillStyle = on ? '#fff' : done ? '#5a7a62' : '#1b2847'; fit(g, r.name, 96, 20, 800); g.fillText(r.name, x + 54, y + 13); g.font = F(700, 12); g.fillText(`相手 Lv1〜${r.max}`, x + 54, y + 28); });
      g.fillStyle = '#1b2847'; g.font = F(800, 14); g.fillText(next ? `つぎの あいて：${next}` : 'さいこうランク たっせい！', W / 2, H - 16);
      const t = tex(c, 1, 1, false); if (board.material.map) board.material.map.dispose(); board.material.map = t; board.material.needsUpdate = true;
    };
    let rival = null; const RVX = hx - 1.15, RVZ = RBZ - .1;
    R.circles.push([RVX, RVZ, .42]);
    R.setRival = look => { if (rival) R.scene.remove(rival.root); rival = null; if (!look) return; rival = makeChar({ outline: true, ...look }); rival.root.position.set(RVX, .02, RVZ); rival.root.rotation.y = -Math.PI / 2; R.add(rival.root); R.talks.find(q => q.id === 'rival').c = rival; };
    // 食券を わたすと、トレーに のった ごはん（主人公が もつ・テーブルに おく）
    R.makeTray = (food, bowl = '#ffffff', kind = 'bowl') => {
      const g = new THREE.Group(), m = c => lam({ color: c });
      const tray = new THREE.Mesh(new THREE.BoxGeometry(.46, .025, .34), m('#e4dccb')); g.add(tray);
      if (kind === 'plate') { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.15, .13, .03, 20), m(bowl)); pl.position.set(-.04, .03, 0); g.add(pl); const rice = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), m('#fbf8f0')); rice.scale.y = .55; rice.position.set(-.09, .06, 0); rice.userData.food = 1; g.add(rice); const cu = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 8), m(food)); cu.scale.y = .4; cu.position.set(.01, .055, .01); cu.userData.food = 1; g.add(cu); }
      else if (kind === 'set') { for (const [x, z, r, c] of [[-.12, -.06, .07, '#fbf8f0'], [.1, -.06, .07, '#c98b4b'], [0, .08, .09, food]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .8, .07, 16), m(bowl)); b.position.set(x, .045, z); g.add(b); const f = new THREE.Mesh(new THREE.CylinderGeometry(r * .9, r * .9, .01, 16), m(c)); f.position.set(x, .08, z); f.userData.food = 1; g.add(f); } }
      else { const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .085, .1, 18), m(bowl)); b.position.set(0, .06, 0); g.add(b); const f = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .012, 18), m(food)); f.position.set(0, .1, 0); f.userData.food = 1; g.add(f); if (kind === 'udon') { const tn = new THREE.Mesh(new THREE.BoxGeometry(.08, .015, .05), m('#b07a4a')); tn.position.set(.02, .11, .02); tn.userData.food = 1; g.add(tn); } }
      const hs = new THREE.Mesh(new THREE.BoxGeometry(.012, .012, .22), m('#7a5232')); hs.position.set(.19, .025, 0); g.add(hs);
      g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
    };
    // ---- テーブルと いす（3列 × 4つ）
    const TX = [-8.2, -3.5, 3.5, 8.2], TZ = [-2.5, .85, 4.2], seats = [];
    for (const z of TZ) for (const x of TX) {
      R.box(x - 1.5, z - .5, x + 1.5, z + .5, .06, '#d8b48a', { y0: .7, solid: false });
      for (const dx of [-1.3, 1.3]) R.box(x + dx - .05, z - .05, x + dx + .05, z + .05, .7, '#7a5232', { shadow: false });
      R.boxes.push([x - 1.55, z - .95, x + 1.55, z + .95]);
      for (const s of [-1, 1]) for (const dx of [-1, 0, 1]) {
        const cx = x + dx, cz = z + s * .78; put(boxes, cx, .42, cz, .42, .06, .4, '#cc4b37'); put(boxes, cx, .45, cz + s * .19, .42, .42, .05, '#cc4b37'); put(boxes, cx, 0, cz, .05, .42, .05, '#5c4a3a');
        seats.push([cx, cz, s]);
      }
    }
    // ---- すわって 食べている 学生
    const sit = (look, si, food) => { const [x, z, s] = seats[si]; const c = makeChar({ outline: true, ...look }); c.root.position.set(x, -.38, z); c.root.rotation.y = s > 0 ? Math.PI : 0; R.add(c.root);
      for (const l of [c.L, c.R]) { l.hp.rotation.x = -1.5; l.kn.rotation.x = 1.5; l.sh.rotation.x = -.7; l.el.rotation.x = -.8; }
      put(boxes, x, .76, z - s * .45, .42, .03, .32, '#f0e6d2'); put(bowls, x, .79, z - s * .45, .22, .09, .22, '#ffffff'); put(bowls, x, .86, z - s * .45, .18, .02, .18, food);
      return c; };
    const s1 = sit({ hair: '#1b1b1b', shirt: '#2f7fd6', sleeve: '#2f7fd6', collar: '#fff', stripe: '#2f7fd6', pants: '#24345a', pack: '#2b3a5e' }, 1, '#e8a33d');
    const s2 = sit({ hair: '#6b3a22', shirt: '#f4f1ea', sleeve: '#f4f1ea', collar: '#2f9d5c', stripe: '#f4f1ea', pants: '#2b2f3a', long: true }, 4, '#f7d774');
    const s3 = sit({ hair: '#2a2422', shirt: '#2f9d5c', sleeve: '#2f9d5c', collar: '#fff', stripe: '#2f9d5c', pants: '#2b2f3a' }, 6 * 6 + 2, '#c98b4b');
    const s4 = sit({ hair: '#3b2a22', shirt: '#9b5de5', sleeve: '#9b5de5', collar: '#fff', stripe: '#9b5de5', pants: '#24345a', long: true }, 6 * 6 + 4, '#9fd36b');
    // 観葉植物
    for (const [x, z] of [[-hx + .6, hz - .6], [hx - .6, hz - .6]]) { R.box(x - .25, z - .25, x + .25, z + .25, .5, '#b5643c', { solid: true }); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), lam({ color: '#3f8f4a', flatShading: true })); b.position.set(x, 1.0, z); b.castShadow = true; R.add(b); }
    boxes.instanceMatrix.needsUpdate = true; bowls.instanceMatrix.needsUpdate = true;
    R.npc = { c: haru, x: -4.8, z: -6.85, ry: 0, name: 'ハルコさん' };
    const st = si => ({ x: seats[si][0], z: seats[si][1], tx: seats[si][0], tz: seats[si][1] + seats[si][2] * .6 }); // すわっている人の うしろがわ
    R.talks = [
      { fl: 0, id: 'haruko', c: haru, x: -4.8, z: -6.85, tx: -4.8, tz: -4.95, r: 1.6, name: 'ハルコさん', sub: '生協食堂の おばちゃん', col: '#cc4b37', act: '話しかける', icon: '食', turn: true,
        lines: ['いらっしゃい！ 生協食堂へ ようこそ。', 'きょうの おすすめは 日替わり定食と じゃこ天うどん。\n食券を 買ってから カウンターに ならんでね。', 'よく食べて、よく走る！\nそれが いちばんの トレーニングよ。'] },
      { fl: 0, id: 'ticketM', x: -hx + .4, z: -4.2, tx: -hx + 1.3, tz: -4.2, r: 1.2, name: '食券機', sub: '生協食堂', col: '#5c6578', act: '食券を買う', icon: '券',
        lines: ['メニューの ボタンが ずらりと ならんでいる。', '日替わり定食、カレー、ラーメン、じゃこ天うどん、鯛めし……\nどれに しようか まよってしまう。'] },
      { fl: 0, c: s1, ...st(1), r: 1.3, name: 'カレーを食べている学生', sub: '理学部 2年', col: '#2f7fd6', act: '話しかける', icon: '!',
        lines: ['ここの カレー、安くて おいしいんだよ。\n午後の 授業の 前は いつも ここ！'] },
      { fl: 0, c: s3, ...st(6 * 6 + 2), r: 1.3, name: 'うどんを食べている学生', sub: '工学部 1年', col: '#2f9d5c', act: '話しかける', icon: '!',
        lines: ['じゃこ天うどん、食べたこと ある？\n愛媛の 名物なんだ。', '走ったあとの うどんは さいこうだよ〜。'] },
      { fl: 0, id: 'returnT', x: 5.7, z: -7.6, tx: 5.7, tz: -6.5, r: 1.2, name: '返却口', sub: 'ごちそうさま！', col: '#5c6578', act: 'トレーを返す', icon: '返' },
      { fl: 0, id: 'rankBoard', x: hx - .2, z: RBZ + 1.05, tx: hx - 1.0, tz: RBZ + 1.55, r: .8, name: 'ランクアップ戦の けいじ板', sub: '生協食堂', col: '#cc4b37', act: '見る', icon: '掲' },
      { fl: 0, id: 'rival', c: null, x: RVX, z: RVZ, tx: RVX - 1.1, tz: RVZ, r: 1.0, name: 'ライバル', sub: 'ランクアップ戦', col: '#cc4b37', act: 'ランクアップ戦', icon: '⚔' },
    ];
    R.seats = seats; R.taken = new Set([1, 4, 6 * 6 + 2, 6 * 6 + 4]);
    R.anim.push((dt, t, player) => {
      if (rival) { const dx = player.x - RVX, dz = player.z - RVZ, d = Math.hypot(dx, dz); const want = d < 6 ? Math.atan2(dx, dz) : -Math.PI / 2; let da = want - rival.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); rival.root.rotation.y += da * Math.min(1, dt * 4); animChar(rival, dt, 0, false, t + 2); if (d < 4 && d > 1.4) rival.R.sh.rotation.set(-.2, 0, -2.5 + Math.sin(t * 7) * .25); }
      const c = haru, dx = player.x - c.root.position.x, dz = player.z - c.root.position.z, d = Math.hypot(dx, dz); const want = d < 7 ? Math.atan2(dx, dz) : 0; let da = want - c.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); c.root.rotation.y += da * Math.min(1, dt * 4);
      animChar(haru, dt, 0, false, t); animChar(cook2, dt, 0, false, t + 1); cook2.root.rotation.y = Math.PI; cook2.R.sh.rotation.set(-1.1 + Math.sin(t * 5) * .35, 0, 0); cook2.R.el.rotation.x = -.6;
      if (d < 4.5 && d > 1.2) haru.R.sh.rotation.set(-.3, 0, -2.4 + Math.sin(t * 8) * .3);
      for (const c2 of [s1, s2, s3, s4]) { const sh = c2.R.sh; sh.rotation.x = -.9 + Math.max(0, Math.sin(t * 2.2 + c2.root.position.x)) * .5; c2.head.rotation.x = .15 + Math.sin(t * 2.2 + c2.root.position.x) * .05; }
      for (const sp of steam) { const u = sp.userData, k = (t * .35 + u.ph) % 1; sp.position.set(u.x + Math.sin(t + u.ph * 9) * .08, 1.45 + k * 1.4, -7.65); sp.scale.setScalar(.35 + k * .6); sp.material.opacity = .45 * (1 - k); }
    });
    R.spawn = R.doorSpawn(0);
    return R;
  }

  // ---------------------------------------------------------------- 共通講義棟B・総合教育棟1（1F 大講義室）
  function kogi() {
    const [fc, fg] = mk(256, 256); fg.fillStyle = '#c4c8c2'; fg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { fg.fillStyle = (i + j) % 2 ? '#cfd2cb' : '#c8ccc5'; fg.fillRect(i * 128 + 1, j * 128 + 1, 126, 126); }
    for (let k = 0; k < 700; k++) { fg.fillStyle = `rgba(${k % 2 ? 255 : 0},${k % 2 ? 255 : 0},${k % 2 ? 255 : 0},${.03 + (k % 7) * .008})`; fg.fillRect((k * 73) % 256, (k * 151) % 256, 2, 2); }
    const R = room({ hx: 12, hz: 9.5, H: 3.8, dw: 1.3, bg: '#1d2430', floor: tex(fc, 12, 9.5), wall: '#f3f1ea', low: '#7d8f9e', cap: '#5f7080', lowH: 1.0, matCol: '#3d5a80',
      doors: [{ side: 'front', c: -10.3, dw: 1.3 }, { side: 'front', c: 10.3, dw: 1.3 }] });
    R.name = '共通講義棟B'; R.id = 'kogi'; R.enterMsg = '共通講義棟B 1F 大講義室に 入った';
    const { hx, hz } = R;
    const M = new THREE.Matrix4(), C = new THREE.Color(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
    const inst = new THREE.InstancedMesh(BOX, lam({ color: '#ffffff' }), 700); let ni = 0;
    const put = (x, y, z, w, h, d, c) => { if (ni >= 700) return; M.compose(V.set(x, y, z), Q, S3.set(w, h, d)); inst.setMatrixAt(ni, M); inst.setColorAt(ni, C.set(c)); ni++; };
    const tag = (w, h, bg, fgc, text, size = 34) => sign(w, h, (g, W, H) => { g.fillStyle = bg; rr(g, 0, 0, W, H, Math.min(W, H) * .25); g.fill(); g.fillStyle = fgc; fit(g, text, W * .88, size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2); });
    const chalk = '"Klee One","M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif';
    // ---- 前（奥の かべ）：黒板・時計・スクリーン
    { R.box(-5.8, -hz, 5.8, -hz + .06, 1.78, '#a8b0b8', { parent: R.back, y0: .98 }); // わく
      R.box(-5.6, -hz, 5.6, -hz + .08, 1.6, '#2e5a47', { parent: R.back, y0: 1.07 });
      R.box(-5.6, -hz, 5.6, -hz + .2, .05, '#9aa3ab', { parent: R.back, y0: .98 }); // チョーク おき
      for (const [x, c] of [[-4.2, '#ffffff'], [-4.05, '#ffe08a'], [-3.9, '#ffb3c1'], [3.6, '#ffffff']]) put(x, 1.03, -hz + .12, .09, .025, .025, c);
      put(4.3, 1.03, -hz + .12, .32, .06, .12, '#3b3f46'); // 黒板けし
      const d = new Date(), wk = '日月火水木金土'[d.getDay()];
      const bd = sign(11.1, 1.52, (g, w, h) => {
        g.textBaseline = 'alphabetic'; g.fillStyle = '#f4f4ec'; g.font = F(700, 64, chalk); g.fillText('ランニング科学入門　第8回', 40, 82);
        g.fillStyle = '#ffe08a'; g.font = F(700, 52, chalk); g.fillText('はやく 走る からだの しくみ', 60, 160);
        g.fillStyle = '#f4f4ec'; g.font = F(700, 60, chalk); g.fillText('スピード ＝ ピッチ × ストライド', 70, 250);
        g.fillStyle = '#ffb3c1'; g.font = F(700, 40, chalk); g.fillText('（1秒の 歩数）　（1歩の 長さ）', 300, 300);
        // 走る 人の 絵（チョーク）
        g.strokeStyle = '#f4f4ec'; g.lineWidth = 6; g.lineCap = 'round'; const ox = 860, oy = 90;
        g.beginPath(); g.arc(ox, oy, 18, 0, 7); g.stroke();
        g.beginPath(); g.moveTo(ox - 4, oy + 18); g.lineTo(ox - 20, oy + 95); g.moveTo(ox - 8, oy + 40); g.lineTo(ox + 30, oy + 60); g.lineTo(ox + 50, oy + 35); g.moveTo(ox - 8, oy + 40); g.lineTo(ox - 45, oy + 55); g.lineTo(ox - 60, oy + 85);
        g.moveTo(ox - 20, oy + 95); g.lineTo(ox + 20, oy + 135); g.lineTo(ox + 10, oy + 185); g.moveTo(ox - 20, oy + 95); g.lineTo(ox - 60, oy + 150); g.lineTo(ox - 100, oy + 150); g.stroke();
        g.setLineDash([10, 12]); g.beginPath(); g.moveTo(ox - 100, oy + 205); g.lineTo(ox + 60, oy + 205); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#ffe08a'; g.font = F(700, 34, chalk); g.fillText('← ストライド →', ox - 115, oy + 245);
        g.fillStyle = '#f4f4ec'; g.font = F(700, 40, chalk); g.textAlign = 'right'; g.fillText(`${d.getMonth() + 1}月${d.getDate()}日（${wk}）`, w - 40, 70);
        g.font = F(700, 34, chalk); g.fillText('日直', w - 40, 130); g.fillText('ハルト', w - 40, 175);
        g.strokeStyle = 'rgba(244,244,236,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w - 210, 30); g.lineTo(w - 210, h - 30); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.06)'; for (let k = 0; k < 18; k++) { g.beginPath(); g.ellipse(100 + k * 70, 60 + (k * 97) % (h - 120), 70, 22, .2, 0, 7); g.fill(); } // 消したあと
      }, 110);
      bd.position.set(0, 1.87, -hz + .09); R.back.add(bd);
      // 時計
      const ck = sign(.62, .62, (g, w) => { const r = w / 2; g.fillStyle = '#fff'; g.beginPath(); g.arc(r, r, r - 3, 0, 7); g.fill(); g.strokeStyle = '#3b3f46'; g.lineWidth = 6; g.stroke();
        g.fillStyle = '#3b3f46'; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.fillRect(r + Math.sin(a) * (r - 14) - 2, r - Math.cos(a) * (r - 14) - 2, 4, 4); }
        g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.moveTo(r, r); g.lineTo(r + Math.sin(-.6) * r * .45, r - Math.cos(-.6) * r * .45); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(r, r); g.lineTo(r + Math.sin(2.1) * r * .7, r - Math.cos(2.1) * r * .7); g.stroke(); });
      ck.position.set(0, 3.25, -hz + .05); R.back.add(ck);
      // スクリーン（右）：スライド
      R.box(6.3, -hz, 10.7, -hz + .14, .14, '#d9dde2', { parent: R.back, y0: 3.3 });
      const sc = sign(4.2, 2.3, (g, w, h) => { g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d5a80'; g.fillRect(0, 0, w, 70); g.fillStyle = '#fff'; g.font = F(800, 40); g.fillText('今日の ポイント', 24, 50);
        const pts = ['① うでは ひじを まげて 前後に ふる', '② 目線は 少し 先を 見る', '③ リズムよく いきを すう・はく', '④ 走った あとは ストレッチ'];
        g.fillStyle = '#2b3445'; pts.forEach((t, i) => { fit(g, t, w - 60, 34, 700); g.fillText(t, 30, 128 + i * 52); }); g.fillStyle = '#9aa3ab'; g.font = F(700, 20); g.fillText('ランニング科学入門 / 共通教育', 24, h - 16); }, 110);
      sc.position.set(8.5, 2.12, -hz + .1); R.back.add(sc);
      const rm = tag(1.7, .42, '#3d5a80', '#fff', '大講義室 B101', 30); rm.position.set(-8.6, 2.9, -hz + .04); R.back.add(rm);
      // スピーカー
      for (const x of [-11, 11]) R.box(x - .3, -hz, x + .3, -hz + .35, .5, '#2b2f36', { parent: R.back, y0: 3.0 });
    }
    // ---- 教壇と 教卓
    R.box(-7.2, -hz, 7.2, -7.7, .22, '#9b7a55', { solid: true });
    R.box(-7.25, -7.75, 7.25, -7.68, .23, '#7a5c3e');
    R.box(-.85, -8.75, .85, -8.15, 1.0, '#7a5c3e', { y0: .22 }); R.box(-.9, -8.8, .9, -8.1, .05, '#b89468', { y0: 1.22 });
    put(.35, 1.27, -8.45, .3, .2, .22, '#2b2f36'); put(.35, 1.47, -8.5, .3, .01, .2, '#3cc8ff'); // ノートパソコン
    put(-.4, 1.27, -8.45, .25, .03, .32, '#f4f1ea'); // 出席カード
    // ---- 長机と いす（6列 × 左右）
    const ROWS = [-4.6, -2.85, -1.1, .65, 2.4, 4.15], BLK = [[-9.6, -1.4], [1.4, 9.6]], seats = [];
    for (const z of ROWS) for (const [x0, x1] of BLK) {
      R.box(x0, z - .27, x1, z + .23, .04, '#dcc8a0', { y0: .7 });
      R.box(x0 + .05, z - .27, x1 - .05, z - .23, .55, '#b49a74', { y0: .12, shadow: false });
      for (const xx of [x0, x1 - .05]) R.box(xx, z - .27, xx + .05, z + .23, .7, '#8a8f96', { shadow: false });
      for (let i = 0; i < 6; i++) { const x = x0 + .68 + i * 1.37; put(x, .42, z + .62, .44, .05, .4, '#4f6d8f'); put(x, .5, z + .84, .44, .42, .05, '#4f6d8f'); put(x, 0, z + .62, .05, .42, .05, '#6b7178'); seats.push([x, z]); }
      R.boxes.push([x0 - .05, z - .3, x1 + .05, z + .9]);
    }
    // ---- まど（右の かべ）
    { const glassM = lam({ color: '#cfe9ff', emissive: '#9fd0f5', emissiveIntensity: .55 });
      for (const z of [-6.5, -2.2, 2.1, 6.4]) { R.box(hx - .03, z - 1.7, hx, z + 1.7, 1.7, null, { mat: glassM, parent: R.right, y0: 1.15, shadow: false });
        R.box(hx - .06, z - .04, hx, z + .04, 1.7, '#a8b0b8', { parent: R.right, y0: 1.15, shadow: false }); R.box(hx - .08, z - 1.75, hx, z + 1.75, .06, '#a8b0b8', { parent: R.right, y0: 1.12, shadow: false }); }
      // カーテン
      for (const z of [-8.7, 8.7]) R.box(hx - .2, z - .35, hx - .05, z + .35, 2.6, '#c9d6e2', { parent: R.right, y0: .6 }); }
    // ---- 左の かべ：けいじ板
    const BZ = 6.6;
    { R.box(-hx, BZ - 1.5, -hx + .06, BZ + 1.5, 1.3, '#b88a5a', { parent: R.left, y0: 1.2 });
      const nb = sign(2.85, 1.2, (g, w, h) => {
        const pap = [['#fffdf5', '【休講】\nスポーツ科学\n12/12（金）'], ['#fff4c2', '陸上部\n部員 ぼしゅう中！\nいっしょに 走ろう'], ['#e6f4ff', 'レポート しめきり\n来週 月曜 17時'], ['#ffe6ec', '落としもの\nあずかって います\n（学務チーム）']];
        pap.forEach(([bg, t], i) => { const x = 12 + i * (w - 24) / 4, y = 14 + (i % 2) * 16, pw = (w - 24) / 4 - 14, ph = h - 46; g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate((i % 2 ? 1 : -1) * .03); g.fillStyle = bg; g.fillRect(-pw / 2, -ph / 2, pw, ph);
          g.fillStyle = '#e5484d'; g.beginPath(); g.arc(0, -ph / 2 + 10, 6, 0, 7); g.fill(); g.fillStyle = '#2b3445'; g.textAlign = 'center';
          t.split('\n').forEach((l, k) => { fit(g, l, pw - 12, k ? 20 : 24, k ? 700 : 800); g.fillText(l, 0, -ph / 2 + 44 + k * 32); }); g.restore(); });
      }, 110);
      nb.rotation.y = Math.PI / 2; nb.position.set(-hx + .08, 1.85, BZ); R.left.add(nb);
      const s = tag(1.4, .36, '#3d5a80', '#fff', 'けいじ板', 30); s.rotation.y = Math.PI / 2; s.position.set(-hx + .05, 2.75, BZ); R.left.add(s); }
    // ---- 左の かべ：B102「おばけ迷路」の 入口（肝だめしサークル）
    const GZ = -1.3, gpap = [];
    { const L = R.left;
      R.box(-hx, GZ - .86, -hx + .1, GZ + .86, 2.52, '#3a3f47', { parent: L }); // ドアの わく
      R.box(-hx, GZ - .74, -hx + .13, GZ + .74, 2.4, '#0b0b10', { parent: L }); // 黒い 暗幕
      for (let k = 0; k < 8; k++) { const z = GZ - .64 + k * .183; R.box(-hx + .13, z - .035, -hx + .17, z + .035, 2.34, k % 2 ? '#14141b' : '#22222c', { parent: L, shadow: false, y0: .03 }); } // 暗幕の ひだ
      const s = tag(1.9, .42, '#1d1626', '#ff7a7a', 'B102　おばけ迷路', 30); s.rotation.y = Math.PI / 2; s.position.set(-hx + .07, 2.85, GZ); L.add(s);
      // よこの ポスター
      const ps = sign(.86, 1.16, (g, w, h) => {
        g.fillStyle = '#231a33'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b2b55'; for (let k = 0; k < 9; k++) g.fillRect(0, h * .55 + k * 9, w, 3);
        g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w * .78, h * .14, 16, 0, 7); g.fill(); // 月
        const gx = w / 2, gy = h * .42; g.fillStyle = '#f4f1ff'; g.beginPath(); g.arc(gx, gy - 10, 30, Math.PI, 0); g.lineTo(gx + 30, gy + 34); for (let k = 0; k < 4; k++) g.quadraticCurveTo(gx + 30 - k * 15 - 7.5, gy + (k % 2 ? 26 : 44), gx + 30 - (k + 1) * 15, gy + 34); g.closePath(); g.fill();
        g.fillStyle = '#231a33'; g.beginPath(); g.ellipse(gx - 11, gy - 12, 5, 8, 0, 0, 7); g.ellipse(gx + 11, gy - 12, 5, 8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(gx, gy + 8, 7, 9, 0, 0, 7); g.fill();
        g.textAlign = 'center'; g.fillStyle = '#ff7a7a'; fit(g, 'おばけ迷路', w * .9, 22, 800); g.fillText('おばけ迷路', w / 2, h * .74);
        g.fillStyle = '#f4f1ff'; fit(g, 'にげきれるか！？', w * .9, 14, 700); g.fillText('にげきれるか！？', w / 2, h * .83); fit(g, '肝だめしサークル', w * .9, 12, 700); g.fillText('肝だめしサークル', w / 2, h * .93);
      }, 128);
      ps.rotation.y = Math.PI / 2; ps.position.set(-hx + .05, 1.55, GZ + 1.55); L.add(ps);
      // 紙の おばけ（ドアの 上から つるしてある）
      for (const dz of [-.95, .95]) { const p = sign(.34, .4, (g, w, h) => { g.fillStyle = '#f7f5ff'; g.beginPath(); g.arc(w / 2, h * .4, w * .4, Math.PI, 0); g.lineTo(w * .9, h * .95); for (let k = 0; k < 3; k++) g.lineTo(w * .9 - (k + .5) * w * .8 / 3, k % 2 ? h * .95 : h * .8), g.lineTo(w * .9 - (k + 1) * w * .8 / 3, h * .95); g.closePath(); g.fill(); g.fillStyle = '#2b2b35'; g.beginPath(); g.arc(w * .38, h * .4, 3, 0, 7); g.arc(w * .62, h * .4, 3, 0, 7); g.fill(); }, 128);
        p.rotation.y = Math.PI / 2; p.position.set(-hx + .2, 2.38, GZ + dz); L.add(p); gpap.push(p);
        R.box(-hx + .19, GZ + dz - .004, -hx + .2, GZ + dz + .004, .2, '#d9d9d9', { parent: L, y0: 2.56, shadow: false }); } // ひも
    }
    // 肝だめしサークルの 学生（入口の まえ）
    const kimo = makeChar({ hair: '#1b1b1b', shirt: '#2b2735', sleeve: '#2b2735', collar: '#7a4bb5', stripe: '#2b2735', pants: '#1c1b24', longPants: true, longSleeve: true, long: true, shoe: '#3a3545', outline: true });
    kimo.root.position.set(-11.25, 0, GZ - 1.7); kimo.root.rotation.y = Math.PI / 2; R.add(kimo.root); R.circles.push([-11.25, GZ - 1.7, .42]);
    { const lt = new THREE.Mesh(new THREE.CylinderGeometry(.028, .022, .2, 10), lam({ color: '#3b3f46' })); lt.rotation.x = Math.PI / 2; lt.position.set(0, -.27, .08); kimo.R.el.add(lt); // かい中電灯
      const lens = new THREE.Mesh(new THREE.CircleGeometry(.028, 12), new THREE.MeshBasicMaterial({ color: '#fff3a8' })); lens.position.set(0, -.27, .181); kimo.R.el.add(lens); }
    // 観葉植物・ごみ箱
    for (const [x, z] of [[-hx + .6, -hz + .6], [hx - .6, -hz + .6]]) { R.box(x - .25, z - .25, x + .25, z + .25, .5, '#b5643c', { solid: true }); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), lam({ color: '#3f8f4a', flatShading: true })); b.position.set(x, 1.0, z); b.castShadow = true; R.add(b); }
    for (const [x, c] of [[-.6, '#2f7fd6'], [0, '#e5484d'], [.6, '#2f9d5c']]) { put(x, 0, hz - .45, .45, .65, .4, c); }
    R.boxes.push([-.9, hz - .7, .9, hz - .2]);
    { const s = tag(1.9, .34, '#5f7080', '#fff', 'もえる／プラ／かん・びん', 26); s.position.set(0, 1.0, hz - .2); s.rotation.y = Math.PI; R.front.add(s); }
    inst.count = ni; inst.castShadow = true; R.add(inst);
    // ---- 人：先生と 学生
    const prof = makeChar({ hair: '#8d8d8d', shirt: '#4a5568', sleeve: '#4a5568', collar: '#ffffff', stripe: '#4a5568', pants: '#2b2f3a', longPants: true, longSleeve: true, outline: true });
    prof.root.position.set(0, .24, -9.0); R.add(prof.root); R.circles.push([0, -9.0, .45]);
    { const gm = lam({ color: '#2b2f36' }); for (const s of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.045, .009, 6, 16), gm); ring.position.set(s * .062, .165, .148); prof.head.add(ring); } const br = new THREE.Mesh(new THREE.BoxGeometry(.04, .008, .008), gm); br.position.set(0, .17, .152); prof.head.add(br); }
    const LOOKS = [
      { hair: '#1b1b1b', shirt: '#2f7fd6', sleeve: '#2f7fd6', collar: '#fff', stripe: '#2f7fd6', pants: '#24345a', pack: '#2b3a5e' },
      { hair: '#6b3a22', shirt: '#f4f1ea', sleeve: '#f4f1ea', collar: '#2f9d5c', stripe: '#f4f1ea', pants: '#2b2f3a', long: true },
      { hair: '#2a2422', shirt: '#2f9d5c', sleeve: '#2f9d5c', collar: '#fff', stripe: '#2f9d5c', pants: '#2b2f3a' },
      { hair: '#3b2a22', shirt: '#9b5de5', sleeve: '#9b5de5', collar: '#fff', stripe: '#9b5de5', pants: '#24345a', long: true },
      { hair: '#1b1b1b', shirt: '#e8742a', sleeve: '#e8742a', collar: '#fff', stripe: '#e8742a', pants: '#2b2f3a' },
      { hair: '#4a3020', shirt: '#ffd23f', sleeve: '#ffd23f', collar: '#fff', stripe: '#ffd23f', pants: '#24345a', long: true },
      { hair: '#222', shirt: '#5b6b88', sleeve: '#5b6b88', collar: '#fff', stripe: '#5b6b88', pants: '#2b2f3a', longSleeve: true },
      { hair: '#5a3a2a', shirt: '#e5484d', sleeve: '#e5484d', collar: '#fff', stripe: '#e5484d', pants: '#24345a', long: true },
    ];
    const sitAt = (look, x, z) => { const c = makeChar({ outline: true, ...look }); c.root.position.set(x, -.36, z + .62); c.root.rotation.y = Math.PI; R.add(c.root);
      for (const l of [c.L, c.R]) { l.hp.rotation.x = -1.5; l.kn.rotation.x = 1.5; l.sh.rotation.x = -.75; l.el.rotation.x = -.75; }
      put(x, .74, z - .02, .3, .01, .22, '#f7f7f2'); put(x + .12, .745, z - .02, .015, .012, .16, '#2f7fd6'); // ノートと ペン
      return c; };
    const SEAT = (row, blk, i) => seats[(row * 2 + blk) * 6 + i];
    const studs = [[0, 0, 4], [0, 1, 1], [1, 0, 2], [2, 1, 3], [2, 0, 5], [3, 1, 0], [4, 0, 1], [4, 1, 4]].map(([r, b, i], k) => { const [x, z] = SEAT(r, b, i); return sitAt(LOOKS[k], x, z); });
    // いねむり（いちばん うしろ・右の 通路がわ）
    const [zx, zz] = SEAT(5, 1, 0), nap = sitAt({ hair: '#2a2422', shirt: '#2f9d5c', sleeve: '#2f9d5c', collar: '#fff', stripe: '#2f9d5c', pants: '#24345a', pack: '#2b3a5e' }, zx, zz);
    nap.torso.rotation.x = .5; nap.head.rotation.x = .45; for (const [l, sd] of [[nap.L, 1], [nap.R, -1]]) { l.sh.rotation.set(-1.45, 0, sd * .25); l.el.rotation.set(-.55, 0, -sd * .9); } // つくえに ふせて ねている
    const zzz = sign(.7, .4, (g, w, h) => { g.fillStyle = '#5f7080'; g.font = F(800, 40); g.fillText('Z z z', 6, h - 10); }); zzz.position.set(zx, 1.75, zz + .55); R.add(zzz);
    // 手を あげている 学生（前のほう・左の 通路がわ）
    const [hx2, hz2] = SEAT(1, 1, 0), raise = sitAt({ hair: '#1b1b1b', shirt: '#f7931e', sleeve: '#f7931e', collar: '#fff', stripe: '#f7931e', pants: '#2b2f3a' }, hx2, hz2);
    R.npc = { c: prof, x: 0, z: -9.0, ry: 0, name: 'タナカ先生' };
    R.talks = [
      { fl: 0, id: 'lecture', c: prof, x: 0, z: -9.0, tx: 0, tz: -6.9, r: 1.9, name: 'タナカ先生', sub: 'ランニング科学入門', col: '#3d5a80', act: '授業を受ける', icon: '講' },
      { fl: 0, c: raise, x: hx2, z: hz2 + .62, tx: .1, tz: hz2 + .62, r: 1.25, name: '手を あげている 学生', sub: '教育学部 1年', col: '#f7931e', act: '話しかける', icon: '!', look: false,
        lines: ['はいっ！ 先生、しつもんです！\n……って、先生 まだ 気づいてくれないんだ。', 'ピッチと ストライド、どっちを 上げたら はやく なるのかな？\nりょうほう 大事って 言われそう……。'] },
      { fl: 0, c: nap, x: zx, z: zz + .62, tx: .1, tz: zz + .62, r: 1.25, name: 'いねむり中の 学生', sub: '法文学部 2年', col: '#2f9d5c', act: '起こす', icon: 'Z', look: false,
        lines: ['……Zzz……\n……むにゃ……あと 5分……', '（きのう 夜おそくまで 走りこみを していたらしい。\n　そっとして おこう……）'] },
      { fl: 0, x: -hx + .3, z: BZ, tx: -hx + 1.3, tz: BZ, r: 1.3, name: 'けいじ板', sub: '共通講義棟B 1F', col: '#3d5a80', act: '見る', icon: '掲',
        lines: ['【休講】スポーツ科学　12/12（金）は 休講です。', '【陸上部】部員 ぼしゅう中！　いっしょに 走ろう！\n練習：毎週 火・木　陸上競技場', '【おしらせ】レポートの しめきりは 来週 月曜 17時。\n落としものは 学務チームで あずかって います。'] },
      { fl: 0, id: 'ghost', c: kimo, x: -11.25, z: GZ - 1.7, tx: -10.2, tz: GZ - .9, r: 1.35, name: '肝だめしサークルの 学生', sub: 'B102 おばけ迷路', col: '#7a4bb5', act: 'おばけ迷路', icon: 'お' },
    ];
    R.anim.push((dt, t, player) => {
      // 先生：近くに 来たら こっちを 向く。ときどき 黒板を さす
      const dx = player.x - prof.root.position.x, dz = player.z - prof.root.position.z, near = Math.hypot(dx, dz) < 7;
      const want = near ? Math.atan2(dx, dz) : Math.sin(t * .35) * .5; let da = want - prof.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); prof.root.rotation.y += da * Math.min(1, dt * 4);
      const pt = !near && Math.sin(t * .5) > .55; prof.R.sh.rotation.set(pt ? -2.2 : -.15 + Math.sin(t * 1.3) * .1, 0, pt ? -.5 : 0); prof.R.el.rotation.x = pt ? -.1 : -.6; prof.L.el.rotation.x = -.5;
      prof.head.rotation.x = Math.sin(t * 2.1) * .04;
      // 学生：書く 手が うごく
      for (const c2 of studs) { const k = c2.root.position.x * 3 + c2.root.position.z; c2.R.sh.rotation.x = -.85 + Math.max(0, Math.sin(t * 2.4 + k)) * .25; c2.head.rotation.x = .2 + Math.sin(t * .8 + k) * .08; }
      raise.R.sh.rotation.set(-2.9 + Math.sin(t * 3) * .08, 0, .15); raise.R.el.rotation.x = -.1;
      // 肝だめしサークルの 学生：近くに 来たら こっちを 向いて、かい中電灯を ゆらす
      { const ex = player.x - kimo.root.position.x, ez = player.z - kimo.root.position.z, nr = Math.hypot(ex, ez) < 5;
        const want = nr ? Math.atan2(ex, ez) : Math.PI / 2 + Math.sin(t * .4) * .35; let da = want - kimo.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); kimo.root.rotation.y += da * Math.min(1, dt * 4);
        kimo.R.sh.rotation.x = -.55 + Math.sin(t * 1.7) * .08; kimo.R.el.rotation.x = -.9; kimo.L.sh.rotation.x = Math.sin(t * 1.1) * .05; kimo.head.rotation.z = Math.sin(t * .9) * .06; }
      gpap.forEach((p, i) => { p.rotation.x = Math.sin(t * 1.3 + i * 2) * .12; p.position.y = 2.38 + Math.sin(t * 1.9 + i) * .02; });
      nap.head.rotation.x = .45 + Math.sin(t * 1.4) * .05; zzz.position.y = 1.75 + Math.sin(t * 1.4) * .06; zzz.material.opacity = .65 + Math.sin(t * 1.4) * .3;
    });
    R.spawn = R.doorSpawn(0);
    return R;
  }

  // ---------------------------------------------------------------- 図書館 1F：本だな・読書席・ラーニングコモンズ（オンライン対戦コーナー）
  function lib() {
    const [fc, fg] = mk(256, 256); fg.fillStyle = '#9aa3ab'; fg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { fg.fillStyle = (i + j) % 2 ? '#a2aab2' : '#959ea7'; fg.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); } // タイルカーペット
    for (let k = 0; k < 900; k++) { fg.fillStyle = `rgba(${k % 2 ? 255 : 0},${k % 2 ? 255 : 0},${k % 2 ? 255 : 0},${.03 + (k % 5) * .01})`; fg.fillRect((k * 73) % 256, (k * 151) % 256, 2, 2); }
    const R = room({ hx: 13, hz: 9.5, H: 4.2, dw: 1.5, bg: '#1d2430', floor: tex(fc, 13, 9.5), wall: '#f2eee4', low: '#b9a27e', cap: '#8c7a5c', lowH: 1.0, matCol: '#5b8f3a',
      doors: [{ side: 'front', c: 0, dw: 1.5 }] });
    R.name = '図書館'; R.id = 'lib'; R.enterMsg = '図書館 1Fに 入った';
    const { hx, hz } = R;
    const M = new THREE.Matrix4(), C = new THREE.Color(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
    const inst = new THREE.InstancedMesh(BOX, lam({ color: '#ffffff' }), 3600); let ni = 0;
    const put = (x, y, z, w, h, d, c) => { if (ni >= 3600) return; M.compose(V.set(x, y, z), Q, S3.set(w, h, d)); inst.setMatrixAt(ni, M); inst.setColorAt(ni, C.set(c)); ni++; };
    const tag = (w, h, bg, fgc, text, size = 34) => sign(w, h, (g, W, H) => { g.fillStyle = bg; rr(g, 0, 0, W, H, Math.min(W, H) * .25); g.fill(); g.fillStyle = fgc; fit(g, text, W * .88, size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2); });
    const hang = (s, x, y, z) => { s.position.set(x, y, z); R.add(s); const b = s.clone(); b.rotation.y = Math.PI; b.position.z -= .01; R.add(b); for (const dx of [-.3, .3]) R.box(x + dx * s.geometry.parameters.width - .01, z - .01, x + dx * s.geometry.parameters.width + .01, z + .01, 4.2 - y - s.geometry.parameters.height / 2, '#9aa3ab', { y0: y + s.geometry.parameters.height / 2, shadow: false }); };
    const BOOK = ['#b5443a', '#2f5f8a', '#3f7a4a', '#d9a441', '#7a4b8c', '#e8e1d0', '#2b3445', '#c96f3b', '#5c8fb8', '#8a6a4a', '#a83a5e', '#4f8f84'];
    const bookRow = (x0, x1, y, z, dep, k0) => { let x = x0 + .04, k = k0; while (x < x1 - .06) { const w = .05 + Math.abs(Math.sin(k * 2.3)) * .05, h = .2 + Math.abs(Math.sin(k * 1.7)) * .12; put(x + w / 2, y, z, w, h, dep, BOOK[Math.floor(Math.abs(Math.sin(k * 3.7)) * 12)]); x += w + .008; k++; if (Math.sin(k * .9) > .97) x += .12; } };
    // ---- 本だな（右おく）：両面の たな 3列 ＋ おくの かべの たな
    const WOOD = '#b48b5e', WOODD = '#8a6a48';
    const shelf = (x0, x1, z, two) => {
      const d = two ? .62 : .34, z0 = two ? z - d / 2 : z, z1 = two ? z + d / 2 : z + d;
      R.box(x0, z0, x1, z1, .08, WOODD, { solid: true });
      R.box(x0, (z0 + z1) / 2 - .02, x1, (z0 + z1) / 2 + .02, 1.95, WOOD); // せいた
      for (const xx of [x0, x1]) R.box(xx - .04, z0, xx + .04, z1, 2.0, WOODD);
      for (let k = 0; k < 4; k++) { const y = .1 + k * .46; R.box(x0, z0, x1, z1, .03, WOOD, { y0: y, shadow: false });
        bookRow(x0, x1, y + .03, two ? z - .16 : z + .18, two ? .26 : .26, k * 37 + x0 * 5);
        if (two) bookRow(x0, x1, y + .03, z + .16, .26, k * 53 + x0 * 7 + 11); }
      R.box(x0, z0, x1, z1, .05, WOODD, { y0: 1.95, shadow: false });
    };
    shelf(3.2, 12.6, -hz + .02, false);
    for (const z of [-6.3, -3.9, -1.5]) shelf(3.4, 11.0, z, true);
    // たなの はしの 番号（分類）
    [['780', 'スポーツ・体育'], ['500', '技術・工学'], ['400', '自然科学']].forEach(([n, t], i) => {
      const z = [-6.3, -3.9, -1.5][i], s = sign(.62, .9, (g, w, h) => { g.fillStyle = '#5b8f3a'; rr(g, 0, 0, w, h, 14); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = F(400, 40, DELA); g.fillText(n, w / 2, 48); fit(g, t, w - 10, 15, 800); g.fillText(t, w / 2, 86); });
      s.rotation.y = -Math.PI / 2; s.position.set(3.33, 1.45, z); R.add(s); });
    { const s = tag(2.6, .42, '#5b8f3a', '#fff', '900 文学 ／ 300 社会科学', 28); s.position.set(7.9, 2.35, -hz + .05); R.back.add(s); }
    // ---- おくの かべの 看板
    { const s = sign(5.6, .95, (g, w, h) => { g.fillStyle = '#5b8f3a'; rr(g, 0, 0, w, h, 30); g.fill(); g.fillStyle = '#fff'; g.font = F(400, 70, DELA); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('愛媛大学図書館', w * .45, h / 2 + 4); g.font = F(800, 26); g.fillText('LIBRARY', w * .88, h / 2 + 2); });
      s.position.set(7.9, 3.35, -hz + .03); R.back.add(s); }
    // ---- 入館ゲート（入口の すぐ 中）
    const GZ = 5.4;
    for (const x of [-3.3, -1.3, 1.3, 3.3]) { R.box(x - .14, GZ - .55, x + .14, GZ + .55, 1.0, '#d9dde2', { solid: true }); R.box(x - .15, GZ - .56, x + .15, GZ + .56, .04, '#5c6570', { y0: 1.0 });
      put(x, 1.04, GZ - .4, .1, .02, .1, '#3fd06a'); }
    const flapM = lam({ color: '#d7f0ff', transparent: true, opacity: .45 });
    for (const [x, s] of [[-3.3, 1], [-1.3, -1], [1.3, 1], [3.3, -1]]) R.box(x + s * .14, GZ - .02, x + s * .55, GZ + .02, .55, null, { mat: flapM, y0: .4, shadow: false });
    R.boxes.push([-3.85, GZ - .1, -1.15, GZ + .1], [1.15, GZ - .1, 3.85, GZ + .1]);
    { const s = tag(2.4, .4, '#5c6570', '#fff', '入館ゲート　学生証を タッチ', 26); hang(s, 0, 2.95, GZ); }
    // ---- カウンター（右手前）と 司書さん
    R.box(4.6, 2.7, 10.4, 3.5, 1.0, '#c9a77a', { solid: true }); R.box(4.55, 2.65, 10.45, 3.55, .06, '#f3efe6', { y0: 1.0 });
    R.box(10.4, 2.7, 11.2, 6.2, 1.0, '#c9a77a', { solid: true }); R.box(10.35, 2.65, 11.25, 6.25, .06, '#f3efe6', { y0: 1.0 });
    put(6.0, 1.06, 2.95, .5, .32, .06, '#2b3445'); put(6.0, 1.22, 2.98, .44, .24, .01, '#8fd0ff'); put(6.0, 1.06, 3.05, .08, .16, .08, '#5c6570'); // パソコン
    put(8.6, 1.06, 3.05, .38, .14, .26, '#e8e1d0'); put(8.62, 1.2, 3.05, .34, .1, .24, '#2f5f8a'); put(8.58, 1.3, 3.05, .36, .08, .25, '#b5443a'); // 返された 本
    { const s = tag(2.2, .42, '#5b8f3a', '#fff', 'カウンター　貸出・返却', 28); hang(s, 7.5, 2.85, 3.1); }
    const lib1 = makeChar({ hair: '#5a4a42', shirt: '#6f8f4e', sleeve: '#6f8f4e', collar: '#ffffff', stripe: '#6f8f4e', pants: '#2b2f3a', longPants: true, longSleeve: true, long: true, outline: true });
    lib1.root.position.set(7.4, .02, 1.95); R.add(lib1.root); R.circles.push([7.4, 1.95, .42]);
    { const gm = lam({ color: '#5a4636' }); for (const s of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.045, .009, 6, 16), gm); ring.position.set(s * .062, .165, .148); lib1.head.add(ring); } }
    // 返却ポスト（入口の 右）
    R.box(4.2, 7.6, 4.9, 8.2, .95, '#5b8f3a', { solid: true }); put(4.55, .8, 7.59, .5, .06, .02, '#2b3445');
    { const s = tag(.9, .28, '#ffffff', '#5b8f3a', '返却ポスト', 26); s.position.set(4.55, 1.12, 7.58); R.add(s); }
    // ---- 新着図書（入口の 左）
    R.box(-6.2, 6.6, -3.8, 7.3, .7, WOOD, { solid: true });
    for (let i = 0; i < 6; i++) { const x = -5.95 + i * .4; put(x, .7, 6.95, .28, .38, .05, BOOK[(i * 5) % 12]); put(x, .7, 7.0, .3, .02, .14, '#f3efe6'); }
    { const s = tag(1.6, .4, '#d9a441', '#fff', '新着図書', 30); s.position.set(-5.0, 1.45, 7.0); R.add(s); }
    // ---- 読書席（左手前）：長いつくえ 2つ・スタンド
    const seats = [];
    for (const z of [1.7, 4.1]) {
      R.box(-11.6, z - .45, -5.8, z + .45, .05, '#d8c09a', { y0: .72 }); for (const x of [-11.5, -5.9]) R.box(x - .04, z - .4, x + .04, z + .4, .72, '#8a6a48', { shadow: false });
      R.box(-11.6, z - .02, -5.8, z + .02, .32, '#c9b28a', { y0: .77, shadow: false }); // まん中の ついたて
      R.boxes.push([-11.7, z - .95, -5.7, z + .95]);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -10.9 + i * 1.5, cz = z + s * .78; put(x, .44, cz, .42, .05, .4, '#5b8f3a'); put(x, .5, cz + s * .2, .42, .42, .05, '#5b8f3a'); put(x, 0, cz, .05, .44, .05, '#6b7178'); seats.push([x, z, s]);
        if (s > 0) { put(x + .3, .77, z - .3, .04, .32, .04, '#3b3f46'); put(x + .3, 1.08, z - .25, .2, .04, .12, '#f3efe6'); } } // スタンド
    }
    const lampM = new THREE.MeshBasicMaterial({ color: '#fff4c8' });
    for (const z of [1.7, 4.1]) for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(.18, .01, .1), lampM); l.position.set(-10.6 + i * 1.5, 1.055, z - .25); R.add(l); }
    { const s = tag(1.5, .5, '#ffffff', '#5b8f3a', '🤫 しずかに', 34); s.rotation.y = Math.PI / 2; s.position.set(-hx + .05, 2.3, 2.9); R.left.add(s); }
    // まど（左の かべ）
    { const glassM = lam({ color: '#cfe9ff', emissive: '#9fd0f5', emissiveIntensity: .55 });
      for (const z of [.9, 4.9]) { R.box(-hx, z - 1.6, -hx + .03, z + 1.6, 1.8, null, { mat: glassM, parent: R.left, y0: 1.1, shadow: false });
        R.box(-hx, z - .04, -hx + .06, z + .04, 1.8, '#a8b0b8', { parent: R.left, y0: 1.1, shadow: false }); R.box(-hx, z - 1.65, -hx + .08, z + 1.65, .06, '#a8b0b8', { parent: R.left, y0: 1.07, shadow: false }); } }
    // ---- ラーニングコモンズ（左おく）＝ オンライン対戦コーナー
    const CX0 = -hx, CX1 = -1.2, CZ0 = -hz, CZ1 = -1.0;
    { const cp = sign(CX1 - CX0, CZ1 - CZ0, (g, w, h) => { g.fillStyle = '#7cc3dd'; g.fillRect(0, 0, w, h); g.fillStyle = '#8fd0e6'; for (let i = 0; i < w; i += 64) for (let j = 0; j < h; j += 64) if ((i + j) / 64 % 2) g.fillRect(i, j, 64, 64);
        g.strokeStyle = '#2f8fb8'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }, 64);
      cp.rotation.x = -Math.PI / 2; cp.position.set((CX0 + CX1) / 2, .006, (CZ0 + CZ1) / 2); R.add(cp); }
    // おくの かべの 大きい 画面（へや番号と 4人）
    const SCX = -7.2;
    R.box(SCX - 2.05, -hz, SCX + 2.05, -hz + .1, 2.3, '#2b2f36', { parent: R.back, y0: 1.15 });
    const scr = sign(3.9, 2.1, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b2847'); gr.addColorStop(1, '#2f5f8a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3cc8ff'; g.beginPath(); g.arc(70, 64, 34, 0, 7); g.fill(); g.strokeStyle = '#1b2847'; g.lineWidth = 5; g.beginPath(); g.moveTo(36, 64); g.lineTo(104, 64); g.moveTo(70, 30); g.bezierCurveTo(46, 50, 46, 78, 70, 98); g.moveTo(70, 30); g.bezierCurveTo(94, 50, 94, 78, 70, 98); g.stroke();
      g.fillStyle = '#fff'; g.font = F(400, 54, DELA); g.fillText('オンライン対戦', 124, 84);
      g.fillStyle = '#ffd23f'; g.font = F(800, 30); g.fillText('へや番号', 40, 160); g.font = F(400, 64, DELA); g.fillText('1 2 3 4', 190, 168);
      const P4 = [['あおい', '#e5484d'], ['ハルト', '#2f7fd6'], ['さくら', '#ff8fab'], ['たろう', '#2f9d5c']];
      P4.forEach(([n, c], i) => { const x = 36 + i * 116; g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, x, 196, 104, 54, 12); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x + 22, 223, 13, 0, 7); g.fill(); g.fillStyle = '#fff'; fit(g, n, 62, 20, 800); g.fillText(n, x + 40, 230); });
      g.fillStyle = '#9fe6b4'; g.font = F(800, 22); g.fillText('最大 4人・はなれた 場所からでも いっしょに スタート！', 36, h - 14);
    }, 128);
    scr.material = new THREE.MeshBasicMaterial({ map: scr.material.map }); scr.position.set(SCX, 2.3, -hz + .12); R.back.add(scr);
    { const s = tag(3.4, .46, '#1e88c8', '#fff', 'ラーニングコモンズ　話しても OK', 28); s.position.set(-7.2, 3.75, -hz + .05); R.back.add(s); }
    { const s = tag(2.8, .44, '#1e88c8', '#fff', '🌐 オンライン対戦コーナー', 30); hang(s, -7.2, 3.0, -1.6); }
    // 受付の パソコン台と 学生スタッフ
    const KX = -7.2, KZ = -7.2;
    R.box(KX - 1.1, KZ - .35, KX + 1.1, KZ + .35, 1.0, '#e9ecef', { solid: true }); R.box(KX - 1.15, KZ - .4, KX + 1.15, KZ + .4, .05, '#1e88c8', { y0: 1.0 });
    put(KX + .55, 1.05, KZ, .5, .34, .05, '#2b3445'); put(KX + .55, 1.22, KZ + .03, .44, .26, .01, '#3cc8ff');
    const staff = makeChar({ hair: '#3b2a22', shirt: '#1e88c8', sleeve: '#1e88c8', collar: '#ffffff', stripe: '#1e88c8', pants: '#2b2f3a', longPants: true, long: true, outline: true });
    const STX = KX - .2, STZ = KZ + .85; staff.root.position.set(STX, .02, STZ); R.add(staff.root); R.circles.push([STX, STZ, .42]);
    { const ly = new THREE.Mesh(new THREE.BoxGeometry(.03, .3, .02), lam({ color: '#5b8f3a' })); ly.position.set(0, .02, .15); staff.torso.add(ly); const card = new THREE.Mesh(new THREE.BoxGeometry(.1, .13, .01), lam({ color: '#ffffff' })); card.position.set(0, -.15, .16); staff.torso.add(card); }
    // まるい つくえ 2つ（ノートパソコン・まるいす）と 対戦中の 学生
    const screens = [], players = [];
    const roundT = (x, z, who) => {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .05, 28), lam({ color: '#f3efe6' })); top.position.set(x, .74, z); top.castShadow = top.receiveShadow = true; R.add(top);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .72, 10), lam({ color: '#6b7178' })); leg.position.set(x, .36, z); R.add(leg); R.circles.push([x, z, .95]);
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4, sx = x + Math.sin(a) * 1.15, sz = z + Math.cos(a) * 1.15;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .45, 14), lam({ color: ['#ffd23f', '#e5484d', '#2f9d5c', '#2f7fd6'][i] })); st.position.set(sx, .225, sz); st.castShadow = true; R.add(st); R.circles.push([sx, sz, .26]);
        const lx = x + Math.sin(a) * .5, lz = z + Math.cos(a) * .5;
        const base = new THREE.Mesh(new THREE.BoxGeometry(.34, .02, .24), lam({ color: '#c9ced6' })); base.position.set(lx, .78, lz); base.rotation.y = a; R.add(base);
        const sc = new THREE.Mesh(new THREE.BoxGeometry(.34, .22, .015), new THREE.MeshBasicMaterial({ color: '#3cc8ff' })); sc.position.set(x + Math.sin(a) * .38, .9, z + Math.cos(a) * .38); sc.rotation.y = a; sc.rotation.x = -.25; R.add(sc); screens.push(sc);
        if (who[i]) { const c = makeChar({ outline: true, ...who[i] }); c.root.position.set(sx, -.36, sz); c.root.rotation.y = a + Math.PI; R.add(c.root);
          for (const l of [c.L, c.R]) { l.hp.rotation.x = -1.5; l.kn.rotation.x = 1.5; l.sh.rotation.x = -.8; l.el.rotation.x = -.7; } players.push(c); } }
    };
    roundT(-10.6, -3.7, [{ hair: '#1b1b1b', shirt: '#e8742a', sleeve: '#e8742a', collar: '#fff', stripe: '#e8742a', pants: '#24345a' }, null, { hair: '#6b3a22', shirt: '#9b5de5', sleeve: '#9b5de5', collar: '#fff', stripe: '#9b5de5', pants: '#2b2f3a', long: true }, null]);
    roundT(-3.6, -3.7, [null, { hair: '#2a2422', shirt: '#2f9d5c', sleeve: '#2f9d5c', collar: '#fff', stripe: '#2f9d5c', pants: '#24345a', pack: '#2b3a5e' }, null, null]);
    // ソファ（左の かべ）と ホワイトボード
    R.box(-hx, -8.6, -hx + .9, -5.4, .42, '#2f8fb8', { solid: true }); R.box(-hx, -8.6, -hx + .25, -5.4, .9, '#2f8fb8', { parent: R.left });
    { const wb = sign(2.6, 1.3, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9aa3ab'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
        g.strokeStyle = '#2f7fd6'; g.lineWidth = 6; g.beginPath(); g.ellipse(w * .3, h * .5, w * .2, h * .28, 0, 0, 7); g.stroke(); g.fillStyle = '#e5484d'; g.font = F(800, 28); g.fillText('スタート →', w * .1, h * .2);
        g.fillStyle = '#2b3445'; g.font = F(800, 26); ['① へやを つくる', '② 番号を 教える', '③ みんな そろったら', '　 スタート！'].forEach((t, i) => g.fillText(t, w * .56, h * .22 + i * 36)); }, 110);
      wb.rotation.y = Math.PI / 2; wb.position.set(-hx + .05, 1.8, -2.6); R.left.add(wb); }
    // 観葉植物
    for (const [x, z] of [[-1.6, -hz + .6], [12.3, 7.4], [-12.4, 7.4], [-2.7, 8.7]]) { R.box(x - .25, z - .25, x + .25, z + .25, .5, '#b5643c', { solid: true }); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), lam({ color: '#3f8f4a', flatShading: true })); b.position.set(x, 1.0, z); b.castShadow = true; R.add(b); }
    inst.count = ni; inst.castShadow = true; R.add(inst);
    // ---- 読書中の 学生
    const LOOKS = [
      { hair: '#1b1b1b', shirt: '#2f7fd6', sleeve: '#2f7fd6', collar: '#fff', stripe: '#2f7fd6', pants: '#24345a' },
      { hair: '#6b3a22', shirt: '#f4f1ea', sleeve: '#f4f1ea', collar: '#d9a441', stripe: '#f4f1ea', pants: '#2b2f3a', long: true },
      { hair: '#3b2a22', shirt: '#a83a5e', sleeve: '#a83a5e', collar: '#fff', stripe: '#a83a5e', pants: '#24345a', long: true, longSleeve: true },
    ];
    const readers = [[0, 0], [5, 1], [11, 2]].map(([si, li]) => { const [x, z, s] = seats[si]; const c = makeChar({ outline: true, ...LOOKS[li] }); c.root.position.set(x, -.36, z + s * .78); c.root.rotation.y = s > 0 ? Math.PI : 0; R.add(c.root);
      for (const l of [c.L, c.R]) { l.hp.rotation.x = -1.5; l.kn.rotation.x = 1.5; l.sh.rotation.x = -.95; l.el.rotation.x = -.9; }
      put(x, .77, z + s * .3, .3, .02, .22, '#f7f7f2'); return c; });
    inst.count = ni;
    R.npc = { c: staff, x: STX, z: STZ, ry: 0, name: 'ユイさん' };
    R.olSpot = { x: STX, z: STZ + 1.9, ry: Math.PI };
    const [r0x, r0z, r0s] = seats[0];
    R.talks = [
      { fl: 0, id: 'online', c: staff, x: STX, z: STZ, tx: STX, tz: STZ + 1.6, r: 1.5, name: 'ユイさん', sub: 'ラーニングコモンズの 学生スタッフ', col: '#1e88c8', act: 'オンライン対戦', icon: '対' },
      { fl: 0, c: lib1, x: 7.4, z: 1.95, tx: 7.4, tz: 4.3, r: 1.6, name: 'モリさん', sub: '図書館の 司書さん', col: '#5b8f3a', act: '話しかける', icon: '!',
        lines: ['いらっしゃいませ。ここは 愛媛大学図書館です。', '本を さがすときは、たなの はしの 番号を 見てね。\nスポーツの 本は 「780」の たなに あるよ。', 'オンライン対戦が したいなら、左おくの ラーニングコモンズへ どうぞ。\nあそこは 話しても だいじょうぶな エリアなの。'] },
      { fl: 0, c: readers[0], x: r0x, z: r0z + r0s * .78, tx: r0x + 1.3, tz: r0z + r0s * 1.4, r: 1.2, name: '本を 読んでいる 学生', sub: '理学部 3年', col: '#2f7fd6', act: '話しかける', icon: '!', look: false,
        lines: ['（しーっ。本に 集中しているみたいだ）', '……この 「はやく 走るための からだの 使いかた」って 本、\nけっこう おもしろいよ。……あ、ここでは 小さい 声でね。'] },
      { fl: 0, c: players[0], x: players[0].root.position.x, z: players[0].root.position.z, tx: -10.6, tz: -1.7, r: 1.3, name: '対戦中の 学生', sub: '工学部 2年', col: '#e8742a', act: '話しかける', icon: '!', look: false,
        lines: ['よっしゃー、1位！\n……あっ、ここは 話しても いい エリアだから セーフ！', 'へや番号を 教えたら、となりの 町の 友だちとも\nいっしょに 走れるんだよ。'] },
      { fl: 0, x: -5.0, z: 7.0, tx: -5.0, tz: 7.9, r: 1.2, name: '新着図書', sub: '図書館 1F', col: '#d9a441', act: '見る', icon: '本',
        lines: ['今月の 新着図書：\n『キャンパス さんぽ ガイド』『松山城 たんけん ブック』', '『ランニング 科学 入門』『世界の マラソン コース』\n……走る 本が 多いみたいだ。'] },
    ];
    R.anim.push((dt, t, player) => {
      const face = (c, want0, rng = 6) => { const ex = player.x - c.root.position.x, ez = player.z - c.root.position.z, nr = Math.hypot(ex, ez) < rng;
        const want = nr ? Math.atan2(ex, ez) : want0; let da = want - c.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); c.root.rotation.y += da * Math.min(1, dt * 4); return nr; };
      // 学生スタッフ：近くに 来たら こっちを 向いて 手を ふる
      const nr = face(staff, Math.sin(t * .4) * .3);
      staff.R.sh.rotation.set(nr ? -.2 : -.1, 0, nr ? -2.5 + Math.sin(t * 8) * .3 : 0); staff.R.el.rotation.x = nr ? -.2 : -.4; staff.head.rotation.z = Math.sin(t * .9) * .05;
      face(lib1, 0, 5); lib1.R.sh.rotation.x = -.5 + Math.sin(t * 1.6) * .1; lib1.R.el.rotation.x = -1.1;
      for (const c of readers) { const k = c.root.position.x * 3 + c.root.position.z; c.head.rotation.x = .3 + Math.sin(t * .6 + k) * .05; c.R.sh.rotation.x = -.95 + Math.max(0, Math.sin(t * .5 + k)) * .2; }
      players.forEach((c, i) => { if (i === 0 && Math.sin(t * .7) > .6) { c.R.sh.rotation.set(-2.9, 0, .2); c.L.sh.rotation.set(-2.9, 0, -.2); c.R.el.rotation.x = c.L.el.rotation.x = -.1; } // ばんざい！
        else { c.R.sh.rotation.set(-.8 + Math.sin(t * 9 + i) * .06, 0, 0); c.L.sh.rotation.set(-.8 + Math.sin(t * 9 + i + 1) * .06, 0, 0); c.R.el.rotation.x = c.L.el.rotation.x = -.7; } });
      screens.forEach((s, i) => s.material.color.setHSL(.55 + Math.sin(t * 2 + i) * .04, .8, .6 + Math.sin(t * 3.1 + i * 1.7) * .08));
    });
    R.spawn = R.doorSpawn(0);
    return R;
  }

  return { shop: shop(), gym: gym(), museum: museum(), kogaku: kogaku(), base: base(), coop: coop(), cafe: cafe(), kogi: kogi(), lib: lib() };
}

// 愛大ミュージアムの どうぶつ（かけっこの 相手）
const voice = (v, n) => ({
  talk: { go: v + '！', same: '（同じ足が つづいてるよ！ 左右こうごに！）', combo: v + '…！？（' + n + 'が おどろいている）', pass: v + 'っ！？', passFin: '（そのまま ゴールまで！）', behind: v + '〜♪', last: 'ラストスパート！', kidfin: '（' + n + 'が ゴールした！）', lose: v + '……（くやしそう）' },
  say: { winGood: `「${v}……！」 ${n}も びっくりの 完ぺきな走り！`, win: `「${v}……」 ${n}に 勝った！ 左右こうごに ふむと もっと速くなるよ。`, lose: `「${v}！」 ${n}の勝ち。トレーニングして また来よう！` },
});
export const ANIMALS = [
  { id: 'kame', kind: 'turtle', name: 'カメ', lv: 1, kmh: 6, goal: 50, ec: 15, ep: 8, col: '#5f8a35', ground: '#8fbf5a', hello: 'のそ……のそ……\n（カメが ゆっくり こっちを見た。かけっこ したいみたい）', again: 'のそっ！\n（こんどは 負けないぞ、という顔をしている）', bye: '（カメは ゆっくり 首を ひっこめた）', ...voice('のそ', 'カメ') },
  { id: 'usagi', kind: 'rabbit', name: 'ウサギ', lv: 3, kmh: 30, goal: 100, ec: 45, ep: 22, col: '#e0789a', ground: '#9ccf63', hello: 'ぴょん！ ぴょんぴょん！\n（耳を ピンと立てて、やる気まんまんだ）', again: 'ぴょん！！\n（リベンジしたいみたいだ）', bye: '（ウサギは ぴょんと 向こうを向いた）', ...voice('ぴょん', 'ウサギ') },
  { id: 'shiba', kind: 'shiba', name: 'シバイヌ', lv: 5, kmh: 40, goal: 100, ec: 70, ep: 35, col: '#d9862f', ground: '#c9a777', hello: 'ワン！ ワンワン！\n（しっぽを ぶんぶん ふっている）', again: 'ワンワン！\n（また あそんでくれるの？という顔だ）', bye: '（シバイヌは ちょっと さみしそう…）', ...voice('ワン', 'シバイヌ') },
  { id: 'uma', kind: 'horse', name: 'ウマ', lv: 7, kmh: 55, goal: 200, ec: 150, ep: 75, col: '#8b5a34', ground: '#e3c673', hello: 'ヒヒーン！\n（たてがみを なびかせて、地面を けっている）', again: 'ブルルッ！\n（つぎは 本気だ、と言っているようだ）', bye: '（ウマは しっぽを ゆらして 草を食べはじめた）', ...voice('ヒヒーン', 'ウマ') },
  { id: 'cheetah', kind: 'cheetah', name: 'チーター', lv: 9, kmh: 75, goal: 100, ec: 260, ep: 130, col: '#c9871f', ground: '#d8b26a', hello: 'ガルルル……\n（地上で いちばん 速い どうぶつだ。目が するどい）', again: 'ガルッ！\n（なかなか やるな、という目で 見ている）', bye: '（チーターは 大きく あくびをした）', ...voice('ガルル', 'チーター') },
];

// 部屋の中の当たり判定（かべ・家具・人）。入口のすきまからは 外がわへ出られる
const rampY = (q, z) => q.yLo + (q.yHi - q.yLo) * Math.max(0, Math.min(1, (z - q.zLo) / (q.zHi - q.zLo)));
// 足もとの高さ（階段・2階より上の床）。ふつうの部屋は いつも 0
export function roomGround(R, x, z, y) {
  if (!R.levels) return 0;
  let g = 0;
  for (let k = R.levels - 1; k >= 1; k--) if (k * R.FH <= y + .5 && !R.holes[k].some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3])) { g = k * R.FH; break; }
  for (const q of R.ramps) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) { const ry = rampY(q, z); if (ry <= y + .8 && ry >= y - 1.4) g = Math.max(g, ry); }
  return g;
}
export function roomCollide(R, p, r) {
  const y = p.y || 0;
  // 入口は 1階だけ（2階より上では ふつうの かべ）
  const gap = side => y < 1 && R.doors.some(d => d.side === side && Math.abs((side === 'front' || side === 'back' ? p.x : p.z) - d.c) < d.dw - r * .5);
  p.x = Math.max(gap('left') ? -R.hx - .6 : -R.hx + r, Math.min(gap('right') ? R.hx + .6 : R.hx - r, p.x));
  p.z = Math.max(gap('back') ? -R.hz - .6 : -R.hz + r, Math.min(gap('front') ? R.hz + .6 : R.hz - r, p.z));
  for (let it = 0; it < 2; it++) {
    for (const [x0, z0, x1, z1, yLo, yHi] of R.boxes) {
      if (yLo !== undefined && (y < yLo || y >= yHi)) continue; // その階だけの もの
      if (p.x > x0 - r && p.x < x1 + r && p.z > z0 - r && p.z < z1 + r) {
        const dl = p.x - (x0 - r), dr = (x1 + r) - p.x, dn = p.z - (z0 - r), df = (z1 + r) - p.z, m = Math.min(dl, dr, dn, df);
        if (m === dl) p.x = x0 - r; else if (m === dr) p.x = x1 + r; else if (m === dn) p.z = z0 - r; else p.z = z1 + r;
      }
    }
    // 階段：のぼり口からは 上がれるが、横や うらからは かべ
    for (const q of R.ramps) {
      if (!(p.x > q.x0 - r && p.x < q.x1 + r && p.z > q.z0 - r && p.z < q.z1 + r)) continue;
      if (y < q.base - .5 || rampY(q, Math.max(q.z0, Math.min(q.z1, p.z))) - y <= .8) continue;
      const dl = p.x - (q.x0 - r), dr = (q.x1 + r) - p.x, dn = p.z - (q.z0 - r), df = (q.z1 + r) - p.z, m = Math.min(dl, dr, dn, df);
      if (m === dl) p.x = q.x0 - r; else if (m === dr) p.x = q.x1 + r; else if (m === dn) p.z = q.z0 - r; else p.z = q.z1 + r;
    }
    for (const [cx, cz, cr, yLo, yHi] of R.circles) { if (yLo !== undefined && (y < yLo || y >= yHi)) continue; const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), m = cr + r; if (d < m) { const k = d > 1e-5 ? m / d : 0; p.x = cx + (d > 1e-5 ? dx * k : m); p.z = cz + dz * k; } }
  }
}
// かべの外に出たら、その入口の番号（出ていなければ -1）
export function roomExit(R, p) {
  if ((p.y || 0) >= 1) return -1;
  for (let i = 0; i < R.doors.length; i++) {
    const d = R.doors[i], s = d.side, along = s === 'front' || s === 'back' ? p.x : p.z;
    if (Math.abs(along - d.c) > d.dw + .3) continue;
    if ((s === 'front' && p.z > R.hz + .05) || (s === 'back' && p.z < -R.hz - .05) || (s === 'right' && p.x > R.hx + .05) || (s === 'left' && p.x < -R.hx - .05)) return i;
  }
  return -1;
}

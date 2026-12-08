// カメラで 足ぶみを 読みとる（かけっこ と 松山城 脱出ランで 共通）。
// ・ふつうは 体の 形を 読む AI（MediaPipe の ポーズ）を CDN から 読みこみ、ひざと 足首の 高さで 左右の 一歩を きめる。
// ・AI が 読みこめない ときは、映像の 下半分の 「動いた ところ」で 左右を きめる かんたんモードに なる。
// ・手を かたより ぐっと 上に あげると hand('L' | 'R') も よぶ（脱出ランの 分かれ道えらび）。
// ・ふつうは 外カメ（スマホの うしろの カメラ）を 使う。カメラを つける前の ボタンと、動いているときの 🔄 で 内カメと 切りかえられる。
// ・カメラが 使えない 画面（claude.ai の 中など）では、カメラが 使える 公開ページへの リンクを 出す。
// 使い方：camAttach(枠の 要素, { step(foot), hand(side) }) → 画面を とじる ときに camDetach()。

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
// カメラが 使える 公開ページ（GitHub Pages）。claude.ai の 中など カメラが ブロックされる 画面では ここへの リンクを 出す
export const CAM_PAGE = 'https://mizukitakano180321-ux.github.io/ranran-run/';
const PREF = 'ranranrun.cam', PREF_S = 'ranranrun.camSens', PREF_F = 'ranranrun.camFace';
const SENS = [{ n: 'びんかん', p: .07, m: .022 }, { n: 'ふつう', p: .11, m: .035 }, { n: 'にぶい', p: .16, m: .055 }];

export function cameraEnv() {
  if (!window.isSecureContext) return { ok: false, msg: 'https のURLで開くと使えます' };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return { ok: false, msg: 'このブラウザでは カメラが 使えません' };
  const pp = document.permissionsPolicy || document.featurePolicy;
  let framed = true; try { framed = window.self !== window.top; } catch (e) { /* 別サイトの枠の中 */ }
  if (pp && pp.allowsFeature) { if (!pp.allowsFeature('camera')) return { ok: false, msg: blockedMsg(framed) }; }
  else if (framed) return { ok: true, msg: 'この画面では 使えないかも' };
  return { ok: true, msg: '' };
}
const blockedMsg = framed => framed ? 'この画面では カメラが 使えません（claude.ai の 中など）。ゲームを 自分の サイトで ひらくと 使えます' : 'この画面では カメラが 使えません';
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 保存できなくても 動く */ } };

// ---------------------------------------------------------------- 画面の 部品（1つだけ 作って、使う 画面の 枠に うつす）
const K = { t0: 0, cams: 0, face: lsGet(PREF_F) === 'user' ? 'user' : 'environment', el: null, box: null, h: null, on: false, src: '', stream: null, mode: '', pl: null, plP: null, plDel: '', ts: 0, vfc: 0, raf: 0, lastRun: 0, gapMs: 30,
  sens: Math.min(2, Math.max(0, +(lsGet(PREF_S) ?? 1) || 0)), steps: 0, msg: '', flash: { L: 0, R: 0 }, lm: null, pose: fresh(), mo: freshMo(), ro: null, prog: 0, errs: 0 };
function fresh() { return { ds: 0, base: 0, cur: 0, lastStep: 0, hand: { L: 0, R: 0 }, handFired: { L: false, R: false }, ok: 0, seen: 0 }; }
function freshMo() { return { prev: null, eL: 0, eR: 0, nf: .01, cur: 0, lastStep: 0, cv: null, cx: null }; }
const $ = s => K.el.querySelector(s);

function build() {
  const el = document.createElement('div'); el.className = 'fc off';
  el.innerHTML = `<video class="fcV" playsinline muted autoplay></video><canvas class="fcO"></canvas>
<div class="fcOff"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l1.6-2h6.8L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
<b class="fcT">カメラで 足ぶみ</b><small class="fcD">その場で 足ぶみすると 走れるよ</small>
<span class="fcFace" role="group" aria-label="つかう カメラ"><button type="button" data-f="environment">📷 外カメ</button><button type="button" data-f="user">🤳 内カメ</button></span><span class="fcBtns"><button type="button" class="fcGo">カメラを つかう</button></span><small class="fcEnv"></small><a class="fcOpen hide" target="_blank" rel="noopener">📷 カメラが 使える ページで ひらく</a></div>
<div class="fcMsg" aria-live="polite"></div>
<button type="button" class="fcSens" title="足ぶみの 感度">感度 ふつう</button>
<button type="button" class="fcFlip" aria-label="外カメと 内カメを 切りかえる"><i>🔄</i><span></span></button>
<button type="button" class="fcX" aria-label="カメラを とめる">×</button>
`;
  K.el = el;
  const stop = e => e.stopPropagation();
  el.addEventListener('pointerdown', stop);
  $('.fcGo').addEventListener('click', e => { e.stopPropagation(); start(); });
  $('.fcOff').addEventListener('click', () => { if (K.el.classList.contains('sm')) start(); });
  $('.fcFlip').addEventListener('click', e => { e.stopPropagation(); setFace(K.face === 'user' ? 'environment' : 'user'); start(); });
  K.el.querySelectorAll('.fcFace button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); setFace(b.dataset.f); }));
  K.el.classList.toggle('mob', /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)));
  faceUI();
  $('.fcX').addEventListener('click', e => { e.stopPropagation(); stop2(true); });
  $('.fcSens').addEventListener('click', e => { e.stopPropagation(); K.sens = (K.sens + 1) % 3; lsSet(PREF_S, String(K.sens)); sensUI(); });
  K.ro = new ResizeObserver(() => sizeUI()); K.ro.observe(el);
  sensUI();
}
// カメラが ブロックされているときだけ、公開ページへの リンクを 出す（同じ ページの 中では 出さない）
function openLink(show) {
  const a = $('.fcOpen'), here = (() => { try { return location.href.startsWith(CAM_PAGE); } catch (e) { return false; } })();
  const on = !!(show && CAM_PAGE && !here); a.classList.toggle('hide', !on); if (on) a.href = CAM_PAGE;
}
function setFace(f) { K.face = f; lsSet(PREF_F, f); faceUI(); }
function faceUI() {
  K.el.querySelectorAll('.fcFace button').forEach(b => { const on = b.dataset.f === K.face; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  $('.fcFlip span').textContent = K.face === 'user' ? '外カメに' : '内カメに';
}
function sensUI() { $('.fcSens').textContent = '感度 ' + SENS[K.sens].n; }
function sizeUI() {
  if (!K.el) return; const w = K.el.clientWidth, h = K.el.clientHeight;
  const sm = w < 170 || h < 110; K.el.classList.toggle('sm', sm); K.el.classList.toggle('md', !sm && h < 205);
  const c = $('.fcO'), d = Math.min(2, devicePixelRatio || 1), W = Math.max(1, Math.round(w * d)), H = Math.max(1, Math.round(h * d));
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
}
function state(s, msg) {
  K.el.classList.remove('off', 'load', 'run', 'err'); K.el.classList.add(s); $('.fcGo').textContent = s === 'err' ? 'もう一度' : 'カメラを つかう';
  if (msg != null) setMsg(msg);
  if (K.box) K.box.setAttribute('aria-label', s === 'run' ? 'カメラ：' + (K.msg || '読みとり中') : 'カメラで 足ぶみ');
}
function setMsg(m) { if (m === K.msg) return; K.msg = m; $('.fcMsg').textContent = m; }

// ---------------------------------------------------------------- つなぐ・はずす
export function camAttach(box, h) {
  if (!K.el) build();
  K.box = box; K.h = h || {}; box.appendChild(K.el); box.classList.add('hasFc'); sizeUI();
  const env = cameraEnv(); $('.fcEnv').textContent = env.msg; $('.fcGo').disabled = false; openLink(!env.ok);
  if (!K.on) { state(K.src === 'err' ? 'err' : 'off'); if (lsGet(PREF) === '1' && env.ok) start(true); }
}
export function camDetach() { stop2(false); K.h = null; if (K.box) K.box.classList.remove('hasFc'); K.box = null; if (K.el && K.el.parentNode) K.el.remove(); }
export const camOn = () => K.on;
export const camPose = () => K.on && K.mode === 'pose';
export const camInfo = () => ({ seq: K.seq || '', on: K.on, mode: K.mode, src: K.src, steps: K.steps, msg: K.msg, del: K.plDel, sens: K.sens, ds: +K.pose.ds.toFixed(3), base: +K.pose.base.toFixed(3) });

async function start(auto) {
  stop2(false); K.on = true; K.src = 'camera'; K.steps = 0; K.pose = fresh(); K.mo = freshMo(); K.mode = ''; K.errs = 0;
  const v = $('.fcV');
  state('load', 'カメラを じゅんび中…');
  try {
    const s = await openCam();
    if (!K.on || K.src !== 'camera') { s.getTracks().forEach(t => t.stop()); return; }
    // 内カメ（自分の 方を むく）と パソコンの カメラは 鏡うつしに 見せる。外カメは そのまま
    const fm = facingOf(s);
    K.el.classList.toggle('mir', fm ? fm === 'user' : !K.el.classList.contains('mob') || K.face === 'user');
    K.el.classList.toggle('multi', K.cams >= 2);
    K.stream = s; v.srcObject = s; v.muted = true; await v.play(); K.t0 = performance.now();
  } catch (e) {
    const n = e && e.name, framed = (() => { try { return window.self !== window.top; } catch (x) { return true; } })();
    const m = n === 'NotAllowedError' || n === 'SecurityError' ? (framed && !auto ? blockedMsg(true) : 'カメラが 許可されませんでした。ブラウザの 設定で 許可してね')
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'カメラが 見つかりません'
      : n === 'NotReadableError' ? 'ほかの アプリが カメラを 使っているみたい' : 'カメラを ひらけませんでした';
    stop2(false); K.src = 'err'; $('.fcEnv').textContent = m; state('err', ''); openLink(true); if (!auto) lsSet(PREF, null);
    return;
  }
  lsSet(PREF, '1');
  state('load', 'AIを じゅんび中…');
  // AI が 来るまでは かんたんモードで 先に 動かす
  K.mode = 'motion'; loop();
  loadPose().then(pl => { if (!K.on) return; K.pl = pl; K.mode = 'pose'; K.pose = fresh(); state('run', '体を 読みとり中…'); })
    .catch(() => { if (!K.on) return; state('run', 'かんたんモード：その場で 足ぶみしてね'); });
  setTimeout(() => { if (K.on && K.mode === 'motion' && K.el.classList.contains('load')) state('run', 'かんたんモード（AIは 読みこみ中…）'); }, 9000);
}
// えらんだ 向きの カメラを ひらく。「外カメ」が きかない 機械では、カメラの 名前で えらびなおす
const gum = v => navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, ...v } });
const facingOf = s => { const t = s.getVideoTracks()[0], st = t && t.getSettings ? t.getSettings() : {}; return st.facingMode || ''; };
async function openCam() {
  let s;
  try { s = await gum({ facingMode: { exact: K.face } }); }
  catch (e) { if (e && e.name === 'NotAllowedError') throw e; s = await gum({ facingMode: { ideal: K.face } }); }
  let devs = []; try { devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch (e) { /* */ }
  K.cams = devs.length;
  const fm = facingOf(s);
  if (fm !== K.face && devs.length >= 2) {
    const re = K.face === 'environment' ? /back|rear|environment|背面|外/i : /front|user|face|前面|内/i, t = s.getVideoTracks()[0], cur = t && t.getSettings ? t.getSettings().deviceId : '';
    const d = devs.find(x => x.deviceId && x.deviceId !== cur && re.test(x.label || ''));
    if (d) { s.getTracks().forEach(x => x.stop()); try { s = await gum({ deviceId: { exact: d.deviceId } }); } catch (e) { s = await gum({ facingMode: { ideal: K.face } }); } }
  }
  return s;
}
function stop2(user) {
  const v = K.el && $('.fcV');
  K.on = false; cancelAnimationFrame(K.raf); if (v && K.vfc && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(K.vfc); K.vfc = 0;
  if (K.stream) { K.stream.getTracks().forEach(t => t.stop()); K.stream = null; }
  if (v) { v.pause(); v.srcObject = null; v.removeAttribute('src'); v.load(); }
  if (user) { lsSet(PREF, null); K.src = ''; }
  K.mode = ''; K.lm = null;
  if (K.el) { const c = $('.fcO'); c.getContext('2d').clearRect(0, 0, c.width, c.height); if (user || K.src !== 'err') state('off', ''); }
}

// ---------------------------------------------------------------- AI（ポーズ）の 読みこみ
async function fetchModel() {
  const r = await fetch(MODEL); if (!r.ok) throw new Error('model ' + r.status);
  const len = +r.headers.get('content-length') || 5.8e6;
  if (!r.body || !r.body.getReader) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; K.prog = Math.min(.99, got / len); if (K.on && K.el.classList.contains('load')) setMsg('AIを 読みこみ中… ' + Math.round(K.prog * 100) + '%'); }
  const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
function loadPose() {
  if (K.pl) return Promise.resolve(K.pl);
  if (K.plP) return K.plP;
  K.plP = (async () => {
    const [mod, buf] = await Promise.all([import(/* @vite-ignore */ MP + '/vision_bundle.mjs'), fetchModel()]);
    const fs = await mod.FilesetResolver.forVisionTasks(MP + '/wasm');
    const mk = delegate => mod.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetBuffer: buf, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 });
    let pl; try { pl = await mk('GPU'); K.plDel = 'GPU'; } catch (e) { pl = await mk('CPU'); K.plDel = 'CPU'; }
    K.mk = mk; return pl;
  })();
  K.plP.catch(() => { K.plP = null; });
  return K.plP;
}

// ---------------------------------------------------------------- 毎フレーム
function loop() {
  const v = $('.fcV');
  const next = () => { if (!K.on) return; if (v.requestVideoFrameCallback) K.vfc = v.requestVideoFrameCallback(frame); else K.raf = requestAnimationFrame(frame); };
  const frame = () => {
    if (!K.on) return;
    const now = performance.now();
    if (now - K.lastRun >= K.gapMs && v.readyState >= 2 && v.videoWidth) {
      K.lastRun = now;
      try { if (K.mode === 'pose' && K.pl) poseFrame(v, now); else motionFrame(v, now); } catch (e) { onErr(e); }
    }
    next();
  };
  next();
}
function onErr(e) {
  K.errs++;
  if (K.mode === 'pose' && K.errs > 3) {
    if (K.plDel === 'GPU' && K.mk) { K.mode = 'motion'; K.mk('CPU').then(pl => { if (K.pl && K.pl.close) try { K.pl.close(); } catch (x) { /* */ } K.pl = pl; K.plDel = 'CPU'; K.errs = 0; if (K.on) K.mode = 'pose'; }).catch(() => { K.pl = null; }); }
    else { K.mode = 'motion'; K.pl = null; setMsg('かんたんモード：その場で 足ぶみしてね'); }
  }
  if (K.errs < 3) console.warn('camera', e);
}
function emit(foot, now) {
  if (now - K.t0 < 1200) return; // 映りはじめの 明るさ合わせの ゆれは 数えない
  K.steps++; K.flash[foot] = now; K.seq = ((K.seq || '') + foot).slice(-16);
  if (K.h && K.h.step) K.h.step(foot);
}

// ---- AI モード：ひざと 足首の 高さを くらべる
const LM = { nose: 0, shL: 11, shR: 12, wrL: 15, wrR: 16, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28 };
function poseFrame(v, now) {
  const t0 = performance.now(); K.ts = Math.max(K.ts + 1, Math.round(now));
  const res = K.pl.detectForVideo(v, K.ts), lm = res && res.landmarks && res.landmarks[0];
  const ms = performance.now() - t0; K.gapMs = Math.min(110, Math.max(28, ms * 1.4)); K.errs = 0;
  // GPU が おそい 機械（ソフトウェア描画など）は CPU に きりかえる
  K.avg = K.nAvg ? K.avg * .8 + ms * .2 : ms; K.nAvg = (K.nAvg || 0) + 1;
  if (K.plDel === 'GPU' && K.nAvg > 10 && K.avg > 70 && K.mk && !K.swCPU) { K.swCPU = true; K.mk('CPU').then(pl => { const old = K.pl; K.pl = pl; K.plDel = 'CPU'; K.nAvg = 0; try { old.close(); } catch (x) { /* */ } }).catch(() => { /* GPU のまま */ }); }
  K.lm = lm || null; const P = K.pose;
  if (!lm) { P.ok = 0; setMsg('人が 見えないよ。カメラの 前に 立ってね'); draw(now); return; }
  const vis = i => (lm[i].visibility ?? 1) > .45 && lm[i].y < 1.04 && lm[i].y > -.04;
  const legs = vis(LM.hipL) && vis(LM.hipR) && vis(LM.knL) && vis(LM.knR) && vis(LM.anL) && vis(LM.anR);
  if (!legs) { P.ok = 0; setMsg(vis(LM.knL) && vis(LM.knR) ? '足首まで 映るように 少し はなれてね' : 'ひざと 足が 映るように はなれてね'); draw(now); return; }
  P.ok++;
  const mid = (a, b) => ({ x: (lm[a].x + lm[b].x) / 2, y: (lm[a].y + lm[b].y) / 2 });
  const hip = mid(LM.hipL, LM.hipR), sh = mid(LM.shL, LM.shR);
  let T = vis(LM.shL) && vis(LM.shR) ? Math.hypot(sh.x - hip.x, sh.y - hip.y) : 1.3 * (Math.abs(lm[LM.knL].y - lm[LM.hipL].y) + Math.abs(lm[LM.knR].y - lm[LM.hipR].y)) / 2;
  T = Math.max(.04, T);
  const yL = (lm[LM.knL].y + lm[LM.anL].y) / 2, yR = (lm[LM.knR].y + lm[LM.anR].y) / 2;
  const d = (yR - yL) / T; // ＋：左足が 高い
  P.ds = P.seen ? P.ds * .35 + d * .65 : d; P.seen++;
  const th = SENS[K.sens].p, dd = P.ds - P.base;
  if (Math.abs(dd) < th * .45) P.base = P.base * .97 + P.ds * .03; // 立っている ときの かたむきを ゆっくり 合わせる
  if (P.ok > 4) {
    if (dd > th && P.cur !== 1 && now - P.lastStep > 120) { P.cur = 1; P.lastStep = now; emit('L', now); }
    else if (dd < -th && P.cur !== -1 && now - P.lastStep > 120) { P.cur = -1; P.lastStep = now; emit('R', now); }
    else if (Math.abs(dd) < th * .4) P.cur = 0;
  }
  // 手を かたより ぐっと 上に あげる → 分かれ道
  for (const s of ['L', 'R']) {
    const w = lm[s === 'L' ? LM.wrL : LM.wrR], shY = lm[s === 'L' ? LM.shL : LM.shR].y, up = (w.visibility ?? 1) > .5 && w.y < shY - T * .35;
    if (up) { if (!P.hand[s]) P.hand[s] = now; if (!P.handFired[s] && now - P.hand[s] > 200) { const o = s === 'L' ? 'R' : 'L'; if (!P.hand[o]) { P.handFired[s] = true; if (K.h && K.h.hand) K.h.hand(s); } } }
    else if (w.y > shY) { P.hand[s] = 0; P.handFired[s] = false; }
  }
  setMsg(K.steps ? `👣 ${K.steps}歩` : 'OK！ その場で 足ぶみしてね');
  draw(now);
}

// ---- かんたんモード：映像の 下半分の 動き（左右）
function motionFrame(v, now) {
  const M = K.mo, W = 64, H = 48;
  if (!M.cv) { M.cv = document.createElement('canvas'); M.cv.width = W; M.cv.height = H; M.cx = M.cv.getContext('2d', { willReadFrequently: true }); }
  M.cx.drawImage(v, 0, 0, W, H);
  const px = M.cx.getImageData(0, Math.floor(H * .5), W, H - Math.floor(H * .5)).data, n = px.length / 4, g = new Uint8Array(n);
  for (let i = 0; i < n; i++) g[i] = (px[i * 4] * 3 + px[i * 4 + 1] * 6 + px[i * 4 + 2]) / 10;
  if (M.prev) {
    let a = 0, b = 0; const rows = n / W;
    for (let y = 0; y < rows; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (Math.abs(g[i] - M.prev[i]) > 22) { if (x < W / 2) a++; else b++; } }
    const half = n / 2; // 映像の 右がわ ＝ 本人の 左足（カメラの 生の 映像は 鏡うつしでは ない。外カメでも 内カメでも 同じ）
    M.eL = M.eL * .4 + (b / half) * .6; M.eR = M.eR * .4 + (a / half) * .6;
    const lo = Math.min(M.eL, M.eR); M.nf = lo < M.nf ? M.nf * .8 + lo * .2 : M.nf * .995 + lo * .005;
    const th = SENS[K.sens].m, L = M.eL - M.nf, R = M.eR - M.nf;
    if (L > th && L > R * 1.4 && M.cur !== 1 && now - M.lastStep > 160) { M.cur = 1; M.lastStep = now; emit('L', now); }
    else if (R > th && R > L * 1.4 && M.cur !== -1 && now - M.lastStep > 160) { M.cur = -1; M.lastStep = now; emit('R', now); }
    else if (L < th * .5 && R < th * .5) M.cur = 0;
    if (!K.el.classList.contains('load')) setMsg(K.steps ? `👣 ${K.steps}歩（かんたん）` : 'かんたんモード：その場で 足ぶみしてね');
  }
  M.prev = g; K.lm = null; draw(now);
}

// ---------------------------------------------------------------- 映像に 線を かく
function draw(now) {
  const c = $('.fcO'), x = c.getContext('2d'), v = $('.fcV'), W = c.width, H = c.height; x.clearRect(0, 0, W, H);
  const vw = v.videoWidth || 4, vh = v.videoHeight || 3, sc = Math.max(W / vw, H / vh), ox = (W - vw * sc) / 2, oy = (H - vh * sc) / 2;
  const P = p => [p.x * vw * sc + ox, p.y * vh * sc + oy], d = Math.min(2, devicePixelRatio || 1), lw = Math.max(2, W / 90);
  const glow = f => Math.max(0, 1 - (now - K.flash[f]) / 260);
  if (K.mode === 'pose' && K.lm) {
    const lm = K.lm, line = (ids, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); ids.forEach((i, k) => { const [a, b] = P(lm[i]); if (k) x.lineTo(a, b); else x.moveTo(a, b); }); x.stroke(); };
    x.lineCap = x.lineJoin = 'round';
    line([LM.shL, LM.shR, LM.hipR, LM.hipL, LM.shL], 'rgba(255,255,255,.55)', lw * .7);
    line([LM.shL, 13, LM.wrL], 'rgba(255,200,140,.6)', lw * .7); line([LM.shR, 14, LM.wrR], 'rgba(140,200,255,.6)', lw * .7);
    for (const [s, ids, col] of [['L', [LM.hipL, LM.knL, LM.anL], '#ff9a2e'], ['R', [LM.hipR, LM.knR, LM.anR], '#46a8ff']]) {
      const gl = glow(s); line(ids, col, lw * (1.2 + gl * 1.3));
      for (const i of ids.slice(1)) { const [a, b] = P(lm[i]); x.fillStyle = gl > 0 ? '#fff' : col; x.beginPath(); x.arc(a, b, lw * (1 + gl), 0, 7); x.fill(); }
    }
  } else if (K.mode === 'motion') {
    // 下半分の 左右を うすく 光らせる（映像の 右 ＝ 本人の 左）
    for (const [s, x0, col] of [['R', 0, '70,168,255'], ['L', W / 2, '255,154,46']]) { const gl = glow(s); if (gl > 0) { x.fillStyle = `rgba(${col},${.35 * gl})`; x.fillRect(x0, H / 2, W / 2, H / 2); } }
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = d; x.setLineDash([6 * d, 5 * d]); x.beginPath(); x.moveTo(W / 2, H / 2); x.lineTo(W / 2, H); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke(); x.setLineDash([]);
  }
}

// テスト用：画像の 列を 同じ 判定に 通して、出た 足の 列（'LRLR…'）を かえす
export async function camSelfTest(imgs, fps = 15) {
  if (!K.el) build();
  const keep = { h: K.h, mode: K.mode, pl: K.pl, t0: K.t0, steps: K.steps, seq: K.seq, pose: K.pose }, got = [];
  K.pl = await loadPose(); K.mode = 'pose'; K.pose = fresh(); K.t0 = -1e9; K.seq = ''; K.h = { step: f => got.push(f), hand: s => got.push('手' + s) };
  const base = K.ts + 1000;
  try { imgs.forEach((im, i) => poseFrame(im, base + i * 1000 / fps)); } finally { const pl = K.pl; Object.assign(K, keep); if (!keep.pl) K.pl = pl; }
  return got.join('');
}

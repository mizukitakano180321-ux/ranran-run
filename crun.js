// 3D の「愛大キャンパスラン」：本編の 3D キャンパス（game.js が 作った 町）の 上を、決まった コースに そって 走る かけっこ対戦。
// ・コース：正門 → 晴水モニュメント → 南加記念ホール → ローズガーデン → 図書館 → 愛大ミューズ → せせらぎ → お手植の松 → グリーンプラザ → 工学部本館
//   （3D キャンパスの 通れる 所を 1m ごとに しらべて、たてもの・木・ベンチに あたらない 道を えらんだ）
// ・すすむ 向きは 自動。左右の 足を こうごに ふむと はやく なる（足の しくみと 数字は race.js と 同じ）
// ・あいては CPU（cfg.kidKmh）か オンラインの 友だち（cfg.net：online.js / net.js）。みんな 3D の キャラで となりの レーンを 走る
// game.js が ctx（THREE・scene・camera・makeChar・animChar など）を わたして、毎フレーム step() と cam() を 呼ぶ
import { oppAt } from './net.js';
import { camAttach, camDetach } from './camera.js';
import { portrait } from './designs.js';

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtT = t => t < 60 ? t.toFixed(2) + '秒' : Math.floor(t / 60) + '分' + (t % 60).toFixed(1) + '秒';

// ---------------------------------------------------------------- コース（x 東・z 南。3D キャンパスの 座標）
// 正門 → メイプルプロムナードを 北へ → 生協前 → 教育学部の 前を 西へ → 愛大ミューズ・図書館の 横を 南へ → せせらぎ → お手植の松 → グリーンプラザを ぐるり → 工学部本館（ゴールまで 約 820m）
const PATH = [[84, 67], [47, 65], [45, 58], [49, 40], [46, -33], [44, -38], [50, -95], [52, -150], [45, -161], [-47, -161], [-49, -95], [-50, -19], [-55, 54], [-78, 55], [-104, 47], [-144, 48], [-148, 38], [-148, 16], [-156, 13], [-166, 12], [-167, 5], [-177, -3], [-190, -5], [-203, -2], [-210, 7], [-210, 17], [-204, 29], [-198, 31], [-186, 47], [-234, 50]];
const RUNOUT = 28;  // ゴールの 先に 走りぬける ぶん
const STEP = .5;    // コースの 点の 間かく（m）
const LANE = 1.8;   // となりの レーンまで（道が せまい 所は 自動で つめる）
const SPOTS = [['正門', 84, 67], ['晴水モニュメント', 35, 52], ['南加記念ホール', 62, 12], ['ローズガーデン', 30, -26], ['愛大ショップ', 66, -58], ['生協前広場', 58, -142], ['教育学部', 0, -170], ['愛大ミューズ', -62, -52], ['図書館', -36, 2], ['せせらぎ', -50, 57], ['お手植の松', -150, 55], ['グリーンプラザ', -160, 12], ['工学部本館', -200, 58]];
export const CR_INFO = { name: '愛大キャンパスラン', from: '正門', to: '工学部本館', spots: SPOTS.map(s => s[0]), boost: { sec: 5, mul: 1.6 } };
const ITEMS = [{ f: .31, icon: '🍙', name: '生協の おにぎり', kind: 'onigiri' }, { f: .58, icon: '🍊', name: 'えひめの みかん', kind: 'mikan' }, { f: .83, icon: '🧃', name: 'みかんジュース', kind: 'juice' }];
const BOOST = CR_INFO.boost;
const NETG = 700; // オンラインの へやでは この 数で コースを 表す（体験版の 2D コースと 同じ 番号）

let X, Z, TX, TZ, WK, N = 0, LEN = 0, GOAL = 0, AREAS = [];
function buildRoute() {
  // まがりかどを まるめる（2次ベジェ）→ 0.5m ごとに ならべなおす
  const P = PATH.map(([x, z]) => ({ x, z })), pts = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], l1 = Math.hypot(b.x - a.x, b.z - a.z), l2 = Math.hypot(c.x - b.x, c.z - b.z), r = Math.min(9, l1 * .45, l2 * .45);
    const A = { x: b.x - (b.x - a.x) / l1 * r, z: b.z - (b.z - a.z) / l1 * r }, B = { x: b.x + (c.x - b.x) / l2 * r, z: b.z + (c.z - b.z) / l2 * r };
    for (let k = 0; k <= 14; k++) { const t = k / 14, u = 1 - t; pts.push({ x: u * u * A.x + 2 * u * t * b.x + t * t * B.x, z: u * u * A.z + 2 * u * t * b.z + t * t * B.z }); }
  }
  pts.push(P[P.length - 1]);
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  LEN = S[S.length - 1]; N = Math.floor(LEN / STEP); GOAL = Math.round(LEN - RUNOUT);
  X = new Float32Array(N + 1); Z = new Float32Array(N + 1); TX = new Float32Array(N + 1); TZ = new Float32Array(N + 1); WK = new Float32Array(N + 1).fill(1);
  for (let i = 0, j = 0; i <= N; i++) {
    const s = i * STEP; while (j < S.length - 2 && S[j + 1] < s) j++;
    const t = (s - S[j]) / Math.max(1e-6, S[j + 1] - S[j]); X[i] = lerp(pts[j].x, pts[j + 1].x, t); Z[i] = lerp(pts[j].z, pts[j + 1].z, t);
  }
  for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 2), b = Math.min(N, i + 2), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1; TX[i] = dx / l; TZ[i] = dz / l; }
  // 名所：コースが いちばん 近づく 所の すこし 手前で 名前を 出す
  AREAS = SPOTS.map(([n, x, z], k) => { let bi = 0, bd = 1e9; for (let i = 0; i <= N; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return { n, d: k ? Math.max(0, bi * STEP - 14) : 0 }; })
    .sort((a, b) => a.d - b.d);
  AREAS[AREAS.length - 1].d = Math.min(AREAS[AREAS.length - 1].d, GOAL - 30);
}
buildRoute();
export const CR_LEN = GOAL;
function at(d) {
  const f = clamp(d, 0, N * STEP) / STEP, i = Math.min(N - 1, Math.floor(f)), t = f - i;
  const tx = lerp(TX[i], TX[i + 1], t), tz = lerp(TZ[i], TZ[i + 1], t), l = Math.hypot(tx, tz) || 1;
  return { x: lerp(X[i], X[i + 1], t), z: lerp(Z[i], Z[i + 1], t), tx: tx / l, tz: tz / l, w: lerp(WK[i], WK[i + 1], t) };
}
// レーンの 位置（右が プラス）
function place(d, lane) { const p = at(d), o = lane * p.w; return { x: p.x - p.tz * o, z: p.z + p.tx * o, ry: Math.atan2(p.tx, p.tz), p }; }
const areaAt = d => { let a = AREAS[0]; for (const x of AREAS) if (d >= x.d) a = x; return a; };

// ---------------------------------------------------------------- 足の しくみ（race.js と 同じ）
const BASE_M = { pow: 1, loss: .027, slow: .022, slowAt: 140, cap: .6, per: .03, keep: 900 };
const TALK0 = { go: 'よーい、どん！', same: '同じ足が 続いてるよ！ 左右 こうごに！', combo: 'いいリズム！', pass: 'えっ、ぬかれた！？', passFin: 'まだまだ これから！', behind: 'おさきに〜！', last: 'ゴールの 工学部は もうすぐ！', kidfin: 'ゴール！', lose: 'まけた〜！ はやいね！' };
const SAY0 = { winGood: '「はやい！ 正門から 工学部まで 完ぺきな 走りだったね！」', win: '「まけた〜！ キャンパスの 道、楽しかったね！」', lose: '「とちゅうの 🍙おにぎり・🍊みかん・🧃ジュースを とると スピードアップ！ 左右 こうごに ふむのも わすれずに！」' };
const NET_C = ['#2a6fd6', '#22a565', '#e5484d'];

let ctx = null, cfg = null, onExit = null, st = null, wired = false, built = null, muted = false, TALK = TALK0, SAY = SAY0;
const runners = []; // [0] が 自分
const charCache = new Map();

// ---------------------------------------------------------------- 音
let ac = null;
function tone(f, d, type = 'triangle', vol = .08, slide = 0, delay = 0) {
  if (muted) return;
  try {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + d);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d); o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + d);
  } catch (e) { /* 音は なくても よい */ }
}
const sfxStep = (foot, c) => { const p = (foot === 'L' ? 320 : 410) + Math.min(260, c * 14); tone(p, .065, 'triangle', .09, p * 1.25); };
const sfxFinish = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .2, 'triangle', .11, 0, i * .08));

// ---------------------------------------------------------------- 画面（HUD）
const FOOT = '<svg viewBox="0 0 48 64" aria-hidden="true"><g fill="currentColor"><ellipse cx="24" cy="31" rx="12" ry="15"/><ellipse cx="22" cy="52" rx="9" ry="10"/><circle cx="31" cy="10" r="5.6"/><circle cx="22" cy="8" r="4.3"/><circle cx="15" cy="10.5" r="3.7"/><circle cx="9.5" cy="14.5" r="3.2"/><circle cx="6.5" cy="20.5" r="2.8"/></g></svg>';
const FOOTR = FOOT.replace('<g fill', '<g transform="translate(48 0) scale(-1 1)"><g fill').replace('</g></svg>', '</g></g></svg>');
const CSS = `
#crun{position:fixed;inset:0;z-index:10;color:var(--navy);pointer-events:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#crun button,#crun .rPads,#crun #crEnd,#crun #crReady{pointer-events:auto}
#crProg{position:absolute;left:max(10px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + 58px);width:min(44vw,400px);display:flex;align-items:center;gap:8px;padding:7px 12px;font-size:12px;white-space:nowrap}
.crBar{position:relative;flex:1;height:8px;border-radius:999px;background:#eadfca;margin:0 6px}
.crBar i{position:absolute;top:50%;width:15px;height:15px;margin:-7.5px 0 0 -7.5px;border-radius:50%;border:2.5px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35);background:var(--c)}
.crBar i.me{z-index:2;width:19px;height:19px;margin:-9.5px 0 0 -9.5px;background:var(--or)}
.crBar em{position:absolute;top:50%;transform:translate(-50%,-50%);font-style:normal;font-size:13px;line-height:1}
.crBar em.got{opacity:.3}
#crMap{position:absolute;right:max(10px,env(safe-area-inset-right));top:calc(max(8px,env(safe-area-inset-top)) + 58px);width:min(22vw,200px);height:auto;aspect-ratio:320/234;border-radius:14px;box-shadow:0 0 0 3px var(--navy),0 5px 0 3px rgba(0,0,0,.25)}
#crCoach{position:absolute;left:max(10px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + 104px);max-width:min(56%,440px);background:#fff;border-radius:16px;padding:7px 14px 7px 9px;box-shadow:0 0 0 3px var(--c,#2a6fd6),0 5px 0 3px rgba(0,0,0,.25);font-weight:800;font-size:clamp(14px,2.2vw,17px);display:flex;gap:8px;align-items:center;opacity:0;transform:translateY(-8px);transition:opacity .2s,transform .2s}
#crCoach.on{opacity:1;transform:none}
#crCoach b{flex:none;background:var(--c,#2a6fd6);color:#fff;border-radius:999px;padding:1px 10px;font-size:13px}
#crArea{position:absolute;left:50%;top:calc(max(8px,env(safe-area-inset-top)) + 62px);transform:translateX(-50%);background:rgba(27,40,71,.86);color:#fff;border-radius:999px;padding:6px 20px;font-weight:800;font-size:clamp(15px,2.4vw,20px);white-space:nowrap;box-shadow:0 4px 0 rgba(0,0,0,.25);animation:pop2 .35s ease-out}
#crBoost{position:absolute;left:50%;top:calc(max(8px,env(safe-area-inset-top)) + 112px);transform:translateX(-50%);background:#f7931e;color:#fff;font-weight:800;border-radius:999px;padding:4px 16px;font-size:15px;box-shadow:0 3px 0 #b4510b;white-space:nowrap}
#crCombo{position:absolute;right:max(10px,env(safe-area-inset-right));bottom:calc(max(10px,env(safe-area-inset-bottom)) + 104px);background:#e5484d;color:#fff;font-weight:800;font-size:14px;padding:5px 12px;border-radius:999px;box-shadow:0 3px 0 #9b2226}
#crBanner{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);font:400 clamp(44px,9vw,96px)/1.1 "Dela Gothic One","M PLUS Rounded 1c",sans-serif;color:#fff;-webkit-text-stroke:clamp(6px,1.2vw,10px) var(--navy);paint-order:stroke fill;text-shadow:0 6px 0 var(--navy);white-space:nowrap;text-align:center}
#crBanner.small{font-size:clamp(24px,4.6vw,46px);-webkit-text-stroke-width:clamp(5px,.9vw,8px);top:30%}
#crBanner.pop{animation:pop .35s ease-out}
.crTag[hidden]{display:none}#crun .rRes b{white-space:nowrap}#crun .rRes b.lg{font-size:15px;letter-spacing:-.02em}.crTag{position:absolute;left:0;top:0;background:#fff;border-radius:999px;padding:2px 10px 3px 8px;font-weight:800;font-size:13px;white-space:nowrap;box-shadow:0 0 0 2.5px var(--c),0 3px 0 2px rgba(0,0,0,.2);display:flex;align-items:center;gap:5px;will-change:transform}
.crTag::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--c)}
.crTag::after{content:"";position:absolute;left:50%;bottom:-7px;margin-left:-6px;border:6px solid transparent;border-top-color:var(--c);border-bottom:0}
#crReady{position:absolute;left:50%;bottom:calc(max(10px,env(safe-area-inset-bottom)) + 100px);transform:translateX(-50%);width:min(780px,calc(100% - 20px));max-height:calc(100% - 200px);overflow:auto;display:flex;gap:16px;align-items:center;background:rgba(255,250,241,.97);border-radius:20px;box-shadow:0 0 0 4px var(--navy),0 8px 0 4px rgba(27,40,71,.4);padding:14px 18px}
#crReady .btn{min-height:52px;font-size:20px}
#crReady>:first-child{margin-top:auto}#crReady>:last-child{margin-bottom:auto}
.crVs{display:flex;align-items:center;justify-content:center;gap:8px;font:400 18px "Dela Gothic One",sans-serif;margin:2px 0 6px}
.crVs img{width:52px;height:52px;border-radius:14px;object-fit:cover;object-position:50% 12%;background:#f3ecdc;box-shadow:0 0 0 3px #fff,0 0 0 5px var(--c,var(--navy))}
.crVs span{font:800 13px "M PLUS Rounded 1c",sans-serif;color:#4b5670;text-align:left;line-height:1.35}
#crCam{width:100%;aspect-ratio:4/3}
#crCam.mini{position:absolute;left:max(10px,env(safe-area-inset-left));bottom:calc(max(10px,env(safe-area-inset-bottom)) + 100px);width:clamp(104px,15vw,150px);z-index:1}
#crEnd{position:absolute;inset:0;z-index:2;display:grid;place-items:center;padding:12px;background:rgba(20,28,48,.5);overflow:auto}
#crun .rRank{display:none}#crun.net .rRank{display:grid;gap:6px}#crun.net .rRes{display:none}
#crun .rMid{text-shadow:0 2px 0 rgba(0,0,0,.45)}
@media (min-aspect-ratio:6/5){#crReady{left:max(10px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + 104px);bottom:calc(max(10px,env(safe-area-inset-bottom)) + 100px);transform:none;width:min(390px,42vw);max-height:none;flex-direction:column;justify-content:flex-start;gap:10px}#crReady .cCamSlot{width:100%;max-width:300px;min-width:0;flex:none}#crReady .cRdTxt{flex:none}}
@media (max-width:640px){#crReady{flex-direction:column;gap:8px;padding:10px 12px;max-height:56%}#crReady .cCamSlot{width:min(200px,58%);min-width:0}#crReady .note{display:none}#crProg{top:calc(max(8px,env(safe-area-inset-top)) + 106px);width:calc(56vw - 20px)}#crMap{top:calc(max(8px,env(safe-area-inset-top)) + 106px);width:31vw}#crCoach{top:calc(max(8px,env(safe-area-inset-top)) + 150px);max-width:calc(56vw - 10px)}#crArea{top:auto;bottom:calc(max(10px,env(safe-area-inset-bottom)) + 104px)}#crBoost{top:calc(max(8px,env(safe-area-inset-top)) + 200px)}}
@media (max-height:540px){#crReady{bottom:84px;top:56px;max-height:none;padding:8px 12px;gap:6px}#crReady .cHow{display:none}#crReady .btn{min-height:44px;font-size:18px}#crReady .cCamSlot{max-width:170px}#crun .rFoot{min-height:62px}#crCam.mini{bottom:84px;width:96px}#crMap{width:min(19vw,150px)}#crCombo{bottom:84px}#crCoach{top:calc(max(8px,env(safe-area-inset-top)) + 96px)}}
`;
const HTML = `
<div class="cTop">
  <div class="chip cTitle"><small id="crSub">正門 → 工学部本館</small><span id="crTitle">愛大キャンパスラン</span></div>
  <div class="chip cStat"><span>タイム <b id="crTime">0.00</b></span><span>のこり <b id="crLeft">0</b>m</span><span><b id="crKmh">0</b> km/h</span></div>
  <div class="rBtns"><button id="crMute" class="rIcon" aria-label="効果音のオン・オフ" aria-pressed="false"><svg class="x1" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><svg class="x2" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><button id="crQuit" class="rIcon" aria-label="やめて もどる"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></div>
</div>
<div id="crProg" class="chip"><span>🚩</span><div id="crBar" class="crBar"></div><span>🏁</span></div>
<canvas id="crMap" width="320" height="234" aria-label="コースの 地図"></canvas>
<div id="crTags"></div>
<div id="crCoach"><b id="crCoachN"></b><span></span></div>
<div id="crArea" class="hide"></div>
<div id="crBoost" class="hide"></div>
<div id="crCombo" class="hide"></div>
<div id="crBanner" class="hide"></div>
<div id="crReady">
  <div class="cRdTxt">
    <h3>🏫 <span id="crRdTitle">愛大キャンパスラン</span></h3>
    <div id="crVs" class="crVs"></div>
    <p class="cLead">正門から <b>工学部本館</b>まで、3D の キャンパスを 走りぬけよう！ 道は 自動で まがるよ。</p>
    <ul class="cHow">
      <li class="pcOnly"><kbd>A</kbd>/<kbd>←</kbd> 左足・<kbd>D</kbd>/<kbd>→</kbd> 右足を こうごに ふむ</li>
      <li class="spOnly">下の「左足」「右足」を こうごに タップ</li>
      <li>🍙おにぎり・🍊みかん・🧃ジュースを とると ${BOOST.sec}秒 ${BOOST.mul}倍速！</li>
      <li class="cCamHint">📷 カメラなら その場で 足ぶみ か 手を ふる</li>
    </ul>
    <button id="crStart" class="btn main">スタート</button>
  </div>
  <div id="crCamSlot" class="cCamSlot"><div id="crCam" class="camBox" aria-label="カメラで 足ぶみ"></div></div>
</div>
<div class="rPads cPads">
  <button id="crL" class="rFoot" aria-label="左足">${FOOT}<span>左足</span><kbd class="pcOnly">A</kbd></button>
  <div id="crMid" class="rMid"></div>
  <button id="crR" class="rFoot" aria-label="右足"><span>右足</span><kbd class="pcOnly">D</kbd>${FOOTR}</button>
</div>
<div id="crEnd" class="hide">
  <div id="crCard" class="rCard" role="dialog" aria-labelledby="crEndT">
    <div id="crBadge" class="rBadge"></div>
    <h2 id="crEndT"></h2>
    <div class="rRes"><div>タイム<b id="crResT"></b></div><div><span id="crResKL">あいて</span><b id="crResK"></b></div><div>最高時速<b id="crResMax"></b></div><div>歩数<b id="crResSteps"></b></div><div>こうごに<b id="crResAlt"></b></div></div>
    <ol id="crRank" class="rRank"></ol>
    <p id="crSay"></p>
    <div class="row"><button id="crAgain" class="btn main">もう一回</button><button id="crHome" class="btn sub">メニューに もどる</button></div>
  </div>
</div>`;
function ensureDom() {
  if ($('#crun')) return;
  const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
  const d = document.createElement('div'); d.id = 'crun'; d.className = 'hide'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '愛大キャンパスラン'); d.innerHTML = HTML; document.body.append(d);
}

// ---------------------------------------------------------------- 3D の かざり（コースの 矢印・スタートの 線・ゴールの アーチ・アイテム）
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new ctx.THREE.CanvasTexture(c); t.colorSpace = ctx.THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function drawItem(g, kind) {
  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#2a1e19';
  if (kind === 'mikan') {
    const gr = g.createRadialGradient(52, 52, 6, 64, 70, 50); gr.addColorStop(0, '#ffd28a'); gr.addColorStop(.45, '#ff9f2e'); gr.addColorStop(1, '#e06d0c');
    g.fillStyle = gr; g.beginPath(); g.ellipse(64, 72, 46, 41, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#3f9b3a'; g.beginPath(); g.moveTo(64, 34); g.quadraticCurveTo(86, 12, 104, 26); g.quadraticCurveTo(86, 44, 64, 34); g.fill(); g.lineWidth = 5; g.stroke();
    g.fillStyle = '#5a3a1e'; g.fillRect(60, 26, 7, 12);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(46, 56, 10, 6, -.6, 0, Math.PI * 2); g.fill();
  } else if (kind === 'juice') {
    g.fillStyle = '#ff9a1f'; g.beginPath(); g.roundRect(30, 30, 66, 88, 10); g.fill(); g.stroke();
    g.fillStyle = '#ffe9c4'; g.beginPath(); g.roundRect(30, 30, 66, 22, [10, 10, 0, 0]); g.fill(); g.stroke();
    g.fillStyle = '#ffb347'; g.beginPath(); g.arc(63, 86, 17, 0, Math.PI * 2); g.fill(); g.lineWidth = 4; g.stroke();
    g.fillStyle = '#3f9b3a'; g.beginPath(); g.ellipse(70, 68, 7, 4, -.5, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6; g.beginPath(); g.moveTo(80, 32); g.lineTo(88, 8); g.lineTo(100, 4); g.stroke();
    g.strokeStyle = '#ff5f7e'; g.lineWidth = 3; g.beginPath(); g.moveTo(80, 32); g.lineTo(88, 8); g.lineTo(100, 4); g.stroke();
  } else {
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(64, 14); g.quadraticCurveTo(76, 14, 112, 92); g.quadraticCurveTo(118, 112, 96, 112); g.lineTo(32, 112); g.quadraticCurveTo(10, 112, 16, 92); g.quadraticCurveTo(52, 14, 64, 14); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1f2b24'; g.beginPath(); g.roundRect(42, 76, 44, 38, 6); g.fill();
    g.fillStyle = '#e9e4d8'; for (const [x, y] of [[50, 46], [72, 40], [62, 58], [84, 62], [40, 66]]) { g.beginPath(); g.ellipse(x, y, 4, 2.4, .5, 0, Math.PI * 2); g.fill(); }
  }
}
function buildProps() {
  const T = ctx.THREE, grp = new T.Group(); grp.name = 'crun';
  // 矢印（7m ごと）
  const sh = new T.Shape(); sh.moveTo(-.75, -.35); sh.lineTo(0, .35); sh.lineTo(.75, -.35); sh.lineTo(.75, -.05); sh.lineTo(0, .65); sh.lineTo(-.75, -.05); sh.closePath();
  const ag = new T.ShapeGeometry(sh); ag.rotateX(Math.PI / 2);
  const cnt = Math.floor((GOAL - 6) / 7), am = new T.MeshBasicMaterial({ color: 0xffa53a, transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const arrows = new T.InstancedMesh(ag, am, cnt), o = new T.Object3D();
  for (let i = 0; i < cnt; i++) { const p = at(6 + i * 7); o.position.set(p.x, .23, p.z); o.rotation.set(0, Math.atan2(p.tx, p.tz), 0); o.scale.setScalar(1.25); o.updateMatrix(); arrows.setMatrixAt(i, o.matrix); }
  arrows.renderOrder = 2; grp.add(arrows);
  // スタートと ゴールの 線
  const line = (d, tex) => { const p = at(d), w = (LANE * p.w + 1.4) * 2, m = new T.Mesh(new T.PlaneGeometry(w, .7), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.rotation.set(-Math.PI / 2, 0, 0); const q = new T.Group(); q.add(m); q.position.set(p.x, .22, p.z); q.rotation.y = Math.atan2(p.tx, p.tz); grp.add(q); return q; };
  line(0, canvasTex(256, 32, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); }));
  line(GOAL, canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#1b2847' : '#ffffff'; g.fillRect(i * 16, j * 16, 16, 16); } }));
  // ゴールの アーチ
  const gp = at(GOAL), gw = LANE * gp.w + 2.2, arch = new T.Group(), toon = c => new T.MeshToonMaterial({ color: c, gradientMap: ctx.GRAD });
  for (const s of [-1, 1]) { const post = new T.Mesh(new T.CylinderGeometry(.2, .24, 4.4, 12), toon(0xf7931e)); post.position.set(s * gw, 2.2, 0); post.castShadow = true; arch.add(post); const cap = new T.Mesh(new T.SphereGeometry(.32, 14, 10), toon(0xffffff)); cap.position.set(s * gw, 4.45, 0); arch.add(cap); }
  const btex = canvasTex(640, 120, (g, w, h) => {
    g.fillStyle = '#f7931e'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b2847'; g.fillRect(0, h - 12, w, 12); g.fillRect(0, 0, w, 8);
    g.font = '400 64px "Dela Gothic One","M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 12; g.strokeStyle = '#1b2847'; g.strokeText('GOAL  工学部本館', w / 2, h / 2 + 2); g.fillStyle = '#fff'; g.fillText('GOAL  工学部本館', w / 2, h / 2 + 2);
  });
  const ban = new T.Mesh(new T.BoxGeometry(gw * 2 + .5, 1.05, .16), [toon(0xf7931e), toon(0xf7931e), toon(0xf7931e), toon(0xf7931e), new T.MeshBasicMaterial({ map: btex }), new T.MeshBasicMaterial({ map: btex })]);
  ban.position.y = 3.85; ban.castShadow = true; arch.add(ban);
  arch.position.set(gp.x, 0, gp.z); arch.rotation.y = Math.atan2(gp.tx, gp.tz) + Math.PI; grp.add(arch);
  // アイテム（自分の レーンに うかぶ）
  const items = ITEMS.map(it => {
    const d = Math.round(it.f * GOAL), s = new T.Sprite(new T.SpriteMaterial({ map: canvasTex(128, 128, g => drawItem(g, it.kind)), transparent: true, depthWrite: false }));
    s.scale.setScalar(1.25); grp.add(s);
    const ring = new T.Mesh(new T.RingGeometry(.55, .78, 28), new T.MeshBasicMaterial({ color: 0xffc457, transparent: true, opacity: .75, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
    ring.rotation.x = -Math.PI / 2; grp.add(ring);
    return { ...it, d, s, ring, pop: 0 };
  });
  return { grp, items };
}

// ---------------------------------------------------------------- 走る 人たち
function getChar(look) {
  const key = JSON.stringify(look); let pool = charCache.get(key); if (!pool) charCache.set(key, pool = []);
  let c = pool.find(c => !c.used);
  if (!c) { c = ctx.makeChar(look); c.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); pool.push(c); }
  c.used = true; return c;
}
function freeRunners() { for (const r of runners) { r.c.used = false; if (r.c.root.parent) r.c.root.parent.remove(r.c.root); if (r.tag) r.tag.remove(); } runners.length = 0; }
function setupRunners() {
  freeRunners();
  const me = cfg.me || { d: 'hero' }, lk = { d: me.d || 'hero' }; if (me.wear) lk.wear = me.wear;
  const list = [{ look: lk, name: 'あなた', col: '#f7931e', me: true }];
  if (cfg.net) cfg.net.opps().slice(0, 3).forEach((o, i) => list.push({ look: o.lk && o.lk.d ? (o.lk.wear ? { d: o.lk.d, wear: o.lk.wear } : { d: o.lk.d }) : { d: 'hero' }, name: o.n, col: NET_C[i], src: o }));
  else list.push({ look: cfg.look && cfg.look.d ? { d: cfg.look.d } : { d: 'haruto' }, name: cfg.name || 'ライバル', col: '#2a6fd6', cpu: true });
  const lanes = list.length === 2 ? [.55, -.55] : list.length === 3 ? [1, 0, -1] : [1, .33, -.33, -1];
  list.forEach((x, i) => {
    const c = getChar(x.look); ctx.scene.add(c.root);
    const r = { ...x, c, lane: lanes[i] * LANE, d: 0, vd: 0, v: 0, co: 0, fin: null };
    if (!x.me) { r.tag = document.createElement('div'); r.tag.className = 'crTag'; r.tag.style.setProperty('--c', x.col); r.tag.textContent = x.name; $('#crTags').append(r.tag); }
    runners.push(r);
  });
}

// ---------------------------------------------------------------- 状態
function fresh() {
  return { phase: 'ready', t: 0, T: 0, cd: 3, cdAcc: 0, steps: 0, alts: 0, dist: 0, spd: 0, kmh: 0, maxKmh: 0, combo: 0, lastFoot: null, lastStepAt: 0, ivl: 200, idle: 0, said: {}, coachT: 0, lead: 0, endT: 0,
    M: { ...BASE_M, ...(cfg.mods || {}) }, boostT: 0, myGot: [], kidGot: [], area: null, won: false, kid: { d: 0, prev: 0, fin: null, boostT: 0 }, camT: 0, camYaw: null, acc: 0, last: 0, endSig: '' };
}
const comboMul = () => 1 + Math.min(st.M.cap, st.combo * st.M.per);
const boostMul = () => st.boostT > 0 ? BOOST.mul : 1;

function stepFoot(foot, src = 'key') {
  if (!st || st.phase === 'off' || st.phase === 'result' || st.phase === 'finish') return;
  const n = performance.now(), manual = src !== 'cam';
  if (manual) { if (n - (st['bt' + foot] || 0) < 133) return; st['bt' + foot] = n; }
  const M = st.M; const kk = (manual ? .9 : 1) * M.pow;
  footUI(foot);
  if (st.phase !== 'running') { sfxStep(foot, 0); if (st.phase === 'ready' && !cfg.net) countdown(); return; }
  if (st.steps) st.ivl = st.ivl * .6 + Math.min(700, n - st.lastStepAt) * .4;
  st.steps++; st.lastStepAt = n;
  const alt = st.lastFoot !== foot; if (alt && st.lastFoot) st.alts++; st.lastFoot = foot;
  const cs = 1 + (M.pow - 1) * .7;
  if (alt) { st.combo++; st.spd = Math.min((10 + Math.min(5, st.combo * .22)) * cs, st.spd + (1.7 + Math.min(1.6, st.combo * .1)) * kk); }
  else { st.combo = 0; st.spd = Math.min(8.5 * cs, st.spd + 1.25 * kk); coach(TALK.same, 2.4, 'same', 4); }
  sfxStep(foot, st.combo);
}
function crCamStep(foot) {
  if (!st) return;
  if (st.phase === 'ready') { const n = performance.now(); st.camPre = (n - (st.camPreT || 0) < 2200 ? st.camPre || 0 : 0) + 1; st.camPreT = n; if (st.camPre < 2) { footUI(foot); sfxStep(foot, 0); return; } }
  stepFoot(foot, 'cam');
}
function coach(text, sec = 2.4, key = '', gap = 0) {
  if (key) { const t0 = st.said[key]; if (t0 !== undefined && (gap <= 0 || st.t - t0 < gap)) return; st.said[key] = st.t; }
  const b = $('#crCoach'); b.querySelector('span').textContent = text; b.classList.add('on'); st.coachT = sec;
}
let banT = 0;
function banner(text, ms, cls = '') { const b = $('#crBanner'); b.textContent = text; b.className = cls; void b.offsetWidth; b.classList.add('pop'); clearTimeout(banT); banT = setTimeout(() => b.classList.add('hide'), ms); }
let areaT = 0;
function areaUI(n) { const a = $('#crArea'); a.textContent = '📍 ' + n; a.classList.remove('hide'); a.style.animation = 'none'; void a.offsetWidth; a.style.animation = ''; clearTimeout(areaT); areaT = setTimeout(() => a.classList.add('hide'), 2200); }
function footUI(foot) {
  const a = $(foot === 'L' ? '#crL' : '#crR'), b = $(foot === 'L' ? '#crR' : '#crL');
  a.classList.add('hit'); setTimeout(() => a.classList.remove('hit'), 110);
  a.classList.remove('next', 'both'); b.classList.remove('both'); b.classList.add('next');
}
function countdown() {
  st.phase = 'countdown'; st.cd = 3; st.cdAcc = 0; banner('3', 750); tone(440, .13);
  $('#crReady').classList.add('hide'); moveCam(true); st.camT = 0;
}

// 1/60 秒ごと（race.js の tick と 同じ 計算）
function tick() {
  const k = st.kid, dt = 1 / 60;
  if (st.coachT > 0) { st.coachT -= dt; if (st.coachT <= 0) $('#crCoach').classList.remove('on'); }
  if (st.phase === 'ready') return;
  if (st.phase === 'countdown') {
    st.cdAcc += dt;
    if (st.cdAcc >= .85) {
      st.cdAcc = 0; st.cd--;
      if (st.cd > 0) { banner(String(st.cd), 750); tone(440, .13); }
      else { st.phase = 'running'; st.t = 0; banner('GO!!', 800); tone(880, .25, 'triangle', .11); if (!cfg.net) coach(TALK.go, 2.2, 'go'); }
    }
    return;
  }
  if (st.phase === 'finish') { st.endT -= dt; if (st.endT <= 0) showResult(); }
  if (cfg.net) netOpp(dt);
  else if (k.d < GOAL && (st.phase === 'running' || st.phase === 'finish' || st.phase === 'result')) {
    k.prev = k.d; const t = st.phase === 'running' ? st.t : (k.tt = (k.tt || st.t) + dt);
    const v = ((cfg.kidKmh / 3.6) * Math.min(1, .45 + t * .7) + Math.sin(t * 1.7) * .12) * (k.boostT > 0 ? BOOST.mul : 1);
    k.d += v * dt; if (k.boostT > 0) k.boostT -= dt;
    ITEMS.forEach((it, i) => { if (!st.kidGot[i] && k.d >= built.items[i].d) { st.kidGot[i] = true; k.boostT = BOOST.sec; if (st.phase === 'running') coach(`${it.icon} ${it.name}、いただき！`, 2, 'kidItem' + i); } });
    if (k.d >= GOAL) { k.d = GOAL; if (k.fin === null) { k.fin = t; if (st.phase === 'running') coach(TALK.kidfin, 2.6, 'kidfin'); } }
    runners[1].d = k.d; runners[1].v = v;
  }
  if (st.phase !== 'running') return;
  st.t += dt;
  const gap = performance.now() - st.lastStepAt, I = Math.max(st.ivl, gap);
  st.spd *= 1 - (st.M.loss + st.M.slow * Math.min(1.6, Math.max(0, (I - st.M.slowAt) / 260)));
  if (gap > st.M.keep) st.combo = 0;
  if (st.spd < .05) { st.spd = 0; st.combo = 0; }
  if (st.boostT > 0) st.boostT -= dt;
  ITEMS.forEach((it, i) => { if (!st.myGot[i] && st.dist >= built.items[i].d) { st.myGot[i] = true; st.boostT = BOOST.sec; built.items[i].pop = .01; banner(`${it.icon} ${it.name}！ ${BOOST.sec}秒 ${BOOST.mul}倍速！`, 1500, 'small'); [660, 880, 1175, 1568].forEach((f, j) => tone(f, .16, 'triangle', .1, 0, j * .06)); } });
  const ar = areaAt(st.dist); if (ar !== st.area) { if (st.area) areaUI(ar.n); st.area = ar; }
  const v = st.spd * comboMul() * boostMul();
  st.dist += v * dt; runners[0].d = st.dist; runners[0].v = v;
  st.kmh += (v * 3.6 - st.kmh) * .12; if (v * 3.6 > st.maxKmh) st.maxKmh = v * 3.6;
  st.idle = st.spd === 0 ? st.idle + dt : 0;
  if (st.idle > 2) coach(document.body.classList.contains('touch') ? '「左足」「右足」を こうごに タップしてみて！' : 'A と D（← と →）を こうごに おしてみて！', 2.6, 'idle', 5);
  if (!cfg.net) {
    if (st.combo >= 10) coach(TALK.combo, 2.2, 'combo');
    const rel = st.dist - k.d;
    if (st.t > 1 && st.lead <= 0 && rel > .5) coach(k.fin === null ? TALK.pass : TALK.passFin, 2, 'pass', 6);
    if (rel < -8 && k.fin === null) coach(TALK.behind, 2.4, 'behind', 8);
    st.lead = rel;
  }
  if (GOAL - st.dist < 40) coach(TALK.last, 1.8, 'last');
  if (cfg.net) cfg.net.state({ t: st.t, d: st.dist * NETG / GOAL, v: v * NETG / GOAL });
  if (st.dist >= GOAL) {
    st.dist = GOAL; st.phase = 'finish'; st.endT = 2.4; runners[0].fin = st.t; sfxFinish(); $('#crCoach').classList.remove('on');
    if (cfg.net) { cfg.net.state({ t: st.t, d: NETG, v: 0, f: st.t }); banner('ゴール！ ' + fmtT(st.t), 1400, 'small'); return; }
    st.won = k.fin === null; banner(st.won ? 'ゴール！ 1着！' : 'ゴール！', 1300);
    if (st.won) coach(TALK.lose, 2.4, 'lose');
  }
}
// オンライン：相手の 走りを 自分の 時間に あわせて なめらかに
function netOpp(dt) {
  if (st.phase === 'running') st.T = st.t; else st.T += dt;
  for (const r of runners) {
    if (!r.src) continue;
    const tg = oppAt(r.src, st.T, NETG) * GOAL / NETG, prev = r.d;
    r.d = r.src.out && r.src.f == null ? r.d : Math.max(r.d - .05, r.d + (tg - r.d) * .25);
    r.v = Math.max(0, (r.d - prev) * 60);
    if (r.src.f != null && r.fin === null) r.fin = r.src.f;
  }
}

// ---------------------------------------------------------------- 毎フレーム（game.js から）
const TMP = { v: null };
function stepFrame(dt, T) {
  if (!st || st.phase === 'off') return;
  st.acc += Math.min(.05, dt);
  try { while (st.acc >= 1 / 60) { tick(); st.acc -= 1 / 60; } } catch (e) { st.acc = 0; console.error(e); }
  // 3D の キャラを うごかす（ゴールの あとは 少し 走りぬけて 止まる）
  for (const r of runners) {
    if (r.d < GOAL) { r.vd = r.d; r.co = r.v; }
    else { if (r.vd < GOAL) { r.vd = GOAL; r.co = Math.max(r.co, 6); } r.co *= Math.exp(-dt * 1.1); if (r.co < .6) r.co = 0; r.vd = Math.min(LEN - 3, r.vd + r.co * dt); }
    const q = place(r.vd, r.lane), sp = r.d < GOAL ? r.v : r.co;
    r.c.root.position.set(q.x, .1, q.z);
    let da = q.ry - r.c.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); r.c.root.rotation.y += da * Math.min(1, dt * 10);
    ctx.animChar(r.c, dt, st.phase === 'ready' || st.phase === 'countdown' ? 0 : sp, false, T + r.lane);
    if (sp > 9 && ctx.puff && Math.random() < dt * (st.boostT > 0 && r.me ? 22 : 8)) ctx.puff(q.x - q.p.tx * .4, q.z - q.p.tz * .4);
  }
  // アイテム
  for (const it of built.items) {
    const q = place(it.d, runners[0].lane), y = 1.25 + Math.sin(T * 3 + it.d) * .12;
    it.s.position.set(q.x, y, q.z); it.ring.position.set(q.x, .23, q.z); it.ring.rotation.z = T * 1.5;
    if (it.pop > 0) { it.pop += dt; const k = it.pop / .35; it.s.scale.setScalar(1.25 * (1 + k * 1.2)); it.s.material.opacity = Math.max(0, 1 - k); it.ring.material.opacity = Math.max(0, .75 * (1 - k)); if (k >= 1) { it.s.visible = it.ring.visible = false; it.pop = -1; } }
  }
  hud();
}
// カメラ：スタート前は 正面から、走りだしたら うしろから 追いかける
function camStep(dt, camera) {
  if (!st || !runners.length) return null;
  const me = runners[0], p = place(me.vd, me.lane), T = ctx.THREE;
  if (!TMP.v) { TMP.v = new T.Vector3(); TMP.l = new T.Vector3(); TMP.q = new T.Quaternion(); TMP.m = new T.Matrix4(); TMP.c = new T.Vector3(); }
  const a = at(me.vd + 5), b = at(Math.max(0, me.vd - 3)), dx = a.x - b.x, dz = a.z - b.z, tyaw = Math.atan2(dx, dz);
  if (st.camYaw === null) st.camYaw = tyaw;
  let da = tyaw - st.camYaw; da = Math.atan2(Math.sin(da), Math.cos(da)); st.camYaw += da * (1 - Math.exp(-dt * 2.6));
  const v = me.d < GOAL ? me.v : me.co, fx = Math.sin(st.camYaw), fz = Math.cos(st.camYaw);
  const back = 6.2 + Math.min(2.6, v * .11), h = 2.7 + Math.min(1, v * .05);
  const run = TMP.v.set(p.x - fx * back, h, p.z - fz * back), look = TMP.l.set(p.x + fx * 3.2, 1.25, p.z + fz * 3.2);
  let w = 1; // 0：正面から 見る ／ 1：うしろから
  if (st.phase === 'ready') w = 0; else if (st.phase === 'countdown') { st.camT += dt; w = Math.min(1, st.camT / 2.2); w = w * w * (3 - 2 * w); }
  else if (st.phase === 'finish' || st.phase === 'result') { if (!st.fcam) { st.fcam = true; st.camT = 0; } st.camT += dt; w = 1 - Math.min(1, st.camT / 1.6); w = w * w * (3 - 2 * w); }
  if (w < 1) {
    const c = place(st.phase === 'ready' || st.phase === 'countdown' ? 0 : me.vd, 0);
    const ang = st.camYaw + (st.phase === 'ready' ? Math.sin(performance.now() / 2600) * .35 : .35), dist = st.phase === 'ready' ? 7.4 : 6.6; // 走る 向きの 前から
    const fp = TMP.c.set(c.x + Math.sin(ang) * dist, 2.1, c.z + Math.cos(ang) * dist);
    run.lerp(fp, 1 - w); look.lerp(TMP.c.set(c.x, 1.1, c.z), 1 - w);
  }
  st.side = lerp(st.side || 0, st.phase === 'ready' && camera.aspect > 1.15 ? 1 : 0, 1 - Math.exp(-dt * 3));
  st.up = lerp(st.up || 0, st.phase === 'ready' && camera.aspect < .9 ? 1 : 0, 1 - Math.exp(-dt * 3)); // 縦長の 画面：準備中は 下の カードを よけて 人を 上よりに
  if (st.up > .01) { run.x += (run.x - look.x) * .35 * st.up; run.z += (run.z - look.z) * .35 * st.up; run.y += .5 * st.up; look.y -= 1.5 * st.up; }
  if (st.side > .01) { const dx2 = look.x - run.x, dz2 = look.z - run.z, l = Math.hypot(dx2, dz2) || 1; look.x += dz2 / l * 2.4 * st.side; look.z -= dx2 / l * 2.4 * st.side; } // 準備中は 左の カードを よけて 人を 右よりに
  camera.position.copy(run); camera.lookAt(look);
  const fov = 48 + (st.phase === 'running' ? Math.min(9, v * .38) : 0); if (Math.abs(camera.fov - fov) > .05) { camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix(); }
  // 名札
  const W = innerWidth, H = innerHeight;
  for (const r of runners) {
    if (!r.tag) continue;
    const q = r.c.root.position; TMP.c.set(q.x, 2.35, q.z).project(camera);
    const off = st.phase === 'ready' || TMP.c.z > 1 || Math.abs(TMP.c.x) > .94 || Math.abs(TMP.c.y) > .94 || camera.position.distanceTo(q) > 70;
    if (off) { if (!r.tag.hidden) r.tag.hidden = true; continue; }
    if (r.tag.hidden) r.tag.hidden = false;
    r.tag.style.transform = `translate(${(TMP.c.x * .5 + .5) * W}px,${(-TMP.c.y * .5 + .5) * H}px) translate(-50%,-130%)`;
  }
  return { x: p.x, y: 1.1, z: p.z };
}

// ---------------------------------------------------------------- HUD・地図
const MAPB = { x0: -246, x1: 96, z0: -174, z1: 76 }, MW = 320, MH = 234;
let mapBg = null, hudAcc = 0;
function drawMapBg() {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH; const g = c.getContext('2d');
  const s = Math.min(MW / (MAPB.x1 - MAPB.x0), MH / (MAPB.z1 - MAPB.z0)), ox = (MW - (MAPB.x1 - MAPB.x0) * s) / 2, oz = (MH - (MAPB.z1 - MAPB.z0) * s) / 2;
  const M = (x, z) => [ox + (x - MAPB.x0) * s, oz + (z - MAPB.z0) * s];
  g.fillStyle = '#e6efd5'; g.fillRect(0, 0, MW, MH);
  g.fillStyle = '#a9b3c2';
  for (const b of (ctx.campus && ctx.campus.buildings) || []) { g.beginPath(); b.p.forEach(([x, z], i) => { const [u, v] = M(x, z); if (i) g.lineTo(u, v); else g.moveTo(u, v); }); g.closePath(); g.fill(); }
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(247,147,30,.45)'; g.lineWidth = 6; g.beginPath();
  for (let i = 0; i <= N && i * STEP <= GOAL; i += 4) { const [u, v] = M(X[i], Z[i]); if (i) g.lineTo(u, v); else g.moveTo(u, v); } g.stroke();
  mapBg = { c, M };
}
function drawMap() {
  const cv = $('#crMap'), g = cv.getContext('2d'); if (!mapBg) drawMapBg();
  const { M } = mapBg; g.drawImage(mapBg.c, 0, 0);
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#f7931e'; g.lineWidth = 6; g.beginPath();
  const me = runners[0], to = Math.min(GOAL, me.vd);
  for (let i = 0; i * STEP <= to; i += 4) { const [u, v] = M(X[i], Z[i]); if (i) g.lineTo(u, v); else g.moveTo(u, v); } g.stroke();
  const [gx, gz] = M(at(GOAL).x, at(GOAL).z); g.font = '16px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏁', gx, gz - 6);
  for (let i = runners.length - 1; i >= 0; i--) { const r = runners[i], p = at(r.vd), [u, v] = M(p.x, p.z); g.fillStyle = '#fff'; g.beginPath(); g.arc(u, v, i ? 6 : 8, 0, Math.PI * 2); g.fill(); g.fillStyle = r.col; g.beginPath(); g.arc(u, v, i ? 4 : 5.5, 0, Math.PI * 2); g.fill(); }
}
function hud() {
  if (!st) return;
  $('#crTime').textContent = st.t.toFixed(2);
  $('#crLeft').textContent = Math.max(0, Math.ceil(GOAL - st.dist));
  $('#crKmh').textContent = (st.phase === 'running' ? st.kmh : 0).toFixed(0);
  for (const r of runners) if (r.dot) r.dot.style.left = (Math.min(GOAL, r.d) / GOAL * 100) + '%';
  ITEMS.forEach((it, i) => { const e = built.items[i].mk; if (e) e.classList.toggle('got', !!st.myGot[i]); });
  const cb = $('#crCombo'), on = st.combo >= 4 && st.phase === 'running';
  cb.classList.toggle('hide', !on); if (on) cb.textContent = `🔥 ${st.combo}連続 ×${comboMul().toFixed(2)}`;
  const bo = $('#crBoost'), bon = st.boostT > 0 && st.phase === 'running'; bo.classList.toggle('hide', !bon); if (bon) bo.textContent = `⚡ ${BOOST.mul}倍速！ のこり ${Math.ceil(st.boostT)}秒`;
  hudAcc++; if (hudAcc % 3 === 0) drawMap();
  if (st.phase === 'result' && cfg.net) netResult();
}
function setupHud() {
  const bar = $('#crBar'); bar.textContent = '';
  ITEMS.forEach((it, i) => { const e = document.createElement('em'); e.textContent = it.icon; e.style.left = (built.items[i].d / GOAL * 100) + '%'; bar.append(e); built.items[i].mk = e; });
  for (let i = runners.length - 1; i >= 0; i--) { const r = runners[i], e = document.createElement('i'); if (r.me) e.className = 'me'; e.style.setProperty('--c', r.col); bar.append(e); r.dot = e; }
  const me = runners[0], ri = runners[1], mp = portrait((cfg.me && cfg.me.d) || 'hero');
  if (cfg.net) { $('#crMid').innerHTML = `${runners.length}人で<br><b>対戦</b>`; $('#crCoachN').textContent = 'ナビ'; $('#crCoach').style.setProperty('--c', '#1b2847'); }
  else {
    $('#crMid').innerHTML = `${esc(ri.name)}<br><b>${cfg.kidKmh}</b>km/h`; $('#crCoachN').textContent = ri.name; $('#crCoach').style.setProperty('--c', ri.col);
    const rp = portrait(cfg.look && cfg.look.d);
    $('#crVs').innerHTML = (mp && rp ? `<img src="${mp}" alt="" style="--c:${me.col}">VS<img src="${rp}" alt="" style="--c:${ri.col}">` : '') + `<span>${esc(ri.name)}<br>時速${cfg.kidKmh}km・${GOAL}m</span>`;
  }
  $('#crTitle').textContent = cfg.title || CR_INFO.name; $('#crRdTitle').textContent = cfg.title || CR_INFO.name;
  $('#crSub').textContent = cfg.net ? `${cfg.sub || 'オンライン対戦'}・正門 → 工学部本館` : `${cfg.sub ? cfg.sub + '・' : ''}正門 → 工学部本館`;
  $('#crun').classList.toggle('net', !!cfg.net);
  $('#crHome').textContent = cfg.homeTxt || 'メニューに もどる';
}

// ---------------------------------------------------------------- 結果
function netResult() {
  const b = cfg.net.board(), sig = JSON.stringify(b); if (sig === st.endSig) return; st.endSig = sig;
  $('#crEndT').textContent = !b.done ? 'ゴール！ みんなを まっています…' : b.place === 1 ? '1着！ おめでとう！' : b.place ? b.place + '着！' : 'レース終了';
  $('#crCard').classList.toggle('lose', b.done && b.place !== 1);
  const box = $('#crRank'); box.textContent = '';
  for (const r of b.rows) {
    const li = document.createElement('li'); if (r.me) li.className = 'me';
    const pl = document.createElement('b'); pl.textContent = r.place ? r.place + '着' : r.out ? '—' : '…';
    const nm = document.createElement('span'); nm.textContent = r.me ? r.n + '（あなた）' : r.n; nm.style.setProperty('--c', r.me ? '#f7931e' : r.col || '#2a6fd6');
    const tm = document.createElement('i'); tm.textContent = r.t != null ? fmtT(r.t) : r.out ? 'リタイア' : '走っています…';
    li.append(pl, nm, tm); box.append(li);
  }
  if (b.done && b.place) st.won = b.place === 1;
}
function showResult() {
  st.phase = 'result'; st.endSig = '';
  const altPct = st.steps > 1 ? Math.round(st.alts / (st.steps - 1) * 100) : 0;
  if (cfg.net) {
    $('#crBadge').textContent = 'オンライン対戦 ' + CR_INFO.name;
    $('#crSay').textContent = `タイム ${fmtT(st.t)}・${st.steps}歩・最高時速 ${st.maxKmh.toFixed(1)}km・こうごに ${altPct}%`;
    $('#crAgain').textContent = 'へやに もどる';
    netResult();
  } else {
    const k = st.kid, won = st.won, kidT = k.fin !== null ? k.fin : st.t + (GOAL - k.d) / (cfg.kidKmh / 3.6);
    $('#crBadge').textContent = won ? (cfg.badgeWin || CR_INFO.name + ' 1着！') : (cfg.sub || CR_INFO.name);
    $('#crEndT').textContent = won ? `1着！ ${cfg.name}に勝った！` : `${cfg.name}の勝ち…`;
    $('#crCard').classList.toggle('lose', !won);
    $('#crResT').textContent = fmtT(st.t); $('#crResKL').textContent = cfg.name; $('#crResK').textContent = fmtT(kidT);
    for (const id of ['#crResT', '#crResK']) $(id).classList.toggle('lg', $(id).textContent.length > 6); // 1分を こえたら 字を 小さく（1行に おさめる）
    $('#crResMax').textContent = st.maxKmh.toFixed(1) + 'km/h'; $('#crResSteps').textContent = st.steps + '歩'; $('#crResAlt').textContent = altPct + '%';
    $('#crSay').textContent = won ? (altPct >= 90 ? SAY.winGood : SAY.win) : SAY.lose;
    $('#crAgain').textContent = 'もう一回';
    if (cfg.onResult) cfg.onResult({ won, time: st.t, steps: st.steps, maxKmh: st.maxKmh, altPct });
  }
  $('#crEnd').classList.remove('hide'); $('#crAgain').focus();
}

// ---------------------------------------------------------------- 流れ
function moveCam(mini) {
  const el = $('#crCam'), a = el.getBoundingClientRect();
  if (mini === el.classList.contains('mini')) return;
  (mini ? $('#crun') : $('#crCamSlot')).appendChild(el); el.classList.toggle('mini', mini);
  const b = el.getBoundingClientRect(); if (!a.width || !b.width) return;
  el.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function begin() {
  st = fresh();
  setupRunners(); setupHud();
  for (const it of built.items) { it.s.visible = it.ring.visible = true; it.s.material.opacity = 1; it.ring.material.opacity = .75; it.s.scale.setScalar(1.25); it.pop = 0; }
  $('#crEnd').classList.add('hide'); $('#crBanner').classList.add('hide'); $('#crArea').classList.add('hide'); $('#crCoach').classList.remove('on');
  for (const id of ['#crL', '#crR']) { $(id).classList.remove('next', 'hit'); $(id).classList.add('both'); }
  for (const r of runners) { const q = place(0, r.lane); r.c.root.position.set(q.x, .1, q.z); r.c.root.rotation.y = q.ry; }
  st.area = AREAS[0];
  if (cfg.net) { $('#crReady').classList.add('hide'); moveCam(true); countdown(); }
  else { $('#crReady').classList.remove('hide'); moveCam(false); setTimeout(() => { if (st && st.phase === 'ready') $('#crStart').focus(); }, 60); }
}
function again() { if (!st) return; if (cfg.net) return close('room'); begin(); }
function close(how) {
  if (!st) return;
  const done = st.phase === 'result' || st.phase === 'finish';
  if (cfg.net && !done) cfg.net.state({ t: st.t, d: st.dist * NETG / GOAL, v: 0, out: true });
  const res = { played: done, won: done ? !!st.won : false, time: st.t, how: typeof how === 'string' ? how : 'quit' };
  st.phase = 'off'; st = null; camDetach();
  const hide = () => { $('#crun').classList.add('hide'); freeRunners(); if (built && built.grp.parent) built.grp.parent.remove(built.grp); };
  const cb = onExit; onExit = null; if (cb) cb(res, hide); else hide();
}
function wire() {
  if (wired) return; wired = true;
  const press = (id, foot) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); stepFoot(foot); });
  press('#crL', 'L'); press('#crR', 'R');
  $('#crStart').addEventListener('click', () => { if (st && st.phase === 'ready') countdown(); });
  $('#crQuit').addEventListener('click', () => close('quit'));
  $('#crHome').addEventListener('click', () => close('home'));
  $('#crAgain').addEventListener('click', () => again());
  $('#crMute').addEventListener('click', () => { muted = !muted; $('#crMute').classList.toggle('off', muted); $('#crMute').setAttribute('aria-pressed', String(muted)); });
  addEventListener('keydown', e => {
    if (!st || st.phase === 'off' || $('#crun').classList.contains('hide')) return;
    if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') stepFoot('L');
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') stepFoot('R');
    else if (e.code === 'Escape') close('quit');
    else if ((e.code === 'Enter' || e.code === 'Space') && st.phase === 'ready') countdown();
    else if ((e.code === 'Enter' || e.code === 'Space') && st.phase === 'result') { if (document.activeElement && document.activeElement.id === 'crHome') close('home'); else again(); }
  }, true);
}
// 道の はば：その 場所に 人が 立てるか（ctx.clear）を しらべて、せまい 所は レーンを つめる
function measureLanes() {
  if (!ctx.clear || measureLanes.done) return; measureLanes.done = true;
  const raw = new Float32Array(N + 1);
  for (let i = 0; i <= N; i += 4) {
    let w = LANE + .4; const nx = -TZ[i], nz = TX[i];
    while (w > .5 && !(ctx.clear(X[i] + nx * w, Z[i] + nz * w, .4) && ctx.clear(X[i] - nx * w, Z[i] - nz * w, .4))) w -= .2;
    for (let k = 0; k < 4 && i + k <= N; k++) raw[i + k] = w;
  }
  for (let i = 0; i <= N; i++) { let m = 9; for (let k = -10; k <= 10; k++) { const j = clamp(i + k, 0, N); m = Math.min(m, raw[j]); } WK[i] = clamp((m - .3) / LANE, .3, 1); }
}
// ctx: { THREE, scene, camera, makeChar, animChar, puff, clear, campus, GRAD }
// cfg: { kidKmh, name, look:{d}, me:{d,wear}, talk, say, sub, title, badgeWin, homeTxt, net, mods, onResult }
export function openCRun(c, conf, exit) {
  ctx = c; cfg = { kidKmh: 34, name: 'ライバル', ...conf }; onExit = exit;
  TALK = { ...TALK0, ...(cfg.talk || {}) }; SAY = { ...SAY0, ...(cfg.say || {}) };
  ensureDom(); wire(); measureLanes();
  if (!built) built = buildProps();
  ctx.scene.add(built.grp);
  camAttach($('#crCam'), { step: crCamStep });
  $('#crun').classList.remove('hide');
  begin();
  return { step: stepFrame, cam: camStep, bodies: () => runners.map(r => r.c.root.position) };
}
export const crDebug = () => ({ st, runners: runners.map(r => ({ name: r.name, d: +r.d.toFixed(1), vd: +r.vd.toFixed(1), lane: r.lane, fin: r.fin })), GOAL, LEN, minW: Math.min(...WK), areas: AREAS });
export const crStepFoot = stepFoot;

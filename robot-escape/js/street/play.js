// 출근길 인도: 발 사이로 지나가기, 부딪히기, 아빠 구두 쫓기, 발자국 따라가기. 본편(js/main.js)과 시험판(main.js)이 같이 쓴다
import * as T from '../../vendor/lib.js';
import { G, $, clamp, clearTweens, damp, lerp, pick, rnd, smooth, tween, wait, wrap } from '../core.js';
import { isTouch } from '../render.js';
import { U } from '../shade.js';
import * as UI from '../ui.js';
import * as AU from '../audio.js';
import { Street, END, CURB } from './world.js';
import { Crowd, SAY, SEE } from './crowd.js';
import { Prints } from './prints.js';
const PI = Math.PI, V3 = (...a) => new T.Vector3(...a), { sfx } = AU;

export function makeStreet({ R, rob, test }) {
const W = new Street(); let crowd, prints, dad = null, dens = 24;

// ───── 카메라: 뒤에서 따라가되, 화면 위 끝이 지평선 바로 위에서 멈춘다. 그래서 가까운 사람은 허리까지만 보인다
const cam = { c: new T.PerspectiveCamera(56, 1, .03, 60), yaw: 0, off: 0, shake: 0, p: V3(), h: .62, d: .98, k: 0, up: 0,
  size() { this.c.aspect = innerWidth / innerHeight; this.port = this.c.aspect < .8; this.c.updateProjectionMatrix(); },
  // 장면: 정해 둔 자리에서 바라본다
  shot(o) { const v = a => new T.Vector3(...a); this.s = { p0: v(o.p0), p1: v(o.p1 || o.p0), l0: v(o.l0), l1: v(o.l1 || o.l0), f0: o.f0, f1: o.f1 || o.f0, d: o.d, t: 0 }; },
  update(dt, r, cut) {
    if (this.s) { const s = this.s, c = this.c; s.t += dt; let k = clamp(s.t / s.d); k = k * k * (3 - 2 * k); this.p.lerpVectors(s.p0, s.p1, k); const l = s.l0.clone().lerp(s.l1, k); c.fov = this.fov = lerp(s.f0, s.f1, k) * (this.port ? 1.3 : 1); c.updateProjectionMatrix(); c.position.copy(this.p); c.lookAt(l); c.updateMatrixWorld(); this.fd = this.p.distanceTo(l); SEE.cam.value.copy(c.position); SEE.rob.value.copy(c.position); return; }
    const mv = r.real || 0; if (mv > .12 && !this.drag) { const q = wrap(r.h - this.yaw); this.yaw += clamp(q * (1 - Math.exp(-dt * 1.25 * clamp(mv / .7, 0, 1.3))), -1.5 * dt, 1.5 * dt) * smooth(2.9, 1.9, Math.abs(q)); this.off = damp(this.off, 0, 1.1, dt); }
    const roof = Math.abs(r.x - W.cartP.x) < .5 && Math.abs(r.z - W.cartP.z) < .9 ? 1 : 0; this.k = damp(this.k, roof, 5, dt); const y = this.yaw + this.off, D = lerp(this.port ? 1.22 : 1.0, .62, this.k), H = lerp(this.port ? .80 : .64, .20, this.k), P = V3(r.x - Math.sin(y) * D, r.y + H, r.z - Math.cos(y) * D); P.x = clamp(P.x, -2.45, 2.3); P.z = Math.max(P.z, -1.3);   /* 벽 속으로 들어가지 않게 */
    if (this.box) { const b = W.lb.position; P.set(b.x - .62, 1.02, b.z - .72); } if (cut) this.p.copy(P); else this.p.lerp(P, 1 - Math.exp(-dt * (this.box ? 4 : 12)));
    const f = (this.port ? 66 : 56) + clamp(r.sp - .9, 0, 1.2) * 7; this.fov = cut ? f : damp(this.fov || f, f, 6, dt); const half = this.fov * PI / 360, c = this.c; c.fov = this.fov; c.updateProjectionMatrix(); c.position.copy(this.p); const pit = lerp(half - .034, .10, this.k);
    if (this.box) { c.lookAt(V3(W.lb.position.x, .08, W.lb.position.z)); } else c.rotation.set(-pit, y + PI, 0, 'YXZ');
    this.shake = damp(this.shake, 0, 6, dt); if (this.shake > .0005) { c.position.x += rnd(-1, 1) * this.shake; c.position.y += rnd(-1, 1) * this.shake; } c.updateMatrixWorld(); this.fd = Math.hypot(P.x - r.x, P.y, P.z - r.z); SEE.cam.value.copy(c.position); SEE.rob.value.set(r.x, .06, r.z);
  } };

// ───── 이야기와 규칙
const S = { st: 'title', run: 0 };
const A = { hits: 0, at: -99, bumps: 0, box: 0, step: 0, got: 0, t0: 0, used: { clear: [], stop: [] }, cool: { clear: 0, stop: 0 } };
const line = UI.line, ok = id => id === S.run;
function reset() {
  S.run++; clearTweens(); A.mk = -1; A.md = null; A.kicked = A.dodge = A.miss = 0; A.kick0 = 0; UI.clearLines(); UI.goal(''); UI.mark(null); UI.rec(''); UI.big(''); Object.assign(A, { hits: 0, at: -99, bumps: 0, box: 0, step: 0, got: 0, cp: 0, t: 0, ph: 'chase', gap: -1, last: '', minF: 999, fn: 0, ft: 0, used: { clear: [], stop: [] }, cool: { clear: 0, stop: 0 }, f: {} });
  G.mem.clear(); G.batMax = 10800; G.battery = 10774; G.running = false; G.control = false; W.trail.clear(); A.mn = 0; for (const i of W.items) { i.got = 0; i.g.visible = true; i.g.scale.setScalar(1); i.g.position.set(i.x, 0, i.z); } W.lb.visible = false; W.lb.rotation.set(0, 0, 0); cam.box = 0; cam.s = null; W.limit = null; W.signal(1); W.badge.visible = false; W.scene.fog.near = 4.5; W.scene.fog.far = 19; prints.clear(); segs.length = 0; W.stop = false;
  rob.place(0, .45, 0); rob.mood = 'neutral'; rob.root.visible = true; rob.lampK = 0; rob.act = rob.up1 = rob.spin2 = 0; rob.boostT = 0; rob.poop = 0; G.path.length = 0; crowd.p.length = 0; crowd.want = dens; crowd.inv = 0; crowd.off = false; for (let i = 0; i < dens; i++) crowd.spawn(3.2, true);
  dad = crowd.make('office', 1, .12, 3.6); Object.assign(dad, { dad: 1, keep: 1, bag: 0, shoe: 'loafer', shC: 0xffffff, s: 1, leg: { c: 0x2b2d33, k: 0, r: [.088, .073, .078] }, coat: { t: 'puff', c: 0x7d7264, hem: .40 } });
  // 붕어빵 사장과 손님은 제자리에 있다
  for (const [k, x, z, h] of [['office', 2.36, 22.7, -PI / 2], ['coat', .96, 22.3, PI / 2]]) { const p = crowd.make(k, 1, x, z); p.fix = 1; p.fh = p.h = h; p.v = p.v0 = 0; p.bag = 0; p.f.forEach((f, i) => { f.yaw = h; f.x = f.tx = x + Math.cos(h) * (i ? -1 : 1) * .085; f.z = f.tz = z - Math.sin(h) * (i ? -1 : 1) * .085; }); p.ph = .45; }
}
const fadeTo = (v, d) => { const id = S.run, a = R.u.fade.value; return tween(d, k => { if (id === S.run) R.u.fade.value = lerp(a, v, k); }); };
// 들어오기 전 상태를 적어 두고, 나갈 때 그대로 돌려놓는다
let old = null; function enter() {
  if (old) return; old = { p: rob.root.parent, hit: rob.onHit, boost: rob.onBoost, lamp: rob.lamp.visible, lampK: rob.lampK, vig: R.u.vig.value, warm: R.u.warm.value, fill: U.fillX.value.clone(), ext: U.ext.value, trail: U.trail.value, cast: [], mem: G.mem, scene: G.scene }; G.mem = new Set(); G.scene = 'street'; U.ext.value = 1; U.fillX.value.setRGB(.42, .36, .34); U.base.value = 1; U.key.value = 1; U.low.value.setRGB(0, 0, 0); U.occ.value.w = 0; R.u.bars.value = R.u.lids.value = R.u.mem.value = R.u.glitch.value = 0; R.u.fadeC.value.setRGB(0, 0, 0);
  W.scene.add(rob.root); rob.root.scale.set(1, 1, 1); rob.root.quaternion.identity(); rob.lookLock = false; rob.look.x = rob.look.y = 0; rob.flip = 0; rob.lure = null; rob.carry = 0; rob.slow = 1; rob.lamp.visible = false; rob.lampK = 0; rob.root.traverse(o => { if (o.isMesh && o !== rob.shadow) { old.cast.push([o, o.castShadow]); o.castShadow = true; } }); rob.onHit = robHit; rob.onBoost = () => { sfx('boost', .7); $('#bBoost').classList.remove('hint'); }; document.body.classList.add('street'); cam.size();
}
function leave() {
  if (!old) return; S.run++; S.st = 'off'; ambience(0); AU.stop('motor', .2); AU.stop('suction', .2); $('#bBoost').classList.remove('hint'); W.limit = null; cam.s = null; W.ring.visible = false; W.badge.visible = false; rob.auto = null; rob.up1 = rob.spin2 = 0; rob.act = 0; rob.boostT = 0; rob.kx = rob.kz = 0; rob.onHit = old.hit; rob.onBoost = old.boost; rob.lamp.visible = old.lamp; rob.lampK = old.lampK; rob.shadow.visible = true; for (const [o, v] of old.cast) o.castShadow = v; R.u.vig.value = old.vig; R.u.warm.value = old.warm; U.fillX.value.copy(old.fill); U.ext.value = old.ext; U.trail.value = old.trail; U.envK.value = 1; G.mem = old.mem; G.scene = old.scene; G.control = false; old.p && old.p.add(rob.root); document.body.classList.remove('street'); old = null; if (test) document.body.classList.add('street');
}
// 시험판 첫 화면 뒤로 보이는 거리
function idle() { enter(); S.st = 'title'; reset(); rob.place(.25, 3.4, .35); cam.yaw = -.12; cam.off = 0; cam.update(0, rob, true); R.u.fade.value = 1; fadeTo(0, .8); }
const feet = (n, v) => { for (let i = 0; i < n; i++) sfx('snow_step', v * rnd(.5, 1), rnd(.85, 1.3), i * .13 + rnd(.1)); };
async function begin(o = {}) {
  enter(); R.u.fade.value = 1; reset(); if (o.bat) G.battery = o.bat; const id = S.run; S.st = 'open'; S.end = o.onEnd; if (o.n) dens = crowd.want = o.n; UI.mode('play'); UI.cls('hud', 0); cam.yaw = 0; cam.off = 0; cam.update(0, rob, true); G.running = false; rob.mood = 'sleep'; ambience(1); sfx('door_creak', .5, .8); feet(12, .5); await wait(1.3); if (!ok(id)) return;
  rob.mood = 'neutral'; sfx('jingle_start', .35); AU.music('snow', .5, 1.4); fadeTo(0, 1.5); S.st = 'play'; await wait(.7); if (!ok(id)) return; line('in', '저기 있다. 뒤꿈치가 닳은 구두.', { d: 2.4 }); UI.cls('hud', 1); G.control = true; if (isTouch && test) { $('#pad').classList.add('hint', 'on'); $('#pad').style.left = '92px'; $('#pad').style.top = innerHeight - 130 + 'px'; } await wait(1.6); if (!ok(id)) return; goals(); await wait(1.7); if (!ok(id)) return; line('in', '얼굴은 안 보인다. 신발만 보면 다음 걸음을 알 수 있다.', { d: 3.4 });
}
function onHit(p, how, cs) {
  if (S.st !== 'play') return; A.bumps++; if (p.dir > 0) A.f.back = (A.f.back || 0) + 1; A.hits = G.t - A.at > 6 ? 1 : A.hits + 1; A.at = G.t; const y = SAY[p.kind] || SAY.office; cam.shake = how === 'kick' ? .022 : .012; sfx(how === 'kick' ? 'bump_hard' : 'bump_soft', .9, rnd(.94, 1.06)); navigator.vibrate && isTouch && navigator.vibrate(how === 'kick' ? 45 : 20); rob.mood = how === 'kick' ? 'dizzy' : 'scared'; if (how === 'kick') { const id0 = S.run; G.control = false; rob.sp *= .2; tween(.75, k => { rob.spin2 = k * 2 * PI * (p.x < rob.x ? 1 : -1); }, t => 1 - (1 - t) ** 3); wait(.28).then(() => { if (ok(id0) && S.st === 'play') G.control = true; }); }
  let t = pick(y.kick); if (t === A.last) t = pick(y.kick); A.last = t; line('say', t, { who: y.who, d: 2, snd: y.snd[0] }); const id = S.run, n = A.hits; if (n >= 3 && A.ph === 'trace') return void lost(p); wait(.9).then(() => { if (!ok(id) || S.st !== 'play') return; rob.mood = 'neutral'; if (A.bumps % 2 || A.bumps < 3) line('bot', cs ? '바퀴를 확인해 주세요.' : '장애물이 감지되었습니다.', { d: 1.8, stack: 1 }); }); if (A.bumps === 2 && !A.f.tip) { A.f.tip = 1; wait(3.2).then(() => ok(id) && S.st === 'play' && UI.goal('안내 음성으로 길을 낸다', isTouch ? '비키게 · 멈추게 단추' : 'E 비키게 · Q 멈추게')); wait(8).then(() => ok(id) && S.st === 'play' && goals()); }
}
// 일부러 차는 사람
const SEEN = ['뭐야, 이런 것도 걸어 다녀?', '하, 이제 청소기도 출근하냐?', '길 막지 말고 저리 가.'];
function onMean(p, how) {
  if (p.story && how === 'hit') return void kicked(p); if (p.story && how === 'see') { G.control = false; rob.sp = 0; rob.boostT = 0; }
  if (S.st !== 'play') return; const id = S.run, who = SAY.mean.who; if (how === 'see') { line('say', SEEN[(A.mk = (A.mk ?? -1) + 1) % SEEN.length], { who, d: 1.7, snd: 'mumble_dad' }); rob.mood = 'scared'; return; }
  if (how === 'swing') { sfx('swipe', .8, .7); return; }
  if (how === 'miss') { sfx('swipe', .3, .6); A.dodge = (A.dodge || 0) + 1; rob.mood = 'happy'; wait(.3).then(() => ok(id) && S.st === 'play' && line('say', '어? 이게 피하네?', { who, d: 1.7, snd: 'mumble_dad' })); wait(2.1).then(() => { if (!ok(id) || S.st !== 'play') return; rob.mood = 'neutral'; line('in', A.dodge > 1 ? '또 헛발질이다. 저 사람도 센서가 필요하다.' : '6년 동안 의자 다리를 피했다. 발 하나쯤이야.', { d: 2.8 }); }); return; }
  // 제대로 차였다. 붕 떠서 빙글 돌며 밀려난다
  A.bumps++; A.kicked = (A.kicked || 0) + 1; A.hits = G.t - A.at > 6 ? 1 : A.hits + 1; A.at = G.t; cam.shake = .045; sfx('bump_hard', 1, .72); sfx('box_fall', .35, 1.5); navigator.vibrate && isTouch && navigator.vibrate([60, 40, 30]); rob.mood = 'dizzy'; G.control = false; rob.sp = 0; tween(.62, k => { if (ok(id)) rob.up1 = Math.sin(k * PI) * .17; }, t => t).then(() => { if (!ok(id)) return; sfx('bump_soft', .8, .9); cam.shake = .016; }); tween(1.05, k => { if (ok(id)) rob.spin2 = k * 4 * PI; }, t => 1 - (1 - t) ** 2.4);
  if (A.hits >= 3 && A.ph === 'trace') return void lost(p); wait(1.05).then(() => { if (ok(id) && S.st === 'play') G.control = true; }); wait(1.2).then(() => { if (!ok(id) || S.st !== 'play') return; line('bot', '강한 충격이 감지되었습니다.', { d: 1.9 }); }); wait(3.2).then(() => { if (!ok(id) || S.st !== 'play') return; rob.mood = 'neutral'; });
}
// 다 따라잡았을 때 누가 일부러 찬다. 빙글빙글 돌다 멈추니 구두가 없다
async function kicked(p) {
  const id = S.run; S.st = 'kick'; G.control = false; A.bumps++; A.kicked++; A.hits = 0; A.ph = 'trace'; UI.goal(''); UI.mark(null); UI.clearLines(); cam.shake = .06; sfx('bump_hard', 1, .66); sfx('box_fall', .4, 1.4); navigator.vibrate && isTouch && navigator.vibrate([80, 40, 40]); rob.mood = 'dizzy'; rob.sp = 0; AU.duck(.25, .1); const x = dad.x, z = dad.z;
  tween(.7, k => { if (ok(id)) rob.up1 = Math.sin(k * PI) * .24; }, t => t).then(() => { if (ok(id)) { sfx('bump_soft', .9, .8); cam.shake = .02; } }); tween(2.3, k => { if (ok(id)) rob.spin2 = k * 10 * PI; }, t => 1 - (1 - t) ** 2.2); await wait(.7); if (!ok(id)) return; await fadeTo(1, 1.1); if (!ok(id)) return;
  // 어두운 동안 구두는 멀어지고, 자국만 남는다
  crowd.p.splice(crowd.p.indexOf(dad), 1); trace(x, Math.max(z, rob.z + .9)); rob.up1 = rob.spin2 = 0; rob.h = 0; rob.kx = rob.kz = 0; cam.yaw = cam.off = 0; crowd.inv = 5; for (const q of crowd.p) if (!q.fix && !q.story && Math.hypot(q.x - rob.x, q.z - rob.z) < 1.4) q.lane = q.x > rob.x ? crowd.x1 : crowd.x0; await wait(.8); if (!ok(id)) return; AU.duck(1, .8); rob.mood = 'scared'; fadeTo(0, 1.1); line('bot', '강한 충격이 감지되었습니다.', { d: 1.9 }); await wait(2.1); if (!ok(id)) return; line('in', '구두가 없다.', { d: 1.8 }); await wait(1.6); if (!ok(id)) return; S.st = 'play'; G.control = true; A.mn = G.t + 22; rob.mood = 'neutral'; seg(0); await wait(.4); if (!ok(id)) return; line('in', '하지만 자국은 남았다. 오른쪽 뒤꿈치가 닳은 자국.', { d: 3.2 }); goals(); await wait(3.6); if (ok(id) && S.st === 'play') line('in', '모르고 찬 발과 알고 찬 발은 소리가 다르다.', { d: 2.8 });
}
// 발자국 길: 세 토막으로 이어지고, 그 사이는 밟혀서 끊겨 있다
const segs = [], GAPS = [[27.3, [-1.15, .05, 1.1], .25], [36.2, [-1.05, .2, 1.2], -.2]];
function trace(x, z) {
  segs.length = 0; const sh = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; }; let sx = x, sz = z + .3;
  GAPS.forEach(([gz, xs], n) => { const e = gz - 1.9, ex = n ? .1 : -.1; segs.push({ to: [ex, e], L: prints.walk([[sx, sz], [lerp(sx, ex, .5) + (n ? -.35 : .3), (sz + e) / 2], [ex, e]], 1, 0) }); const o = sh(xs); segs[n].C = o.map((cx, i) => { const k = [1, 0, 2][i], tx = i ? clamp(cx * 1.7, -1.7, 1.7) : cx * .7; return { ok: !i, k, x: cx, z: gz, L: prints.walk([[cx, gz - .6], [lerp(cx, tx, .35), gz + .3], [i ? tx : lerp(cx, tx, .5), gz + .95]], k, 0, .42) }; }); for (let i = 0; i < 90; i++) { const a = rnd(-1.6, 1.7), b = gz + rnd(-1.7, 1.5), h = rnd(6.3); W.trail.stamp(a, b, a + Math.sin(h) * .1, b + Math.cos(h) * .1, 0, .55, .05); } sx = lerp(o[0], o[0] * .7, .5); sz = gz + 1.2; });
  segs.push({ to: [2.2, 48.7], L: prints.walk([[sx, sz], [.35, 40.5], [.05, 44.5], [.25, 47.4], [.75, 48.4], [2.0, 48.75], [4.6, 48.3], [9, 47.6]], 1, 0) });
}
// 한 토막을 앞에서부터 차례로 밝힌다
function seg(n) { A.seg = n; segs[n].L.forEach((p, i) => { p.at = G.t + .02 + i * .11; }); }
function gapOpen(n) { const id = S.run; A.gap = n; A.gt = G.t; A.near = 0; segs[n].C.forEach(c => c.L.forEach(p => { p.to = 1; })); line('in', n ? '또 끊겼다. 이번에도 뒤꿈치를 본다.' : '밟혀서 끊겼다. 어느 것이 아빠 자국일까.', { d: 2.8 }); goals(); }
function found(c) { const n = A.gap; A.gap = -1; UI.mark(null); c.L.forEach(p => { p.hi = 1; p.keep = .35; }); segs[n].C.forEach(q => { if (q !== c) q.L.forEach(p => p.to = .25); }); seg(n + 1); sfx('memory_in', .6); W.ring.visible = true; W.ring.position.set(rob.x, .02, rob.z); W.ring.material.color.setRGB(.4, 1.8, 2.2); tween(.9, q => { W.ring.scale.setScalar(.2 + 1.8 * q); W.ring.material.opacity = 1 - q; if (q >= 1) W.ring.visible = false; }); rob.mood = 'happy'; const id = S.run; wait(1.6).then(() => { if (ok(id) && S.st === 'play') rob.mood = 'neutral'; }); line('in', n ? '뒤꿈치가 닳았다. 아빠는 똑바로 걷지 않았다.' : '오른쪽 뒤꿈치가 닳았다. 이쪽이다.', { d: 2.8 }); goals(); }
function follow(dt) {
  const n = A.seg; if (A.gap < 0) { if (segs[n] && segs[n].C && rob.z > segs[n].to[1] - .5) gapOpen(n); return; }
  // 가까이 가면 센서가 자국을 짚는다
  let c = null, b = .38; for (const q of segs[A.gap].C) for (const p of q.L) { const d = Math.hypot(p.x - rob.x, p.z - rob.z); if (d < b && !q.no) { b = d; c = q; } } if (c) { A.near += dt; c.L.forEach(p => { p.hi = Math.max(p.hi, .5); }); if (A.near > .28) { A.near = 0; if (c.ok) return found(c); c.no = 1; A.miss = (A.miss || 0) + 1; c.L.forEach(p => p.to = .3); sfx('jingle_error', .25, 1.2); line('in', c.k === 2 ? '이건 운동화다. 물결무늬가 있다.' : '이건 뒤꿈치가 멀쩡하다. 다른 사람이다.', { d: 2.4 }); } } else A.near = 0;
  const t = segs[A.gap].C[0], far = rob.z > t.z + 2.4; if ((G.t - A.gt > 13 || far) && !A.f['h' + A.gap]) { A.f['h' + A.gap] = 1; UI.mark([t.x, .12, t.z], '발자국'); if (far) line('in', '자국이 없다. 지나쳤다.', { d: 2.4 }); } if (rob.z > t.z + 5) found(t);
}
// 세 번 연달아 부딪히면 누가 집어서 분실물 상자에 넣는다
async function lost() {
  const id = S.run; S.st = 'lost'; A.box++; G.control = false; crowd.off = true; UI.mark(null); await wait(1.1); if (!ok(id)) return; line('say', pick(['누가 이걸 여기 놔뒀어.', '이거 누가 잃어버린 거 아니야?']), { who: '지나가던 사람', d: 2.4, snd: 'mumble_dad' }); await wait(.7); if (!ok(id)) return; rob.mood = 'scared'; sfx('suction', .4, 1.3); tween(1.1, k => { if (ok(id)) { rob.up1 = k * .5; } }); await wait(.8); if (!ok(id)) return; await fadeTo(1, .5); if (!ok(id)) return;
  const z = [7.4, 13.2, 17.7, 25.6, 31.7, 37.4, 42.5].reduce((a, b) => Math.abs(b - rob.z) < Math.abs(a - rob.z) ? b : a), b = W.lb; b.position.set(1.93, 0, z); b.rotation.set(0, 0, 0); b.visible = true; W.boxC = { x0: 1.5, x1: 2.4, z0: z - .42, z1: z + .42, y0: 0, y1: .4, wall: 0, tag: 'box', off: false }; rob.up1 = rob.spin2 = 0; rob.place(1.93 - .06, z, -PI / 2); cam.yaw = -.5; cam.box = 1; cam.update(0, rob, true); rob.mood = 'neutral'; A.hits = 0; A.push = 0; let hitT = 0; S.st = 'box'; const L = W.lbW / 2 - .19;
  W.limit = r => { const dx = r.x - b.position.x, dz = r.z - b.position.z; let nx = 0, nz = 0; if (Math.abs(dx) > L) { nx = -Math.sign(dx); r.x = b.position.x - nx * L; } if (Math.abs(dz) > L) { nz = -Math.sign(dz); r.z = b.position.z - nz * L; } return nx || nz ? { nx, nz: nx ? 0 : nz, tag: 'box' } : null; };
  fadeTo(0, .6); await wait(.5); if (!ok(id)) return; line('in', ['분실물 상자. 우산 하나, 장갑 한 짝, 그리고 나.', '또 왔다. 장갑은 아직 주인을 못 만났다.', '세 번째다. 이제 여기도 지도에 있다.'][Math.min(2, A.box - 1)], { d: 3 }); UI.goal('돌진해서 상자를 넘어뜨린다', isTouch ? '돌진 단추 세 번' : '스페이스바 세 번'); $('#bBoost').classList.add('hint'); G.control = true;
}
async function boxHit() {
  const id = S.run; A.push++; const b = W.lb; sfx('box_fall', .5 + A.push * .15, 1.2 - A.push * .1); cam.shake = .012 * A.push; if (A.push < 3) { const a = A.push * .09; await tween(.12, k => b.rotation.z = a * k); await tween(.3, k => b.rotation.z = a * (1 - k)); return; }
  S.st = 'tip'; G.control = false; $('#bBoost').classList.remove('hint'); W.limit = null; const r0 = b.position.x; UI.goal(''); rob.boostT = 0; rob.place(rob.x, rob.z, -PI / 2); const x0 = rob.x; await tween(.5, k => { if (!ok(id)) return; b.rotation.z = k * PI / 2; b.position.x = r0 - .02 + k * .05; b.position.y = Math.sin(k * PI / 2) * .37; rob.place(lerp(x0, r0 - .62, k), rob.z, -PI / 2); rob.up1 = Math.sin(k * PI) * .06; }, k => k * k); if (!ok(id)) return; sfx('bump_hard', .7, .8); rob.up1 = 0; cam.box = 0; b.visible = true; cam.yaw = 0; rob.mood = 'happy'; line('bot', '청소할 곳을 찾았습니다.', { d: 2 }); crowd.off = false; A.mn = Math.max(A.mn, G.t + 14); crowd.inv = 4; crowd.hear('clear', rob, 1.3); crowd.want = Math.max(10, Math.round(dens * (1 - .18 * Math.min(3, A.box)))); S.st = 'play';   /* 나온 자리에서 또 차이지 않게 잠깐 봐준다 */  G.control = true; A.at = -99; goals();
}
function voice(k) {
  if (S.st !== 'play' || !G.control || A.cool[k] > 0) return; const u = A.used[k] = A.used[k].filter(t => G.t - t < 16), pow = [1, .8, .55, .35][Math.min(3, u.length)]; u.push(G.t); A.cool[k] = 3.2; const n = crowd.hear(k, rob, pow); line('bot', k === 'clear' ? '청소를 시작합니다.' : '낙하 위험이 감지되었습니다.', { d: 1.9 }); sfx(k === 'clear' ? 'jingle_start' : 'jingle_error', .45); W.ring.visible = true; W.ring.position.set(rob.x, .02, rob.z); W.ring.material.color.setRGB(...(k === 'clear' ? [.4, 1.8, 2.2] : [2.4, 1.0, .3])); const R1 = (k === 'stop' ? 3.4 : 2.9) * pow; tween(.7, q => { W.ring.scale.setScalar(.2 + R1 * q); W.ring.material.opacity = (1 - q) * .9; if (q >= 1) W.ring.visible = false; }); A.f[k] = (A.f[k] || 0) + n; const id = S.run;
  if (pow < .6 && !A.f.dull) { A.f.dull = 1; wait(1.2).then(() => ok(id) && line('in', '같은 말만 하면 아무도 안 듣는다.', { d: 2.4 })); } else if (n && !A.f['ok' + k]) { A.f['ok' + k] = 1; wait(1.3).then(() => ok(id) && S.st === 'play' && line('in', k === 'clear' ? '비켜 준다. 6년 동안 엄마에게 쓰던 방법이다.' : '다들 발밑을 본다. 나만 빼고.', { d: 2.6 })); }
}
function goals() { if (A.ph === 'chase') { UI.goal('아빠 구두를 놓치지 않는다', '발을 피해 따라간다'); return; } if (A.gap >= 0) UI.goal('닳은 뒤꿈치를 찾는다', '발자국 가까이 가면 센서가 짚는다'); else UI.goal('뒤꿈치가 닳은 발자국을 따라간다'); }
function story(dt) {
  prints.update(dt); if (S.st !== 'play') return; const f = A.f, z = rob.z, id = S.run; A.t += dt; G.battery -= dt; crowd.want = Math.min(crowd.want, z > 41 ? 9 : 99);   /* 모퉁이에 가까워지면 한산해진다 */
  if (A.ph === 'chase') {
    // 구두는 늘 몇 걸음 앞에 있다. 많이 뒤처지면 천천히 걷고, 가전 매장을 지나면 걸음이 느려진다
    const gap = dad.z - z, want = lerp(4.0, 1.75, smooth(13, 18, z)); dad.v0 = gap > 7.5 ? .12 : clamp(.84 + (want - gap) * .6, .3, 1.7); if (dad.z > 23.5) dad.v0 = 0; dad.lane = Math.sin(dad.z * .32) * .55; if (!A.md) A.md = UI.mark([dad.x, .34, dad.z], '아빠 구두'); A.md.p.set(dad.x, .34, dad.z);
    if (!f.slow && z > 14.5) { f.slow = 1; line('in', '걸음이 느려진다. 조금만 더.', { d: 2.4 }); }
    if (!f.mean && z > 16.6) { f.mean = 1; const p = crowd.make('mean', -1, clamp(rob.x + .25, -1.2, 1.4), z + 8.5); p.keep = p.story = 1; }
  } else {
    follow(dt); if (S.st !== 'play') return;
    // 이따금 일부러 차는 사람이 또 온다. 이번에는 비킬 수 있다
    if (z > 3.2 && z < 36 && G.t > A.mn && !crowd.p.some(p => p.kind === 'mean')) { A.mn = G.t + rnd(17, 26); const p = crowd.make('mean', -1, clamp(rob.x + rnd(-.4, .4), -1.2, 1.4), z + 15.5); p.keep = 1; }
  }
  if (!f.kid && z > 29.5) { f.kid = 1; const k = crowd.make('kid', -1, .1, z + 9); k.lane = clamp(rob.x, -1, 1); k.keep = 1; const m = crowd.make('coat', -1, .75, z + 9.4); m.v0 = .85; m.lane = 1; m.bag = 0; f.mom = m; }
  if (f.lb === undefined && W.lb.visible && Math.abs(W.lb.position.z - z) > 9) W.lb.visible = false;
  for (const i of W.items) if (!i.got && Math.hypot(rob.x + Math.sin(rob.h) * .08 - i.x, rob.z + Math.cos(rob.h) * .08 - i.z) < .17) { i.got = 1; A.got++; G.mem.add(i.n); sfx('gulp', .8); rob.mood = 'happy'; const g = i.g; tween(.22, k => { g.scale.setScalar(1 - k * .95); g.position.set(lerp(i.x, rob.x, k), 0, lerp(i.z, rob.z, k)); if (k >= 1) g.visible = false; }); line('in', i.say, { d: 3.4 }); UI.rec(tr('먼지통') + ' ' + A.got + '/5  ' + tr(i.n)); wait(3).then(() => { if (ok(id)) { UI.rec(''); rob.mood = 'neutral'; } }); }
  if (A.ph === 'trace' && z > 46.9) { if (A.gap >= 0) found(segs[A.gap].C[0]); finish(); return; }
  if (G.t - A.at > 6 && A.hits) A.hits = 0;
}
// 화면이 바뀌는 순간, 앞을 가리는 사람은 비켜 두고 가장자리에만 몇 명 세운다
function thin() { crowd.want = 0; crowd.p = crowd.p.filter(p => p.fix || p.z > CURB && Math.abs(p.x + .2) > 1.35); for (const [k, x, z] of [['office', -1.9, CURB - .7], ['coat', -2.2, CURB - 1.1]]) { const p = crowd.make(k, 1, x, z); p.fix = 1; p.fh = 0; p.v = p.v0 = 0; p.bag = 0; p.ph = .45; } }
// 건널목. 건너편에는 사원증과 똑같은 그림이 있고, 발자국은 길을 건너지 않았다
async function finish() {
  const id = S.run, X = .3, Z = CURB - 1.25, pt = cam.port, fog = W.scene.fog; S.st = 'end'; G.control = false; crowd.off = true; UI.mark(null); UI.goal(''); UI.cls('hud', 0); UI.rec(''); W.signal(0); rob.auto = { x: X, z: Z, v: 1.05 }; thin(); cam.shot({ p0: [X + (pt ? .02 : .34), pt ? .62 : .50, Z - (pt ? 2.5 : 2.2)], p1: [X + (pt ? .02 : .30), pt ? .56 : .44, Z - (pt ? 1.9 : 1.55)], l0: [pt ? -.05 : .15, .25, CURB + 6], l1: [pt ? -.05 : .1, pt ? .34 : .42, CURB + 6], f0: 46, f1: pt ? 44 : 42, d: 2.6 }); tween(2.4, k => { fog.near = lerp(4.5, 9, k); fog.far = lerp(19, 38, k); }); await wait(2.3); { const lim = G.t + 1.4; while (ok(id) && rob.auto && G.t < lim) await wait(.1); } if (!ok(id)) return;
  rob.auto = null; rob.sp = 0; rob.h = 0; const b = W.badge, B0 = [rob.x, .16, rob.z], B1 = [rob.x + (pt ? .13 : .30), pt ? .30 : .27, rob.z - .05]; b.visible = true; b.rotation.set(0, PI + .1, 0); sfx('memory_in', .7); tween(.8, k => { if (!ok(id)) return; b.position.set(lerp(B0[0], B1[0], k), lerp(B0[1], B1[1], k), lerp(B0[2], B1[2], k)); b.scale.setScalar(lerp(.2, 1, k)); W.badgeM.opacity = k; }); line('in', '사원증에 있는 그림이다. 저기가 아빠 회사다.', { d: 3 }); tween(1.6, q => { W.logoM.emissiveIntensity = .85 + Math.sin(q * PI) * .9; }); rob.mood = 'happy'; await wait(3.2); if (!ok(id)) return;
  tween(.4, k => { W.badgeM.opacity = 1 - k; if (k >= 1) b.visible = false; }); rob.mood = 'neutral'; thin(); segs[2].L.slice(-16).forEach((p, i) => { p.at = 0; p.to = p.on = 1; wait(i * .1).then(() => { if (ok(id)) { p.hi = 1; p.keep = .3; } }); }); cam.shot(pt ? { p0: [-.35, .95, CURB - 3.1], p1: [-.2, .9, CURB - 2.9], l0: [2.2, .05, CURB - 1.4], l1: [4.6, .62, CURB - 2.7], f0: 46, d: 2.6 } : { p0: [-1.15, .62, CURB - 2.7], p1: [-.9, .6, CURB - 2.6], l0: [2.2, .05, CURB - 1.4], l1: [3.4, .28, CURB - 1.7], f0: 46, d: 3 }); line('in', '그런데 발자국은 길을 건너지 않았다.', { d: 2.8 }); await wait(3.1); if (!ok(id)) return;
  thin(); rob.lookLock = true; rob.h = .25; rob.look.y = 0; cam.shot({ p0: [rob.x + .28, .15, rob.z + (pt ? 1.25 : .95)], l0: [rob.x + (pt ? 0 : .06), .11, rob.z], f0: 34, f1: 32, d: 5 }); rob.look.x = -.9; await wait(.7); if (!ok(id)) return; rob.look.x = .9; await wait(.7); if (!ok(id)) return; rob.look.x = 0; line('in', '아빠는 회사에 간다.', { d: 2 }); await wait(2.1); if (!ok(id)) return; rob.mood = 'determined'; line('in', '그러니 이건 다른 사람 발자국이다.', { d: 2.8 }); await wait(1.5); if (!ok(id)) return; W.signal(1); sfx('ui_ok', .5, 1.2); feet(8, .4); await wait(1.6); if (!ok(id)) return;
  await fadeTo(1, 1.4); if (!ok(id)) return; ambience(0); AU.stop('motor', .4); AU.stop('suction', .4); S.st = 'done'; rob.lookLock = false; cam.s = null; fog.near = 4.5; fog.far = 19; UI.clearLines(); await wait(.5); if (!ok(id)) return; S.end && S.end(A);
}

// ───── 거리 소리: 파일 없이 만든 낮은 웅성임
let amb; function ambience(v) { const c = AU.A.ctx; if (!c) return; if (!amb) { const n = c.sampleRate * 4, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2 * (.75 + .25 * Math.sin(i / n * PI * 4)); } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / c.sampleRate; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; amb = c.createGain(); amb.gain.value = 0; s.connect(f); f.connect(amb); amb.connect(AU.A.sfx); s.start(); } amb.gain.setTargetAtTime(v * .55, c.currentTime, .6); }

function step(dt) {
  for (const k of ['clear', 'stop']) { A.cool[k] -= dt; const b = $(k === 'clear' ? '#bClear' : '#bStop2'), w = A.cool[k] > 0; if (b.w !== w) { b.w = w; b.classList.toggle('wait', w); } }
  rob.update(dt, { solids: W.solids, circles: W.circles, limit: W.limit, floorY: W.floorY, trail: S.st === 'box' || S.st === 'tip' ? null : W.trail }, cam); rob.root.position.y += rob.up1 || 0; rob.root.rotation.y += rob.spin2 || 0; rob.shadow.visible = !rob.up1; { const v = !!R.tier.shadow; if (W.sun.castShadow !== v) W.sun.castShadow = v; }
  crowd.update(dt, rob, W); story(dt); cam.update(dt, rob); W.update(dt, rob, cam); UI.update(cam.c); const v = S.st === 'play' || S.st === 'box' ? clamp(rob.sp / .84, 0, 1.6) : 0; AU.loop('motor', v > .02 ? .16 + v * .16 : 0, .8 + v * .35); AU.loop('suction', S.st === 'play' ? .10 + v * .05 : 0);
}
function draw() { crowd.draw(); R.u.focus.value = cam.fd || 1; R.u.dof.value = .30; R.u.vig.value = .34; R.u.bloom.value = .42; R.u.warm.value = .35; R.u.toneMappingExposure.value = 1.0; R.frame(W.scene, cam.c); }

// 무대를 짓는다. 한 번에 몰아 하면 화면이 멈칫하므로 어두운 동안에 부른다
async function build(props) {
  props.updateMatrixWorld(true); const x = U.ext.value, f = U.fillX.value.clone(); W.build(R, props, rob); U.ext.value = x; U.fillX.value.copy(f); await wait(.05); crowd = new Crowd(W.scene, props, 40); prints = new Prints(W.scene); crowd.x0 = -1.62; crowd.x1 = 1.85; crowd.z1 = CURB + 10; crowd.onHit = onHit; crowd.onMean = onMean; crowd.onKid = () => { line('say', '엄마, 청소기 출근해.', { who: '아이', d: 2.4, snd: 'mumble_kid' }); const id = S.run; wait(2.2).then(() => ok(id) && S.st === 'play' && line('say', '그래, 빨리 와.', { who: '엄마인 듯한 신발', d: 2.2, snd: 'mumble_mom' })); };
  crowd.onStep = (p, f) => { if (p.dad && S.st === 'play') prints.add(f.x, f.z, f.yaw, f === p.f[1], 1, .8); const c = Math.cos(f.yaw), s = Math.sin(f.yaw), q = p.kind === 'kid' ? .62 : 1, pt = (a, b, w) => W.trail.stamp(f.x + s * a * q, f.z + c * a * q, f.x + s * b * q, f.z + c * b * q, 0, .7, w * q); if (!p.dad && Math.abs(f.z - rob.z) < 9) { pt(.015, .085, .043); pt(-.095, -.08, .034); } const d = Math.hypot(f.x - rob.x, f.z - rob.z); if (d < 2.6 && S.st !== 'title') sfx('snow_step', .34 * (1 - d / 2.6) + .03, p.shoe === 'loafer' ? rnd(1.15, 1.35) : rnd(.85, 1.05)); };
  await wait(.05); await W.env(cam.c); crowd.draw(); await R.compile(W.scene, cam.c, W.scene);
}
const robHit = (h, b) => { if (S.st === 'box') { if (b && G.t - (A.bt || 0) > .3) { A.bt = G.t; boxHit(); } else sfx('bump_soft', .5); return; } sfx(h.tag === 'snow' ? 'snow_step' : 'bump_soft', clamp(h.v * .5, .15, .7)); cam.shake = Math.max(cam.shake, Math.min(.008, h.v * .005)); if (h.tag === 'snow' && !A.f.snow && S.st === 'play') { A.f.snow = 1; line('in', '치워 둔 눈이다. 넘어가면 찻길이다. 넘지 않는다.', { d: 2.8 }); } };
return { S, A, W, cam, build, begin, idle, leave, voice, step, draw, reset, get crowd() { return crowd; }, get segs() { return segs; }, get dad() { return dad; }, set dens(n) { dens = n; }, get dens() { return dens; }, get on() { return !!old; } };
}

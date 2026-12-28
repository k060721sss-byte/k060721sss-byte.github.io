// 정해진 장면: 새벽 복도, 상자가 오는 저녁, 이불 밑, 갖다 주기와 문 앞에서 듣기
import { G, $, wait, until, tween, clamp } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, DOCK, KID, TENT, inTent, nearDoor } from './plan.js';

const PI = Math.PI, say = UI.say, lids = (p, v, d) => { const u = p.R.u.lids, a = u.value; return tween(d, k => { u.value = a + (v - a) * k; }); };
// 먼지를 손으로 옮긴다. 바퀴는 안 돈다
const carry = (p, to, d, o = {}) => {
  const r = p.rob, a = [r.x, r.root.position.y, r.z, r.h]; p.held = true;
  return tween(d, k => { const y = a[1] + (to[1] - a[1]) * k + (o.arc || 0) * Math.sin(k * PI); r.x = a[0] + (to[0] - a[0]) * k; r.z = a[2] + (to[2] - a[2]) * k; r.h = a[3] + ((to[3] ?? a[3]) - a[3]) * k; r.root.position.set(r.x, y, r.z); r.root.rotation.set(o.tip ? o.tip * Math.sin(k * PI) : 0, r.h, 0); r.lift(y); });
};
const setDown = p => { const r = p.rob; r.place(r.x, r.z, r.h); r.lift(0); r.root.rotation.set(0, r.h, 0); p.held = false; };

// 1-1. 새벽 복도
export async function dawn(p) {
  const { rob, cam, R, door, M } = p; p.stage = 'dawn'; p.light('dawn'); AU.music(null); R.u.fade.value = 1; R.u.lids.value = 1; p.sofa.visible = false; M.hide(); door.set(0, true); p.leak(0); p.water = 0;
  rob.place(10.3, -5.85, PI / 2); p.weak = .92; p.mood = 'sad'; rob.mood = 'sad'; G.battery = 60; G.running = true; cam.yaw = PI / 2; p.go(true); $('#tip').classList.add('on');
  const red = $('#red'); let on = true; (async () => { while (on) { await tween(.9, k => { red.style.opacity = Math.sin(k * PI) * .34; }, k => k); if (on) AU.sfx('tick', .35, .7); await wait(.35); } red.style.opacity = 0; })();
  p.fade(0, .4); await lids(p, 0, 1.6); const t0 = G.t, x0 = rob.x, z0 = rob.z;
  await until(() => { const k = clamp((G.t - t0) / 40); p.weak = .92 - .3 * k; G.battery = 60 - 52 * k; if (Math.hypot(rob.x - x0, rob.z - z0) > .4) $('#tip').classList.remove('on'); return Math.hypot(rob.x - DOCK.x, rob.z - DOCK.z) < 1.05 || G.t - t0 > 45; });
  $('#tip').classList.remove('on');
  if (Math.hypot(rob.x - DOCK.x, rob.z - DOCK.z) > 1.3) {   // 다른 데로 갔어도 깜빡깜빡하다 보면 초록 불 앞이다
    G.control = false; G.input.x = G.input.y = 0; await lids(p, 1, .7); await wait(1.3); rob.place(11.65, -5.9, PI / 2 + .15); cam.yaw = PI / 2; cam.follow(true); await lids(p, .35, 1.2); await wait(.5);
  }
  p.scene(); p.weak = .3; G.battery = 3; AU.sfx('glitch', .3, .7); await lids(p, .72, .7); rob.mood = 'sleep'; await wait(.7);
  // 슬리퍼 소리가 온다
  const hx = rob.x, hz = rob.z; cam.shot({ p0: [hx + 1.0, .20, hz + .12], p1: [hx + .92, .24, hz + .12], l0: [hx - .5, .16, hz], d: 6, f0: 54 }); lids(p, .5, .5);
  M.put(...P.inDoor, PI); AU.sfx('door_lever', .5); door.set(1.5); await wait(.6); UI.sound('슬리퍼 소리'); await M.go([P.sill, [10.6, -5.75], [hx - .42, hz + .02]], .8); door.set(0); M.look(hx, hz); await wait(.45);
  mumPick(p); await wait(.35); UI.line('', '끙.', { d: 1.1 }); AU.sfx('mumble_mom', .5, .72); cam.s.p1.set(hx + .92, .62, hz + .12); cam.s.l1.set(hx - .4, .52, hz); cam.s.p0.copy(cam.p); cam.s.l0.copy(cam.l); cam.s.t = 0; cam.s.d = 1.2;
  await carry(p, [hx - .12, .52, hz], 1.1, { tip: .12 }); await say('엄마', '아이고. 다 와서 또 섰네.', { gap: .2 });
  M.mom = 0; cam.shot({ p0: [11.75, .40, -6.34], p1: [12.0, .26, -6.36], l0: [DOCK.x, .30, DOCK.z + .1], l1: [DOCK.x, .08, DOCK.z + .05], d: 2.2, f0: 54 });
  M.go([[DOCK.x - .28, DOCK.z + .50]], .7); await carry(p, [DOCK.x - .12, .34, DOCK.z, DOCK.h], 1.5); M.look(DOCK.x, DOCK.z); await carry(p, [DOCK.x, 0, DOCK.z], .8); setDown(p);
  AU.sfx('lock', .7); AU.sfx('tick', .8); UI.line('', '딸깍.', { d: 1.3 }); G.battery = 300; await wait(.8); on = false; lids(p, 1, 1.6); M.a.play('idle'); M.go([[11.6, -5.8], P.outDoor], .8); await wait(1.5); await p.fade(1, .8); await wait(.6);
}
const mumPick = p => { p.mom.play('pickup', { once: true, again: true, speed: 1.3 }); };

// 1-2. 상자가 온다
export async function evening(p) {
  const { rob, cam, R, door, M, D, K, house } = p; p.stage = 'eve'; p.scene(); UI.clear(); p.light('eve'); G.running = false; G.battery = 300; rob.place(DOCK.x, DOCK.z, DOCK.h); p.mood = 'neutral'; rob.mood = 'neutral'; R.u.lids.value = 0;
  door.set(0, true); M.hide(); D.hide(); K.hide(); p.kid.bare(false); p.water = 1; house.slide.position.z = -6.42; rob.update(.01, { floorY: () => 0 }, cam);
  cam.shot({ p0: [12.98, .30, -5.42], p1: [12.86, .30, -5.42], l0: [11.4, .24, -5.95], d: 9, f0: 58 }); await p.fade(0, 1.1); UI.sound('만화 소리'); UI.sound('물소리'); await wait(1.0); AU.sfx('door_lever', .7); UI.sound('문 여는 소리', 'door_creak', .5); await wait(.7);
  p.box.visible = true; D.put(13.12, -5.48, -PI / 2); K.put(9.0, -4.4, 0); K.go([[9.35, -5.4], [11.05, -5.98]], 1.7).then(() => K.look(12, -5.6)); const da = D.go([[12.35, -5.62], [11.75, -5.62]], .62); await wait(1.5); p.water = 0;
  M.put(8.6, -5.9, PI / 2); const mo = M.go([[9.95, -5.72]], .8); await say('건우', '뭐야? 내 거야?'); await say('아빠', '이모가 엄마한테 보낸 거야.'); await da; await mo; M.look(11, -5.8);
  cam.shot({ p0: [12.5, .24, -6.22], p1: [12.3, .24, -6.2], l0: [10.7, .24, -5.6], d: 9, f0: 56 });
  await say('건우', '뭔데?'); await say('엄마', '그냥 집에서 쓰는 거.'); AU.sfx('door_lever', .6); door.set(1.5); D.go([[10.66, -5.62], P.sill, P.inDoor, [10.75, -3.9]], .72); K.look(10.6, -5.2);
  await say('건우', '뭔데에.'); K.go([[10.95, -5.86]], .6).then(() => K.look(10.6, -5.1)); await until(() => D.z > -4.9); M.go([[10.45, -5.7], P.sill, P.inDoor, P.desk], .85); await say('엄마', '건우, 양치했어?'); await until(() => M.z > -4.75); door.set(0); await wait(.45); AU.sfx('door_lever', .8); UI.sound('문 닫히는 소리', 'bump_soft', .8, .7);
  house.slide.position.z = -5.85; cam.shot({ p0: [10.05, .22, -6.2], p1: [10.12, .22, -6.2], l0: [10.85, .20, -5.4], d: 5, f0: 52 }); K.go([[10.7, -5.52]], .5).then(() => K.face(0)); await wait(2.4); p.box.visible = false; D.hide();
  // 식탁 이불 밑으로 쏙
  cam.shot({ p0: [9.6, .26, -5.45], p1: [8.7, .24, -5.5], l0: [8.9, .16, -5.9], l1: [6.9, .16, -5.9], d: 4.2, f0: 56 }); await K.go([[9.9, -5.86], [7.32, -5.9]], 1.15); AU.sfx('cloth', .9); UI.sound('이불 스치는 소리');
  const k = p.kid.root; await tween(.45, q => { k.position.x = 7.32 - .55 * q; k.scale.y = 1 - .62 * q; k.scale.z = 1 + .1 * q; }); K.hide(); k.scale.set(1, 1, 1); p.water = 0; await wait(.7); await p.fade(1, .35); await wait(.15); p.fade(0, .5);
}

// 이불 밑
export async function den(p) {
  const { rob, cam, den: d, tent } = p; p.scene(); p.free.pause(true); rob.auto = { x: 6.22, z: -5.9, v: .4, r: () => {} }; const hw = $('#btns'); await until(() => !rob.auto || G.t > p.free.now + 3); rob.auto = null; rob.place(6.22, -5.9, -PI / 2);
  cam.shot({ p0: [6.72, .36, -5.80], p1: [6.66, .33, -5.82], l0: [5.7, .15, -5.9], d: 7, f0: 58 }); p.mood = 'neutral'; await wait(.6); d.giggle = true; await say('건우', '어떻게 알았어? 아빠도 못 찾았는데.'); d.giggle = false;
  // 물통에 이름을 쓰다가 먼지를 뒤집는다
  d.move('R', [5.60, .14, -6.10], [.2, PI + .5, 0]); for (let i = 0; i < 3; i++) { AU.sfx('crayon', .6, 1.1); await wait(.42); d.move('R', [5.60, .13 + (i % 2) * .02, -6.10 + .01 * i]); }
  d.fast = 9; d.move('L', [6.02, .07, -5.70], [.1, PI / 2 + .5, 0]); d.move('R', [6.02, .07, -6.10], [.1, PI / 2 - .5, 0]); await wait(.5); AU.sfx('cloth', .7);
  const v = { a: 0 }; cam.shot({ p0: [6.30, .11, -5.9], l0: [5.62, .24, -5.9], d: 9, f0: 66, hand: .002 }); cam.s.fn = (P1, L) => { cam.s.up = { x: 0, y: Math.cos(v.a), z: Math.sin(v.a) }; P1.y = .11 + .09 * Math.sin(v.a / 2); L.y = .22 + .16 * Math.sin(v.a / 2); };
  p.held = true; rob.root.visible = false; tween(.9, k => { v.a = PI * k; }); await wait(1.0); AU.sfx('bump_soft', .6);   // 뒤집힌 먼지의 눈으로 본다
  const scr = async n => { for (let i = 0; i < n; i++) { AU.sfx('crayon', .9, .8 + (i % 3) * .12); d.move('R', [6.02 + .03 * (i % 2), .20 + .02 * (i % 3), -5.98 + .05 * (i % 2)], [-.2, PI / 2, PI]); await wait(.34); } };
  d.move('L', [5.98, .12, -5.70], [0, PI / 2 + .3, PI]); const s1 = scr(20); await say('건우', '간지러워? 가만있어. 건, 우, 꺼. 아빠 번호는 나 외웠어. 공일공…', { d: 5.6 }); await s1;
  d.move('R', [6.0, .1, -6.12], [.1, PI / 2 - .5, 0]); d.move('L', [6.0, .1, -5.68], [.1, PI / 2 + .5, 0]); await wait(.3); await tween(.8, k => { v.a = PI * (1 + k); }); rob.root.visible = true; p.held = false; AU.sfx('bump_soft', .7); cam.shot({ p0: [6.70, .30, -5.70], l0: [5.86, .10, -5.92], d: 9, f0: 54 }); await wait(.5);
  // 크레파스가 범퍼를 건드린다
  d.move('L', [5.76, .13, -5.72], [.25, PI / 2 + .3, 0]); d.fast = 7; d.move('R', [5.86, .085, -5.93], [.1, PI / 2, 0]); await wait(.55); AU.sfx('tick', .9); d.move('R', [5.885, .085, -5.93]); await wait(.25);
  UI.cls('nosnd', false); const b1 = $('#bS1'), b2 = $('#bS2'); b2.style.visibility = 'hidden'; UI.mode('play'); G.control = false; b1.classList.add('dn'); rob.mood = 'warn'; await say('먼지', '장애물이 감지되었습니다.'); b1.classList.remove('dn'); rob.mood = 'neutral';
  d.frozen = true; await say('건우', '얼음!', { gap: .3 }); b2.style.visibility = ''; b2.classList.add('call'); let ok = 0, t = G.t, t0 = G.t; p.onBeep = k => { if (k) ok = 1; else t = G.t - 5; };
  UI.line('건우', '빨리. 나 팔 아파.'); await until(() => { if (!ok && G.t - t > 6.5 && G.t - t0 < 24) { t = G.t; UI.line('건우', '빨리. 나 팔 아파.'); } return ok || G.t - t0 > 27; }); b2.classList.remove('call'); p.onBeep = null;
  d.frozen = false; if (ok) { await wait(1.5); d.rest(); await say('건우', '땡!', { gap: .3 }); } else await fall(p);
  // 엄마가 찾는다
  p.scene(); cam.shot({ p0: [6.62, .30, -5.76], p1: [6.56, .27, -5.80], l0: [5.7, .16, -5.9], d: 12, f0: 58 }); await say('엄마', '건우야! 양치하라니까!', { far: true }); AU.sfx('tick', .7); tent.on(0); d.fast = 9; d.move('R', [KID.x + .28, .14, KID.z - .07]); const step = async (n, a, b) => { for (let i = 0; i < n; i++) { AU.sfx('slipper', a + (b - a) * i / n, .95 + (i % 2) * .08); await wait(.52); } };
  await wait(.6); UI.sound('슬리퍼 소리'); await step(5, .3, 1); await step(3, .9, .4); await wait(.8); await step(3, .4, 1); await say('엄마', '건우야! …얘 어디 갔어?', { far: true }); await say('아빠', '몰라.', { far: true }); await step(6, .9, .1); await wait(.5);
  d.giggle = true; UI.line('', '킥킥', { d: 1.6 }); AU.sfx('mumble_kid', .4, 1.5); await wait(1.7); d.giggle = false; tent.on(.55); d.move('L', [5.93, .12, -5.76], [.2, PI / 2, .3]); await say('건우', ASK, { gap: .2 }); tent.on(1); d.fast = 6; d.rest();
  rob.place(rob.x, rob.z, -PI / 2); cam.yaw = -PI / 2; p.go(true); p.free.pause(false);
}
export const ASK = '안방에 있는 상자, 뭔지 보고 와. 너는 들어가도 되잖아.';
export async function fall(p) { const d = p.den; d.frozen = false; d.down = true; AU.sfx('cloth', .9); AU.sfx('bump_soft', .8, .8); d.move('L', [5.62, .05, -5.72]); d.move('R', [5.62, .05, -6.05]); await say('건우', '야, 치사하게.', { gap: .2 }); d.down = false; d.rest(); }

// 1-3. 갖다 주기
export async function deliver(p) {
  const { rob, cam, den: d, tent, th, wrap: w, K, M, door, sofa } = p; p.scene(); d.down = d.frozen = false; d.rest(); const px = w.x, pz = w.z; w.busy = true; await wait(.5);
  cam.shot({ p0: [6.72, .36, -5.72], p1: [6.60, .33, -5.75], l0: [5.8, .14, -5.9], d: 5, f0: 56 }); d.cr.visible = false; d.reach(px, pz); await wait(.8); AU.sfx('paper', .8); d.L.userData.grip(.9);
  const at = p.S3 = (x, y, z, rx, d1) => { const g = w.g, a = g.position.clone(), r0 = g.rotation.x; return tween(d1, k => { g.position.set(a.x + (x - a.x) * k, a.y + (y - a.y) * k, a.z + (z - a.z) * k); g.rotation.set(r0 + (rx - r0) * k, PI / 2 * k + w.h * (1 - k), 0, 'YXZ'); }); };
  d.move('L', [5.70, .215, -5.82], [-.2, PI / 2, 0]); d.move('R', [5.70, .215, -5.99], [-.2, PI / 2, 0]); d.R.userData.grip(.9); await at(5.80, .22, -5.905, 1.15, .7); const tg = tent.torch.target.position, look = (x, y, z) => { const a = tg.clone(); return tween(.45, k => { tg.set(a.x + (x - a.x) * k, a.y + (y - a.y) * k, a.z + (z - a.z) * k); }); };
  const rx = rob.x, rz = rob.z; cam.shot({ p0: [6.16, .30, -5.72], l0: [5.80, .22, -5.905], d: 9, f0: 50 }); await look(5.82, .2, -5.9); await wait(1.5); cam.shot({ p0: [5.95, .26, -5.55], l0: [rx, .06, rz], d: 9, f0: 56 }); await look(rx, .03, rz); await wait(1.5);
  cam.shot({ p0: [6.16, .30, -5.72], l0: [5.80, .22, -5.905], d: 9, f0: 46 }); await look(5.82, .2, -5.9); await wait(1.2); cam.shot({ p0: [6.72, .34, -5.72], p1: [6.64, .32, -5.74], l0: [5.8, .15, -5.9], d: 7, f0: 56 }); await say('건우', '이거 너잖아.'); await wait(1.9);
  await say('건우', '…아닌데. 얘가 더 얇은데.', { gap: .5 }); tent.on(0); AU.sfx('tick', .7); await wait(.7); for (let i = 0; i < 4; i++) { AU.sfx('paper', .8, .8 + i * .12); await tween(.32, k => { w.g.scale.set(1 - .2 * (i + k), 1 + 1.2 * (i + k), 1 - .19 * (i + k)); w.g.rotation.y += .05; }); }
  await say('건우', '이거 엄마가 보면 안 돼. 네가 먹어.'); d.move('L', [rx - .27, .07, rz + .04], [.2, PI / 2, 0]); d.move('R', [rx - .30, .06, rz - .06], [.1, PI / 2, 0]); await at(rx - .16, .05, rz, 1.4, .6); await tween(.35, k => { w.g.scale.multiplyScalar(.9); w.g.position.x = rx - .16 + .1 * k; }); w.g.visible = false; w.in = true; AU.sfx('gulp', .9); AU.sfx('paper', .5, .6); th.stick(); await wait(.8); d.rest(); await wait(.4);
  // 건우가 이불 밖으로 나간다. 거실 불은 꺼져 있다
  AU.sfx('cloth', .9); await p.fade(1, .45); d.show(false); tent.on(0); sofa.visible = false; M.hide(); door.set(0, true); p.water = 0; p.leak(1); p.light('night'); p.kid.bare(true); p.gate.off = true; const cs = p.cat; if (cs.root.position.z > -5.05) cs.at(7.45, -6.0, .3); p.free.catHome(true);
  K.mute = false; K.put(7.25, -5.9, PI / 2); rob.place(6.35, -5.9, PI / 2); p.mood = 'neutral'; cam.yaw = PI / 2; p.stage = 'follow'; p.go(true); await p.fade(0, .7); K.go([[9.3, -5.86], [10.45, -5.72], [10.66, -5.46]], .66).then(() => K.face(0));
  await until(() => nearDoor(rob.x, rob.z, 1.3) && !K.path.length); await listen(p);
}
async function listen(p) {
  const { rob, cam, K } = p; p.scene(); if (p.stuck) p.free.unstick(); const o = { far: true, skip: true, gap: .25 }; rob.auto = { x: 10.12, z: -5.80, v: .4, r: () => {} }; const t = G.t; await until(() => !rob.auto || G.t - t > 2.2); rob.auto = null; rob.place(10.12, -5.80, .9);
  cam.shot({ p0: [9.72, .24, -6.22], p1: [9.98, .19, -6.10], l0: [10.55, .15, -5.35], l1: [10.62, .11, -5.38], d: 26, f0: 52 }); await wait(.7);
  await say('엄마', '저거 내일 내놓자.', o); await say('아빠', '내일?', o); await say('엄마', '가전은 목요일에만 가져가잖아. 내일 놓치면 또 일주일이야. 두 대를 어디다 놔.', o); await say('아빠', '건우한테는.', o); await say('엄마', '…당신이 말해.', o); await say('아빠', '왜 내가.', o);
  await say('엄마', '나는 아까도 양치로 뭐라 그랬잖아.', o); await say('아빠', '좀 그렇다. 건우 기어다닐 때부터 있었는데.', o); await say('엄마', '나도 알아. 근데 나 허리 아파, 여보. 이거 드는 거 나밖에 없어.', o); await say('엄마', '식탁에 저 이불도 내일 걷자. 며칠째야.', o); await say('아빠', '걷으면 울걸.', o);
  cam.shot({ p0: [10.28, .13, -5.86], p1: [10.34, .11, -5.80], l0: [10.64, .035, -5.42], d: 3, f0: 46 }); await tween(.8, k => p.kid.toes(k)); await wait(1.0); tween(.4, k => p.kid.toes(1 - k));
  // 들어 올리다가 떨어뜨린다
  const mv = K.go([[10.44, -5.66]], .5); cam.shot({ p0: [9.55, .30, -6.20], l0: [10.25, .20, -5.75], d: 9, f0: 56 }); await mv; K.look(10.12, -5.80); await wait(.3); p.kid.play('kneel', { once: true }); hands(p, .06); await wait(.5); AU.sfx('mumble_kid', .3, .8); await carry(p, [10.14, .13, -5.80], .9, { tip: .1 }); for (let i = 0; i < 6; i++) { rob.root.position.x += (i % 2 ? .012 : -.012); await wait(.08); }
  await carry(p, [10.12, 0, -5.80], .14); setDown(p); hands(p, -1); AU.sfx('bump_hard', 1, .8); AU.sfx('box_fall', .5); cam.shake = .02; UI.line('', '쿵.', { d: 1 }); await wait(1.1); await say('엄마', '건우니?', { far: true }); await say('건우', '…화장실.', { gap: .5 });
  // 두 손으로 민다. 제 방 쪽으로
  K.solid = false; await K.go([[10.52, -5.84]], .5); K.face(-PI / 2); rob.h = -PI / 2; const push = async (pts, v) => { for (const [x, z] of pts) { const dx = x - rob.x, dz = z - rob.z, L = Math.hypot(dx, dz), h = Math.atan2(dx, dz), h0 = rob.h; let e = h - h0; e = Math.atan2(Math.sin(e), Math.cos(e)); const a = [rob.x, rob.z]; await tween(L / v, k => { rob.h = h0 + e * Math.min(1, k * 2); rob.x = a[0] + dx * k; rob.z = a[1] + dz * k; rob.root.position.set(rob.x, 0, rob.z); rob.root.rotation.set(0, rob.h, 0); K.a.root.position.set(rob.x - Math.sin(rob.h) * .40, 0, rob.z - Math.cos(rob.h) * .40); K.a.root.rotation.y = rob.h; K.sync(); hands(p, .03); }, k => k); } };
  p.held = true; p.kid.play('walk_snow'); p.kid.act.timeScale = .8; AU.loop('snow_glide', .25, .7); cam.shot({ p0: [8.55, .22, -6.12], p1: [8.0, .22, -6.05], l0: [10.0, .10, -5.85], l1: [8.9, .10, -5.7], d: 4.6, f0: 52 }); await push([[9.5, -5.86], [8.85, -5.4]], .42);
  await p.fade(1, .4); rob.x = 5.7; rob.z = -2.95; rob.h = -PI / 2; cam.shot({ p0: [2.7, .24, -2.35], p1: [2.45, .24, -2.35], l0: [4.4, .10, -2.9], l1: [3.6, .10, -2.88], d: 5.4, f0: 54 }); p.fade(0, .5); await push([[4.9, -2.90], [3.3, -2.86]], .44); AU.loop('snow_glide', 0); await p.fade(1, .9); hands(p, -1); p.held = false; await wait(.6); p.end();
}
// 건우의 두 손을 먼지 몸 뒤에 댄다
function hands(p, y) {
  const d = p.den, r = p.rob; d.L.visible = d.R.visible = y >= 0; if (y < 0) return; const s = Math.sin(r.h), c = Math.cos(r.h), b = p.stage === 'follow' && !p.held ? 1 : 1, Y = r.root.position.y + y;
  d.L.position.set(r.x - s * .235 * b + c * .085, Y, r.z - c * .235 * b - s * .085); d.R.position.set(r.x - s * .235 * b - c * .085, Y, r.z - c * .235 * b + s * .085); for (const h of [d.L, d.R]) { h.rotation.set(.05, r.h, 0, 'YXZ'); h.userData.grip(.15); }
}

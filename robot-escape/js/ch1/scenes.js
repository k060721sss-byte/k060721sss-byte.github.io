// 정해진 장면: 새벽 복도, 상자가 오는 저녁
import { G, $, wait, until, tween, clamp } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, DOCK } from './plan.js';
import { PI, say, lids, carry, setDown } from './hold.js';

// 1-1. 새벽 복도
export async function dawn(p) {
  const { rob, cam, R, door, M } = p;
  p.stage = 'dawn';
  p.light('dawn');
  AU.music(null);
  R.u.fade.value = 1;
  R.u.lids.value = 1;
  p.sofa.visible = false;
  M.hide();
  door.set(0, true);
  p.leak(0);
  p.water = 0;
  rob.place(10.3, -5.85, PI / 2);
  p.weak = 0.92;
  p.mood = 'sad';
  rob.mood = 'sad';
  G.battery = 60;
  G.running = true;
  cam.yaw = PI / 2;
  p.go(true);
  $('#tip').classList.add('on');
  const red = $('#red');
  let on = true;
  (async () => {
    while (on) {
      await tween(
        0.9,
        k => {
          red.style.opacity = Math.sin(k * PI) * 0.34;
        },
        k => k,
      );
      if (on) AU.sfx('tick', 0.35, 0.7);
      await wait(0.35);
    }
    red.style.opacity = 0;
  })();
  p.fade(0, 0.4);
  await lids(p, 0, 1.6);
  const t0 = G.t,
    x0 = rob.x,
    z0 = rob.z;
  await until(() => {
    const k = clamp((G.t - t0) / 40);
    p.weak = 0.92 - 0.3 * k;
    G.battery = 60 - 52 * k;
    if (Math.hypot(rob.x - x0, rob.z - z0) > 0.4) $('#tip').classList.remove('on');
    return Math.hypot(rob.x - DOCK.x, rob.z - DOCK.z) < 1.05 || G.t - t0 > 45;
  });
  $('#tip').classList.remove('on');
  if (Math.hypot(rob.x - DOCK.x, rob.z - DOCK.z) > 1.3) {
    // 다른 데로 갔어도 깜빡깜빡하다 보면 초록 불 앞이다
    G.control = false;
    G.input.x = G.input.y = 0;
    await lids(p, 1, 0.7);
    await wait(1.3);
    rob.place(11.65, -5.9, PI / 2 + 0.15);
    cam.yaw = PI / 2;
    cam.follow(true);
    await lids(p, 0.35, 1.2);
    await wait(0.5);
  }
  p.scene();
  p.weak = 0.3;
  G.battery = 3;
  AU.sfx('glitch', 0.3, 0.7);
  await lids(p, 0.72, 0.7);
  rob.mood = 'sleep';
  await wait(0.7);
  // 슬리퍼 소리가 온다
  const hx = rob.x,
    hz = rob.z;
  cam.shot({
    p0: [hx + 1.0, 0.2, hz + 0.12],
    p1: [hx + 0.92, 0.24, hz + 0.12],
    l0: [hx - 0.5, 0.16, hz],
    d: 6,
    f0: 54,
  });
  lids(p, 0.5, 0.5);
  M.put(...P.inDoor, PI);
  AU.sfx('door_lever', 0.5);
  door.set(1.5);
  await wait(0.6);
  UI.sound('슬리퍼 소리');
  await M.go([P.sill, [10.6, -5.75], [hx - 0.42, hz + 0.02]], 0.8);
  door.set(0);
  M.look(hx, hz);
  await wait(0.45);
  mumPick(p);
  await wait(0.35);
  UI.line('', '끙.', { d: 1.1 });
  AU.sfx('mumble_mom', 0.5, 0.72);
  cam.s.p1.set(hx + 0.92, 0.62, hz + 0.12);
  cam.s.l1.set(hx - 0.4, 0.52, hz);
  cam.s.p0.copy(cam.p);
  cam.s.l0.copy(cam.l);
  cam.s.t = 0;
  cam.s.d = 1.2;
  await carry(p, [hx - 0.12, 0.52, hz], 1.1, { tip: 0.12 });
  await say('엄마', '아이고. 다 와서 또 섰네.', { gap: 0.2 });
  M.mom = 0;
  cam.shot({
    p0: [11.75, 0.4, -6.34],
    p1: [12.0, 0.26, -6.36],
    l0: [DOCK.x, 0.3, DOCK.z + 0.1],
    l1: [DOCK.x, 0.08, DOCK.z + 0.05],
    d: 2.2,
    f0: 54,
  });
  M.go([[DOCK.x - 0.28, DOCK.z + 0.5]], 0.7);
  await carry(p, [DOCK.x - 0.12, 0.34, DOCK.z, DOCK.h], 1.5);
  M.look(DOCK.x, DOCK.z);
  await carry(p, [DOCK.x, 0, DOCK.z], 0.8);
  setDown(p);
  AU.sfx('lock', 0.7);
  AU.sfx('tick', 0.8);
  UI.line('', '딸깍.', { d: 1.3 });
  G.battery = 300;
  await wait(0.8);
  on = false;
  lids(p, 1, 1.6);
  M.a.play('idle');
  M.go([[11.6, -5.8], P.outDoor], 0.8);
  await wait(1.5);
  await p.fade(1, 0.8);
  await wait(0.6);
}
const mumPick = p => {
  p.mom.play('pickup', { once: true, again: true, speed: 1.3 });
};

// 1-2. 상자가 온다
export async function evening(p) {
  const { rob, cam, R, door, M, D, K, house } = p;
  p.stage = 'eve';
  p.scene();
  UI.clear();
  p.light('eve');
  G.running = false;
  G.battery = 300;
  rob.place(DOCK.x, DOCK.z, DOCK.h);
  p.mood = 'neutral';
  rob.mood = 'neutral';
  R.u.lids.value = 0;
  door.set(0, true);
  M.hide();
  D.hide();
  K.hide();
  p.kid.bare(false);
  p.water = 1;
  house.slide.position.z = -6.42;
  rob.update(0.01, { floorY: () => 0 }, cam);
  cam.shot({ p0: [10.55, 0.34, -6.28], p1: [10.75, 0.32, -6.24], l0: [13.0, 0.52, -5.55], d: 7, f0: 52 });
  await p.fade(0, 1.1);
  UI.sound('만화 소리');
  UI.sound('물소리');
  await wait(1.0);
  AU.sfx('door_lever', 0.7);
  UI.sound('문 여는 소리', 'door_creak', 0.5);
  await wait(0.7);
  p.box.visible = true;
  D.put(13.12, -5.48, -PI / 2);
  K.put(9.0, -4.4, 0);
  K.go(
    [
      [9.35, -5.4],
      [11.05, -5.98],
    ],
    1.7,
  ).then(() => K.look(12, -5.6));
  const da = D.go(
    [
      [12.35, -5.62],
      [11.75, -5.62],
    ],
    0.62,
  );
  await wait(2.0);
  p.water = 0;
  cam.shot({ p0: [12.98, 0.3, -5.42], p1: [12.86, 0.3, -5.42], l0: [11.2, 0.26, -5.95], d: 9, f0: 58 });
  M.put(8.6, -5.9, PI / 2);
  const mo = M.go([[9.95, -5.72]], 0.8);
  await say('건우', '뭐야? 내 거야?');
  await say('아빠', '이모가 엄마한테 보낸 거야.');
  await da;
  await mo;
  M.look(11, -5.8);
  cam.shot({ p0: [12.5, 0.24, -6.22], p1: [12.3, 0.24, -6.2], l0: [10.7, 0.24, -5.6], d: 9, f0: 56 });
  await say('건우', '뭔데?');
  await say('엄마', '그냥 집에서 쓰는 거.');
  AU.sfx('door_lever', 0.6);
  door.set(1.5);
  D.go([[10.66, -5.62], P.sill, P.inDoor, [10.75, -3.9]], 0.72);
  K.look(10.6, -5.2);
  await say('건우', '뭔데에.');
  K.go([[10.95, -5.86]], 0.6).then(() => K.look(10.6, -5.1));
  await until(() => D.z > -4.9);
  M.go([[10.45, -5.7], P.sill, P.inDoor, P.desk], 0.85);
  await say('엄마', '건우, 양치했어?');
  await until(() => M.z > -4.75);
  door.set(0);
  await wait(0.45);
  AU.sfx('door_lever', 0.8);
  UI.sound('문 닫히는 소리', 'bump_soft', 0.8, 0.7);
  house.slide.position.z = -5.85;
  cam.shot({ p0: [10.05, 0.22, -6.2], p1: [10.12, 0.22, -6.2], l0: [10.85, 0.2, -5.4], d: 5, f0: 52 });
  K.go([[10.7, -5.52]], 0.5).then(() => K.face(0));
  await wait(2.4);
  p.box.visible = false;
  D.hide();
  // 식탁 이불 밑으로 쏙
  cam.shot({
    p0: [9.6, 0.26, -5.45],
    p1: [8.7, 0.24, -5.5],
    l0: [8.9, 0.16, -5.9],
    l1: [6.9, 0.16, -5.9],
    d: 4.2,
    f0: 56,
  });
  await K.go(
    [
      [9.9, -5.86],
      [7.32, -5.9],
    ],
    1.15,
  );
  AU.sfx('cloth', 0.9);
  UI.sound('이불 스치는 소리');
  const k = p.kid.root;
  await tween(0.45, q => {
    k.position.x = 7.32 - 0.55 * q;
    k.scale.y = 1 - 0.62 * q;
    k.scale.z = 1 + 0.1 * q;
  });
  K.hide();
  k.scale.set(1, 1, 1);
  p.water = 0;
  await wait(0.7);
  await p.fade(1, 0.35);
  await wait(0.15);
  p.fade(0, 0.5);
}

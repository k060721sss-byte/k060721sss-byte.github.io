// 1-12 끝: 조각을 다시 읽고, 건우가 먼지를 제 방으로 민다
import { G, wait, until, tween, wrap } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { DOCK, inKid } from './plan.js';
import { PI, say, carry, setDown, hands } from './hold.js';

export async function push(p) {
  const { K, kid, rob, cam } = p;
  // 맨발이 그대로 서 있다. 발가락이 오므라든다
  cam.shot({ p0: [10.02, 0.1, -5.42], p1: [10.06, 0.095, -5.42], l0: [10.72, 0.06, -5.42], d: 4, f0: 32 });
  await wait(1.2);
  await tween(0.8, k => kid.toes(k));
  await wait(1.4);
  tween(0.4, k => kid.toes(1 - k));
  // 돌아서서 먼지에게 온다. 다가오는 동안은 충전대에서 꿈틀거릴 수 있다
  await wait(0.5);
  dockView(p);
  const come = [
    [11.7, -5.95],
    [12.12, -6.2],
  ];
  await Promise.race([K.go(come, 0.45), wait(9)]);
  p.scene('청소기');
  p.eye = p.tick = null;
  p.weak = 0;
  // 쪼그려 앉는다. 비켜나 있던 먼지는 충전대로 도로 굴러간다
  cam.shot({ p0: [12.98, 0.36, -5.62], l0: [11.9, 0.16, -6.05], d: 9, f0: 40 });
  const a = [rob.x, rob.z, wrap(rob.h - DOCK.h)];
  tween(0.8, k =>
    rob.place(a[0] + (DOCK.x - a[0]) * k, a[1] + (DOCK.z - a[1]) * k, DOCK.h + a[2] * (1 - k)),
  );
  K.face(PI / 2);
  await wait(0.4);
  kid.play('kneel', { once: true, again: true });
  AU.sfx('cloth', 0.4);
  await wait(1.2);
  await piece(p);
  // 두 손이 먼지 밑으로 들어온다. 못 이기고 떨어뜨린다
  cam.shot({ p0: [12.66, 0.36, -5.28], l0: [12.6, 0.2, -6.2], d: 9, f0: 64 });
  p.hh = PI / 2;
  rob.root.position.set(rob.x, 0, rob.z);
  hands(p, 0.05);
  await wait(0.6);
  AU.sfx('mumble_kid', 0.3, 0.8);
  await carry(p, [DOCK.x - 0.06, 0.12, DOCK.z], 0.9, { tip: 0.1 });
  for (let i = 0; i < 7; i++) {
    rob.root.position.x += i % 2 ? 0.012 : -0.012;
    await wait(0.08);
  }
  await carry(p, [DOCK.x - 0.1, 0, DOCK.z], 0.14);
  setDown(p);
  hands(p, -1);
  p.hh = null;
  AU.sfx('bump_hard', 1, 0.8);
  AU.sfx('box_fall', 0.5);
  cam.shake = 0.02;
  UI.line('', '쿵.', { d: 1 });
  await wait(1.3);
  await say('엄마', '건우니?', { far: true, gap: 0.7 });
  await say('건우', '…화장실.', { gap: 0.9 });
  await roll(p);
}
// 충전대에서 보는 복도. 조금은 꿈틀거릴 수 있다
export function dockView(p) {
  p.go(true);
  p.cam.yaw = -PI / 2;
  p.weak = 0.3;
  p.eye = {
    test: () => true,
    shot: { p0: [12.98, 0.4, -5.72], p1: [12.96, 0.39, -5.74], l0: [11.0, 0.24, -5.72], f0: 25 },
  };
  p.tick = () => {
    // 충전기에서 멀어지면 힘이 빠진다
    const r = p.rob,
      d = Math.hypot(r.x - DOCK.x, r.z - DOCK.z);
    p.weak = Math.max(0.0001, 0.3 * (1 - d / 0.75));
    if (p.idle > 1.2 && d > 0.03 && !p.drv) p.drive(DOCK.x, DOCK.z, { v: 0.3 });
    if (p.drv) p.weak = 0.4;
  };
}
// 조각을 꺼내 손전등으로 비춘다
async function piece(p) {
  const { cam, card, tent, den: d } = p,
    L = tent.torch,
    tg = L.target.position,
    lit = async (x, y, z) => {
      const a = tg.clone();
      await tween(0.35, k => tg.set(a.x + (x - a.x) * k, a.y + (y - a.y) * k, a.z + (z - a.z) * k));
    };
  const g = card.g,
    X = DOCK.x - 0.42,
    Z = DOCK.z;
  // 손가락이 먼지 입속으로 들어온다. 가까이 볼 때는 손만 나온다
  p.kid.root.visible = false;
  cam.shot({ p0: [12.6, 0.2, -5.74], l0: [12.62, 0.06, -6.18], d: 9, f0: 48 });
  d.L.visible = d.R.visible = true;
  d.cr.visible = false;
  const hand = (h, x, y, z, ry) => {
    h.position.set(x, y, z);
    h.rotation.set(0.1, ry, 0, 'YXZ');
  };
  d.R.userData.grip(0.4);
  d.L.visible = false;
  await tween(0.9, k => hand(d.R, 12.3 + 0.2 * k, 0.07, Z + 0.02, PI / 2));
  AU.sfx('paper', 0.6, 0.7);
  await wait(0.7);
  g.visible = true;
  card.in = true;
  g.scale.setScalar(1);
  d.L.visible = true;
  // 건우 쪽을 보던 조각을 화면 쪽으로 든다
  g.rotation.y = -0.35;
  card.o.rotation.x = -0.1;
  document.querySelector('#stuck').classList.remove('on');
  await tween(0.8, k => {
    const x = 12.62 + (X - 12.62) * k,
      y = 0.03 + 0.12 * k,
      z = Z + 0.16 * k;
    g.position.set(x, y, z);
    g.scale.setScalar(0.5 + 0.5 * k);
    hand(d.R, x - 0.16, y + 0.05, z, PI / 2);
    hand(d.L, x + 0.02, y - 0.03, z - 0.1, 0.3);
  });
  L.position.set(X - 0.12, 0.46, Z + 0.5);
  tg.set(X, 0.2, Z + 0.16);
  AU.sfx('tick', 0.8);
  tent.on(0.8);
  const near = { p0: [X + 0.14, 0.26, Z + 0.66], l0: [X, 0.215, Z + 0.16], d: 9, f0: 40 },
    dust = { p0: [X - 0.2, 0.24, Z + 0.62], l0: [DOCK.x, 0.05, Z], d: 9, f0: 44 };
  cam.shot(near);
  await wait(1.3);
  await say('건우', '로봇…', { d: 2, gap: 0.6 });
  // 조각, 먼지, 다시 조각
  cam.shot(dust);
  await lit(DOCK.x - 0.05, 0.04, Z);
  await wait(1.8);
  cam.shot(near);
  await lit(X, 0.2, Z + 0.16);
  await wait(1.7);
  await say('건우', '……청소기.', { d: 2.6, gap: 1 });
  AU.sfx('tick', 0.8);
  tent.on(0);
  await wait(1.3);
  // 깜깜한 데서 조각이 도로 들어온다
  cam.shot({ p0: [12.6, 0.2, -5.74], l0: [12.62, 0.06, -6.18], d: 9, f0: 48 });
  const a = g.position.clone();
  await tween(0.9, k => {
    g.position.set(a.x + (12.7 - a.x) * k, a.y + (0.03 - a.y) * k, a.z + (Z - a.z) * k);
    g.scale.setScalar(1 - 0.6 * k);
    hand(d.R, a.x - 0.16 + 0.1 * k, 0.1, Z + 0.05, PI / 2);
  });
  g.visible = false;
  AU.sfx('paper', 0.5, 0.6);
  AU.sfx('gulp', 0.4);
  p.th.stick();
  d.L.visible = d.R.visible = false;
  p.kid.root.visible = true;
  await wait(0.6);
}
// 작은 손 두 개가 등을 민다. 바퀴를 같이 굴리면 가벼워진다
async function roll(p) {
  const { K, kid, rob, cam } = p;
  K.solid = false;
  await K.go([[12.3, -5.85]], 0.6);
  rob.place(rob.x, rob.z, -PI / 2);
  await tween(0.5, k => rob.place(DOCK.x - 0.1 - 0.42 * k, DOCK.z + 0.3 * k, -PI / 2));
  await K.go([[12.8, -5.92]], 0.7);
  K.face(-PI / 2);
  await wait(0.4);
  p.stage = 'push';
  p.kdTo = 1.58;
  const F = K.f;
  K.c.off = true;
  F.forEach(c => (c.off = true));
  p.go(true);
  cam.yaw = -PI / 2;
  p.behind = true;
  let t0 = G.t,
    far = 0;
  K.riding = true;
  p.tick = () => {
    // 손을 놓고 있으면 건우 혼자 민다. 느리다
    const on = p.idle < 0.25;
    p.weak = on ? 0.72 : 0.3;
    // 건우 옆으로 비켜서 본다
    if (!cam.drag) cam.off = 0.62;
    cam.zoom = 1.25;
    if (!on && !p.drv && p.idle > 0.6) p.drive(2.6, -2.6, { v: 0.8, max: 90 });
    const h = rob.h,
      R = kid.root,
      x = rob.x - Math.sin(h) * 0.4,
      z = rob.z - Math.cos(h) * 0.4,
      mv = (rob.real || 0) > 0.05;
    R.position.x += (x - R.position.x) * 0.3;
    R.position.z += (z - R.position.z) * 0.3;
    R.rotation.y = Math.atan2(rob.x - R.position.x, rob.z - R.position.z);
    K.to = R.rotation.y;
    const a = kid.play(mv ? 'walk_snow' : 'look');
    if (a && mv) a.timeScale = Math.max(0.5, rob.real * 1.9);
    p.hh = h;
    hands(p, 0.03);
    AU.loop('snow_glide', mv ? 0.05 + 0.25 * (p.wood || 0) : 0, 0.7);
    // 늦도록 못 가면 건우가 방향을 잡는다
    if (G.t - t0 > 75 && !far) {
      far = 1;
      p.drive(2.6, -2.6, { v: 0.8, force: true, max: 90 });
    }
  };
  t0 = G.t;
  await until(() => inKid(rob.x, rob.z) && rob.x < 3.05);
  p.stopDrive();
  await wait(1.2);
  p.scene('건우 방');
  cam.zoom = 1;
  p.tick = null;
  AU.loop('snow_glide', 0);
  kid.play('look');
  hands(p, -1);
  p.kdTo = 0;
  AU.sfx('bump_soft', 0.4, 0.7);
  K.riding = false;
  await wait(1.6);
}

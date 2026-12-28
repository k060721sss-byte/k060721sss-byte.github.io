// 갖다 주기와 문 앞에서 듣기
import { G, wait, until, tween } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { nearDoor } from './plan.js';
import { PI, say, carry, setDown, hands } from './hold.js';

// 1-3. 갖다 주기
export async function deliver(p) {
  const { rob, cam, den: d, tent, th, wrap: w, K, M, door, sofa } = p;
  p.scene();
  d.down = d.frozen = false;
  d.rest();
  const px = w.x,
    pz = w.z;
  w.busy = true;
  await wait(0.5);
  cam.shot({ p0: [6.72, 0.36, -5.72], p1: [6.6, 0.33, -5.75], l0: [5.8, 0.14, -5.9], d: 5, f0: 56 });
  d.cr.visible = false;
  d.reach(px, pz);
  await wait(0.8);
  AU.sfx('paper', 0.8);
  d.L.userData.grip(0.9);
  const at = (p.S3 = (x, y, z, rx, d1) => {
    const g = w.g,
      a = g.position.clone(),
      r0 = g.rotation.x;
    return tween(d1, k => {
      g.position.set(a.x + (x - a.x) * k, a.y + (y - a.y) * k, a.z + (z - a.z) * k);
      g.rotation.set(r0 + (rx - r0) * k, (PI / 2) * k + w.h * (1 - k), 0, 'YXZ');
    });
  });
  d.move('L', [5.7, 0.215, -5.82], [-0.2, PI / 2, 0]);
  d.move('R', [5.7, 0.215, -5.99], [-0.2, PI / 2, 0]);
  d.R.userData.grip(0.9);
  await at(5.8, 0.22, -5.905, 1.15, 0.7);
  const tg = tent.torch.target.position,
    look = (x, y, z) => {
      const a = tg.clone();
      return tween(0.45, k => {
        tg.set(a.x + (x - a.x) * k, a.y + (y - a.y) * k, a.z + (z - a.z) * k);
      });
    };
  const rx = rob.x,
    rz = rob.z;
  cam.shot({ p0: [6.16, 0.3, -5.72], l0: [5.8, 0.22, -5.905], d: 9, f0: 50 });
  await look(5.82, 0.2, -5.9);
  await wait(1.5);
  cam.shot({ p0: [5.95, 0.26, -5.55], l0: [rx, 0.06, rz], d: 9, f0: 56 });
  await look(rx, 0.03, rz);
  await wait(1.5);
  cam.shot({ p0: [6.16, 0.3, -5.72], l0: [5.8, 0.22, -5.905], d: 9, f0: 46 });
  await look(5.82, 0.2, -5.9);
  await wait(1.2);
  cam.shot({ p0: [6.72, 0.34, -5.72], p1: [6.64, 0.32, -5.74], l0: [5.8, 0.15, -5.9], d: 7, f0: 56 });
  await say('건우', '이거 너잖아.');
  await wait(1.9);
  await say('건우', '…아닌데. 얘가 더 얇은데.', { gap: 0.5 });
  tent.on(0);
  AU.sfx('tick', 0.7);
  await wait(0.7);
  for (let i = 0; i < 4; i++) {
    AU.sfx('paper', 0.8, 0.8 + i * 0.12);
    await tween(0.32, k => {
      w.g.scale.set(1 - 0.2 * (i + k), 1 + 1.2 * (i + k), 1 - 0.19 * (i + k));
      w.g.rotation.y += 0.05;
    });
  }
  await say('건우', '이거 엄마가 보면 안 돼. 네가 먹어.');
  d.move('L', [rx - 0.27, 0.07, rz + 0.04], [0.2, PI / 2, 0]);
  d.move('R', [rx - 0.3, 0.06, rz - 0.06], [0.1, PI / 2, 0]);
  await at(rx - 0.16, 0.05, rz, 1.4, 0.6);
  await tween(0.35, k => {
    w.g.scale.multiplyScalar(0.9);
    w.g.position.x = rx - 0.16 + 0.1 * k;
  });
  w.g.visible = false;
  w.in = true;
  AU.sfx('gulp', 0.9);
  AU.sfx('paper', 0.5, 0.6);
  th.stick();
  await wait(0.8);
  d.rest();
  await wait(0.4);
  // 건우가 이불 밖으로 나간다. 거실 불은 꺼져 있다
  AU.sfx('cloth', 0.9);
  await p.fade(1, 0.45);
  d.show(false);
  tent.on(0);
  sofa.visible = false;
  M.hide();
  door.set(0, true);
  p.water = 0;
  p.leak(1);
  p.light('night');
  p.kid.bare(true);
  p.gate.off = true;
  const cs = p.cat;
  if (cs.root.position.z > -5.05) cs.at(7.45, -6.0, 0.3);
  p.free.catHome(true);
  K.mute = false;
  K.put(7.25, -5.9, PI / 2);
  rob.place(6.35, -5.9, PI / 2);
  p.mood = 'neutral';
  cam.yaw = PI / 2;
  p.stage = 'follow';
  p.go(true);
  await p.fade(0, 0.7);
  K.go(
    [
      [9.3, -5.86],
      [10.45, -5.72],
      [10.66, -5.46],
    ],
    0.66,
  ).then(() => K.face(0));
  await until(() => nearDoor(rob.x, rob.z, 1.3) && !K.path.length);
  await listen(p);
}
async function listen(p) {
  const { rob, cam, K } = p;
  p.scene();
  if (p.stuck) p.free.unstick();
  const o = { far: true, skip: true, gap: 0.25 };
  rob.auto = { x: 10.12, z: -5.8, v: 0.4, r: () => {} };
  const t = G.t;
  await until(() => !rob.auto || G.t - t > 2.2);
  rob.auto = null;
  rob.place(10.12, -5.8, 0.9);
  rob.lampK = 0.015;
  cam.shot({
    p0: [9.72, 0.24, -6.22],
    p1: [9.98, 0.19, -6.1],
    l0: [10.55, 0.15, -5.35],
    l1: [10.62, 0.11, -5.38],
    d: 26,
    f0: 52,
  });
  await wait(0.7);
  await say('엄마', '저거 내일 내놓자.', o);
  await say('아빠', '내일?', o);
  await say('엄마', '가전은 목요일에만 가져가잖아. 내일 놓치면 또 일주일이야. 두 대를 어디다 놔.', o);
  await say('아빠', '건우한테는.', o);
  await say('엄마', '…당신이 말해.', o);
  await say('아빠', '왜 내가.', o);
  await say('엄마', '나는 아까도 양치로 뭐라 그랬잖아.', o);
  await say('아빠', '좀 그렇다. 건우 기어다닐 때부터 있었는데.', o);
  await say('엄마', '나도 알아. 근데 나 허리 아파, 여보. 이거 드는 거 나밖에 없어.', o);
  await say('엄마', '식탁에 저 이불도 내일 걷자. 며칠째야.', o);
  await say('아빠', '걷으면 울걸.', o);
  cam.shot({ p0: [9.98, 0.1, -5.33], p1: [10.02, 0.095, -5.33], l0: [10.68, 0.055, -5.4], d: 3, f0: 32 });
  await tween(0.8, k => p.kid.toes(k));
  await wait(1.0);
  tween(0.4, k => p.kid.toes(1 - k));
  // 들어 올리다가 떨어뜨린다
  const mv = K.go([[10.44, -5.66]], 0.5);
  cam.shot({ p0: [9.55, 0.3, -6.2], l0: [10.25, 0.2, -5.75], d: 9, f0: 56 });
  await mv;
  K.look(10.12, -5.8);
  await wait(0.3);
  p.kid.play('kneel', { once: true });
  p.hh = Math.atan2(rob.x - K.x, rob.z - K.z);
  hands(p, 0.06);
  await wait(0.5);
  AU.sfx('mumble_kid', 0.3, 0.8);
  await carry(p, [10.14, 0.13, -5.8], 0.9, { tip: 0.1 });
  for (let i = 0; i < 6; i++) {
    rob.root.position.x += i % 2 ? 0.012 : -0.012;
    await wait(0.08);
  }
  await carry(p, [10.12, 0, -5.8], 0.14);
  setDown(p);
  hands(p, -1);
  p.hh = null;
  AU.sfx('bump_hard', 1, 0.8);
  AU.sfx('box_fall', 0.5);
  cam.shake = 0.02;
  UI.line('', '쿵.', { d: 1 });
  await wait(1.1);
  await say('엄마', '건우니?', { far: true });
  await say('건우', '…화장실.', { gap: 0.5 });
  // 두 손으로 민다. 제 방 쪽으로
  K.solid = false;
  await K.go([[10.52, -5.84]], 0.5);
  K.face(-PI / 2);
  rob.h = -PI / 2;
  const push = async (pts, v) => {
    for (const [x, z] of pts) {
      const dx = x - rob.x,
        dz = z - rob.z,
        L = Math.hypot(dx, dz),
        h = Math.atan2(dx, dz),
        h0 = rob.h;
      let e = h - h0;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      const a = [rob.x, rob.z];
      await tween(
        L / v,
        k => {
          rob.h = h0 + e * Math.min(1, k * 2);
          rob.x = a[0] + dx * k;
          rob.z = a[1] + dz * k;
          rob.root.position.set(rob.x, 0, rob.z);
          rob.root.rotation.set(0, rob.h, 0);
          K.a.root.position.set(rob.x - Math.sin(rob.h) * 0.4, 0, rob.z - Math.cos(rob.h) * 0.4);
          K.a.root.rotation.y = rob.h;
          K.sync();
          hands(p, 0.03);
        },
        k => k,
      );
    }
  };
  rob.lampK = 0.7;
  p.held = true;
  p.kid.play('walk_snow');
  p.kid.act.timeScale = 0.8;
  AU.loop('snow_glide', 0.25, 0.7);
  cam.shot({
    p0: [8.55, 0.22, -6.12],
    p1: [8.0, 0.22, -6.05],
    l0: [10.0, 0.1, -5.85],
    l1: [8.9, 0.1, -5.7],
    d: 4.6,
    f0: 52,
  });
  await push(
    [
      [9.5, -5.86],
      [8.85, -5.4],
    ],
    0.42,
  );
  await p.fade(1, 0.4);
  rob.x = 5.7;
  rob.z = -2.95;
  rob.h = -PI / 2;
  cam.shot({
    p0: [6.9, 0.34, -2.35],
    p1: [5.7, 0.3, -2.45],
    l0: [5.4, 0.14, -2.95],
    l1: [3.6, 0.12, -2.88],
    d: 5.4,
    f0: 50,
  });
  p.fade(0, 0.5);
  await push(
    [
      [4.9, -2.9],
      [3.3, -2.86],
    ],
    0.44,
  );
  AU.loop('snow_glide', 0);
  await p.fade(1, 0.9);
  hands(p, -1);
  p.held = false;
  await wait(0.6);
  p.end();
}

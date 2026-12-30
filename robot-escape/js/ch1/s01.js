// 1-1 다섯 시, 1-2 얼음이라 못 가
import * as T from '../../vendor/lib.js';
import { G, $, wait, until, tween } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P } from './plan.js';
import { PI, say, lids } from './hold.js';
import { mat, box } from './mats.js';

const SX = 4.82,
  SZ = -1.6,
  FX = 5.3; // 소파에 앉은 건우와 그 발밑
const CHOP = { x: 7.95, z: -7.4, v: 0.7, gap: [0.24, 0.34], rest: 1.1 };
const crumb = (p, x, z, y = 0.42) => {
  const i = p.th.add('crumb', x, z, x * 9 + z);
  if (y) {
    i.busy = true;
    const y0 = i.g.position.y;
    AU.sfx('crunch', 0.8);
    tween(
      0.32,
      k => (i.g.position.y = y0 + y * (1 - k)),
      k => k * k,
    ).then(() => {
      i.busy = false;
    });
  }
  return i;
};
export function prep1(p) {
  p.light(0);
  p.M.put(...P.sink, PI);
  p.cat.root.visible = false;
}
const sitKid = p => {
  p.K.put(SX, SZ, PI / 2);
  p.K.sit({ y: 0.36, sh: 1.4, swing: 0.22 }, 0);
};
// 가까이 가면 발이 올라간다
const lift = p => () => {
  const K = p.K,
    n = Math.hypot(p.rob.x - FX, p.rob.z - SZ) < 0.72;
  if (!K.P || K.fr) return;
  K.P.leg = n
    ? [
        { th: -1.62, sh: 0.45 },
        { th: -1.62, sh: 0.6 },
      ]
    : null;
  K.P.swing = n ? 0.03 : 0.22;
  if (n && !p.footSaid) {
    p.footSaid = true;
    UI.line('건우', '발 들었어.');
  }
};
export async function five(p) {
  const { rob, cam, th, teach, noise } = p;
  prep1(p);
  sitKid(p);
  rob.place(6.35, -2.78, -0.75);
  cam.yaw = -0.75;
  p.R.u.lids.value = 1;
  crumb(p, 5.34, -1.66, 0);
  noise.chop = CHOP;
  noise.munch = { x: SX, z: SZ, v: 0.35, gap: [0.8, 1.7], rest: 2 };
  p.go(true);
  const x0 = rob.x,
    z0 = rob.z;
  AU.sfx('ding', 0.9);
  UI.sound('띠링');
  await lids(p, 0, 1.1);
  UI.sound('만화 소리');
  UI.sound('도마 소리');
  await wait(0.8);
  say('엄마', '먼지야, 소파 앞에 좀. 건우가 또 흘렸어.', { far: true });
  $('#tip').classList.add('on');
  p.tick = lift(p);
  until(() => Math.hypot(rob.x - x0, rob.z - z0) > 0.35).then(() => $('#tip').classList.remove('on'));
  let cur = th.list.find(i => i.type === 'crumb');
  // 부스러기 셋. 세 번째에는 레고가 섞여 있다
  for (let n = 0; n < 3; n++) {
    await until(() => {
      if (th.near() === cur && !teach.on.eat) teach.call('eat');
      // 오래 손을 놓으면 먼지가 스스로 가서 먹는다
      if (p.idle > 20 && !p.drv && !cur.in) {
        p.idle = 1;
        p.drive(cur.x, cur.z, { v: 0.35, max: 14 });
      }
      if (p.drv && th.near() === cur) {
        p.stopDrive();
        teach.show('eat');
        p.gulp();
      }
      return cur.in;
    });
    if (n === 2) break;
    await wait(0.7);
    if (n === 0) {
      cur = crumb(p, 5.36, -1.3);
      await wait(0.5);
      UI.line('건우', '여기도.');
    } else {
      await wait(0.5);
      UI.line('', '킥킥', { d: 1.5 });
      AU.sfx('mumble_kid', 0.4, 1.5);
      await wait(0.5);
      cur = crumb(p, 5.44, -1.9);
    }
  }
  // 레고가 먼지통에 들어 있다
  const L = p.lego;
  if (!th.slot.includes(null)) p.th.spit(2);
  L.in = true;
  L.g.visible = false;
  th.slot[th.slot.indexOf(null)] = L;
  th.draw();
  AU.sfx('rattle', 1);
  UI.sound('달그락');
  await wait(0.9);
  await say('건우', '어! 그거 내 레고야. 퉤 해, 퉤.', { gap: 0 });
  teach.call('spit');
  let at = G.t;
  await until(() => {
    if (L.in && G.t - at > 9 && p.idle < 9) {
      at = G.t;
      UI.line('건우', '어! 그거 내 레고야. 퉤 해, 퉤.');
    }
    if (L.in && p.idle > 20) {
      p.idle = 1;
      p.spit(th.slot.indexOf(L));
    }
    return !L.in;
  });
  await wait(0.8);
  await say('건우', '으, 먼지 묻었어.');
}
export function prep2(p) {
  prep1(p);
  sitKid(p);
  p.noise.chop = CHOP;
  p.noise.munch = { x: SX, z: SZ, v: 0.35, gap: [0.8, 1.7], rest: 2 };
  p.th.move(p.lego, 5.9, -2.3);
  p.rob.place(6.0, -1.9, -PI / 2);
  p.cam.yaw = -PI / 2;
  p.go(true);
}
const rag = p => {
  if (p.rag) return p.rag;
  const g = new T.Group(),
    m = mat(0xf2efe6, 1);
  g.add(box(0.13, 0.012, 0.1, m, 0, 0, 0), box(0.02, 0.013, 0.1, mat(0xd2604e, 1), 0.04, 0.001, 0));
  p.house.scene.add(g);
  return (p.rag = g);
};
export async function ice(p) {
  const { rob, K, M, cam, teach, noise } = p;
  // 발을 내린다. 부스러기는 발 사이에 떨어진다
  p.tick = null;
  K.P.leg = null;
  K.P.swing = 0.06;
  K.P.sh = 1.5;
  let bump = false,
    t0 = G.t;
  p.onHit = h => {
    if (/^kid/.test(h.tag || '')) bump = true;
  };
  crumb(p, 5.36, -1.86);
  await wait(0.5);
  crumb(p, 5.2, SZ + 0.02);
  await until(() => {
    if (p.idle > 14 && !p.drv) {
      p.idle = 1;
      p.drive(FX, SZ, { v: 0.4, max: 8 });
    }
    const d = Math.hypot(rob.x - FX, rob.z - SZ);
    return bump || (d < 0.3 && G.t - t0 > 2) || (G.t - t0 > 26 && d < 1.4) || G.t - t0 > 60;
  });
  p.onHit = null;
  p.stopDrive();
  // 저절로 한 번 눌린다
  p.beep(0, true);
  await teach.self('s1');
  // 여기부터 이야기. 멈춘 발과 부엌의 엄마를 번갈아 본다
  p.onBeep = () => {};
  p.scene('얼음');
  const feet = { p0: [6.4, 0.3, -2.3], p1: [6.2, 0.29, -2.2], l0: [5.15, 0.32, -1.62], d: 5, f0: 42 },
    sink = { p0: [8.95, 0.34, -5.75], p1: [8.85, 0.33, -5.85], l0: [7.98, 0.4, -7.1], d: 6, f0: 42 };
  cam.shot(feet);
  noise.munch = null;
  K.P.leg = [
    { th: -1.75, sh: 0.25 },
    { th: -1.45, sh: 0.9 },
  ];
  K.P.swing = 0;
  await say('건우', '얼음!', { gap: 0.2 });
  K.fr = true;
  await wait(1.2);
  cam.shot(sink);
  await wait(0.4);
  await say('엄마', '건우야, 와서 상 좀 닦아.');
  cam.shot({ ...feet, p0: [6.0, 0.22, -1.95], p1: [5.95, 0.22, -1.9], f0: 40 });
  await say('건우', '나 지금 얼음이라 못 가.', { gap: 0.2 });
  cam.shot(sink);
  await wait(0.8);
  noise.chop = null;
  UI.sound('도마 소리가 멈춘다');
  await wait(1.4);
  await say('엄마', '…먼지야, 땡 해 줘.', { gap: 0.2 });
  cam.yaw = Math.atan2(SX - rob.x, SZ - rob.z);
  p.go(true);
  teach.call('s2');
  let ok = false,
    end = G.t + 15;
  p.onBeep = k => {
    if (k) ok = true;
    else {
      end = Math.max(end, G.t + 9);
      K.P.leg = [
        { th: -1.85, sh: 0.05 },
        { th: -1.75, sh: 0.1 },
      ];
      wait(1.4).then(() => !ok && UI.line('건우', '이미 얼음이야!'));
    }
  };
  await until(() => ok || G.t > end);
  p.onBeep = null;
  if (ok) await wait(1.5);
  teach.stop();
  p.scene('땡');
  cam.shot({ ...feet, d: 3 });
  await wait(0.4);
  K.fr = false;
  K.P.leg = null;
  AU.sfx('cloth', 0.6);
  await say('건우', ok ? '아, 먼지야아.' : '다리 아파. 땡이야, 땡.');
  // 소파에서 내려와 터덜터덜
  const x0 = K.x,
    R = p.kid.root;
  tween(0.7, k => (R.position.x = x0 + 0.5 * k));
  await K.stand(0.7);
  AU.sfx('bump_soft', 0.5);
  const walk = K.to2(...P.wipe, 0.72);
  await wait(1.5);
  // 부엌까지 따라가며 듣는다
  p.go(true);
  await walk;
  K.look(6.75, -5.4);
  await wait(0.5);
  const g = rag(p);
  g.visible = true;
  K.arms = { upperarm_R: -1.1, forearm_R: -0.5 };
  const rg = (x, y, z) => g.position.set(x, y, z);
  AU.sfx('cloth', 0.8);
  await tween(0.9, k => rg(6.88 - 0.22 * Math.sin(k * 6), 0.785, -5.46 + 0.1 * k));
  // 닦은 것이 바닥으로 다 떨어진다
  for (const [x, z] of [
    [7.16, -5.05],
    [6.86, -4.78],
    [6.62, -5.02],
  ])
    crumb(p, x, z, 0.7);
  p.ragOn = true;
  const hang = () => {
    if (!p.ragOn) return;
    p.kid.n.hand_R.getWorldPosition(g.position);
    g.position.y -= 0.04;
    g.rotation.set(1.3, K.h, 0);
  };
  p.tick = hang;
  K.arms = null;
  await wait(0.6);
  await say('건우', '먼지야, 여기.');
  M.face(-0.6);
  await say('엄마', '그게 닦은 거야?', { far: true });
  await say('건우', '먼지가 닦잖아.');
  M.face(PI);
  noise.chop = CHOP;
  // 슬금슬금 먼지 쪽으로
  t0 = G.t;
  while (G.t - t0 < 9) {
    const [x, z] = p.front(0.85);
    if (Math.hypot(K.x - x, K.z - z) < 0.3) break;
    K.to2(x, z, 0.75);
    await wait(0.7);
  }
  K.path = [];
  K.look(rob.x, rob.z);
  ok = false;
  p.onBeep = k => {
    if (!k) ok = true;
  };
  teach.call('s1');
  await say('건우', '먼지야, 얼음. 얼음 한 번만 더.', { gap: 0 });
  end = G.t + 24;
  await until(() => ok || G.t > end);
  p.onBeep = null;
  teach.stop();
  if (ok) {
    await wait(1.5);
    p.kid.play('walk_snow');
    await wait(0.25);
    K.fr = true;
    K.freeze(true);
    noise.chop = null;
    ok = false;
    p.onBeep = k => {
      if (k) ok = true;
      else wait(1.4).then(() => !ok && UI.line('건우', '이미 얼음이야!'));
    };
    await say('건우', '얼음! 엄마, 나 또 얼음이야!');
    await say('엄마', '둘 다 혼난다.', { far: true, gap: 0 });
    end = G.t + 16;
    if (!ok) teach.call('s2', false);
    await until(() => ok || G.t > end);
    p.onBeep = null;
    teach.stop();
    if (ok && K.fr) await wait(0.8);
    K.freeze(false);
    if (!ok) UI.line('건우', '다리 아파. 땡이야, 땡.');
  }
  p.ice = true;
  noise.chop = CHOP;
  await wait(0.5);
  await K.to2(7.25, -6.75, 0.8);
  p.tick = null;
  p.ragOn = false;
  g.visible = false;
}

// 1-3 상자, 1-4 문 밑
import { G, wait, until } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P } from './plan.js';
import { PI, say } from './hold.js';

const far = { far: true };
export function prep3(p) {
  p.light(0);
  p.ice = true;
  p.M.put(...P.sink, PI);
  p.K.put(7.25, -6.75, PI);
  p.rob.place(7.3, -4.2, 0.8);
  p.cam.yaw = 0.8;
  p.go(true);
}
// 커다란 상자가 온다
export async function parcel(p) {
  const { M, D, K, teach, noise } = p;
  await wait(1.2);
  AU.sfx('pad', 0.7 * p.near(13, -5.8) + 0.2);
  UI.sound('띠리릭');
  await wait(0.9);
  p.house.slide.position.z = -6.42;
  AU.sfx('door_creak', 0.6);
  p.box.visible = true;
  D.put(12.95, -5.5, -PI / 2);
  D.v = 0.62;
  D.arms = { upperarm_L: -0.7, upperarm_R: -0.7, forearm_L: -0.7, forearm_R: -0.7 };
  p.tick = () => {
    // 상자 밑에서 구두가 비틀거린다
    p.dad.root.rotation.z = Math.sin(G.t * 2.6) * 0.035;
  };
  const da = D.go(
    [
      [12.2, -5.72],
      [11.75, -5.6],
    ],
    0.5,
  );
  noise.chop = null;
  await say('아빠', '나 왔어. 여보, 이거 어디다…', far);
  const mo = M.to2(9.98, -6.16, 0.9);
  const ka = K.to2(11.02, -5.98, 1.7);
  // 건우가 뛰어간다. 따라가려면 빨리 달려야 한다
  teach.call('boost', false);
  wait(9).then(() => teach.now === 'boost' && teach.stop());
  await say('엄마', '어, 안방에. 안방에.', far);
  await Promise.race([Promise.all([da, ka]), wait(9)]);
  K.look(12, -5.6);
  await say('건우', '내 거야?');
  await say('아빠', '이모가 엄마한테 보낸 거야.');
  await say('건우', '근데 왜 안방에 넣어?');
  await Promise.race([mo, wait(6)]);
  M.look(11, -5.8);
  await say('엄마', '엄마 거니까.');
  K.to2(11.45, -6.12, 0.6).then(() => K.look(10.7, -5.3));
  await say('건우', '크리스마스인데 엄마 거야?', { gap: 0.9 });
  AU.sfx('mumble_dad', 0.5, 0.7);
  UI.line('', '흠, 흠.', { d: 1.4 });
  await wait(1.2);
  p.gate.off = false;
  p.gateSay = ['아빠', '어어, 먼지야. 아빠 넘어져.'];
  p.open(p.door);
  await Promise.race([D.go([[10.66, -5.62], P.sill, P.inDoor, [11.2, -3.9]], 0.6), wait(14)]);
  await wait(0.4);
  p.box.visible = false;
  p.gift.visible = true;
  D.arms = null;
  AU.sfx('box_fall', 0.45 * p.near(11.5, -4));
  await wait(0.7);
  D.v = 0.85;
  D.go([P.inDoor, P.sill, [10.62, -5.66]], 0.85);
  await until(() => D.z < -5.4 || !D.path.length);
  p.tick = null;
  p.dad.root.rotation.z = 0;
  p.gateSay = null;
  await p.shut(p.door);
  p.gate.off = true;
  UI.sound('문 닫히는 소리');
  p.house.slide.position.z = -5.85;
}
export function prep4(p) {
  prep3(p);
  p.gift.visible = true;
  p.M.put(9.98, -6.16, PI / 2);
  p.D.put(10.62, -5.66, -PI / 2);
  p.K.put(11.3, -6.0, 0);
  p.rob.place(9.3, -5.0, 1.8);
  p.cam.yaw = 1.8;
}
// 납작 엎드린다. 무릎을 꿇고 고개를 바닥에 댄다
async function bow(p, v) {
  const K = p.K;
  if (v) {
    p.kid.play('kneel', { once: true, again: true, speed: 1.5 });
    p.kid.cap.visible = true;
    AU.sfx('cloth', 0.5);
  }
  const a = K.bow || 0,
    t = G.t;
  await until(() => {
    const k = Math.min(1, (G.t - t) / 0.7);
    K.bow = a + ((v ? 1 : 0) - a) * k;
    return k >= 1;
  });
  if (!v) {
    K.bow = 0;
    p.kid.cap.visible = false;
    p.kid.play('look');
  }
}
export async function under(p) {
  const { M, D, K, rob } = p;
  M.to2(7.7, -6.9, 0.85).then(() => M.face(PI));
  D.to2(8.5, -6.55, 0.85).then(() => D.look(7.7, -6.9));
  await wait(1.6);
  await K.to2(10.62, -5.5, 0.6);
  K.face(0);
  await wait(0.6);
  // 까치발
  K.y0 = 0.035;
  K.arms = { upperarm_R: -2.5, forearm_R: -0.4 };
  for (let i = 0; i < 4; i++) {
    AU.sfx('door_lever', 0.6 * p.near(10.6, -5.2), 1.3 + (i % 2) * 0.15);
    await wait(i === 1 ? 0.7 : 0.35);
  }
  UI.sound('손잡이가 달그락거린다');
  await wait(0.4);
  K.y0 = 0;
  K.arms = null;
  await wait(0.5);
  await bow(p, true);
  await wait(0.9);
  await say('건우', '안 보여.');
  await bow(p, false);
  await K.go([[10.16, -5.62]], 0.5);
  K.face(0.75);
  await wait(0.3);
  await bow(p, true);
  // 틈에 가까이 가면 안이 조금 보인다
  let seen = 0;
  p.eye = {
    test: (r, on) => Math.abs(r.x - 10.68) < (on ? 0.42 : 0.34) && r.z > (on ? -5.68 : -5.6) && r.z < -5.2,
    shot: { p0: [10.4, 0.017, -5.2], p1: [10.46, 0.017, -5.19], l0: [11.95, 0.055, -2.6], f0: 34 },
  };
  await say('건우', '너는 낮으니까 보이지?', { gap: 0 });
  let t0 = G.t,
    said = G.t;
  await until(() => {
    if (p.eyed) seen += 1 / 60;
    if (!p.eyed && G.t - said > 14 && G.t - t0 < 32) {
      said = G.t;
      UI.line('건우', '너는 낮으니까 보이지?');
    }
    if (p.idle > 13 && !p.drv && !p.eyed) {
      p.idle = 1;
      p.drive(10.74, -5.44, { v: 0.42 });
    }
    return (p.eyed && p.eyeT > 2.4) || G.t - t0 > 48;
  });
  if (seen) {
    let k = -1;
    p.onBeep = b => {
      k = b;
    };
    await say('건우', '뭐야? 뭐 보여?', { gap: 0 });
    t0 = G.t;
    await until(() => k >= 0 || G.t - t0 > 2.6);
    p.onBeep = null;
    if (k === 1) await wait(1.8);
    if (k !== 0) p.beep(0, true);
    await wait(2.2);
    await say('건우', '…장애물이야?', { gap: 0.6 });
  }
  M.to2(9.72, -5.9, 0.9);
  await until(() => M.x > 9.4 || !M.path.length);
  await say('엄마', '거기서 뭐 해.');
  p.eye = null;
  await bow(p, false);
  K.look(M.x, M.z);
  M.look(K.x, K.z);
  await say('건우', '먼지가 여기 청소하고 싶대.');
  M.look(rob.x, rob.z);
  await say('엄마', '먼지가?');
  await say('건우', '응. 말했어.', { gap: 0.7 });
  await say('엄마', '…여기는 됐어. 밥 먹자. 식탁에 이불 좀 걷어.');
  M.to2(7.75, -6.85, 0.8).then(() => M.face(PI));
  await say('건우', '안 돼. 내 집이야.');
  await say('엄마', '며칠째야, 저게.', far);
  D.to2(7.6, -4.3, 0.8);
  await say('아빠', '그냥 상 펴자, 여보.', far);
  // 가다가 돌아본다
  await Promise.race([K.go([[9.1, -5.86]], 0.55), wait(9)]);
  K.look(10.6, -5.3);
  await wait(1.0);
  await say('건우', '내 거다.', { gap: 0.8 });
}

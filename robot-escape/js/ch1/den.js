// 이불 밑: 건우를 만나고, 얼음과 땡을 배운다
import { G, $, wait, until, tween } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { KID } from './plan.js';
import { PI, say } from './hold.js';

// 이불 밑
export async function den(p) {
  const { rob, cam, den: d, tent } = p;
  p.scene();
  p.free.pause(true);
  rob.auto = { x: 6.22, z: -5.9, v: 0.4, r: () => {} };
  await until(() => !rob.auto || G.t > p.free.now + 3);
  rob.auto = null;
  rob.place(6.22, -5.9, -PI / 2);
  cam.shot({ p0: [6.72, 0.36, -5.8], p1: [6.66, 0.33, -5.82], l0: [5.7, 0.15, -5.9], d: 7, f0: 58 });
  p.mood = 'neutral';
  await wait(0.6);
  d.giggle = true;
  await say('건우', '어떻게 알았어? 아빠도 못 찾았는데.');
  d.giggle = false;
  // 물통에 이름을 쓰다가 먼지를 뒤집는다
  d.move('R', [5.6, 0.14, -6.1], [0.2, PI + 0.5, 0]);
  for (let i = 0; i < 3; i++) {
    AU.sfx('crayon', 0.6, 1.1);
    await wait(0.42);
    d.move('R', [5.6, 0.13 + (i % 2) * 0.02, -6.1 + 0.01 * i]);
  }
  d.fast = 9;
  d.move('L', [6.02, 0.07, -5.7], [0.1, PI / 2 + 0.5, 0]);
  d.move('R', [6.02, 0.07, -6.1], [0.1, PI / 2 - 0.5, 0]);
  await wait(0.5);
  AU.sfx('cloth', 0.7);
  const v = { a: 0 };
  cam.shot({ p0: [6.3, 0.11, -5.9], l0: [5.62, 0.24, -5.9], d: 9, f0: 66, hand: 0.002 });
  cam.s.fn = (P1, L) => {
    cam.s.up = { x: 0, y: Math.cos(v.a), z: Math.sin(v.a) };
    P1.y = 0.11 + 0.09 * Math.sin(v.a / 2);
    L.y = 0.22 + 0.16 * Math.sin(v.a / 2);
  };
  p.held = true;
  rob.root.visible = false;
  tween(0.9, k => {
    v.a = PI * k;
  });
  await wait(1.0);
  AU.sfx('bump_soft', 0.6); // 뒤집힌 먼지의 눈으로 본다
  const scr = async n => {
    for (let i = 0; i < n; i++) {
      AU.sfx('crayon', 0.9, 0.8 + (i % 3) * 0.12);
      d.move('R', [6.02 + 0.03 * (i % 2), 0.2 + 0.02 * (i % 3), -5.98 + 0.05 * (i % 2)], [-0.2, PI / 2, PI]);
      await wait(0.34);
    }
  };
  d.move('L', [5.98, 0.12, -5.7], [0, PI / 2 + 0.3, PI]);
  const s1 = scr(20);
  await say('건우', '간지러워? 가만있어. 건, 우, 꺼. 아빠 번호는 나 외웠어. 공일공…', { d: 5.6 });
  await s1;
  d.move('R', [6.0, 0.1, -6.12], [0.1, PI / 2 - 0.5, 0]);
  d.move('L', [6.0, 0.1, -5.68], [0.1, PI / 2 + 0.5, 0]);
  await wait(0.3);
  await tween(0.8, k => {
    v.a = PI * (1 + k);
  });
  rob.root.visible = true;
  p.held = false;
  AU.sfx('bump_soft', 0.7);
  cam.shot({ p0: [6.7, 0.3, -5.7], l0: [5.86, 0.1, -5.92], d: 9, f0: 54 });
  await wait(0.5);
  // 크레파스가 범퍼를 건드린다
  d.move('L', [5.76, 0.13, -5.72], [0.25, PI / 2 + 0.3, 0]);
  d.fast = 7;
  d.move('R', [5.86, 0.085, -5.93], [0.1, PI / 2, 0]);
  await wait(0.55);
  AU.sfx('tick', 0.9);
  d.move('R', [5.885, 0.085, -5.93]);
  await wait(0.25);
  UI.cls('nosnd', false);
  const b1 = $('#bS1'),
    b2 = $('#bS2');
  b2.style.visibility = 'hidden';
  UI.mode('play');
  G.control = false;
  b1.classList.add('dn');
  rob.mood = 'warn';
  await say('먼지', '장애물이 감지되었습니다.');
  b1.classList.remove('dn');
  rob.mood = 'neutral';
  d.frozen = true;
  await say('건우', '얼음!', { gap: 0.3 });
  b2.style.visibility = '';
  b2.classList.add('call');
  let ok = 0,
    t = G.t,
    t0 = G.t;
  p.onBeep = k => {
    if (k) ok = 1;
    else t = G.t - 5;
  };
  UI.line('건우', '빨리. 나 팔 아파.');
  await until(() => {
    if (!ok && G.t - t > 6.5 && G.t - t0 < 24) {
      t = G.t;
      UI.line('건우', '빨리. 나 팔 아파.');
    }
    return ok || G.t - t0 > 27;
  });
  b2.classList.remove('call');
  p.onBeep = null;
  d.frozen = false;
  if (ok) {
    await wait(1.5);
    d.rest();
    await say('건우', '땡!', { gap: 0.3 });
  } else await fall(p);
  // 엄마가 찾는다
  p.scene();
  cam.shot({ p0: [6.62, 0.3, -5.76], p1: [6.56, 0.27, -5.8], l0: [5.7, 0.16, -5.9], d: 12, f0: 58 });
  await say('엄마', '건우야! 양치하라니까!', { far: true });
  AU.sfx('tick', 0.7);
  tent.on(0);
  d.fast = 9;
  d.move('R', [KID.x + 0.28, 0.14, KID.z - 0.07]);
  const step = async (n, a, b) => {
    for (let i = 0; i < n; i++) {
      AU.sfx('slipper', a + ((b - a) * i) / n, 0.95 + (i % 2) * 0.08);
      await wait(0.52);
    }
  };
  await wait(0.6);
  UI.sound('슬리퍼 소리');
  await step(5, 0.3, 1);
  await step(3, 0.9, 0.4);
  await wait(0.8);
  await step(3, 0.4, 1);
  await say('엄마', '건우야! …얘 어디 갔어?', { far: true });
  await say('아빠', '몰라.', { far: true });
  await step(6, 0.9, 0.1);
  await wait(0.5);
  d.giggle = true;
  UI.line('', '킥킥', { d: 1.6 });
  AU.sfx('mumble_kid', 0.4, 1.5);
  await wait(1.7);
  d.giggle = false;
  tent.on(0.55);
  d.move('L', [5.93, 0.12, -5.76], [0.2, PI / 2, 0.3]);
  await say('건우', ASK, { gap: 0.2 });
  tent.on(1);
  d.fast = 6;
  d.rest();
  rob.place(rob.x, rob.z, -PI / 2);
  cam.yaw = -PI / 2;
  p.go(true);
  p.free.pause(false);
}
export const ASK = '안방에 있는 상자, 뭔지 보고 와. 너는 들어가도 되잖아.';
export async function fall(p) {
  const d = p.den;
  d.frozen = false;
  d.down = true;
  AU.sfx('cloth', 0.9);
  AU.sfx('bump_soft', 0.8, 0.8);
  d.move('L', [5.62, 0.05, -5.72]);
  d.move('R', [5.62, 0.05, -6.05]);
  await say('건우', '야, 치사하게.', { gap: 0.2 });
  d.down = false;
  d.rest();
}

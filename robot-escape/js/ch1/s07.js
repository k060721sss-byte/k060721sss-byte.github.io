// 1-7 이불 집, 그리고 1-8의 앞부분
import { G, wait, until, tween } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, KID, inTent } from './plan.js';
import { PI, say, carry, setDown } from './hold.js';

const far = { far: true };
export function prep7(p) {
  p.light(0);
  p.ice = true;
  p.gift.visible = true;
  p.bdoor.set(1.5, true);
  p.table.set(true);
  p.M.put(7.45, -6.95, PI);
  p.K.put(5.95, -3.0, PI);
  p.K.sit({ th: -1.5, sh: 0.08, body: true, y: 0.09 }, 0);
  p.D.put(4.75, -0.95, PI / 2);
  p.D.sit({ y: 0.37, sh: 1.45 }, 0);
  p.tail = Promise.resolve();
  p.cat.root.visible = true;
  p.cats.home(true);
  p.th.add('mouse', 12.12, -5.98, 1.2);
  p.bathSay = ['아빠', '야, 너는 거길 왜 들어가.'];
  p.rob.place(8.6, -4.4, -2);
  p.cam.yaw = -2;
  p.go(true);
}
const steps = async (n, a, b) => {
  for (let i = 0; i < n; i++) {
    AU.sfx('slipper', a + ((b - a) * i) / n, 0.95 + (i % 2) * 0.08);
    await wait(0.5);
  }
};
export async function quilt(p) {
  const { K, M, D, kid, tent, den, rob } = p;
  M.face(-0.8);
  await say('엄마', '건우야, 양치해.', { gap: 0.2 });
  p.tick = null;
  p.re.thaw();
  p.noIce = true;
  await K.stand(0.6);
  // 화장실로 가다가 방향을 바꾼다
  await K.to2(9.45, -5.88, 0.95);
  await wait(0.5);
  await K.go([[7.3, -5.9]], 1.35);
  AU.sfx('cloth', 1);
  UI.sound('이불 스치는 소리');
  const k = kid.root;
  K.path = [];
  await tween(0.45, q => {
    k.position.x = 7.3 - 0.55 * q;
    k.scale.y = 1 - 0.62 * q;
  });
  K.hide();
  k.scale.set(1, 1, 1);
  den.show(true);
  den.cr.visible = true;
  tent.on(1);
  p.noIce = false;
  AU.sfx('tape', 0.9);
  UI.sound('테이프 붙이는 소리');
  await wait(1.6);
  await p.tail;
  M.to2(7.9, -5.7, 0.85).then(() => M.face(-PI / 2 + 0.7));
  await say('엄마', '건우야? …얘 또 어디 갔어?');
  D.look(7, -5);
  await say('아빠', '몰라.', far);
  p.table.dish.visible = false;
  M.to2(8.9, -4.2, 0.6).then(() => M.look(9.2, -1));
  // 들어올 때까지 기다린다. 안에서 킥킥거리고, 틈으로 불빛이 흔들린다
  let at = G.t + 9,
    n = 0;
  await until(() => {
    if (G.t > at) {
      at = G.t + 11;
      n++;
      AU.sfx('mumble_kid', 0.35, 1.5);
      UI.line('', '킥킥', { d: 1.5 });
      if (n > 1) den.move('L', [6.85, 0.05, -5.8], [0.2, PI / 2, 0]);
      tent.on(0.2);
      wait(0.4).then(() => tent.on(1));
      wait(2.5).then(() => den.rest());
    }
    return inTent(rob.x, rob.z) && rob.x < 6.62;
  });
  den.rest();
  p.noIce = true;
  await inside(p);
}
// 이불 밑에 있는 동안만 이야기가 이어진다
const stay = p => until(() => inTent(p.rob.x, p.rob.z));
async function inside(p) {
  const { den: d, tent, M, D, cam, rob } = p;
  p.eye = {
    test: (r, on) => inTent(r.x, r.z) && r.x < (on ? 6.75 : 6.6),
    shot: { p0: [6.76, 0.34, -5.76], p1: [6.7, 0.32, -5.78], l0: [5.65, 0.16, -5.9], f0: 58 },
  };
  await say('건우', '쉿.', { gap: 0.3 });
  // 슬리퍼가 바로 밖에서 멈춘다
  M.to2(7.42, -5.72, 0.8).then(() => M.face(-PI / 2));
  await until(() => !M.path.length || M.dist({ x: 7.42, z: -5.72 }) < 0.1);
  await say('엄마', '건우야! 양치하라니까!', { gap: 0.8 });
  tent.on(0.15);
  await wait(1.4);
  toPhone(p);
  await wait(2.4);
  D.stand(0.7).then(async () => {
    await D.to2(...P.sink, 0.8);
    D.face(PI);
    p.water = [7.95, -7.4];
    UI.sound('물소리');
  });
  d.giggle = true;
  UI.line('', '킥킥', { d: 1.6 });
  AU.sfx('mumble_kid', 0.4, 1.5);
  await wait(1.8);
  d.giggle = false;
  tent.on(1);
  await stay(p);
  // 여기부터 1-8의 부탁까지 한 이야기로 본다
  p.scene('이름과 부탁');
  p.eye = null;
  cam.shot({ p0: [6.66, 0.32, -5.74], p1: [6.52, 0.29, -5.78], l0: [5.66, 0.15, -5.98], d: 6, f0: 52 });
  // 물통에 이름을 쓴다
  d.move('R', [5.62, 0.14, -6.1], [0.2, PI + 0.5, 0]);
  for (let i = 0; i < 4; i++) {
    AU.sfx('crayon', 0.6, 1.1);
    d.move('R', [5.62, 0.13 + (i % 2) * 0.02, -6.1 + 0.01 * i]);
    await wait(0.4);
  }
  await say('건우', '선생님이 자기 거에는 이름 쓰랬어. 그래야 잃어버려도 찾아온대.', { gap: 0.7 });
  // 손전등이 먼지를 비춘다. 뒤집는다
  cam.shot({ p0: [6.76, 0.34, -5.76], l0: [5.65, 0.16, -5.9], d: 9, f0: 58 });
  await carry(p, [6.22, 0.012, -5.9, -PI / 2], 0.7);
  d.fast = 9;
  d.move('L', [6.02, 0.07, -5.7], [0.1, PI / 2 + 0.5, 0]);
  d.move('R', [6.02, 0.07, -6.1], [0.1, PI / 2 - 0.5, 0]);
  await wait(0.5);
  await flip(p);
  setDown(p);
  rob.place(6.22, -5.9, -PI / 2);
  cam.shot({ p0: [6.72, 0.34, -5.74], l0: [5.8, 0.14, -5.9], d: 9, f0: 56 });
  d.fast = 6;
  d.rest();
  await say('건우', '됐다. 이제 너 잃어버려도 돼.', { gap: 0.7 });
}
async function flip(p) {
  const { den: d, cam, rob } = p,
    v = { a: 0 };
  AU.sfx('cloth', 0.7);
  cam.shot({ p0: [6.3, 0.11, -5.9], l0: [5.62, 0.24, -5.9], d: 9, f0: 66, hand: 0.002 });
  cam.s.fn = (a, l) => {
    cam.s.up = { x: 0, y: Math.cos(v.a), z: Math.sin(v.a) };
    a.y = 0.11 + 0.09 * Math.sin(v.a / 2);
    l.y = 0.22 + 0.16 * Math.sin(v.a / 2);
  };
  rob.root.visible = false;
  tween(0.9, k => {
    v.a = PI * k;
  });
  await wait(1);
  AU.sfx('bump_soft', 0.6);
  d.move('L', [5.98, 0.12, -5.7], [0, PI / 2 + 0.3, PI]);
  const scr = async n => {
    for (let i = 0; i < n; i++) {
      AU.sfx('crayon', 0.9, 0.8 + (i % 3) * 0.12);
      d.move('R', [6.02 + 0.03 * (i % 2), 0.2 + 0.02 * (i % 3), -5.98 + 0.05 * (i % 2)], [-0.2, PI / 2, PI]);
      await wait(0.34);
    }
  };
  const s = scr(19);
  await say('건우', '간지러워? 가만있어. 건, 우, 꺼. 전화번호도 써야 돼. 아빠 거. 공일공…', { d: 6 });
  await s;
  d.move('R', [6.0, 0.1, -6.12], [0.1, PI / 2 - 0.5, 0]);
  d.move('L', [6.0, 0.1, -5.68], [0.1, PI / 2 + 0.5, 0]);
  await tween(0.8, k => {
    v.a = PI * (1 + k);
  });
  rob.root.visible = true;
  AU.sfx('bump_soft', 0.7);
}
// 엄마는 안방에 들어가 문을 닫는다
export async function toPhone(p) {
  const M = p.M;
  steps(3, 0.7, 0.3);
  M.to2(10.45, -5.66, 0.95);
  await until(() => !M.path.length);
  p.gate.off = false;
  p.gateSay = ['엄마', '어어, 안 돼. 리본 밟아.'];
  p.open(p.door);
  await wait(0.5);
  await M.go([P.sill, P.inDoor], 0.8);
  await p.shut(p.door);
  p.gate.off = true;
  p.momIn = true;
  M.go([P.desk], 0.8).then(() => M.face(2.4));
}
export function prep8(p) {
  prep7(p);
  p.K.hide();
  p.den.show(true);
  p.tent.on(1);
  p.M.put(...P.desk, 2.4);
  p.momIn = true;
  p.D.put(...P.sink, PI);
  p.water = [7.95, -7.4];
  p.rob.place(6.22, -5.9, -PI / 2);
  p.cam.yaw = -PI / 2;
}

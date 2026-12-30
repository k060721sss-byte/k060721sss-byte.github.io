// 1-9 침대 밑
import { G, wait, until, tween, wrap } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, BED, BOX, CARD, DOOR, inRoom } from './plan.js';
import { PI, say } from './hold.js';
import { PHONE, gloves } from './puzzle.js';
import { Tail } from './ribbon.js';

const SEAT = { x: 11.68, z: -2.75 };
export function prep9(p) {
  p.light(0);
  p.ice = true;
  p.gift.visible = true;
  p.bdoor.set(1.5, true);
  p.table.set(true);
  p.table.dish.visible = false;
  p.K.hide();
  p.den.show(true);
  p.tent.on(1);
  p.M.put(...P.inDoor, 0);
  p.D.put(...P.sink, PI);
  p.water = [7.95, -7.4];
  gloves(p, true);
  p.cat.root.visible = true;
  p.cats.home(true);
  p.th.add('mouse', 10.7, -5.6, 1.2);
  p.rob.place(10.9, -3.9, 0.4);
  p.cam.yaw = 0.4;
  p.go(true);
}
export async function bed(p) {
  const { M, rob, card, cats, th, cat } = p;
  M.arms = PHONE;
  p.onHit = null;
  M.look(rob.x, rob.z);
  await wait(0.5);
  await say('엄마', '어, 너 언제 들어왔어. …들어온 김에 침대 밑이나 해.');
  // 침대에 걸터앉는다
  await Promise.race([
    M.go(
      [
        [11.2, -3.7],
        [11.32, SEAT.z],
      ],
      0.75,
    ),
    wait(8),
  ]);
  M.face(-PI / 2);
  await wait(0.6);
  const x0 = M.x,
    R = p.mom.root;
  tween(0.8, k => {
    R.position.x = x0 + (SEAT.x - x0) * k;
    R.position.z += (SEAT.z - R.position.z) * k;
  });
  await M.sit({ y: 0.56, th: -1.22, sh: 1.18 }, 0.8);
  AU.sfx('door_creak', 0.4, 1.5);
  UI.sound('침대가 삐걱거린다');
  await wait(1);
  // 상자와 조각은 바싹 가면 또렷이 보인다
  p.eye = {
    test: (r, on) =>
      !card.in && card.fix && r.x > (on ? 12.3 : 12.42) && Math.abs(r.z - CARD.z) < 0.6 && Math.sin(r.h) > 0.1,
    shot: { p0: [12.5, 0.2, CARD.z], p1: [12.56, 0.19, CARD.z], l0: [13.14, 0.075, CARD.z], f0: 38 },
  };
  let talk = true;
  const phone = async () => {
    await say(
      '엄마',
      '미안, 언니. 고양이가. …아니, 건우가 산타한테 로봇이라고 썼대. 건우 아빠는 레고 샀는데. 어떡해.',
    );
    AU.sfx('mumble_mom', 0.5, 1.3);
    UI.line('', '하하하', { d: 1.5 });
    await wait(2.2);
    await say('엄마', '이거? 이거는 이따 건우 자면 얘기해야지, 건우 아빠랑.', { gap: 0.2 });
    // 뒤꿈치가 상자를 톡톡
    for (let i = 0; i < 3; i++) {
      M.P.leg = [
        { th: -1.22, sh: 1.9 },
        { th: -1.22, sh: 1.18 },
      ];
      await wait(0.22);
      AU.sfx('blocks', 0.6 * p.near(BOX.x, BOX.z), 0.7);
      M.P.leg = null;
      await wait(0.32);
    }
    UI.sound('상자를 톡톡 친다');
    talk = false;
  };
  phone();
  // 문은 닫혀 있다. 조각을 삼키고 문 쪽으로 가면 사장님이 일을 낸다
  let t0 = G.t,
    help = false;
  p.onHit = h => {
    if (h.tag === 'door' && !card.in && !talk && p.re.ready('stay', 7))
      UI.line('엄마', '어, 너 언제 들어왔어. …들어온 김에 침대 밑이나 해.');
  };
  await until(() => {
    if (G.t - t0 > 75 && card.fix && !card.in && !help) {
      // 오래 못 찾으면 사장님이 쳐서 꺼낸다
      help = true;
      bring(p);
    }
    if (!card.in || talk || !inRoom(rob.x, rob.z)) return false;
    const door = Math.hypot(rob.x - 10.6, rob.z + 4.9);
    return door < 1.25 || (rob.x < 11.4 && rob.z < -3.6) || (p.idle > 30 && door < 9);
  });
  p.onHit = null;
  p.eye = null;
  card.fix = false;
  await chase(p);
}
// 어느새 따라 들어온 사장님
const sneak = p => {
  const { cat, cats } = p;
  cats.script = true;
  cats.rk = (cats.rk || 0) + 1;
  if (cat.root.position.x > 9.8 && cat.root.position.z > -5) return;
  cat.jump = null;
  cat.at(12.9, -3.75, -1.5, 0);
  cats.st = 'act';
  cat.play('sit', { fade: 0 });
};
async function bring(p) {
  const { cats, cat, card, th } = p;
  sneak(p);
  await cats.run(
    [
      [12.85, -3.2],
      [12.86, -2.62],
    ],
    0.6,
    'walk',
  );
  cat.play('swipe', { once: true, again: true });
  await wait(0.3);
  if (card.in) return;
  card.busy = true;
  card.fix = false;
  p.eye = null;
  AU.sfx('swipe', 0.7);
  AU.sfx('paper', 0.8);
  card.o.rotation.x = -0.85;
  const a = [card.x, card.z];
  await tween(0.9, k => {
    th.move(card, a[0] + (11.35 - a[0]) * k, a[1] + (-3.75 - a[1]) * k);
    card.g.rotation.y = -PI / 2 + k * 6.9;
  });
  card.h = 5.3;
  card.busy = false;
  await cats.run([[12.9, -3.75]], 0.6, 'walk');
  cat.play('sit');
}
async function chase(p) {
  const { M, D, cat, cats, cam } = p;
  sneak(p);
  cats.calm = true; // 이 뒤로는 문을 긁지 않는다
  cat.root.rotation.y = -2;
  AU.sfx('meow_1', 0.7);
  UI.sound('야옹');
  await wait(0.4);
  // 침대 위의 사장님과 엄마 슬리퍼를 본다
  p.scene('리본');
  cam.shot({ p0: [10.15, 0.5, -4.2], p1: [10.25, 0.5, -4.1], l0: [11.75, 0.56, -2.9], d: 4, f0: 52 });
  await wait(0.5);
  await cat.leap(12.2, 0.62, -3.05, -1.4, 0.5, 0.3);
  AU.sfx('cloth', 0.8);
  cat.play('swipe', { once: true, again: true, speed: 1.4 });
  await wait(0.5);
  const rib = (p.tail2 = p.tail2 || new Tail(p));
  p.room.userData.ribbon.visible = false;
  rib.show(true);
  p.tick = dt => rib.update(dt);
  AU.sfx('paper', 0.8, 1.4);
  UI.line('엄마', '아! 사장님! 언니, 끊어!');
  M.arms = null;
  await cat.leap(11.25, 0, -3.9, -0.9, 0.45, 0.1);
  await cats.run([[10.75, -4.75]], 1.7, 'run');
  const x0 = M.x;
  tween(0.5, k => (p.mom.root.position.x = x0 - 0.42 * k));
  await M.stand(0.5);
  // 문으로 달려가 활짝 연다
  cam.shot({ p0: [12.4, 0.34, -4.7], p1: [12.2, 0.34, -4.7], l0: [10.6, 0.34, -4.95], d: 4, f0: 50 });
  const mv = M.go([[10.95, -4.6]], 1.4);
  cats.st = 'act';
  cat.play('sit');
  await mv;
  p.open(p.door);
  await wait(0.45);
  // 복도로 뛰어나온다
  cam.shot({ p0: [7.9, 0.34, -6.3], p1: [8.0, 0.34, -6.3], l0: [9.7, 0.34, -5.15], d: 4, f0: 50 });
  const lap = [
      [8.6, -4.35],
      [8.2, -2.85],
      [5.2, -2.72],
      [4.7, -3.6],
      [5.95, -4.75],
      [6.95, -4.45],
    ],
    out = [
      [10.6, -5.5],
      [9.4, -5.8],
    ];
  const c = cats.run([...out, ...lap, ...lap, [8.6, -4.35], [8.2, -2.85], [7.2, -3.02]], 1.75, 'run');
  M.solid = false;
  p.water = null;
  D.look(7, -4);
  p.runs = M.go([...out, ...lap, ...lap, [8.6, -4.35], [8.05, -2.95]], 1.6);
  M.rate = 0.8;
  wait(1).then(() => UI.line('엄마', '다시는 안 열어 줘, 너!'));
  p.runs.then(() => {
    M.solid = true;
    M.rate = 1;
  });
  c.then(() => {
    cats.st = 'act';
    cat.play('sit');
    cat.root.rotation.y = 1.2;
  });
  const t = G.t;
  setTick(p, () => {
    if (/run/.test(cats.st)) D.look(cat.root.position.x, cat.root.position.z);
  });
  await until(() => G.t - t > 3.2);
  p.go(true);
}
const setTick = (p, f) => {
  const a = p.tick;
  p.tick = dt => {
    a && a(dt);
    f();
  };
};

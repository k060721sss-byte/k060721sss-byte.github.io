// 1-11 다 와서, 1-12 잘 자
import { G, $, wait, until, tween, clamp } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, DOCK, CATBED, inKid, inRoom, inBath } from './plan.js';
import { STOOL } from './bath.js';
import { PI, say, lids, carry, setDown, hands } from './hold.js';
import { push, dockView } from './s12.js';

const far = { far: true };
export function prep11(p) {
  p.light(0);
  p.ice = true;
  p.gift.visible = true;
  p.bdoor.set(1.5, true);
  p.table.set(true);
  p.table.dish.visible = false;
  p.den.show(false);
  p.tent.on(0);
  p.kid.bare(true);
  p.K.put(STOOL.x, STOOL.z, PI);
  p.K.y0 = 0.16;
  p.D.put(4.75, -0.72, PI / 2);
  p.D.sit({ y: 0.37, sh: 1.45 }, 0);
  p.M.put(4.75, -1.42, PI / 2);
  p.M.sit({ y: 0.37, sh: 1.45 }, 0);
  p.cat.root.visible = true;
  p.cats.home(true);
  p.th.add('mouse', 10.7, -5.6, 1.2);
  p.card.in = true;
  p.card.fix = false;
  p.card.g.visible = false;
  p.th.stick();
  p.rob.place(8, -4, -1);
  p.cam.yaw = -1;
  p.go(true);
}
// 집에 불이 하나씩 꺼진다
const dim = async (p, k, d) => {
  const a = p.night || 0;
  AU.sfx('tick', 0.8, 0.8);
  await tween(d, q => p.light(a + (k - a) * q));
};
const bandsOff = p => {
  p.K.arms = null;
  p.K.y0 = 0;
};
export async function home(p) {
  const { M, D, K, rob, cam } = p,
    red = $('#red');
  bandsOff(p);
  p.water = null;
  p.gateK.off = false;
  p.gateSay = null;
  await K.go(
    [
      [12.1, -7.05],
      [12.28, -6.2],
    ],
    0.8,
  );
  const kd = K.to2(...P.kidDoor, 0.95);
  await D.stand(0.8);
  await dim(p, 0.35, 0.6);
  D.to2(4.62, -2.35, 0.85);
  await Promise.race([kd, wait(16)]);
  p.kdTo = 1.55;
  AU.sfx('door_lever', 0.7 * p.near(4, -2.8));
  await wait(0.6);
  await K.go([P.kidIn, [1.9, -2.2]], 0.8);
  await Promise.race([D.go([P.kidDoor, P.kidIn, [2.3, -2.5]], 0.8), wait(9)]);
  p.kdTo = 0;
  AU.sfx('bump_soft', 0.7 * p.near(4, -2.8), 0.7);
  UI.sound('방문 닫히는 소리');
  K.hide();
  D.hide();
  await M.stand(0.8);
  await dim(p, 0.7, 0.6);
  say('아빠', '자, 이제.', far);
  // 엄마는 화장실에서 손을 씻는다
  M.to2(...P.bath, 0.85).then(async () => {
    await M.go(
      [
        [12.25, -6.6],
        [11.9, -7.25],
      ],
      0.8,
    );
    M.look(STOOL.x, -7.8);
    p.water = [STOOL.x, -7.8];
  });
  await wait(2);
  await say('건우', '아빠, 모레 되려면 몇 밤 자?', far);
  await say('아빠', '두 밤.', { ...far, gap: 0.8 });
  await say('건우', '한 밤만 자면 안 돼?', { ...far, gap: 1 });
  await dim(p, 1, 1.4);
  p.cats.script = true;
  p.cats.goTo(7.15, -3.05, 0.7, 'walk').then(async () => {
    await p.cat.leap(CATBED.x, CATBED.y, CATBED.z, 0.8, 0.45, 0.1);
    p.cats.home(true);
  });
  // 빨간 불이 깜빡인다. 복도 끝에 초록 불이 보인다
  p.weak = 0.85;
  p.mood = rob.mood = 'sad';
  G.running = true;
  G.battery = 40;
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
  dadOut(p);
  const t0 = G.t,
    d = () => Math.hypot(rob.x - DOCK.x, rob.z - DOCK.z);
  let self = false;
  await until(() => {
    const e = d(),
      k = clamp((G.t - t0) / 60);
    p.weak = Math.max(0.16, Math.min(0.85 - 0.3 * k, 0.14 + 0.24 * (e - 0.5)));
    G.battery = Math.max(6, 40 - 34 * k);
    p.R.u.lids.value = 0.3 * clamp(1.9 - e);
    // 오래 헤매면 먼지가 제 발로 충전하러 간다
    if ((G.t - t0 > 70 || (p.idle > 14 && G.t - t0 > 14)) && !p.drv) {
      self = true;
      p.drive(12.2, -5.95, { v: 0.6, force: G.t - t0 > 70, max: 40 });
    }
    return (e < 0.98 && !inRoom(rob.x, rob.z)) || G.t - t0 > 150;
  });
  // 초록 불 바로 앞에서 멈춘다
  p.scene('다 와서');
  p.weak = 0;
  G.battery = 3;
  AU.sfx('glitch', 0.3, 0.7);
  const hx = rob.x,
    hz = rob.z;
  cam.shot({ p0: [...toArr(cam.p)], p1: [hx - 0.75, 0.34, -5.55], l0: [hx + 0.3, 0.06, hz], d: 1.6, f0: 60 });
  await lids(p, 0.72, 0.9);
  rob.mood = 'sleep';
  p.water = null;
  await wait(0.8);
  // 슬리퍼 소리
  UI.sound('슬리퍼 소리');
  lids(p, 0.4, 0.8);
  if (inBath(M.x, M.z))
    await M.go(
      [
        [12.25, -6.95],
        [12.25, -6.42],
      ],
      0.75,
    );
  else await M.to2(hx - 0.7, -5.85, 0.9);
  const a = Math.atan2(M.x - hx, M.z - hz);
  await M.go([[hx + Math.sin(a) * 0.44, hz + Math.cos(a) * 0.44]], 0.7);
  M.look(hx, hz);
  await wait(0.5);
  p.mom.play('pickup', { once: true, again: true, speed: 1.3 });
  await wait(0.45);
  UI.line('', '끙.', { d: 1.1 });
  AU.sfx('mumble_mom', 0.5, 0.72);
  // 몸이 들린다. 복도가 아래로 멀어진다
  cam.shot({
    p0: [hx - 0.75, 0.34, -5.55],
    p1: [hx - 0.85, 0.62, -5.5],
    l0: [hx, 0.06, hz],
    l1: [hx, 0.5, hz],
    d: 1.2,
    f0: 60,
  });
  await carry(p, [hx, 0.5, hz], 1.1, { tip: 0.12 });
  await say('엄마', '아이고. 다 와서 또 섰네.', { gap: 0.3 });
  M.look(DOCK.x, DOCK.z);
  await carry(p, [DOCK.x - 0.12, 0.34, DOCK.z, DOCK.h], 1.5);
  cam.shot({
    p0: [12.35, 0.4, -5.32],
    p1: [12.38, 0.36, -5.34],
    l0: [12.52, 0.24, DOCK.z],
    l1: [12.48, 0.18, DOCK.z],
    d: 2,
    f0: 62,
  });
  await carry(p, [DOCK.x, 0, DOCK.z], 0.8);
  setDown(p);
  rob.place(DOCK.x, DOCK.z, DOCK.h);
  AU.sfx('lock', 0.7);
  AU.sfx('ding', 0.4, 0.8);
  UI.line('', '딸깍.', { d: 1.2 });
  G.battery = 300;
  G.running = false;
  on = false;
  rob.mood = p.mood = 'neutral';
  lids(p, 0, 1.4);
  await wait(1.6);
  // 허리를 두드린다. 젖은 손이 등을 한 번 닦는다
  for (let i = 0; i < 3; i++) {
    AU.sfx('cloth', 0.6, 0.8);
    await wait(0.3);
  }
  M.look(DOCK.x, DOCK.z);
  p.mom.play('pickup', { once: true, again: true, speed: 1.1 });
  await wait(0.9);
  AU.sfx('swipe', 0.5, 0.6);
  await wait(1.2);
  await say('엄마', '…오래 했다, 너도.', { gap: 0.8 });
  p.mom.play('idle');
  dockView(p);
  p.open(p.door);
  await M.go([[11.6, -5.8], [10.62, -5.7], P.sill, P.inDoor], 0.8);
  // 아빠가 아직이면 문을 열어 둔 채 기다린다
  await until(() => p.dadIn);
  p.door.set(0);
  AU.sfx('bump_soft', 0.5, 0.7);
  await wait(0.5);
  M.hide();
  p.door.leaking(1);
}
const toArr = v => [v.x, v.y, v.z];
// 아빠는 건우를 재우고 안방으로 간다
async function dadOut(p) {
  const { D, rob } = p;
  await wait(9);
  await until(() => !inKid(rob.x, rob.z));
  D.put(3.0, -2.85, PI / 2);
  p.kdTo = 1.5;
  await wait(0.6);
  await D.go([P.kidDoor], 0.7);
  p.kdTo = 0;
  await D.to2(10.6, -5.66, 0.85);
  p.gate.off = false;
  if (p.door.a < 0.5) p.open(p.door);
  await wait(0.5);
  await D.go([P.sill, P.inDoor, [11.2, -4.0]], 0.8);
  await p.shut(p.door);
  p.gate.off = true;
  D.hide();
  p.dadIn = true;
}
export function prep12(p) {
  prep11(p);
  p.cats.calm = true;
  p.light(1);
  p.cats.script = true;
  p.K.hide();
  p.M.hide();
  p.D.hide();
  p.K.y0 = 0;
  p.gateK.off = false;
  p.rob.place(DOCK.x, DOCK.z, DOCK.h);
  p.door.leaking(1);
  p.cam.yaw = -PI / 2;
  dockView(p);
}
export async function night(p) {
  const { K, rob, kid, cam } = p;
  await wait(2.2);
  // 맨발이 살금살금 온다
  p.gateK.off = true;
  p.kdTo = 1.58;
  K.vol = 0.18;
  K.put(3.2, -2.85, PI / 2);
  K.y0 = 0;
  K.arms = null;
  kid.bare(true);
  p.noIce = true;
  await K.to2(9.3, -5.86, 1.35);
  await K.go([[11.0, -5.95]], 0.6);
  K.look(rob.x, rob.z);
  await wait(0.5);
  await say('건우', '로봇천재한테 잘 자라고 하러 왔어.', { gap: 0.5 });
  // 문 너머 말은 처음부터 끝까지 보여 준다
  p.scene('문 너머');
  p.eye = p.tick = null;
  p.weak = 0;
  cam.shot({ p0: [12.2, 0.3, -6.1], p1: [12.0, 0.29, -6.05], l0: [10.65, 0.3, -5.4], d: 8, f0: 36 });
  await K.go([[10.66, -5.44]], 0.5);
  K.face(0);
  await wait(0.5);
  await say('건우', '로봇천재야, 잘—', { d: 1.5, gap: 0 });
  const o = { far: true, gap: 0.55 };
  await say('엄마', '저거 내일 내놓자. 내일이 목요일이야.', o);
  await say('아빠', '내일?', o);
  // 문 밑으로 새는 빛과 맨발
  cam.shot({ p0: [9.75, 0.2, -5.75], p1: [9.85, 0.18, -5.7], l0: [10.7, 0.14, -5.35], d: 12, f0: 40 });
  await say('엄마', '가전은 목요일에만 가져가잖아. 새것 왔는데 두 대를 어디다 놔.', o);
  await say('아빠', '건우한테는.', o);
  await say('엄마', '…당신이 말해.', o);
  await say('아빠', '왜 내가.', o);
  AU.sfx('door_creak', 0.25, 1.5);
  UI.sound('침대가 삐걱거린다');
  // 말하는 동안 충전대의 먼지를 본다
  cam.shot({ p0: [12.1, 0.24, -5.7], p1: [12.22, 0.22, -5.76], l0: [DOCK.x, 0.07, DOCK.z], d: 12, f0: 44 });
  await wait(1.4);
  await say('아빠', '좀 그렇다. 건우 기어다닐 때부터 있었는데.', o);
  await say('엄마', '나도 알아. 근데 여보, 나 허리 아파. 저거 하루에 몇 번 드는지 알아?', o);
  cam.shot({ p0: [12.0, 0.29, -6.05], p1: [11.6, 0.27, -5.95], l0: [10.65, 0.26, -5.4], d: 8, f0: 34 });
  await say('아빠', '……', { ...o, d: 2 });
  await say('엄마', '식탁에 이불도 내일 걷자.', o);
  await say('아빠', '걷으면 울걸.', o);
  await push(p);
}

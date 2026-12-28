// 1-5 저녁밥, 1-6 나 지금 바빠
import { G, wait, until, tween, wrap } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, TABLE, CATBED } from './plan.js';
import { PI, say } from './hold.js';

const far = { far: true };
const FLOOR = { th: -1.5, sh: 0.08, body: true };
const seat = {
  M: [5.62, -4.36, 0, 0.1],
  D: [6.28, -4.36, 0, 0.1],
  K: [5.95, -3.0, PI, 0.09],
};
export function prep5(p) {
  p.light(0);
  p.ice = true;
  p.gift.visible = true;
  p.M.put(7.75, -6.85, PI);
  p.D.put(7.6, -4.3, -PI / 2);
  p.K.put(9.1, -5.86, PI / 2);
  p.rob.place(8.6, -4.6, -1.2);
  p.cam.yaw = -1.2;
  p.go(true);
}
const down = async (p, k, d) => {
  const W = p[k],
    s = seat[k];
  await Promise.race([W.to2(s[0], s[1], 0.85), wait(9)]);
  p[{ M: 'mom', D: 'dad', K: 'kid' }[k]].root.position.set(s[0], 0, s[1]);
  W.face(s[2]);
  await wait(0.4);
  AU.sfx('cloth', 0.5);
  await W.sit({ ...FLOOR, y: s[3] }, d);
};
// 발 사이로 지나가면 발가락이 도망간다
const tickle = p => () => {
  for (const w of p.folks) {
    if (!w.P || !w.P.body || w.fr) continue;
    w.P.leg = w.f.map(c =>
      Math.hypot(c.x - p.rob.x, c.z - p.rob.z) < 0.4 ? { th: -1.95, sh: 1.15 } : { th: -1.5, sh: 0.08 },
    );
    if (w.P.leg.some(l => l.sh > 1) && p.re.ready('toe' + w.tag, 2.5)) AU.sfx('cloth', 0.35, 1.4);
  }
};
export async function supper(p) {
  const { M, D, K, rob, teach, noise } = p;
  D.to2(5.95, -4.5, 0.8);
  await until(() => !D.path.length || D.z > -4.7);
  await wait(0.6);
  p.table.set(true);
  AU.sfx('blocks', 0.6, 0.6);
  tween(0.35, k => p.table.g.scale.set(1, 0.15 + 0.85 * k, 1));
  p.tick = tickle(p);
  down(p, 'D', 0.8);
  await wait(0.7);
  const a = down(p, 'M', 0.8);
  await Promise.all([a, down(p, 'K', 0.6)]);
  noise.dish = { x: TABLE.x, z: TABLE.z, v: 0.4, s: 'tick', gap: [0.35, 0.9], rest: 1, r: 1.7 };
  UI.sound('젓가락 소리');
  // 밥풀이 떨어진다
  const rice = async () => {
    for (const [x, z] of [
      [5.62, -3.22],
      [6.42, -3.95],
      [5.3, -3.85],
      [6.15, -3.24],
      [5.75, -4.02],
    ]) {
      const i = p.th.add('rice', x, z, x * 5);
      const y = i.g.position.y;
      tween(0.25, k => (i.g.position.y = y + 0.3 * (1 - k)));
      await wait(3.2);
    }
  };
  rice();
  await wait(4.5);
  await say('건우', '산타 할아버지 언제 와?', { gap: 0.7 });
  await say('아빠', '모레 아침에.', { gap: 1 });
  await say('건우', '벌써 왔다 간 거 아니야?', { gap: 0.8 });
  await say('엄마', '밥 먹어.', { gap: 1.8 });
  await say('건우', '나 편지에 로봇이라고 썼는데.', { gap: 0 });
  const dish = noise.dish;
  noise.dish = null;
  await wait(1.7);
  noise.dish = dish;
  await wait(0.7);
  await say('아빠', '…로봇?');
  await say('건우', '응. 로봇.', { gap: 0.9 });
  // 물 가지러 가는 척
  const up = async (w, x, z, h, d) => {
    await wait(d);
    await w.stand(0.7);
    await w.to2(x, z, 0.85);
    w.face(h);
  };
  noise.dish = null;
  await Promise.all([up(M, 7.45, -6.95, PI / 2, 0), up(D, 8.12, -6.9, -PI / 2, 0.6)]);
  const t = G.t;
  await until(() => Math.hypot(rob.x - 7.8, rob.z + 6.9) < 2.4 || G.t - t > 9);
  teach.call('log', false);
  wait(9).then(() => teach.now === 'log' && teach.stop());
  await say('엄마', '당신 레고 샀다며.', far);
  await say('아빠', '작년에 레고라 그랬잖아.', { ...far, gap: 1 });
  await say('엄마', '내일이라도 바꿔 와.', far);
  await say('아빠', '내일 회사 가는데.', { ...far, gap: 0.9 });
  M.face(PI);
  p.water = [7.95, -7.4];
  D.to2(...P.bath, 0.95);
  await until(() => D.x > 11.4 || !D.path.length);
  p.gateB.off = false;
  p.open(p.bdoor);
  await wait(0.4);
  await D.go([P.bath, [12.3, -6.75], [12.3, -7.35]], 0.8);
  p.bdoor.set(0);
  AU.sfx('bump_soft', 0.7 * p.near(12.3, -6.5), 0.7);
  D.hide();
  p.gateB.off = true;
  p.water = null;
}
export function prep6(p) {
  prep5(p);
  p.table.set(true);
  p.K.put(seat.K[0], seat.K[1], PI);
  p.K.sit({ ...FLOOR, y: 0.09 }, 0);
  p.tick = tickle(p);
  p.M.put(7.45, -6.95, PI);
  p.rob.place(6.6, -2.6, -1);
}
// 먼지가 화장실 문을 보고 있는가
const watch = p => {
  const { rob, cam } = p,
    dx = 12.3 - rob.x,
    dz = -6.3 - rob.z,
    d = Math.hypot(dx, dz);
  return rob.x > 9.75 && rob.z < -5.15 && d < 2.9 && Math.abs(wrap(Math.atan2(dx, dz) - cam.yaw - cam.off)) < 0.75;
};
// 어른이 문을 열고 사장님을 안아 거실에 데려다 놓는다
export async function takeCat(p, W, at) {
  const { cat, cats } = p,
    c = cat.root.position;
  W.look(c.x, c.z);
  await wait(0.3);
  if (W === p.M) p.mom.play('pickup', { once: true, again: true, speed: 1.7 });
  W.bow = 0;
  const t = G.t;
  await until(() => {
    W.bow = Math.sin(Math.min(1, (G.t - t) / 0.9) * PI) * 0.8;
    return G.t - t > 0.5;
  });
  cats.grab(W);
  UI.sound('야옹');
  await until(() => {
    W.bow = Math.sin(Math.min(1, (G.t - t) / 0.9) * PI) * 0.8;
    return G.t - t > 0.9;
  });
  W.bow = 0;
  W.a.play(W.idle);
}
export async function busy(p) {
  const { D, cat, cats, rob, cam } = p;
  cat.root.visible = true;
  cat.at(4.35, -2.45, 0.6, 0);
  cats.script = true;
  cats.st = 'act';
  const m = p.th.add('mouse', 4.6, -2.3, 1.2);
  m.busy = true;
  await wait(0.5);
  cats.bell(0.8);
  await wait(0.6);
  await cats.bat(12.12, -5.98);
  m.busy = true; // 이 장면이 끝날 때까지는 문 앞에 그대로 있다
  await cats.digAt('bath');
  // 이 장면은 꼭 본다. 가까이 와서 보면 그대로, 오지 않으면 화면이 그리로 간다
  let t0 = G.t;
  await until(() => {
    if (rob.x > 9.6 && Math.hypot(rob.x - 12.3, rob.z + 6.3) < 3.2 && p.idle > 0.4)
      cam.off += wrap(Math.atan2(12.3 - rob.x, -6.3 - rob.z) - cam.yaw - cam.off) * 0.04;
    return (watch(p) && cats.dug > 1) || G.t - t0 > 11;
  });
  const cut = !watch(p);
  if (cut) {
    p.scene();
    cam.shot({ p0: [10.55, 0.36, -5.5], p1: [10.75, 0.34, -5.5], l0: [12.3, 0.42, -6.5], d: 14, f0: 54 });
    await wait(0.8);
  }
  await say('아빠', '사장님, 나 지금 바빠.', { ...far, gap: 0.2 });
  await wait(1.9);
  await say('아빠', '……알았어, 알았어.', { ...far, gap: 0.2 });
  AU.sfx('flush', 0.9);
  UI.sound('물 내려가는 소리');
  await wait(1.6);
  D.put(12.32, -7.0, 0);
  p.gateB.off = false;
  p.open(p.bdoor);
  await wait(0.7);
  await D.go([[12.3, -6.62]], 0.6);
  await takeCat(p, D);
  await D.go([[12.05, -5.92]], 0.6);
  D.look(rob.x, rob.z);
  await say('아빠', '너는 왜 꼭 나 있을 때만 그러냐.', { gap: 0.2 });
  p.gateB.off = true;
  p.bathSay = ['아빠', '야, 너는 거길 왜 들어가.'];
  m.busy = false;
  cats.script = false;
  const go = D.to2(7.75, -2.95, 0.85);
  if (cut) {
    // 안고 가는 등과 열려 있는 문을 마저 본다
    cam.shot({ p0: [11.35, 0.4, -5.45], p1: [11.45, 0.36, -5.45], l0: [12.3, 0.3, -6.7], d: 4, f0: 60 });
    await wait(2.6);
    p.go(true);
  }
  p.tail = go.then(async () => {
    D.look(CATBED.x, CATBED.z);
    await wait(0.4);
    await cats.release(7.2, -3.02);
    await D.to2(5.5, -0.95, 0.8);
    p.dad.root.position.set(4.95, 0, -0.95);
    D.face(PI / 2);
    await wait(0.4);
    const x0 = D.x;
    tween(0.8, k => (p.dad.root.position.x = x0 - 0.2 * k));
    await D.sit({ y: 0.37, sh: 1.45 }, 0.8);
  });
  await wait(cut ? 3 : 7);
}

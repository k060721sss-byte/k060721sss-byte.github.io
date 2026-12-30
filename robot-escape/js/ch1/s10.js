// 1-10 로봇천재
import * as T from '../../vendor/lib.js';
import { G, wait, until, tween } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, inTent } from './plan.js';
import { STOOL } from './bath.js';
import { PI, say, carry, setDown } from './hold.js';
import { gloves } from './puzzle.js';
import { mat, tex } from './mats.js';
import { Tail } from './ribbon.js';

const far = { far: true };
export function prep10(p) {
  p.light(0);
  p.ice = true;
  p.gift.visible = true;
  p.bdoor.set(1.5, true);
  p.door.set(1.5, true);
  p.table.set(true);
  p.table.dish.visible = false;
  p.K.hide();
  p.den.show(true);
  p.tent.on(1);
  p.cat.root.visible = true;
  p.cats.script = true;
  p.cats.calm = true;
  p.cats.st = 'act';
  p.cat.at(7.2, -3.02, 1.2, 0);
  p.M.put(8.05, -2.95, -1.6);
  p.D.put(...P.sink, 0);
  gloves(p, true);
  p.th.add('mouse', 10.7, -5.6, 1.2);
  p.runs = Promise.resolve();
  const rib = (p.tail2 = new Tail(p));
  rib.show(true);
  p.tick = dt => rib.update(dt);
  const c = p.card;
  c.fix = false;
  c.in = true;
  c.g.visible = false;
  p.th.slot[0] = c;
  p.th.draw();
  p.rob.place(9.4, -5.8, -PI / 2);
  p.cam.yaw = -PI / 2;
  p.go(true);
}
export async function genius(p) {
  const { M, den: d, rob, th, card, cats, cam, tent } = p;
  // 엎드려서 틈으로 내다본다
  p.noIce = true;
  p.runs.then(async () => {
    M.look(7.2, -3.0);
    await wait(0.8);
    p.mom.play('pickup', { once: true, again: true, speed: 1.4 });
    await wait(1);
    p.tail2.hand = M;
    AU.sfx('cloth', 0.6);
    cats.script = false;
    cats.st = 'free';
    cats.cd = G.t + 20;
  });
  const peek = () => {
    d.move('L', [6.72, 0.045, -5.8], [0.15, PI / 2, 0]);
    d.move('R', [6.72, 0.045, -6.02], [0.15, PI / 2, 0]);
  };
  peek();
  d.cr.visible = false;
  let got = false;
  p.onGive = async i => {
    if (i === card) {
      got = true;
      return true;
    }
    const L = {
      ribbon: '이거는 리본이고. 로봇은?',
      deer: '포장했네! 뭐를?',
      sock: '이거 아빠 거야. 냄새나.',
      lego: '이거 아까 그거잖아. 로봇은?',
      mouse: '사장님 와! 빨리 갖고 나가!',
    }[i.type];
    UI.line('건우', L || '봤어? 로봇이야?');
    await wait(1.4);
    return false;
  };
  await until(() => Math.hypot(rob.x - 6.9, rob.z + 5.9) < 0.95 || inTent(rob.x, rob.z));
  await say('건우', '봤어? 로봇이야?', { gap: 0 });
  d.rest();
  let at = G.t;
  await until(() => {
    // 조각을 어디 두고 왔으면 도로 가져올 때까지 묻는다
    if (!got && inTent(rob.x, rob.z) && G.t - at > 12) {
      at = G.t;
      UI.line('건우', '봤어? 로봇이야?');
      if (p.idle > 20 && th.slot.includes(card)) p.spit(th.slot.indexOf(card));
    }
    return got;
  });
  p.onGive = null;
  await reading(p);
  // 이불 한쪽이 걷힌다
  M.to2(7.45, -5.86, 1.1).then(() => M.face(-PI / 2));
  await until(() => !M.path.length || M.dist({ x: 7.45, z: -5.86 }) < 0.12);
  cam.shot({ p0: [6.0, 0.3, -6.2], p1: [6.0, 0.28, -6.2], l0: [6.9, 0.14, -5.85], d: 4, f0: 62 });
  await wait(0.5);
  AU.sfx('cloth', 1);
  tween(0.5, k => tent.lift(k));
  await wait(0.7);
  await say('엄마', '건우 여기 있었지.');
  d.fast = 9;
  await brush(p);
}
async function reading(p) {
  const { den: d, cam, card, tent, th, rob, door } = p;
  p.scene('로봇천재');
  p.eye = null;
  card.busy = true;
  if (!inTent(rob.x, rob.z) || rob.x > 6.5) await carry(p, [6.3, 0.0, -5.9, -PI / 2], 0.7);
  else await carry(p, [6.3, 0.0, -5.9, -PI / 2], 0.4);
  setDown(p);
  rob.place(6.3, -5.9, -PI / 2);
  cam.shot({ p0: [6.72, 0.33, -5.72], p1: [6.62, 0.3, -5.75], l0: [5.8, 0.16, -5.9], d: 4, f0: 54 });
  d.fast = 8;
  const to = (x, y, z, rx, s) => {
    const g = card.g,
      a = g.position.clone(),
      h0 = g.rotation.y,
      r0 = card.o.rotation.x;
    let e = PI / 2 - h0;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    return tween(s, k => {
      g.position.set(a.x + (x - a.x) * k, a.y + (y - a.y) * k, a.z + (z - a.z) * k);
      g.rotation.y = h0 + e * k;
      card.o.rotation.x = r0 + (rx - r0) * k;
    });
  };
  AU.sfx('paper', 0.8);
  d.move('L', [5.7, 0.215, -5.77], [-0.2, PI / 2, 0]);
  d.move('R', [5.7, 0.215, -6.03], [-0.2, PI / 2, 0]);
  d.L.userData.grip(0.9);
  d.R.userData.grip(0.9);
  await to(5.82, 0.17, -5.9, -0.18, 0.8);
  // 손전등이 바짝 붙는다
  const tg = tent.torch.target.position,
    tp = tent.torch.position,
    t0 = tg.clone(),
    p0 = tp.clone();
  tween(0.6, k => {
    tg.set(t0.x + (5.82 - t0.x) * k, t0.y + (0.22 - t0.y) * k, -5.9);
    tp.set(p0.x + (6.42 - p0.x) * k, p0.y, p0.z);
  });
  cam.shot({ p0: [6.3, 0.27, -5.86], p1: [6.24, 0.26, -5.88], l0: [5.82, 0.235, -5.9], d: 5, f0: 52 });
  await wait(1.1);
  const sweep = async () => {
    for (let i = 0; i < 3; i++) await tween(0.45, k => (tg.z = -5.9 + 0.1 * Math.sin(k * PI) * (i % 2 ? 1 : -1)));
  };
  await say('건우', '로, 봇, 처.', { d: 2.6, gap: 0.7 });
  await say('건우', '로봇처? 로봇처가 뭐지.', { gap: 0.2 });
  await sweep();
  await wait(0.6);
  await say('건우', '…로봇천재다.', { gap: 0.4 });
  cam.shot({ p0: [6.72, 0.36, -5.7], l0: [5.75, 0.24, -5.9], d: 5, f0: 58 });
  d.giggle = true;
  AU.sfx('cloth', 1);
  tween(0.9, k => tent.shake(Math.sin(k * 26) * (1 - k)));
  // 그사이 안방 문은 닫힌다
  door.set(0);
  await say('건우', '로봇천재야! 로봇천재!', { gap: 0.1 });
  d.giggle = false;
  // 끌어안는다. 화면이 잠옷으로 꽉 찬다
  const pj = pajama(p);
  d.move('L', [6.42, 0.1, -5.72], [0, 0.4, 0]);
  d.move('R', [6.42, 0.1, -6.08], [0, PI - 0.4, 0]);
  cam.shot({ p0: [6.22, 0.13, -5.9], p1: [6.12, 0.17, -5.9], l0: [5.6, 0.22, -5.9], d: 0.8, f0: 60, hand: 0.006 });
  pj.visible = true;
  await tween(0.55, k => pj.position.set(5.62 + 0.36 * k, 0.2, -5.9));
  AU.sfx('cloth', 0.8, 0.7);
  await say('건우', '로봇 오면 셋이 얼음땡 하자. 너랑, 나랑, 로봇천재랑.', { gap: 0.6 });
  await tween(0.5, k => pj.position.set(5.98 - 0.4 * k, 0.2, -5.9));
  pj.visible = false;
  cam.shot({ p0: [6.76, 0.32, -5.68], l0: [5.95, 0.11, -5.9], d: 8, f0: 54 });
  say('건우', '모레까지 비밀이야. 이거 먹어. 엄마가 보면 안 돼.');
  await to(6.0, 0.1, -5.9, -0.3, 0.6);
  d.move('L', [5.92, 0.09, -5.8], [0.1, PI / 2, 0]);
  d.move('R', [5.92, 0.09, -6.0], [0.1, PI / 2, 0]);
  await wait(0.4);
  await tween(0.8, k => {
    card.g.position.x = 6.0 + 0.16 * k;
    card.g.position.y = 0.1 - 0.05 * k;
    card.g.scale.setScalar(1 - 0.55 * k);
  });
  card.g.visible = false;
  card.g.scale.setScalar(1);
  card.in = true;
  AU.sfx('gulp', 0.9);
  AU.sfx('paper', 0.5, 0.6);
  UI.sound('안쪽에 끼었다', 'lock', 0.4);
  th.stick();
  await wait(1.2);
  tg.copy(t0);
  tp.copy(p0);
  d.rest();
}
function pajama(p) {
  if (p.pj) return p.pj;
  const m = mat(0xffffff, 1, {
    map: tex(512, 512, (x, w, h) => {
      x.fillStyle = '#3f5f9e';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffd873';
      for (let i = 0; i < 22; i++) {
        x.save();
        x.translate((i * 197) % w, (i * 131) % h);
        x.rotate(i);
        x.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 9 : 22;
          x.lineTo(Math.cos(k * 0.628) * r, Math.sin(k * 0.628) * r);
        }
        x.fill();
        x.restore();
      }
    }),
    emissive: 0x24365c,
    emissiveIntensity: 0.35,
  });
  const g = new T.SphereGeometry(1, 40, 28).scale(0.16, 0.5, 0.5),
    o = new T.Mesh(g, m);
  g.rotateY(PI);
  o.visible = false;
  p.house.scene.add(o);
  return (p.pj = o);
}
// 이를 닦으러 간다. 화장실 문은 열려 있다
async function brush(p) {
  const { K, M, D, kid, den, tent, rob, cam } = p;
  den.show(false);
  tent.on(0);
  kid.bare(true);
  K.put(7.35, -5.72, PI / 2);
  K.solid = false;
  AU.sfx('cloth', 0.8);
  p.noIce = false;
  cam.shot({ p0: [10.9, 0.34, -5.45], l0: [8.6, 0.32, -5.85], d: 5, f0: 36 });
  UI.line('건우', '양치할게!');
  const run = K.to2(12.25, -6.35, 1.75);
  await wait(1.6);
  tween(0.6, k => tent.lift(1 - k));
  cam.shot({ p0: [9.3, 0.32, -5.1], p1: [9.2, 0.32, -5.1], l0: [7.5, 0.3, -5.8], d: 5, f0: 46 });
  M.look(rob.x, rob.z);
  await say('엄마', '……쟤가 웬일이래.', { gap: 0.6 });
  cam.yaw = PI / 2;
  p.go(true);
  await run;
  await K.go(
    [
      [12.0, -7.1],
      [STOOL.x, STOOL.z + 0.16],
    ],
    1.2,
  );
  K.solid = true;
  K.face(PI);
  p.kid.root.position.z = STOOL.z;
  p.kid.root.position.x = STOOL.x;
  K.y0 = 0.16;
  p.water = [STOOL.x, -7.8];
  K.arms = { upperarm_R: -0.9, forearm_R: -1.7 };
  const t0 = G.t;
  let nx = 0;
  const tk = p.tick;
  p.tick = dt => {
    tk && tk(dt);
    if (K.fr) return;
    // 맨발이 까딱까딱
    kid.toes(Math.max(0, Math.sin(G.t * 7)));
    K.y0 = 0.16 + 0.012 * Math.max(0, Math.sin(G.t * 3.5));
    if (G.t > nx) {
      nx = G.t + 0.27;
      AU.sfx('brush', 0.8 * p.near(STOOL.x, STOOL.z), 1 + Math.random() * 0.15);
    }
  };
  UI.sound('치카치카');
  UI.line('', '치카치카', { d: 1.6, far: true });
  // 따라올 틈을 준다
  await until(() => (rob.x > 9.8 && rob.z < -5.2) || G.t - t0 > 8);
  await wait(1.5);
  await say('건우', '어마, 오보은 머 머거?', { far: rob.x < 9.7, gap: 0.6 });
  M.look(12, -6);
  await say('엄마', '뭐라고?', { far: rob.x > 9.7, gap: 0.5 });
  await say('건우', '아이야.', { far: rob.x < 9.7, gap: 0.9 });
  // 엄마가 아빠 옆에 앉는다
  gloves(p, false);
  p.tail2.o.visible = false;
  await Promise.all([couch(p, D, -0.72, 0), couch(p, M, -1.42, 0.9)]);
  const t = G.t;
  await until(() => rob.x < 9.5 || G.t - t > 9);
  D.look(8, -1);
  await say('엄마', '쟤 뭐 본 거 아니야?', far);
  await say('아빠', '뭘 봐. 문 닫아 놨는데.', { ...far, gap: 0.9 });
  await until(() => M.dist() < 4.6 || G.t - t > 18);
  M.face(M.h + Math.max(-0.5, Math.min(0.5, Math.atan2(rob.x - M.x, rob.z - M.z) - M.h)));
  AU.sfx('cloth', 0.4);
  await wait(0.7);
  await say('엄마', '…쟤는 들어갔었는데.', { gap: 0.8 });
  await say('아빠', '쟤가 말을 하겠어?', { gap: 1 });
  p.tick = null;
  p.water = null;
}
export async function couch(p, W, z, d) {
  await wait(d);
  await Promise.race([W.to2(5.34, z, 0.9), wait(9)]);
  const R = W.a.root;
  R.position.set(5.2, 0, z);
  W.face(PI / 2);
  await wait(0.5);
  tween(0.8, k => (R.position.x = 5.2 - 0.45 * k));
  await W.sit({ y: 0.37, sh: 1.45 }, 0.8);
}

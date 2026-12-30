// 1-8 네가 보는 건 괜찮아, 그리고 막힌 것: 안방 문
import { G, wait, until } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, inRoom, inTent, atDoor, nearDoor, DOOR } from './plan.js';
import { PI, say } from './hold.js';
import { takeCat } from './s05.js';

const far = { far: true };
export async function puzzle(p) {
  const { den: d, tent, cam } = p;
  const Z = (p.Z = new Puzzle(p));
  // 손전등이 꺼졌다 켜진다. 바짝 다가온다
  p.noIce = true;
  p.scene('이름과 부탁');
  cam.shot({ p0: [6.72, 0.34, -5.74], p1: [6.5, 0.29, -5.8], l0: [5.7, 0.2, -5.9], d: 7, f0: 54 });
  tent.on(0);
  AU.sfx('tick', 0.7);
  await wait(0.9);
  tent.on(1);
  AU.sfx('tick', 0.7);
  d.move('L', [5.95, 0.12, -5.78], [0.2, PI / 2, 0.3]);
  await say('건우', '있잖아. 안방에 로봇 있다.');
  await say('건우', '내가 보면 산타 할아버지가 도로 가져간대. 근데 네가 보는 건 괜찮아.');
  d.rest();
  await say('건우', '로봇인지 아닌지만 보고 와. 뭐 떨어진 거 있으면 갖고 오고.', { gap: 0.3 });
  cam.yaw = -PI / 2;
  p.go(true);
  p.noIce = false;
  p.onGive = i => Z.give(i);
  await until(() => p.momIn || G.t > Z.t0 + 60);
  p.momIn = true;
  p.tick = () => Z.tick();
  Z.stock();
  Z.dad();
  await Z.mom();
  // 엄마가 돌아와 문을 닫았고, 먼지는 안방 안에 있다
  Z.on = false;
  p.onHit = null;
}
class Puzzle {
  constructor(p) {
    this.p = p;
    this.on = true;
    this.t0 = this.hintAt = G.t;
    this.bumps = 0;
    this.hints = 0;
    this.st = 'in';
    p.onHit = h => this.hit(h);
  }
  // 풀이에 쓰는 것은 늘 집 안에 있다
  stock() {
    const t = this.p.th;
    if (t.out('crumb').length < 3)
      for (const [x, z] of [
        [5.4, -1.35],
        [6.5, -3.2],
        [5.5, -2.2],
      ])
        t.add('crumb', x, z, x * 7);
  }
  async give(i) {
    const p = this.p,
      T = {
        sock: '이거 아빠 거야. 냄새나.',
        lego: '이거 아까 그거잖아. 로봇은?',
        mouse: '사장님 와! 빨리 갖고 나가!',
      }[i.type];
    if (T) UI.line('건우', T);
    else if (p.re.ready('what', 12)) UI.line('건우', '로봇인지 아닌지만 보고 와. 뭐 떨어진 거 있으면 갖고 오고.');
    if (i.type === 'mouse') p.den.move('R', [6.6, 0.06, -5.9], [0.1, PI / 2, 0]);
    await wait(1);
    return false;
  }
  hit(h) {
    const p = this.p;
    if (h.tag !== 'door' || this.st !== 'in' || !p.re.ready('door', 3)) return;
    const n = ++this.bumps;
    wait(0.5).then(() => {
      if (this.on && this.st === 'in') UI.line('엄마', n > 2 ? '됐다니까아.' : '먼지야, 여기는 됐어. 거실 해.', far);
    });
  }
  crumbAt() {
    return this.p.th.out('crumb').find(i => !i.used && !i.busy && atDoor(i.x, i.z));
  }
  tick() {
    const p = this.p,
      r = p.rob,
      t = G.t,
      m = p.cats.mouse;
    // 문 앞에 가면 통화 소리가 들린다
    if (this.st === 'in' && nearDoor(r.x, r.z, 1.7)) {
      if (!this.call) {
        this.call = 1;
        say('엄마', '응, 언니. 잘 왔어. …아니, 건우는 아직 몰라. 알면 난리 나지.', far);
      } else if (p.re.ready('mumble', 6)) AU.sfx('mumble_mom', 0.25, 0.95);
      if (p.re.ready('tape', 7)) {
        AU.sfx('paper', 0.35);
        UI.sound('포장지 소리');
      }
    }
    // 오래 막히면 사장님이 방울 쥐를 스스로 굴린다
    const c = p.cats;
    if (t - this.hintAt > (this.hints ? 65 : 80) && this.st === 'in' && !this.busy && m && !m.in && !m.busy) {
      if (!/sleep|free|sit|back/.test(c.st) || inTent(m.x, m.z) || inRoom(m.x, m.z)) return;
      this.hintAt = t;
      this.hint();
    }
  }
  async hint() {
    const p = this.p,
      c = p.cats,
      n = this.hints++;
    c.script = true;
    if (n % 2 === 0) {
      await c.bat(4.2, -2.85, () => this.on);
      c.script = false;
      c.cd = 0;
      c.st = 'chase';
      c.at = 0;
    } else {
      // 안방 문 옆 벽까지만 온다
      await c.bat(11.62, -5.42, () => this.on);
      c.script = false;
      c.st = 'sit';
      c.rest = G.t;
    }
  }
  // 아빠는 설거지를 한다. 사장님이 건우 방 문을 긁으면 고무장갑을 낀 채 온다
  async dad() {
    const p = this.p,
      { D, cats: c } = p;
    gloves(p, true);
    while (this.on) {
      await until(() => !this.on || (c.st === 'dig' && c.d === 'kid' && c.dug > 2.6));
      if (!this.on) return;
      p.water = null;
      this.busy = true;
      if (D.pk > 0.1) await D.stand(0.5);
      await D.to2(4.5, -2.5, 1.0);
      if (!(c.st === 'dig' && c.d === 'kid')) {
        this.busy = false;
        await this.sink();
        continue;
      }
      p.gateK.off = false;
      p.kdTo = 1.5;
      AU.sfx('door_lever', 0.7 * p.near(4, -2.8));
      await wait(0.8);
      await say('아빠', '아무도 없는데 왜.', { gap: 0.2 });
      await takeCat(p, D);
      p.kdTo = 0;
      p.gateK.off = true;
      await D.to2(7.6, -2.95, 0.85);
      await c.release(7.2, -3.02);
      this.busy = false;
      this.hintAt = Math.min(this.hintAt, G.t - 30);
      await this.sink();
    }
  }
  async sink() {
    const { p } = this,
      D = p.D;
    await D.to2(...P.sink, 0.85);
    D.face(PI);
    p.water = [7.95, -7.4];
  }
  // 엄마: 안방에서 통화하다가 가위를 찾으러 나오고, 문을 긁으면 연다. 먼지가 들어가 있으면 끝난다
  async mom() {
    const p = this.p,
      { M, cats: c } = p;
    M.arms = PHONE;
    let next = G.t + 24;
    while (this.on) {
      this.st = 'in';
      let why = '';
      await until(() => {
        if (c.st === 'dig' && c.d === 'bed' && c.dug > 1.6) why = 'cat';
        else if (this.crumbAt() && G.t > next - 14) why = 'out';
        else if (G.t > next && !/dig|chase/.test(c.st)) why = 'out';
        return why;
      });
      const inn = why === 'cat' ? await this.fetchCat() : await this.scissors();
      if (inn) return;
      next = G.t + 34;
    }
  }
  async fetchCat() {
    const p = this.p,
      { M, cats: c, rob } = p,
      dig = () => c.st === 'dig' && c.d === 'bed';
    await say('엄마', '사장님, 안 돼.', far);
    await wait(1.5);
    if (!dig()) return false;
    await say('엄마', '언니, 잠깐만.', far);
    await M.go([P.inDoor], 0.9);
    if (!dig()) {
      await M.go([P.desk], 0.8);
      return false;
    }
    this.st = 'cat';
    c.script = true;
    p.gate.off = false;
    p.open(p.door);
    await wait(0.6);
    await M.go([[10.6, -5.02]], 0.7);
    M.arms = null;
    await takeCat(p, M);
    await M.go([[10.62, -5.55]], 0.6);
    p.gate.off = true;
    M.look(rob.x, rob.z);
    await say('엄마', '들어오면 리본 다 물어뜯을 거잖아, 너.', { gap: 0 });
    await M.to2(7.75, -2.95, 0.72);
    await c.release(7.2, -3.02);
    c.script = false;
    c.cd = G.t + 16;
    await wait(0.8);
    M.arms = PHONE;
    return this.back(0.8);
  }
  // 돌아와서 닫는다. 안에 먼지가 있으면 true
  async back(v) {
    const p = this.p,
      { M, rob } = p;
    await M.to2(10.5, -5.66, v);
    p.cats.st === 'dig' && (p.cats.dug = 0);
    await M.go([P.sill, P.inDoor], 0.75);
    await until(() => Math.abs(rob.z + 5.12) > 0.3 || rob.x < DOOR.x0 - 0.3 || rob.x > DOOR.x1 + 0.3 || rob.z < -5.3);
    const inn = inRoom(rob.x, rob.z);
    await p.shut(p.door);
    p.gate.off = true;
    if (inn) return true;
    await M.go([P.desk], 0.8);
    M.face(2.4);
    return false;
  }
  // 한 손에 전화기, 한 손은 문고리
  async scissors() {
    const p = this.p,
      { M, rob } = p;
    await M.go([P.inDoor], 0.8);
    this.st = 'out';
    p.gate.off = false;
    p.gateSay = ['엄마', '어어, 안 돼. 리본 밟아.'];
    p.open(p.door);
    await wait(0.6);
    await M.go([P.sill, [10.55, -5.42]], 0.7);
    if (this.crumbAt()) return this.crunch();
    await M.go([P.outDoor], 0.75);
    await p.shut(p.door);
    p.gate.off = true;
    await M.to2(8.5, -6.7, 0.85);
    M.look(8.4, -7.6);
    AU.sfx('blocks', 0.5, 1.3);
    UI.sound('서랍 뒤지는 소리');
    await wait(3);
    await M.to2(10.45, -5.64, 0.85);
    p.gate.off = false;
    p.open(p.door);
    await wait(0.5);
    if (this.crumbAt()) return this.crunch();
    return this.back(0.8);
  }
  // 부스러기를 바스락 밟는다. 문을 연 채로 발을 턴다
  async crunch() {
    const p = this.p,
      { M, rob, th } = p;
    this.st = 'crunch';
    for (const i of th.out('crumb')) if (atDoor(i.x, i.z)) i.used = true;
    AU.sfx('crunch', 1);
    UI.sound('바스락');
    await wait(0.5);
    p.gate.off = true;
    say('엄마', '아, 진짜. 먼지야, 이리 와 봐. 여기.');
    await M.go([[9.98, -5.8]], 0.7);
    M.look(10.7, -5.8);
    const t = G.t;
    let n = 0;
    await until(() => {
      const k = (G.t - t) % 1.5;
      M.y0 = 0.012 * Math.max(0, Math.sin(k * 4));
      if (G.t - t > n * 1.5 + 0.4) {
        n++;
        AU.sfx('slipper', 0.9, 1.3);
      }
      return G.t - t > 15 || (inRoom(rob.x, rob.z) && rob.z > -4.7 && G.t - t > 2);
    });
    M.y0 = 0;
    return this.back(0.8);
  }
}
const PHONE = { upperarm_R: -0.6, forearm_R: -2.1 };
export { PHONE };
import * as T from '../../vendor/lib.js';
import { mat, mesh } from './mats.js';
// 분홍 고무장갑
export function gloves(p, v) {
  if (!p.glove) {
    p.glove = ['L', 'R'].map(s => {
      const b = p.dad.n['hand_' + s],
        g = new T.Group(),
        m = mat(0xe58aa0, 0.35);
      p.dad.root.updateMatrixWorld(true);
      g.add(mesh(new T.SphereGeometry(1, 18, 14).scale(0.052, 0.085, 0.05), m, 0, -0.05, 0));
      g.add(mesh(new T.CylinderGeometry(0.055, 0.05, 0.12, 18), m, 0, 0.05, 0));
      g.scale.setScalar(1 / b.getWorldScale(new T.Vector3()).x);
      g.quaternion.copy(b.getWorldQuaternion(new T.Quaternion()).invert());
      b.add(g);
      return g;
    });
  }
  p.glove.forEach(g => (g.visible = v));
}

// 집 안을 마음대로 다니는 동안: 엄마의 오가기, 사장님, 틀린 시도에 대한 반응
import { G, wait, until, wrap } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, DOOR, inTent, inRoom, atDoor, nearDoor } from './plan.js';
import { ASK, fall } from './den.js';
import { React, PI, SOFA, atGap } from './react.js';

const HERE = '어머, 여기 또 흘렸네. 먼지야, 여기!';
export class Free extends React {
  constructor(p) {
    super();
    this.p = p;
    this.cd = {};
    this.on = false;
    this.eaten = 0;
    this.st = 'in';
  }
  get now() {
    return this.t1 || 0;
  }
  // 같은 반응이 겹쳐 나오지 않게
  ready(k, s) {
    if (G.t < (this.cd[k] || 0)) return false;
    this.cd[k] = G.t + s;
    return true;
  }
  start() {
    const p = this.p;
    this.on = true;
    this.t0 = G.t;
    this.hold = false;
    this.solved = false;
    this.rid = (this.rid || 0) + 1;
    p.gate.off = false;
    p.M.put(...P.desk, 2.4);
    this.mom(this.rid);
    this.catHome(true);
    p.th.onPush = i => {
      if (i.type === 'mouse') this.bell();
      else if (i.type === 'lego' && this.ready('lego', 0.3)) AU.sfx('rattle', 0.4);
    };
  }
  stop() {
    this.on = false;
    this.rid++;
    if (this.p.stuck) this.unstick();
  }
  pause(v) {
    this.hold = v;
    this.t1 = G.t;
    this.p.M.halt = v;
  }
  // 엄마: 안방에서 무언가를 하다가 가끔 부엌에 나온다. 나올 때마다 문을 닫는다
  async mom(id) {
    const p = this.p,
      { M, door } = p,
      ok = () => this.on && id === this.rid,
      rest = s => {
        const t = G.t;
        let h = 0;
        return until(() => {
          if (this.hold) h += 1 / 60;
          return !ok() || G.t - t - h > s || (this.rush && G.t - t > 2.5);
        });
      };
    const free = () => until(() => !ok() || !this.hold);
    let first = true;
    while (ok()) {
      this.st = 'in';
      this.rush = false;
      await rest(first ? 14 : 19);
      first = false;
      await free();
      if (!ok()) return;
      await M.go([P.inDoor], 0.8);
      if (!ok()) return;
      this.open();
      await wait(0.5);
      M.go([P.sill, [DOOR.x0 + 0.4, -5.4]], 0.7);
      await until(() => !ok() || !M.path.length);
      if (!ok()) return;
      this.st = 'out';
      if (this.stepOn()) return this.solve(id);
      await M.go([P.outDoor], 0.75);
      if (!ok()) return;
      this.close();
      const nt = this.notice,
        more = !nt && this.more;
      if (nt) this.notice = false;
      else this.more = false;
      if (nt || more) {
        await this.walk(id, [P.mouth, P.mid, P.low, P.sofa]);
        if (!ok()) return;
        M.look(SOFA.x + 0.2, SOFA.z);
        if (more) AU.sfx('crunch', 0.9);
        await this.call(more ? '먼지야! 여기!' : HERE);
        if (!ok()) return;
        await wait(2.5);
        if (!ok()) return;
        await this.walk(id, [P.low, P.mid, P.kit, P.sink]);
      } else await this.walk(id, [P.mouth, P.kit, P.sink]);
      if (!ok()) return;
      this.st = 'kit';
      M.face(PI);
      UI.sound('물소리');
      p.water = 1;
      await rest(15);
      p.water = 0;
      await free();
      if (!ok()) return;
      this.st = 'back';
      await this.walk(id, [P.kit, P.mouth, [10.42, -5.62]]);
      if (!ok()) return;
      if (this.stepOn()) return this.solve(id);
      this.open();
      await wait(0.5);
      await M.go([P.sill, P.inDoor], 0.75);
      if (!ok()) return;
      this.close();
      await M.go([P.desk], 0.8);
      M.face(2.4);
    }
  }
  // 걷다가 부스러기를 보면 먼지를 부른다
  async walk(id, pts) {
    const { M, th } = this.p;
    let done = false;
    M.go(pts).then(() => {
      done = true;
    });
    while (!done && this.on && id === this.rid) {
      await until(
        () =>
          done ||
          !this.on ||
          id !== this.rid ||
          (this.seen = th
            .out('crumb')
            .find(
              i =>
                i.say !== i.x + i.z &&
                !i.busy &&
                Math.hypot(i.x - M.x, i.z - M.z) < 0.42 &&
                Math.hypot(i.x - SOFA.x, i.z - SOFA.z) > 1.4 &&
                !atDoor(i.x, i.z),
            )),
      );
      if (done || !this.seen) return;
      const c = this.seen;
      c.say = c.x + c.z;
      M.halt = true;
      AU.sfx('crunch', 0.6);
      await this.call(HERE);
      await wait(0.6);
      M.halt = this.hold;
    }
  }
  async call(t) {
    UI.line('엄마', t);
    await wait(0.7);
    for (let i = 0; i < 3; i++) {
      AU.sfx('slipper', 0.9, 1.25);
      await wait(0.24);
    }
    await wait(1.2);
  }
  stepOn() {
    return this.p.th.out('crumb').some(i => atDoor(i.x, i.z));
  }
  open() {
    AU.sfx('door_lever', 0.7 * this.vol());
    this.p.door.set(1.5);
  }
  close() {
    this.p.door.set(0);
    AU.sfx('bump_soft', 0.7 * this.vol(), 0.7);
  }
  vol() {
    const r = this.p.rob;
    return Math.max(0.12, 1 - Math.hypot(r.x - 10.6, r.z + 5.2) * 0.14);
  }
  // 넘어가는 장면
  async solve(id) {
    const p = this.p,
      { M, th } = p;
    this.solved = true;
    this.st = 'call';
    this.hold = false;
    M.halt = false;
    p.den.frozen = false;
    AU.sfx('crunch', 1);
    M.look(p.rob.x, p.rob.z);
    await wait(0.8);
    p.door.set(1.5);
    p.gate.off = true;
    UI.line('엄마', '아, 진짜. 누가 여기서 과자 먹었어. 먼지야! 이리 와, 여기.');
    await wait(2.2);
    for (let i = 0; i < 4; i++) {
      AU.sfx('slipper', 1, 1.3);
      await wait(0.2);
    }
    const g = th.add('crumb', 10.66, -4.74, 1);
    g.busy = false;
    th.add('crumb', 10.4, -4.42, 3);
    await M.go([[10.5, -5.4], P.sill, P.inDoor, P.desk], 0.8);
    if (id !== this.rid) return;
    M.look(10.6, -4.9);
    this.st = 'room';
    let t = G.t;
    await until(() => {
      if (id !== this.rid) return true;
      if (G.t - t > 13 && !inRoom(p.rob.x, p.rob.z) && !this.hold) {
        t = G.t;
        this.call('먼지야! 여기!');
      }
      return inRoom(p.rob.x, p.rob.z);
    });
    if (id !== this.rid) return;
    M.look(p.rob.x, p.rob.z);
    UI.line('엄마', '여기도. 들어온 김에 침대 밑도 좀 해.');
    await wait(2.5);
    if (id === this.rid) M.look(12.3, -2.4);
  }

  // 삼켰을 때
  ate(i) {
    const p = this.p;
    if (i.type === 'mouse') this.bell();
    if (i.type === 'crumb' && Math.hypot(i.x - SOFA.x, i.z - SOFA.z) < 1.4 && ++this.eaten >= 2 && !this.told) {
      this.told = true;
      this.notice = this.rush = true;
    }
    if (i.type === 'sock') {
      p.stuck = true;
      AU.sfx('jingle_error', 0.5);
      p.mood = p.rob.mood = 'dizzy';
    }
    if (i.type === 'lego') {
      this.rt = G.t;
      if (this.on)
        wait(1.1).then(() => {
          if (this.on && !this.hold && this.ready('legoSay', 4))
            UI.line('엄마', '건우야, 또 먹는다! 핀셋 갖고 와!', { far: !this.close2(2.5) });
        });
    }
  }
  unstick() {
    const p = this.p;
    p.stuck = false;
    p.mood = p.rob.mood = 'neutral';
    const k = p.th.slot.findIndex(i => i && i.type === 'sock');
    if (k >= 0) p.th.spit(k);
  }
  close2(d) {
    const { M, rob } = this.p;
    return this.st !== 'in' && Math.hypot(M.x - rob.x, M.z - rob.z) < d;
  }
  // 뱉었을 때
  spat(i) {
    const p = this.p;
    if (i.type === 'mouse') this.bell();
    if (i.type === 'sock' && !p.th.has('sock')) {
      p.stuck = false;
      p.mood = p.rob.mood = 'neutral';
    }
    if (p.stage === 'free' && p.met && atGap(i.x, i.z)) {
      if (i.type === 'wrap') {
        if (!inTent(i.x, i.z)) return;
        p.den.down = false;
        p.give();
      } else this.kid(i);
    }
  }
  update(dt) {
    const p = this.p,
      r = p.rob,
      d = p.den,
      t = G.t;
    p.gate.off = this.solved || p.door.a < 0.5;
    this.cats(dt);
    if (this.hold) return;
    if (inTent(r.x, r.z) && r.x < 6.6 && this.on) {
      if (!p.met) {
        this.t1 = t;
        if (p.stuck) this.unstick();
        p.enterDen();
        return;
      }
      if (!this.inn) {
        this.inn = true;
        if (!p.th.has('wrap') && this.ready('ask', 40)) UI.line('건우', ASK);
      }
    } else if (!inTent(r.x, r.z)) this.inn = false;
    if (d.frozen && t - this.fz > 9 && !this.kb) {
      this.kb = true;
      fall(p).then(() => {
        this.kb = false;
      });
    }
    if (p.th.has('lego') && r.real > 0.15 && t > (this.rt || 0)) {
      this.rt = t + 0.34;
      AU.sfx('rattle', 0.55, 0.9 + Math.random() * 0.25);
    }
    // 밀어서 이불 밑에 넣은 것도 건우가 본다
    if (p.met && !this.kb) {
      const i = p.th.list.find(q => q.mv && !q.in && t - q.mv > 0.8 && atGap(q.x, q.z));
      if (i) {
        i.mv = 0;
        this.kid(i);
      }
    }
    // 안에서 무언가를 하는 소리
    if (this.st === 'in' && !this.solved && nearDoor(r.x, r.z, 2.2) && this.ready('tape', 5.5)) {
      AU.sfx('tape', 0.5 * this.vol());
      UI.sound('테이프 뜯는 소리');
    }
    // 오래 막히면 아빠가 과자를 새로 뜯는다
    if (!this.solved && t - this.t0 > 95 && this.st === 'in') {
      this.t0 = t;
      this.more = this.rush = true;
      AU.sfx('paper', 0.9, 0.7);
      UI.sound('과자 봉지 뜯는 소리');
      if (p.th.list.filter(i => i.type === 'crumb').length < 12)
        wait(1).then(() => {
          for (const q of [
            [5.36, -0.95],
            [5.48, -1.5],
            [5.28, -1.95],
          ])
            p.th.add('crumb', q[0] + Math.random() * 0.1, q[1], q[1]);
          AU.sfx('crunch', 0.6);
        });
    }
  }
}

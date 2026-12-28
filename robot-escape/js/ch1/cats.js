// 사장님: 방울 쥐를 따라다니고, 닫힌 문 앞에서는 문을 긁는다. 안기면 매달린다
import { G, wait, until, wrap, pick, tween, damp } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { way } from './way.js';
import { HOLD } from './walker.js';
import { CATBED, inTent, inRoom } from './plan.js';

const PI = Math.PI;
// 문마다 긁는 자리와 보는 쪽
export const FRONT = {
  bed: { x: 10.5, z: -5.46, h: 0 },
  bath: { x: 12.3, z: -6.24, h: PI },
  kid: { x: 4.12, z: -2.85, h: -PI / 2 },
};
export class Cats {
  constructor(p) {
    this.p = p;
    this.st = 'off';
    this.cd = 0;
  }
  get mouse() {
    return this.p.th.list.find(i => i.type === 'mouse');
  }
  home(now) {
    this.st = 'sleep';
    this.hold = null;
    if (!now) return;
    const c = this.p.cat;
    c.jump = null;
    c.at(CATBED.x, CATBED.z, 0.8, CATBED.y);
    c.play('loaf', { fade: 0 });
  }
  bell(v = 0.35) {
    if (G.t < (this.bt || 0)) return;
    this.bt = G.t + 0.22;
    AU.sfx('ornament', v, 1.6 + Math.random() * 0.2);
    this.ear = G.t;
    UI.sound('짤랑');
  }
  // 닫힌 문 앞에 있으면 어느 문인지
  doorAt(x, z) {
    const p = this.p;
    if (this.calm) return null;
    if (z < -5.12 && z > -6.15 && x > 9.85 && x < 11.32 && p.door.a < 0.3) return 'bed';
    if (z < -5.95 && z > -6.5 && x > 11.7 && x < 12.8 && p.bdoor.a < 0.3) return 'bath';
    if (x > 3.86 && x < 4.75 && z > -3.45 && z < -2.25 && p.house.kd.a < 0.3) return 'kid';
    return null;
  }
  // 쥐가 있는 데. 먼지가 삼켰으면 먼지한테서 소리가 난다
  lure() {
    const m = this.mouse;
    if (!m) return null;
    const r = this.p.rob;
    return m.in ? { x: r.x, z: r.z, in: true } : { x: m.x, z: m.z };
  }
  step(pts, dt, v = 0.85, clip = 'trot') {
    const c = this.p.cat,
      R = c.root,
      q = pts[0];
    if (!q) return true;
    const dx = q[0] - R.position.x,
      dz = q[1] - R.position.z,
      d = Math.hypot(dx, dz);
    if (d < 0.06) {
      pts.shift();
      return !pts.length;
    }
    R.rotation.y += Math.max(-dt * 8, Math.min(dt * 8, wrap(Math.atan2(dx, dz) - R.rotation.y)));
    const s = Math.min(d, v * dt);
    R.position.x += (dx / d) * s;
    R.position.z += (dz / d) * s;
    R.position.y = damp(R.position.y, 0, 10, dt);
    c.play(clip);
    return false;
  }
  // 정해진 길을 간다
  async run(pts, v, clip) {
    this.st = 'run';
    this.pts = pts.map(q => q.slice());
    this.v = v;
    this.clip = clip;
    const k = (this.rk = (this.rk || 0) + 1);
    await until(() => this.rk !== k || !this.pts.length);
  }
  goTo(x, z, v, clip) {
    const c = this.p.cat.root.position;
    return this.run(way(c.x, c.z, x, z, 0.1), v, clip);
  }
  // 쥐를 툭툭 쳐서 (x, z)까지 굴린다
  async bat(x, z, on) {
    const p = this.p,
      m = this.mouse,
      c = p.cat;
    if (!m || m.in) return false;
    m.busy = true;
    const L = way(m.x, m.z, x, z, 0.14),
      Q = [];
    let a = [m.x, m.z];
    for (const b of L) {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.15);
      for (let i = 1; i <= n; i++) Q.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
      a = b;
    }
    for (const q of Q) {
      if (on && !on()) break;
      const h = Math.atan2(q[0] - m.x, q[1] - m.z);
      await this.goTo(m.x - Math.sin(h) * 0.24, m.z - Math.cos(h) * 0.24, 1.35, 'trot');
      this.st = 'act';
      c.root.rotation.y = h;
      c.play('swipe', { once: true, again: true, speed: 1.8, fade: 0.08 });
      await wait(0.16);
      const s = [m.x, m.z];
      this.bell(0.5 * p.near(m.x, m.z));
      const hop = tween(0.55, k => {
        p.th.move(m, s[0] + (q[0] - s[0]) * k, s[1] + (q[1] - s[1]) * k);
        m.g.rotation.y = m.h + k * 7;
      });
      await wait(0.3);
      this.bell(0.4 * p.near(m.x, m.z));
      await hop;
      m.h += 7;
    }
    m.busy = false;
    return true;
  }
  // 문 앞에 앉아 긁는다
  async digAt(d) {
    const f = FRONT[d];
    await this.goTo(f.x, f.z, 0.9, 'trot');
    this.st = 'dig';
    this.d = d;
    this.dug = 0;
    this.sc = G.t + 0.6;
  }
  grab(w) {
    this.st = 'held';
    this.hold = w;
    w.arms = HOLD;
    AU.sfx('meow_1', 0.5);
  }
  // 바닥에 내려놓는다
  async release(x, z) {
    const w = this.hold,
      c = this.p.cat;
    this.st = 'act';
    this.hold = null;
    if (w) w.arms = null;
    c.root.rotation.z = 0;
    await c.leap(x, 0, z, c.root.rotation.y, 0.5, 0.05);
    this.st = 'free';
    this.rest = G.t + 3;
    this.cd = G.t + 6;
  }
  // 저절로: 쥐 소리가 나거나 쥐가 문 앞에 있으면 따라간다
  think(dt) {
    const p = this.p,
      c = p.cat.root.position,
      l = this.lure();
    if (this.st === 'sleep' || this.st === 'free' || this.st === 'sit') {
      if (this.st === 'sit' || this.st === 'free') p.cat.play('sit');
      if (!l || G.t < this.cd) return;
      const d = this.doorAt(l.x, l.z),
        far = Math.hypot(l.x - c.x, l.z - c.z);
      if (d || (this.ear && G.t - this.ear < 1 && far > 0.6) || (l.in && far > 0.9 && far < 7)) {
        this.st = 'chase';
        this.at = 0;
      } else if (this.st !== 'sleep' && G.t > (this.rest || 0) + 14) {
        this.st = 'back';
        this.pts = way(c.x, c.z, 7.15, -3.05, 0.1);
      }
      return;
    }
    if (this.st === 'back') {
      if (!this.step(this.pts, dt, 0.7, 'walk')) return;
      this.st = 'act';
      p.cat.leap(CATBED.x, CATBED.y, CATBED.z, 0.8, 0.45, 0.1).then(() => {
        this.st = 'sleep';
        p.cat.play('loaf');
      });
      return;
    }
    if (this.st === 'chase') {
      if (!l) return void (this.st = 'sit');
      const d = this.doorAt(l.x, l.z);
      if (G.t > this.at) {
        this.at = G.t + 0.5;
        let t = d && FRONT[d];
        if (!t) {
          const e = Math.hypot(l.x - c.x, l.z - c.z) || 1,
            k = Math.max(0, e - 0.42) / e;
          t = { x: c.x + (l.x - c.x) * k, z: c.z + (l.z - c.z) * k };
          if (inTent(l.x, l.z)) t = { x: 7.25, z: -5.75 };
          if (inRoom(l.x, l.z) && p.door.a < 0.3) t = FRONT.bed;
        }
        this.pts = way(c.x, c.z, t.x, t.z, 0.1);
        this.to = t;
      }
      const near = Math.hypot(this.to.x - c.x, this.to.z - c.z) < 0.12;
      if (!near) return void this.step(this.pts, dt, 1.15, 'trot');
      if (d) {
        this.st = 'dig';
        this.d = d;
        this.dug = 0;
        this.sc = G.t + 0.5;
      } else {
        this.st = 'sit';
        this.rest = G.t;
        p.cat.root.rotation.y = Math.atan2(l.x - c.x, l.z - c.z);
      }
    }
  }
  update(dt) {
    const p = this.p,
      c = p.cat;
    if (!c.root.visible) return;
    if (this.st === 'run') {
      if (this.step(this.pts, dt, this.v, this.clip)) this.st = 'act';
      return;
    }
    if (this.st === 'dig') {
      const f = FRONT[this.d],
        l = this.lure();
      // 쥐가 딴 데로 가면 따라간다
      if (!this.script && (!l || this.doorAt(l.x, l.z) !== this.d)) return void (this.st = l ? 'chase' : 'sit');
      c.root.rotation.y += wrap(f.h - c.root.rotation.y) * Math.min(1, dt * 7);
      c.play('reach');
      this.dug += dt;
      if (G.t > this.sc) {
        this.sc = G.t + pick([0.42, 0.42, 0.5, 1.1]);
        AU.sfx('scratch', 1.1 * p.near(f.x, f.z), 0.9 + Math.random() * 0.2);
        UI.sound('벅벅');
      }
      return;
    }
    if (!this.script) this.think(dt);
  }
  late() {
    const w = this.hold,
      c = this.p.cat;
    if (this.st !== 'held' || !w) return;
    const h = w.h,
      y = w === this.p.M ? 0.74 : 0.79,
      f = w === this.p.M ? 0.24 : 0.26;
    c.root.position.set(w.x + Math.sin(h) * f, y, w.z + Math.cos(h) * f);
    c.root.rotation.y = h + PI / 2;
    c.play('loaf');
  }
}

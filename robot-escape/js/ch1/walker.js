// 걷고, 앉고, 굳는 사람. 엄마, 아빠, 건우가 같이 쓴다
import * as T from '../../vendor/lib.js';
import { G, wrap, clamp, damp, until, tween } from '../core.js';
import * as AU from '../audio.js';
import { way } from './way.js';

const V = new T.Vector3();
export class Walker {
  constructor(a, rob, o) {
    Object.assign(this, { a, rob, v: 0.85, walk: 'walk', idle: 'idle', r: 0.15, path: [], vol: 0.7 }, o);
    a.ground();
    a.root.updateMatrixWorld(true);
    this.hip = a.n.thigh_L.getWorldPosition(V).y;
    a.root.visible = false;
    this.c = { x: 0, z: 0, r: this.r, y0: 0, y1: 1.2, off: true, tag: this.tag };
    this.f = ['L', 'R'].map(() => ({ x: 0, z: 0, r: 0.07, y0: 0, y1: 0.4, off: true, tag: this.tag + 'Foot' }));
    this.pk = 0;
    this.q = {};
    a.onStep = () => this.step();
  }
  step() {
    if (!this.a.root.visible || this.mute || this.pk > 0.3) return;
    const d = Math.hypot(this.x - this.rob.x, this.z - this.rob.z);
    AU.sfx(this.snd || 'slipper', this.vol * clamp(1.25 - d * 0.16, 0.12, 1), 0.92 + Math.random() * 0.16);
  }
  get x() {
    return this.a.root.position.x;
  }
  get z() {
    return this.a.root.position.z;
  }
  get h() {
    return this.a.root.rotation.y;
  }
  dist(o = this.rob) {
    return Math.hypot(this.x - o.x, this.z - o.z);
  }
  put(x, z, h) {
    this.a.root.visible = true;
    this.a.at(x, z, h);
    this.path = [];
    this.c.off = false;
    this.pk = 0;
    this.P = null;
    this.arms = null;
    this.to = h;
    this.a.play(this.idle, { fade: 0 });
    this.sync();
    return this;
  }
  hide() {
    this.a.root.visible = false;
    this.path = [];
    this.sync();
  }
  face(h) {
    this.to = h;
  }
  look(x, z) {
    this.to = Math.atan2(x - this.x, z - this.z);
  }
  // 점들을 따라 걷는다. 다 가면 풀린다
  go(pts, v = this.v) {
    this.path = pts.map(p => p.slice());
    this.sp = v;
    const k = (this.gid = (this.gid || 0) + 1);
    return until(() => this.gid !== k || !this.path.length);
  }
  // 가구를 피해 간다
  to2(x, z, v) {
    return this.go(way(this.x, this.z, x, z, 0.16), v);
  }
  // 앉는다. y: 엉덩이 높이, th/sh: 허벅지와 정강이. d초에 걸쳐
  sit(o, d = 0.7) {
    this.P = { th: -1.5, sh: 1.45, y: 0.36, ...o };
    this.path = [];
    const k0 = this.pk;
    return tween(d || 0.01, k => {
      this.pk = k0 + (1 - k0) * k;
    });
  }
  async stand(d = 0.6) {
    const k0 = this.pk;
    await tween(d, k => {
      this.pk = k0 * (1 - k);
    });
    this.P = null;
  }
  freeze(v) {
    this.fr = v;
    if (this.a.act) this.a.act.paused = !!v;
  }
  sync() {
    const on = this.a.root.visible,
      low = this.pk > 0.5;
    this.c.off = !on || (low && !this.P?.body);
    this.c.x = this.x;
    this.c.z = this.z;
    for (const c of this.f) c.off = !on || !low;
  }
  update(dt) {
    if (!this.a.root.visible) return;
    const R = this.a.root,
      q = this.path[0];
    let mv = false;
    if (this.fr) return;
    if (q && !this.halt && this.pk < 0.2) {
      const dx = q[0] - this.x,
        dz = q[1] - this.z,
        d = Math.hypot(dx, dz);
      if (d < 0.04) this.path.shift();
      else {
        const e = wrap(Math.atan2(dx, dz) - R.rotation.y);
        R.rotation.y += clamp(e, -dt * 6, dt * 6);
        this.to = R.rotation.y;
        // 앞을 막은 먼지는 발로 살살 민다
        const rx = this.rob.x - this.x,
          rz = this.rob.z - this.z,
          rd = Math.hypot(rx, rz),
          bl = this.solid !== false && rd < 0.42 && (rx * dx + rz * dz) / (rd * d) > 0.5 ? 0.35 : 1,
          s = Math.min(d, this.sp * dt * bl * clamp(1.4 - Math.abs(e), 0.08, 1));
        R.position.x += (dx / d) * s;
        R.position.z += (dz / d) * s;
        mv = true;
      }
    } else if (this.to !== undefined) R.rotation.y += clamp(wrap(this.to - R.rotation.y), -dt * 3.5, dt * 3.5);
    if (mv) {
      const a = this.a.play(this.walk);
      if (a) a.timeScale = (this.sp / this.v) * (this.rate || 1);
    } else if (this.a.curN === this.walk) this.a.play(this.idle);
    this.sync();
  }
  // 뼈를 움직인 뒤에 앉은 자세와 안은 팔을 덧댄다
  late(dt) {
    const a = this.a;
    if (!a.root.visible) return;
    const q = this.q,
      P = this.P;
    if (P) {
      [0, 1].forEach(i => {
        const o = (P.leg && P.leg[i]) || P,
          k = 'LR'[i],
          tr = this.fr ? Math.sin(G.t * 50 + i) * 0.02 : 0;
        q['th' + k] = damp(q['th' + k] ?? P.th, o.th ?? P.th, 9, dt);
        q['sh' + k] = damp(q['sh' + k] ?? P.sh, o.sh ?? P.sh, 9, dt);
        const sw = P.swing && !this.fr ? Math.sin(G.t * 4.2 + i * 2.6) * P.swing : 0;
        a.turn('thigh_' + k, 1, 0, 0, q['th' + k] * this.pk);
        a.turn('shin_' + k, 1, 0, 0, (q['sh' + k] + sw + tr) * this.pk);
      });
      a.root.position.y = (P.y - this.hip) * this.pk;
      if (P.lean) a.turn('spine', 1, 0, 0, P.lean * this.pk);
    } else a.root.position.y = this.y0 || 0;
    if (this.bow) {
      a.turn('spine', 1, 0, 0, 0.9 * this.bow);
      a.turn('hips', 1, 0, 0, 0.5 * this.bow);
    }
    this.ak = damp(this.ak || 0, this.arms ? 1 : 0, 6, dt);
    if (this.ak > 0.01)
      for (const [n, v] of Object.entries(this.arms || this.arm0 || {})) a.turn(n, 1, 0, 0, v * this.ak);
    if (this.arms) this.arm0 = this.arms;
    if (this.pk > 0.5) {
      a.root.updateMatrixWorld(true);
      this.f.forEach((c, i) => {
        a.n['foot_' + 'LR'[i]].getWorldPosition(V);
        c.x = V.x;
        c.z = V.z;
        c.y0 = V.y - this.ank;
      });
    }
  }
}
Walker.prototype.ank = 0.075;
export const HOLD = { upperarm_L: -0.35, upperarm_R: -0.35, forearm_L: -1.2, forearm_R: -1.2 };

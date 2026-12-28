// 엄마, 아빠, 건우의 걸음과 자리. 얼굴은 화면에 들어오지 않는다
import * as T from '../../vendor/lib.js';
import { wrap, clamp, damp, until } from '../core.js';
import * as AU from '../audio.js';
import { mat, mesh, box } from './mats.js';
import { homeKid, hand, denKid } from './body.js';
import { KID } from './plan.js';

const PI = Math.PI;
export class Walker {
  constructor(a, rob, o) {
    Object.assign(this, { a, rob, v: 0.85, walk: 'walk', idle: 'idle', r: 0.15, path: [], vol: 0.7 }, o);
    a.ground();
    a.root.visible = false;
    this.c = { x: 0, z: 0, r: this.r, y0: 0, y1: 1.2, off: true, tag: this.tag };
    a.onStep = () => this.step();
  }
  step() {
    if (!this.a.root.visible || this.mute) return;
    const d = Math.hypot(this.x - this.rob.x, this.z - this.rob.z);
    AU.sfx(this.snd || 'slipper', this.vol * clamp(1.25 - d * 0.16, 0.12, 1), 0.92 + Math.random() * 0.16);
  }
  get x() {
    return this.a.root.position.x;
  }
  get z() {
    return this.a.root.position.z;
  }
  put(x, z, h) {
    this.a.root.visible = true;
    this.a.at(x, z, h);
    this.path = [];
    this.c.off = false;
    this.to = h;
    this.a.play(this.idle, { fade: 0 });
    this.sync();
    return this;
  }
  hide() {
    this.a.root.visible = false;
    this.c.off = true;
    this.path = [];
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
    this.halt = false;
    const k = (this.gid = (this.gid || 0) + 1);
    return until(() => this.gid !== k || !this.path.length);
  }
  sync() {
    this.c.x = this.x;
    this.c.z = this.z;
  }
  update(dt) {
    if (!this.a.root.visible) return;
    const R = this.a.root,
      q = this.path[0];
    let mv = false;
    if (q && !this.halt) {
      const dx = q[0] - this.x,
        dz = q[1] - this.z,
        d = Math.hypot(dx, dz);
      if (d < 0.04) this.path.shift();
      else {
        const h = Math.atan2(dx, dz),
          e = wrap(h - R.rotation.y);
        R.rotation.y += clamp(e, -dt * 5, dt * 5);
        this.to = R.rotation.y;
        // 앞을 막은 먼지는 발로 살살 민다
        const rx = this.rob.x - this.x,
          rz = this.rob.z - this.z,
          rd = Math.hypot(rx, rz),
          bl = this.solid !== false && rd < 0.42 && (rx * dx + rz * dz) / (rd * d) > 0.5 ? 0.35 : 1;
        const s = Math.min(d, this.sp * dt * bl * clamp(1.4 - Math.abs(e), 0.08, 1));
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
}
// 소파에 누운 아빠: 양말 신은 발과 늘어진 손, 덮은 담요
export function sofaDad(S) {
  const g = new T.Group(),
    sk = mat(0xe7ae8a, 0.6),
    X = 4.62,
    Y = 0.4,
    py = mat(0x8b909a, 1),
    so = mat(0x3c4250, 1);
  for (const s of [0, 1]) {
    const z = -0.52 - s * 0.02,
      x = X - 0.06 + s * 0.15,
      a = new T.CapsuleGeometry(0.062, 0.5, 6, 16).rotateX(PI / 2);
    g.add(mesh(a, py, x, Y + 0.1 + s * 0.01, z - 0.28));
    const f = new T.SphereGeometry(1, 24, 16).scale(0.047, 0.115, 0.045);
    const o = mesh(f, so, x + s * 0.01, Y + 0.165, z + 0.055);
    o.rotation.set(0.18, 0, s ? -0.35 : 0.25);
    g.add(o);
    g.add(mesh(new T.SphereGeometry(0.05, 18, 12), so, x, Y + 0.09, z + 0.03));
  }
  const bg = new T.CapsuleGeometry(0.24, 0.72, 8, 30).rotateX(PI / 2).scale(0.95, 0.72, 1),
    p = bg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.012 * Math.sin(p.getX(i) * 24 + p.getZ(i) * 9));
  bg.computeVertexNormals();
  g.add(mesh(bg, mat(0x4d6b5a, 1), X - 0.04, Y + 0.14, -1.3));
  const h = (g.hand = hand(1, 0x8b909a));
  h.scale.setScalar(1.5);
  h.position.set(4.985, 0.24, -1.42);
  h.rotation.set(PI / 2, 0, 0.1);
  h.userData.grip(0.35);
  g.add(h);
  const c = new T.SphereGeometry(1, 24, 16).scale(0.2, 0.085, 0.17);
  g.add(mesh(c, mat(0xc9893c, 1), X - 0.06, Y + 0.27, -1.93)); // 얼굴 위에 얹은 방석
  const bag = (g.bag = box(0.13, 0.17, 0.06, mat(0xe2a02c, 0.35), 4.86, Y + 0.1, -1.1));
  bag.rotation.set(-0.9, 0.4, 0.3);
  g.add(bag);
  g.traverse(o => {
    o.castShadow = false;
  });
  S.add(g);
  g.visible = false;
  return g;
}
// 이불 밑의 건우. 손 둘이 움직인다
export class Den {
  constructor(S) {
    this.g = denKid(S, KID.x, KID.z);
    this.S = S;
    this.L = hand(1);
    this.R = hand(-1);
    this.g.visible = false;
    this.t = 0;
    this.fall = 0;
    for (const h of [this.L, this.R]) {
      h.visible = false;
      S.add(h);
      h.userData.p = new T.Vector3();
      h.userData.r = new T.Vector3();
    }
    this.cr = new T.Group();
    this.cr.add(mesh(new T.CylinderGeometry(0.0065, 0.0065, 0.075, 10).rotateX(PI / 2), mat(0xd9402f, 0.5)));
    this.cr.add(mesh(new T.ConeGeometry(0.0062, 0.016, 10).rotateX(PI / 2), mat(0xd9402f, 0.5), 0, 0, 0.045));
    this.cr.position.set(0.006, -0.016, 0.075);
    this.cr.rotation.x = 0.35;
    this.R.add(this.cr);
    this.rest(true);
  }
  show(v) {
    this.g.visible = this.L.visible = this.R.visible = v;
    if (v) this.rest(true);
  }
  rest(now) {
    this.frozen = false;
    this.move('L', [KID.x + 0.33, 0.15, KID.z + 0.1], [0.25, PI / 2 + 0.3, 0], now);
    this.move('R', [KID.x + 0.33, 0.15, KID.z - 0.1], [0.25, PI / 2 - 0.3, 0], now);
    this.R.userData.grip(0.75);
  }
  move(s, p, r, now) {
    const h = this[s];
    h.userData.p.set(...p);
    if (r) h.userData.r.set(...r);
    if (now) {
      h.position.copy(h.userData.p);
      h.rotation.set(h.userData.r.x, h.userData.r.y, h.userData.r.z, 'YXZ');
    }
  }
  // 바닥의 물건으로 손을 뻗는다
  reach(x, z, s = 'L') {
    this.move(s, [x - 0.085, 0.055, z], [0.35, PI / 2, 0]);
  }
  update(dt) {
    if (!this.g.visible) return;
    this.t += dt;
    const k = this.frozen ? 0 : 1,
      sh = this.frozen ? 0.004 + Math.min(0.006, (this.fz = (this.fz || 0) + dt) * 0.001) : (this.fz = 0);
    for (const h of [this.L, this.R]) {
      const u = h.userData,
        e = this.frozen ? 0 : 1 - Math.exp(-dt * (this.fast || 6));
      h.position.lerp(u.p, e);
      h.rotation.x += (u.r.x - h.rotation.x) * e;
      h.rotation.y += wrap(u.r.y - h.rotation.y) * e;
      h.rotation.z += (u.r.z - h.rotation.z) * e;
      h.children[0] &&
        h.children[0].position.set(sh ? Math.sin(this.t * 61) * sh : 0, sh ? Math.sin(this.t * 53) * sh : 0, 0);
      if (sh) {
        h.position.x += Math.sin(this.t * 57 + (h === this.L ? 0 : 2)) * sh * 0.5;
        h.position.y += Math.sin(this.t * 49) * sh * 0.5;
      }
    }
    this.fall = damp(this.fall, this.down ? 1 : 0, this.down ? 9 : 3, dt);
    this.g.rotation.x = this.fall * 1.1;
    this.g.position.y = this.fall * 0.05;
    this.g.scale.y = 1 + Math.sin(this.t * 2.1) * 0.006 * k + (this.giggle ? Math.sin(this.t * 21) * 0.012 : 0);
  }
}
export function cast(p) {
  const { mom, dad, kid, rob, house } = p,
    S = house.scene;
  mom.fuzz(/robe/, { high: 6, mid: 4, low: 0 }[p.R.tier.name] ?? 4);
  for (const a of [mom, dad, kid]) {
    S.add(a.root);
    a.root.updateMatrixWorld(true);
  }
  homeKid(kid);
  if (dad.n.bag)
    dad.m.traverse(o => {
      if ((o.isMesh && /bag|card/.test(o.material.name)) || /trash/.test(o.name)) o.visible = false;
    });
  p.M = new Walker(mom, rob, { tag: 'mom', v: 0.82 });
  p.D = new Walker(dad, rob, { tag: 'dad', v: 0.85, snd: 'slipper', r: 0.17, vol: 0.5 });
  p.K = new Walker(kid, rob, {
    tag: 'kid',
    v: 0.75,
    walk: 'walk_snow',
    idle: 'look',
    r: 0.1,
    snd: 'bump_soft',
    vol: 0.3,
  });
  p.den = new Den(S);
  p.sofa = sofaDad(S);
}

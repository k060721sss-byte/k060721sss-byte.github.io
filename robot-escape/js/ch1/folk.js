// 엄마, 아빠, 건우의 걸음과 자리. 얼굴은 화면에 들어오지 않는다
import * as T from '../../vendor/lib.js';
import { wrap, damp } from '../core.js';
import { mat, mesh } from './mats.js';
import { Walker } from './walker.js';
import { homeKid, hand, denKid } from './body.js';
import { KID } from './plan.js';

const PI = Math.PI;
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
  p.folks = [p.M, p.D, p.K];
  hairCap(kid);
}
// 엎드린 건우의 뒤통수. 얼굴은 바닥 쪽이라 안 보인다
function hairCap(k) {
  const g = new T.Group(),
    m = mat(0x2c211c, 0.9),
    e = new T.SphereGeometry(1, 24, 18).scale(0.098, 0.105, 0.1);
  g.add(mesh(e, m, 0, 0.1, 0));
  const w = new T.Vector3();
  k.root.updateMatrixWorld(true);
  const sc = k.n.neck.getWorldScale(w).x;
  g.scale.setScalar(1 / sc);
  g.quaternion.copy(k.n.neck.getWorldQuaternion(new T.Quaternion()).invert());
  k.n.neck.add(g);
  g.visible = false;
  k.cap = g;
}

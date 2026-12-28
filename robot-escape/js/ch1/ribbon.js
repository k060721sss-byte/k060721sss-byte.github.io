// 사장님이 물고 달아나는 리본. 입 뒤로 길게 끌린다
import * as T from '../../vendor/lib.js';
import { G } from '../core.js';
import { mat } from './mats.js';

const N = 34,
  L = 0.05;
export class Tail {
  constructor(p) {
    this.p = p;
    this.P = Array.from({ length: N }, () => new T.Vector3());
    const g = (this.g = new T.BufferGeometry()),
      I = [];
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3));
    for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    g.setIndex(I);
    this.o = new T.Mesh(g, mat(0xc4342c, 0.45, { side: T.DoubleSide }));
    this.o.frustumCulled = false;
    this.o.visible = false;
    p.house.scene.add(this.o);
  }
  // 누가 들고 있는지. 처음에는 사장님
  head() {
    const p = this.p,
      w = this.hand;
    if (w) {
      const v = new T.Vector3();
      w.a.n.hand_R.getWorldPosition(v);
      v.y -= 0.05;
      return v;
    }
    const c = p.cat.root;
    return new T.Vector3(
      c.position.x + Math.sin(c.rotation.y) * 0.2,
      c.position.y + 0.15,
      c.position.z + Math.cos(c.rotation.y) * 0.2,
    );
  }
  show(v) {
    this.o.visible = v;
    const h = this.head();
    this.P.forEach((q, i) => q.set(h.x + i * 0.01, h.y, h.z));
  }
  update(dt) {
    if (!this.o.visible) return;
    const P = this.P,
      h = this.head(),
      n = this.hand ? 14 : N,
      A = this.g.attributes.position;
    P[0].copy(h);
    for (let i = 1; i < N; i++) {
      const q = P[i];
      q.y = Math.max(0.008 + 0.006 * Math.sin(i * 1.7), q.y - dt * 1.6);
      const d = q.distanceTo(P[i - 1]),
        l = i < n ? L : 0.001;
      if (d > l) q.lerp(P[i - 1], 1 - l / d);
    }
    for (let i = 0; i < N; i++) {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(N - 1, i + 1)],
        dx = b.x - a.x,
        dz = b.z - a.z,
        k = 0.016 / (Math.hypot(dx, dz) || 1),
        q = P[i],
        w = 0.01 * Math.sin(i * 0.9 + G.t * 5);
      if (Math.hypot(dx, dz) < 0.02)
        (A.setXYZ(i * 2, q.x - 0.016, q.y, q.z), A.setXYZ(i * 2 + 1, q.x + 0.016, q.y, q.z));
      else {
        A.setXYZ(i * 2, q.x + dz * k, q.y + w * 0.4, q.z - dx * k);
        A.setXYZ(i * 2 + 1, q.x - dz * k, q.y - w * 0.4 + 0.004, q.z + dx * k);
      }
    }
    A.needsUpdate = true;
    this.g.computeVertexNormals();
  }
}

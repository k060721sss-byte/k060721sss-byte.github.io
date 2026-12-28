// 삼킬 수 있는 것들의 모양
import * as T from '../../vendor/lib.js';
import { wrap } from '../core.js';
import { mat, mesh, tex, deer, machine } from './mats.js';

const PI = Math.PI;
const merge = (n, f) => {
  const g = new T.Group();
  for (let i = 0; i < n; i++) g.add(f(i));
  return g;
};
let sd = 3;
const r1 = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const M = {};
export const m = (k, f) => M[k] || (M[k] = f());
export const MAKE = {
  crumb: () =>
    merge(13, i => {
      const a = r1() * 6.3,
        d = Math.sqrt(r1()) * 0.062,
        s = i < 3 ? 0.013 : 0.004 + r1() * 0.006,
        o = mesh(
          new T.DodecahedronGeometry(s, 0),
          m('cr' + (i % 2), () => mat(i % 2 ? 0xe2a245 : 0xf2c46c, 0.9)),
          Math.cos(a) * d,
          s * 0.6,
          Math.sin(a) * d,
        );
      o.scale.set(1, 0.6 + r1() * 0.4, 1.3);
      o.rotation.set(r1() * 3, r1() * 6, r1() * 3);
      o.castShadow = false;
      return o;
    }),
  lego: () => {
    const q = m('lego', () => mat(0xd8372c, 0.35)),
      g = new T.Group();
    g.add(mesh(new T.BoxGeometry(0.048, 0.02, 0.024), q, 0, 0.01, 0));
    for (const x of [-18, -6, 6, 18])
      for (const z of [-6, 6])
        g.add(mesh(new T.CylinderGeometry(0.0036, 0.0036, 0.004, 12), q, x / 1000, 0.022, z / 1000));
    return g;
  },
  band: () => {
    const g = new T.Group(),
      a = mesh(
        new T.TorusGeometry(0.026, 0.0062, 10, 32).rotateX(PI / 2),
        m('band', () => mat(0xd66b92, 0.9)),
        0,
        0.007,
        0,
      );
    a.scale.z = 0.8;
    g.add(
      a,
      mesh(
        new T.SphereGeometry(0.011, 16, 12),
        m('bead', () => mat(0xf7d35c, 0.4)),
        0.024,
        0.011,
        0.004,
      ),
    );
    return g;
  },
  rice: () =>
    merge(5, i => {
      const o = mesh(
        new T.CapsuleGeometry(0.0042, 0.008, 4, 8).rotateZ(PI / 2),
        m('rice', () => mat(0xfffaf0, 0.5)),
        (r1() - 0.5) * 0.05,
        0.004,
        (r1() - 0.5) * 0.05,
      );
      o.rotation.y = r1() * 3;
      return o;
    }),
  crayon: () => {
    const g = new T.Group(),
      q = m('crayon', () => mat(0x3f8fd0, 0.6));
    g.add(
      mesh(new T.CylinderGeometry(0.0072, 0.0072, 0.038, 12).rotateZ(PI / 2), q, 0, 0.0072, 0),
      mesh(new T.ConeGeometry(0.0068, 0.014, 12).rotateZ(-PI / 2), q, 0.026, 0.0072, 0),
    );
    return g;
  },
  tape: () => {
    const g = new T.Group();
    for (let i = 0; i < 3; i++) {
      const o = mesh(
        new T.CylinderGeometry(0.018, 0.021, 0.02, 16, 1, true, i, 4.4),
        m('tape', () => mat(0xe6d49a, 0.35, { side: T.DoubleSide, transparent: true, opacity: 0.85 })),
        i * 0.012,
        0.014,
        (i - 1) * 0.015,
      );
      o.rotation.set(0.4 * i, 0, 1.2 + i * 0.5);
      g.add(o);
    }
    return g;
  },
  deer: () =>
    sheet(
      m('deer', () => mat(0xffffff, 0.7, { map: tex(256, 256, deer), side: T.DoubleSide })),
      0.1,
      0.08,
    ),
  wrap: () =>
    sheet(
      m('wrap', () => mat(0xffffff, 0.6, { map: tex(512, 400, wrapArt), side: T.DoubleSide })),
      0.15,
      0.117,
    ),
};
export function wrapArt(x, w, h) {
  x.fillStyle = '#f6f3ec';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#3f7f93';
  x.fillRect(0, h * 0.87, w, h);
  machine(x, w / 2, h * 0.4, w / 300);
}
function sheet(mt, w, h) {
  const g = new T.PlaneGeometry(w, h, 12, 9).rotateX(-PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) / w,
      Z = p.getZ(i) / h,
      e = Math.max(0, Math.abs(X) - 0.28, Math.abs(Z) - 0.3);
    p.setY(i, 0.004 + e * e * 0.28 + 0.002 * Math.sin(X * 11 + Z * 5));
    if (Math.abs(X) > 0.49 || Math.abs(Z) > 0.49) {
      p.setX(i, p.getX(i) - Math.sign(X) * r1() * 0.009);
      p.setZ(i, p.getZ(i) - Math.sign(Z) * r1() * 0.008);
    }
  }
  g.computeVertexNormals();
  const o = new T.Group();
  o.add(mesh(g, mt));
  return o;
}

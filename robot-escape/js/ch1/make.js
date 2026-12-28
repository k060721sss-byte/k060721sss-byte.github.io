// 삼킬 수 있는 것들의 모양
import * as T from '../../vendor/lib.js';
import { wrap } from '../core.js';
import { mat, mesh, tex, deer, KF } from './mats.js';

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
  ribbon: () => {
    const g = new T.Group(),
      q = m('ribbon', () => mat(0xc4342c, 0.4, { side: T.DoubleSide }));
    for (let i = 0; i < 2; i++) {
      const o = mesh(
        new T.CylinderGeometry(0.02 - i * 0.005, 0.026, 0.02, 18, 1, true, i * 2, 4.6),
        q,
        i * 0.03,
        0.013,
        0,
      );
      o.rotation.set(0.3 * i, 0, i * 0.8);
      g.add(o);
    }
    return g;
  },
  // 뜯긴 상자 조각. 그림 면이 +Z를 본다. 기울기는 things.js가 준다
  card: () => {
    const g = new T.Group(),
      p = new T.PlaneGeometry(0.27, 0.135, 10, 5);
    const a = p.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, 0.006 * Math.sin(a.getX(i) * 14 + 1));
    p.translate(0, 0.0675, 0);
    p.computeVertexNormals();
    const q = m('card', () => {
      const t = tex(1024, 512, cardArt);
      return mat(0xffffff, 0.8, {
        map: t,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.16,
        alphaTest: 0.5,
        side: T.DoubleSide,
      });
    });
    g.add(mesh(p, q));
    return g;
  },
};
// 크게 '로봇처'. 마지막 글자는 밑이 찢어졌다 (원래는 '로봇청소기')
export function cardArt(x, w, h) {
  x.clearRect(0, 0, w, h);
  x.save();
  x.beginPath();
  x.moveTo(w * 0.02, h * 0.05);
  for (let i = 1; i < 12; i++) x.lineTo((i * w) / 12, h * (0.03 + 0.02 * (i % 2)));
  for (let i = 0; i < 7; i++) x.lineTo(w * (0.975 - 0.02 * (i % 2)), h * (0.05 + i * 0.115));
  x.lineTo(w * 0.93, h * 0.79);
  x.lineTo(w * 0.86, h * 0.815);
  x.lineTo(w * 0.8, h * 0.8);
  x.lineTo(w * 0.72, h * 0.83);
  x.lineTo(w * 0.68, h * 0.93);
  for (let i = 8; i > 0; i--) x.lineTo((i * w * 0.66) / 8, h * (0.95 + 0.03 * (i % 2)));
  x.lineTo(w * 0.02, h * 0.93);
  x.closePath();
  x.clip();
  x.fillStyle = '#f8f5ee';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#17232f';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `900 ${h * 0.6}px ${KF}`;
  x.fillText('로', w * 0.19, h * 0.5);
  x.fillText('봇', w * 0.5, h * 0.5);
  x.font = `900 ${h * 0.56}px ${KF}`;
  x.fillText('처', w * 0.81, h * 0.44);
  // 받침이 있던 흔적
  x.lineWidth = h * 0.05;
  x.strokeStyle = '#17232f';
  x.beginPath();
  x.arc(w * 0.8, h * 0.93, h * 0.12, Math.PI * 1.2, Math.PI * 1.8);
  x.stroke();
  x.restore();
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

// 화장실: 물바닥, 세면대, 발판, 변기. 그리고 저녁에 펴는 작은 상
import * as T from '../../vendor/lib.js';
import { BATH as B, BDOOR as D, TABLE } from './plan.js';
import { mat, mesh, box, tex, sr } from './mats.js';

const PI = Math.PI;
const tile = (c, l, n, rx, ry) =>
  tex(
    256,
    256,
    (x, w, h) => {
      x.fillStyle = l;
      x.fillRect(0, 0, w, h);
      const s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          x.fillStyle = c;
          x.globalAlpha = 0.86 + sr() * 0.14;
          x.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
        }
      x.globalAlpha = 1;
    },
    rx,
    ry,
  );
export const SINK = { x: 11.75, z: -7.78 },
  STOOL = { x: 11.75, z: -7.4 };
export function buildBath(S) {
  const G = new T.Group(),
    w = B.x1 - B.x0,
    d = B.z1 - B.z0,
    cx = (B.x0 + B.x1) / 2,
    cz = (B.z0 + B.z1) / 2,
    wall = mat(0xffffff, 0.35, { map: tile('#dfe9ea', '#b9c8ca', 4, 3, 3) }),
    por = mat(0xfbfbf8, 0.2);
  const flat = (W, H, m, x, y, z, rx, ry) => {
    const g = new T.PlaneGeometry(W, H, 10, 8);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    G.add(mesh(g, m, x, y, z));
  };
  flat(w, d, mat(0xffffff, 0.12, { map: tile('#8fb0b8', '#d5dfe0', 5, 2.2, 1.6) }), cx, 0.0005, cz, -PI / 2);
  flat(w, d, mat(0xeef0ec, 0.9), cx, 2.3, cz, PI / 2);
  flat(d, 2.3, wall, B.x0, 1.15, cz, 0, PI / 2);
  flat(d, 2.3, wall, B.x1, 1.15, cz, 0, -PI / 2);
  flat(w, 2.3, wall, cx, 1.15, B.z0);
  const a = D.x0 - B.x0,
    b = B.x1 - D.x1;
  flat(a, 2.3, wall, B.x0 + a / 2, 1.15, B.z1 - 0.002, 0, PI);
  flat(b, 2.3, wall, D.x1 + b / 2, 1.15, B.z1 - 0.002, 0, PI);
  flat(D.x1 - D.x0, 0.25, wall, (D.x0 + D.x1) / 2, 2.17, B.z1 - 0.002, 0, PI);
  // 고인 물
  const wet = mat(0xbfe0ea, 0.02, { transparent: true, opacity: 0.38, depthWrite: false });
  for (const [x, z, r, s] of [
    [12.2, -7.25, 0.3, 1.5],
    [11.5, -7.05, 0.17, 1.2],
    [12.75, -7.65, 0.2, 0.8],
  ]) {
    const o = mesh(new T.CircleGeometry(r, 26).rotateX(-PI / 2), wet, x, 0.003, z, false);
    o.scale.x = s;
    o.renderOrder = 2;
    G.add(o);
  }
  // 세면대와 거울
  G.add(mesh(new T.CylinderGeometry(0.08, 0.1, 0.7, 20), por, SINK.x, 0.35, SINK.z));
  const bowl = new T.SphereGeometry(0.25, 28, 16, 0, 7, PI / 2, PI / 2).scale(1.1, 0.62, 0.86);
  G.add(mesh(bowl, mat(0xfbfbf8, 0.2, { side: T.DoubleSide }), SINK.x, 0.84, SINK.z + 0.02));
  G.add(box(0.03, 0.14, 0.03, mat(0xb9c0c4, 0.2, { metalness: 0.7 }), SINK.x, 0.9, SINK.z - 0.18));
  G.add(box(0.55, 0.6, 0.02, mat(0x9fb6bf, 0.05), SINK.x, 1.4, B.z0 + 0.02));
  // 발판
  const st = mat(0xe9b44c, 0.6);
  G.add(box(0.36, 0.03, 0.24, st, STOOL.x, 0.145, STOOL.z));
  for (const s of [-1, 1]) G.add(box(0.03, 0.14, 0.22, st, STOOL.x + s * 0.15, 0.07, STOOL.z));
  // 변기
  const tx = 12.7,
    tz = -7.72;
  G.add(mesh(new T.CylinderGeometry(0.17, 0.13, 0.36, 24), por, tx, 0.18, tz + 0.08));
  const lid = mesh(new T.CylinderGeometry(0.2, 0.2, 0.04, 28), mat(0xffffff, 0.3), tx, 0.385, tz + 0.1);
  lid.scale.z = 1.2;
  G.add(lid);
  G.add(box(0.4, 0.36, 0.16, por, tx, 0.52, tz - 0.2));
  // 매트와 욕실 신발
  G.add(box(0.6, 0.012, 0.34, mat(0xd8806a, 1), 12.3, 0.008, -6.86));
  for (const s of [0, 1]) {
    const o = box(0.085, 0.02, 0.22, mat(0x6fa3c7, 0.6), 11.25 + s * 0.11, 0.012, -6.95 + s * 0.03);
    o.rotation.y = 0.2 + s * 0.2;
    G.add(o, box(0.09, 0.03, 0.06, mat(0x6fa3c7, 0.6), 11.25 + s * 0.11, 0.035, -6.91 + s * 0.03));
  }
  S.add(G);
  const s = (x0, x1, z0, z1, o = {}) => ({ x0, x1, z0, z1, y0: 0, y1: 2, ...o });
  return {
    G,
    solids: [
      s(B.x0 - 0.1, B.x0, B.z0, B.z1, { wall: 1 }),
      s(B.x1, B.x1 + 0.1, B.z0, B.z1, { wall: 1 }),
      s(B.x0, B.x1, B.z0 - 0.1, B.z0, { wall: 1 }),
      s(STOOL.x - 0.18, STOOL.x + 0.18, STOOL.z - 0.12, STOOL.z + 0.12, { y1: 0.16 }),
      s(tx - 0.2, tx + 0.2, B.z0, tz + 0.28, { y1: 0.8 }),
    ],
    circles: [{ x: SINK.x, z: SINK.z, r: 0.1, y0: 0, y1: 0.8 }],
  };
}
// 작은 상. 펴기 전에는 없다
export function buildTable(S) {
  const g = new T.Group(),
    { x, z, w, d, h } = TABLE,
    wood = mat(0xb07a45, 0.45);
  g.add(box(w, 0.03, d, wood, 0, h, 0), box(w - 0.06, 0.03, d - 0.06, mat(0x8a5c33, 0.6), 0, h - 0.028, 0));
  const c = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const X = a * (w / 2 - 0.07),
        Z = b * (d / 2 - 0.07);
      g.add(mesh(new T.CylinderGeometry(0.016, 0.013, h - 0.03, 12), wood, X, (h - 0.03) / 2, Z));
      c.push({ x: x + X, z: z + Z, r: 0.016, y0: 0, y1: h, off: true });
    }
  const dish = new T.Group();
  const bowl = (X, Z, r, k) =>
    dish.add(mesh(new T.CylinderGeometry(r, r * 0.6, r * 0.75, 24), mat(k, 0.35), X, h + 0.015 + r * 0.37, Z));
  for (const [X, Z] of [
    [-0.3, -0.17],
    [0.3, -0.17],
    [0, 0.17],
  ])
    bowl(X, Z, 0.055, 0xf4efe4);
  bowl(0, -0.03, 0.1, 0x5c6f63);
  bowl(-0.18, 0.05, 0.05, 0xc9dbe0);
  bowl(0.2, 0.06, 0.05, 0xe2b7a0);
  g.add(dish);
  g.position.set(x, 0, z);
  g.visible = false;
  S.add(g);
  const u = { x0: 0, x1: 0, z0: 0, z1: 0, h: h - 0.045 };
  return {
    g,
    dish,
    circles: c,
    under: u,
    set(v) {
      g.visible = v;
      c.forEach(q => (q.off = !v));
      Object.assign(u, v ? { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 } : { x0: 0, x1: 0 });
    },
  };
}

// 건우의 몸: 집에서 입는 옷으로 갈아입히고, 이불 밑에서는 손과 발만 나온다
import * as T from '../../vendor/lib.js';
import { mat, mesh } from './mats.js';

const SKIN = 0xf0b896,
  SOCK = 0xf3e9d6;
// 눈밭용 모델에서 모자, 목도리, 머리, 장화를 걷어 내고 양말을 신긴다
export function homeKid(k) {
  k.m.traverse(o => {
    if (!o.isMesh) return;
    const n = o.material.name;
    if (/hair|fur|boot|gloss|skin/.test(n)) {
      o.visible = false;
      return;
    }
    if (n === 'kid_coat') {
      o.material.map = null;
      o.material.vertexColors = false;
      o.material.color.set(0x7f9cc4);
      o.material.roughness = 1;
      o.material.needsUpdate = true;
    }
    if (n === 'kid_knit') {
      // 손만 남긴다
      const g = o.geometry,
        I = g.index,
        si = g.attributes.skinIndex,
        sw = g.attributes.skinWeight,
        B = o.skeleton.bones,
        keep = [];
      const hand = i => {
        let b = 0,
          w = -1;
        for (let q = 0; q < 4; q++) {
          const v = sw.getComponent(i, q);
          if (v > w) {
            w = v;
            b = si.getComponent(i, q);
          }
        }
        return /^hand_/.test(B[b].name);
      };
      for (let i = 0; i < I.count; i += 3) {
        const a = [0, 1, 2].map(q => I.getX(i + q));
        if (a.every(hand)) keep.push(...a);
      }
      g.setIndex(keep);
      o.material.map = null;
      o.material.vertexColors = false;
      o.material.normalMap = null;
      o.material.color.set(SKIN);
      o.material.roughness = 0.6;
      o.material.needsUpdate = true;
    }
  });
  k.n.head.scale.setScalar(0.001);
  const sock = mat(SOCK, 1),
    skin = mat(SKIN, 0.6),
    feet = [];
  k.root.updateMatrixWorld(true);
  const v = new T.Vector3(),
    q = new T.Quaternion();
  for (const s of ['L', 'R']) {
    const f = k.n['foot_' + s],
      g = foot(sock, skin);
    f.getWorldPosition(v);
    f.getWorldQuaternion(q);
    // 발목 뼈에 매단다. 발바닥이 바닥(0)에 닿게
    const w = new T.Group();
    f.add(w);
    const sc = f.getWorldScale(new T.Vector3()).x;
    w.scale.setScalar(1 / sc);
    w.quaternion.copy(q.invert());
    w.position.set(0, 0, 0);
    g.position.y = -(v.y - k.root.position.y);
    w.add(g);
    feet.push(g);
  }
  k.bare = b => feet.forEach(g => g.userData.set(b));
  k.toes = v => feet.forEach(g => g.userData.curl(v));
  return k;
}
// 발 하나. 발목이 원점 위, 앞은 +Z
export function foot(sock, skin) {
  const g = new T.Group(),
    S = new T.Group(),
    B = new T.Group();
  const shape = (m, G, w = 1) => {
    const a = new T.SphereGeometry(1, 24, 16).scale(0.036, 0.034, 0.075);
    a.translate(0, 0.032, 0.035);
    G.add(mesh(a, m));
    const h = new T.SphereGeometry(1, 20, 14).scale(0.031, 0.036, 0.036);
    h.translate(0, 0.034, -0.022);
    G.add(mesh(h, m));
    G.add(mesh(new T.CylinderGeometry(0.04 * w, 0.032 * w, 0.1, 20), m, 0, 0.085, -0.02));
  };
  shape(sock, S);
  shape(skin, B, 0.8);
  const y = mat(0xe3a63f, 1),
    t = new T.SphereGeometry(1, 20, 14).scale(0.0345, 0.032, 0.034);
  t.translate(0, 0.032, 0.08);
  S.add(mesh(t, y));
  const hl = new T.SphereGeometry(1, 18, 12).scale(0.0315, 0.031, 0.03);
  hl.translate(0, 0.032, -0.031);
  S.add(mesh(hl, y));
  for (const h of [0.108, 0.128]) S.add(mesh(new T.CylinderGeometry(0.0405, 0.0395, 0.008, 20), y, 0, h, -0.02));
  const toes = [];
  for (let i = 0; i < 5; i++) {
    const r = i ? 0.0115 - i * 0.0008 : 0.0155,
      t = new T.Group();
    t.position.set((i - 1.9) * 0.0155, 0.018, 0.094 - i * i * 0.0018);
    t.add(mesh(new T.SphereGeometry(1, 14, 10).scale(r, r * 0.9, r * 1.35), skin, 0, 0, 0.008));
    B.add(t);
    toes.push(t);
  }
  g.add(S, B);
  B.visible = false;
  g.userData.set = b => {
    S.visible = !b;
    B.visible = b;
  };
  g.userData.curl = v =>
    toes.forEach(t => {
      t.rotation.x = v * 0.9;
      t.position.y = 0.018 + v * 0.004;
    });
  return g;
}
// 손 하나. 손목이 원점, 손가락은 +Z, 손바닥은 아래
export function hand(side = 1, sleeve = 0x7f9cc4) {
  const g = new T.Group(),
    skin = mat(SKIN, 0.6),
    cl = mat(sleeve, 1),
    F = [];
  const palm = new T.SphereGeometry(1, 22, 14).scale(0.031, 0.017, 0.036);
  palm.translate(0, 0, 0.036);
  g.add(mesh(palm, skin));
  const fin = (x, z, l, r, ry) => {
    const a = new T.Group(),
      b = new T.Group();
    a.position.set(x, 0.001, z);
    a.rotation.y = ry;
    a.add(mesh(new T.CapsuleGeometry(r, l * 0.5, 5, 10).rotateX(Math.PI / 2), skin, 0, 0, l * 0.25));
    b.position.z = l * 0.5;
    b.add(mesh(new T.CapsuleGeometry(r * 0.93, l * 0.45, 5, 10).rotateX(Math.PI / 2), skin, 0, 0, l * 0.22));
    a.add(b);
    g.add(a);
    F.push([a, b]);
  };
  for (let i = 0; i < 4; i++)
    fin(
      (i - 1.5) * 0.0165,
      0.06 - Math.abs(i - 1.4) * 0.003,
      0.042 - Math.abs(i - 1.4) * 0.005,
      0.0088,
      (i - 1.5) * 0.07,
    );
  fin(-side * 0.028, 0.022, 0.036, 0.0095, -side * 0.75);
  g.add(mesh(new T.CylinderGeometry(0.021, 0.023, 0.05, 16).rotateX(Math.PI / 2), skin, 0, 0, -0.012));
  g.add(mesh(new T.CylinderGeometry(0.034, 0.046, 0.2, 18).rotateX(Math.PI / 2), cl, 0, 0.002, -0.125));
  g.userData.grip = v =>
    F.forEach(([a, b], i) => {
      a.rotation.x = v * (i < 4 ? 0.9 : 0.4);
      b.rotation.x = v * (i < 4 ? 1.1 : 0.6);
    });
  g.userData.grip(0.25);
  return g;
}
// 이불을 뒤집어쓰고 앉은 건우
export function denKid(S, x, z) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  const bl = mat(0x8a5a6a, 1, { side: T.DoubleSide }),
    py = mat(0x5f7fc8, 1),
    sock = mat(SOCK, 1);
  const n = 48,
    k = 16,
    p = [],
    I = []; // 앞이 벌어진 이불 고깔. 안쪽은 깜깜하다
  for (let j = 0; j <= k; j++)
    for (let i = 0; i <= n; i++) {
      const t = j / k,
        a = -Math.PI + 0.62 * t + (i / n) * (Math.PI * 2 - 1.24 * t) + Math.PI,
        r = 0.1 + 0.22 * Math.pow(t, 0.7) + 0.012 * Math.sin(a * 9 + t * 3) * t;
      p.push(
        Math.cos(a) * r * (Math.cos(a) > 0 ? 0.8 : 0.95) - 0.06,
        0.6 * (1 - t) + (t < 0.15 ? -0.03 * (1 - t / 0.15) : 0) + 0.004,
        Math.sin(a) * r * 1.15,
      );
      if (i < n && j < k) {
        const q = j * (n + 1) + i;
        I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1);
      }
    }
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  G.setIndex(I);
  G.computeVertexNormals();
  g.add(mesh(G, bl));
  g.add(mesh(new T.SphereGeometry(0.112, 20, 12), bl, -0.06, 0.555, 0));
  g.add(mesh(new T.SphereGeometry(1, 20, 14).scale(0.17, 0.27, 0.2), mat(0x2a2430, 1), -0.08, 0.27, 0));
  for (const s of [-1, 1]) {
    // 양반다리
    const a = new T.CapsuleGeometry(0.058, 0.2, 6, 14).rotateZ(Math.PI / 2).rotateY(s * 0.75);
    g.add(mesh(a, py, 0.1, 0.062, s * 0.13));
    const b = new T.CapsuleGeometry(0.05, 0.16, 6, 14).rotateX(Math.PI / 2).rotateY(s * -0.35);
    g.add(mesh(b, py, 0.2, 0.052, s * 0.07));
    g.add(
      mesh(
        new T.SphereGeometry(1, 22, 14).scale(0.038, 0.034, 0.078).rotateY(s * -0.5),
        sock,
        0.275,
        0.04,
        s * 0.055,
      ),
    );
  }
  S.add(g);
  return g;
}

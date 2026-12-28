// 안방: 바닥, 벽, 침대, 침대 밑 상자, 널린 포장지. 문은 복도 벽에 새로 낸다
import * as T from '../../vendor/lib.js';
import { U } from '../shade.js';
import { DOOR, BDOOR, BATH, ROOM as R, BED as B, BOX } from './plan.js';
import { mat, tex, mesh, box, sr, deer, machine, KF } from './mats.js';

const PI = Math.PI,
  D = DOOR;
// 새 방에는 구운 빛이 없다. 빛 격자에 안방 등 하나를 직접 그려 넣는다
export function lightRoom(house, k) {
  const { w, h, a } = house.pb,
    t = U.p0.value;
  const { b } = house.pb,
    jh = Math.round(((-5.55 + 8.1) / 8.2) * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      // 문은 벽 속에 있어 어둡다. 복도 빛을 옮겨 온다
      const x = (i / w) * 15.6 - 0.1,
        z = (j / h) * 8.2 - 8.1;
      const a1 = x > 10 && x < 11.2 && z > -5.4 && z < -5.06,
        a2 = x > 11.7 && x < 12.9 && z > -6.7 && z < -6.3;
      if (!a1 && !a2) continue;
      for (let q = 0; q < 4; q++) {
        a[(j * w + i) * 4 + q] = a[(jh * w + i) * 4 + q];
        b[(j * w + i) * 4 + q] = b[(jh * w + i) * 4 + q];
      }
    }
  const is = Math.round(((5.12 + 0.1) / 15.6) * w); // 소파 자리도 어둡게 구워져 있다. 앞 바닥의 빛을 쓴다
  for (let j = 0; j < h; j++)
    for (let i = 0; i < is; i++) {
      const x = (i / w) * 15.6 - 0.1,
        z = (j / h) * 8.2 - 8.1;
      if (x < 3.95 || z < -2.2 || z > -0.2) continue;
      for (let q = 0; q < 4; q++) {
        a[(j * w + i) * 4 + q] = a[(j * w + is) * 4 + q];
        b[(j * w + i) * 4 + q] = b[(j * w + is) * 4 + q];
      }
    }
  U.p1.value.needsUpdate = true;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = (i / w) * 15.6 - 0.1,
        z = (j / h) * 8.2 - 8.1;
      if (x > BATH.x0 - 0.1 && x < BATH.x1 + 0.1 && z < BATH.z1) {
        const n = (j * w + i) * 4,
          v = 0.16 + 0.3 * Math.exp(-((x - 12) ** 2 + (z + 7.3) ** 2) * 0.5);
        [0.95, 0.97, 0.9].forEach((c, q) => (a[n + q] = Math.min(255, Math.sqrt((v * c) / 4) * 255 * 1.35)));
      }
      if (x < R.x0 - 0.1 || x > R.x1 + 0.1 || z < -5.06 || z > R.z1 + 0.15) continue;
      const d = Math.hypot(x - 11.2, z + 3.3),
        v = k * (0.075 + 0.22 * Math.exp(-d * d * 0.42)),
        n = (j * w + i) * 4;
      [1, 0.8, 0.56].forEach((c, q) => (a[n + q] = Math.min(255, Math.sqrt((v * c) / 4) * 255 * 1.35)));
    }
  t.needsUpdate = true;
}
// 복도 벽의 문 자리를 비운다
export function cutWall(house) {
  const g = v => v.toFixed(3);
  const H = (d, a, b) =>
    `if (vWP.x > ${g(d.x0)} && vWP.x < ${g(d.x1)} && vWP.y > .004 && vWP.y < ${g(d.h)} && ` +
    `vWP.z > ${g(a)} && vWP.z < ${g(b)}) discard;`;
  const hole = H(DOOR, -5.32, -5.0) + H(BDOOR, -6.7, -6.38);
  for (const k in house.mats) {
    if (!/^hall/.test(k)) continue;
    const m = house.mats[k],
      f0 = m.onBeforeCompile,
      k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (s, r) => {
      f0(s, r);
      s.fragmentShader = s.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n' + hole,
      );
    };
    m.customProgramCacheKey = () => k0() + 'cut';
    m.needsUpdate = true;
  }
  for (const [d, z] of [
    [DOOR, -5.2],
    [BDOOR, -6.62],
  ]) {
    const S = house.solids,
      i = S.findIndex(s => s.wall && s.x0 === 9.72 && s.z0 === z),
      w = S[i];
    S.splice(i, 1, { ...w, x1: d.x0 }, { ...w, x0: d.x1 });
  }
}
// D: 어느 문인지. 문짝은 늘 방 안쪽으로 열린다
export function buildDoor(S, D = DOOR, tag = 'door') {
  const o = { D },
    si = D.zi > D.zo ? 1 : -1,
    W = D.x1 - D.x0,
    wh = mat(0xe9e2d4, 0.55),
    fr = mat(0xf3ede0, 0.6),
    br = mat(0xb99a62, 0.35, { metalness: 0.6 });
  const p = (o.pivot = new T.Group());
  p.position.set(D.x0 + 0.03, 0, D.zi - 0.03 * si);
  p.add(box(W - 0.06, D.h - 0.05, 0.036, wh, W / 2 - 0.03, D.h / 2 + 0.005, 0));
  for (const [y, h] of [
    [0.52, 0.72],
    [1.42, 0.86],
  ])
    for (const s of [-1, 1]) p.add(box(W - 0.26, h, 0.006, fr, W / 2 - 0.03, y, s * 0.02));
  for (const s of [-1, 1]) {
    p.add(box(0.012, 0.012, 0.05, br, W - 0.12, 0.98, s * 0.04));
    p.add(box(0.11, 0.016, 0.014, br, W - 0.16, 0.98, s * 0.062));
  }
  S.add(p);
  const m = (D.zo + D.zi) / 2;
  for (const x of [D.x0 + 0.012, D.x1 - 0.012]) S.add(box(0.05, D.h, 0.15, fr, x, D.h / 2, m));
  S.add(box(W + 0.05, 0.06, 0.15, fr, (D.x0 + D.x1) / 2, D.h, m));
  S.add(box(W, 0.008, 0.13, mat(0x9a7450, 0.5), (D.x0 + D.x1) / 2, 0.001, m));
  // 문틈으로 새는 빛
  const lm = (o.leak = new T.MeshBasicMaterial({
    color: new T.Color(3.2, 2.1, 1.05),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }));
  const fl = tex(128, 64, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,200,120,.75)');
    g.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  });
  o.spill = new T.MeshBasicMaterial({
    map: fl,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const a = mesh(new T.PlaneGeometry(W - 0.07, 0.01), lm, (D.x0 + D.x1) / 2, 0.012, D.zo + 0.062 * si, false);
  a.rotation.y = si > 0 ? PI : 0;
  const b = mesh(new T.PlaneGeometry(0.007, D.h - 0.1), lm, D.x1 - 0.034, D.h / 2, D.zo + 0.062 * si, false);
  b.rotation.y = si > 0 ? PI : 0;
  const c = mesh(
    new T.PlaneGeometry(W - 0.06, 0.46).rotateX(-PI / 2).rotateY(si > 0 ? PI : 0),
    o.spill,
    (D.x0 + D.x1) / 2,
    0.006,
    D.zo - 0.18 * si,
    false,
  );
  for (const q of [a, b, c]) {
    q.renderOrder = 4;
    S.add(q);
  }
  o.leaks = [a, b, c];
  o.a = 0;
  o.to = 0;
  o.solid = { x0: D.x0, x1: D.x1, y0: 0, y1: 2.05, tag, wall: 1 };
  [o.solid.z0, o.solid.z1] = si > 0 ? [D.zo + 0.04, D.zi] : [D.zi, D.zo - 0.04];
  o.leaf = { x0: D.x0 - 0.01, x1: D.x0 + 0.05, y0: 0, y1: 2.05, tag: 'leaf', off: true };
  [o.leaf.z0, o.leaf.z1] = si > 0 ? [D.zi, D.zi + W] : [D.zi - W, D.zi];
  o.leaking = v => {
    o.leak.opacity = v;
    o.spill.opacity = v * 0.8;
    o.leaks.forEach(q => (q.visible = v > 0));
  };
  o.leaking(0);
  o.set = (v, now) => {
    o.to = v;
    if (now) o.a = v;
  };
  o.update = dt => {
    o.a += Math.sign(o.to - o.a) * Math.min(Math.abs(o.to - o.a), dt * 2.6);
    p.rotation.y = -o.a * si;
    o.solid.off = o.a > 0.5;
    o.leaf.off = !(o.a > 0.9);
  };
  return o;
}
function floorTex() {
  return tex(
    512,
    512,
    (x, w, h) => {
      for (let j = 0; j < 8; j++)
        for (let i = -1; i < 3; i++) {
          const v = 150 + sr() * 26;
          x.fillStyle = `rgb(${v + 22},${v - 14},${v - 58})`;
          const X = i * 220 + (j % 2) * 110;
          x.fillRect(X, j * 64, 219, 63);
          x.strokeStyle = 'rgba(80,45,20,.16)';
          for (let k = 0; k < 5; k++) {
            const y = j * 64 + 6 + sr() * 52;
            x.beginPath();
            x.moveTo(X, y);
            x.bezierCurveTo(X + 70, y + 7, X + 140, y - 7, X + 219, y);
            x.stroke();
          }
          x.fillStyle = 'rgba(50,28,12,.5)';
          x.fillRect(X, j * 64 + 63, 220, 1);
          x.fillRect(X + 219, j * 64, 1, 64);
        }
    },
    3,
    3.3,
  );
}
export function buildRoom(S) {
  const G = new T.Group(),
    w = R.x1 - R.x0,
    d = R.z1 - R.z0,
    cx = (R.x0 + R.x1) / 2,
    cz = (R.z0 + R.z1) / 2;
  const flat = (W, H, m, x, y, z, rx, ry) => {
    const g = new T.PlaneGeometry(W, H, 14, 10);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    G.add(mesh(g, m, x, y, z));
  };
  const wall = mat(0xe8dcc6, 0.95),
    trim = mat(0xf4eee2, 0.6);
  flat(w, d, mat(0xffffff, 0.6, { map: floorTex() }), cx, 0.0005, cz, -PI / 2);
  flat(w, d, wall, cx, 2.36, cz, PI / 2);
  flat(d, 2.36, wall, R.x0, 1.18, cz, 0, PI / 2);
  flat(d, 2.36, wall, R.x1, 1.18, cz, 0, -PI / 2);
  flat(w, 2.36, wall, cx, 1.18, R.z1, 0, PI);
  const a = D.x0 - R.x0,
    b = R.x1 - D.x1;
  flat(a, 2.36, wall, R.x0 + a / 2, 1.18, D.zi + 0.002);
  flat(b, 2.36, wall, D.x1 + b / 2, 1.18, D.zi + 0.002);
  flat(D.x1 - D.x0, 0.31, wall, (D.x0 + D.x1) / 2, 2.205, D.zi + 0.002);
  for (const [x, z, W, H] of [
    [R.x0 + 0.008, cz, 0.016, d],
    [R.x1 - 0.008, cz, 0.016, d],
    [cx, R.z1 - 0.008, w, 0.016],
    [R.x0 + a / 2, D.zi + 0.01, a, 0.016],
    [D.x1 + b / 2, D.zi + 0.01, b, 0.016],
  ])
    G.add(box(W, 0.07, H, trim, x, 0.035, z));
  // 침대: 다리 넷, 나무 테, 매트리스, 늘어진 이불
  const oak = mat(0x9c6b43, 0.6),
    bx = (B.x0 + B.x1) / 2,
    bz = (B.z0 + B.z1) / 2,
    bw = B.x1 - B.x0,
    bd = B.z1 - B.z0;
  for (const x of [B.x0 + 0.05, B.x1 - 0.05])
    for (const z of [B.z0 + 0.05, B.z1 - 0.05]) G.add(box(0.07, B.h, 0.07, oak, x, B.h / 2, z));
  G.add(box(bw, 0.1, bd, oak, bx, B.h + 0.05, bz));
  G.add(box(bw, 0.75, 0.06, oak, bx, 0.55, B.z1 + 0.02));
  G.add(box(bw - 0.04, 0.2, bd - 0.05, mat(0xf3ede2, 1), bx, B.h + 0.2, bz));
  const blank = mat(0x7d93a3, 1),
    g = new T.BoxGeometry(bw + 0.06, 0.16, bd * 0.68, 26, 4, 26),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(i, p.getY(i) + 0.012 * Math.sin(p.getX(i) * 11 + p.getZ(i) * 5) + 0.008 * Math.sin(p.getZ(i) * 17));
  g.computeVertexNormals();
  G.add(mesh(g, blank, bx, B.h + 0.29, B.z0 + bd * 0.33));
  for (const x of [-0.36, 0.36]) {
    const q = new T.SphereGeometry(1, 24, 14).scale(0.31, 0.085, 0.2);
    G.add(mesh(q, mat(0xfbf6ec, 1), bx + x, B.h + 0.37, B.z1 - 0.28));
  }
  // 침대 밑 그늘
  const sh = mesh(
    new T.PlaneGeometry(bw, bd).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.5, depthWrite: false }),
    bx,
    0.003,
    bz,
    false,
  );
  sh.renderOrder = 1;
  G.add(sh);
  // 서랍장
  const dr = mat(0xc9a47a, 0.6),
    kn = mat(0x6b4a30, 0.4);
  G.add(box(0.42, 0.78, 1.1, dr, R.x0 + 0.23, 0.43, -2.35));
  for (const y of [0.22, 0.46, 0.7]) {
    G.add(box(0.012, 0.2, 1.02, mat(0xd6b48b, 0.55), R.x0 + 0.446, y, -2.35));
    for (const z of [-2.62, -2.08]) G.add(box(0.02, 0.02, 0.07, kn, R.x0 + 0.46, y, z));
  }
  const gift = newBox();
  G.add(gift);
  scraps(G);
  ribbonRoll(G);
  S.add(G);
  const s = (x0, x1, z0, z1, o = {}) => ({ x0, x1, z0, z1, y0: 0, y1: 2, ...o });
  const solids = [
    s(R.x0 - 0.06, R.x0, R.z0, R.z1, { wall: 1 }),
    s(R.x1, R.x1 + 0.1, R.z0, R.z1, { wall: 1 }),
    s(R.x0, R.x1, R.z1, R.z1 + 0.1, { wall: 1 }),
    s(R.x0, R.x0 + 0.45, -2.9, -1.8, { y1: 0.8 }),
    s(B.x0, B.x1, B.z0, B.z1, { y0: B.h, y1: 0.7, tag: 'rack' }),
    s(BOX.x - 0.23, BOX.x + 0.23, BOX.z - 0.23, BOX.z + 0.23, { y1: 0.2, tag: 'gift' }),
  ];
  const legs = [];
  for (const x of [B.x0 + 0.05, B.x1 - 0.05])
    for (const z of [B.z0 + 0.05, B.z1 - 0.05]) legs.push({ x, z, r: 0.035, y0: 0, y1: B.h });
  return { G, gift, solids, legs, under: { x0: B.x0, x1: B.x1, z0: B.z0, z1: B.z1, h: B.h } };
}
// 침대 밑의 상자. 옆면에 둥글고 납작한 기계. 글씨는 왼쪽이 뜯겨 '소기'만 남았다
function newBox() {
  const g = new T.Group(),
    side = mat(0xffffff, 0.55, {
      map: tex(1024, 424, (x, w, h) => {
        x.fillStyle = '#f6f3ec';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#3f7f93';
        x.fillRect(0, h - 40, w, 40);
        machine(x, 770, 110, 1.55);
        x.fillStyle = '#1c2b3a';
        x.font = `900 190px ${KF}`;
        x.textAlign = 'left';
        x.fillText('소기', 560, 350);
        x.fillStyle = '#b98d5c';
        x.beginPath();
        x.moveTo(0, 150);
        for (let i = 0; i <= 14; i++) x.lineTo(i * 39, 150 + (i % 2) * 12 - (i % 3) * 7);
        for (let i = 0; i <= 8; i++) x.lineTo(548 - (i % 2) * 20, 160 + i * 28);
        for (let i = 14; i >= 0; i--) x.lineTo(i * 38, 380 - (i % 2) * 13);
        x.fill();
        x.fillStyle = 'rgba(90,60,30,.25)';
        for (let i = 0; i < 13; i++) x.fillRect(0, 172 + i * 16, 520, 3);
      }),
    });
  const plain = mat(0xffffff, 0.55, {
      map: tex(64, 64, (x, w, h) => {
        x.fillStyle = '#f6f3ec';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#3f7f93';
        x.fillRect(0, h - 6, w, 6);
      }),
    }),
    top = mat(0xf0ece2, 0.6),
    rib = mat(0xb8392f, 0.5);
  const b = new T.Mesh(new T.BoxGeometry(0.46, 0.19, 0.46), [side, plain, top, top, side, plain]);
  b.position.y = 0.096;
  g.add(b);
  g.add(box(0.05, 0.004, 0.464, rib, 0, 0.193, 0));
  g.position.set(BOX.x, 0, BOX.z);
  return g;
}
function scraps(G) {
  const m = mat(0xffffff, 0.7, { map: tex(512, 512, deer), side: T.DoubleSide });
  for (const [x, z, w, h, a] of [
    [10.55, -3.2, 0.62, 0.4, 0.4],
    [11.05, -2.75, 0.4, 0.3, 1.9],
    [10.75, -2.15, 0.5, 0.34, 2.7],
    [11.32, -3.75, 0.3, 0.22, 0.9],
  ]) {
    const g = new T.PlaneGeometry(w, h, 14, 10).rotateX(-PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) / w,
        Z = p.getZ(i) / h;
      p.setY(
        i,
        0.004 +
          0.012 * (1 + Math.sin(X * 9 + a * 3) * Math.cos(Z * 7 + a)) +
          0.05 * Math.max(0, Math.abs(X) - 0.3) ** 1.5 * 4,
      );
      if (Math.abs(Z) > 0.49) p.setZ(i, p.getZ(i) + (sr() - 0.5) * 0.035);
    }
    g.computeVertexNormals();
    const o = mesh(g, m, x, 0, z);
    o.rotation.y = a;
    G.add(o);
  }
}
// 침대에서 늘어진 리본
function ribbonRoll(G) {
  const P = [],
    I = [],
    n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      y = t < 0.6 ? 0.66 * (1 - t / 0.6) + 0.006 : 0.006 + 0.012 * Math.sin((t - 0.6) * 40) ** 2,
      x = t < 0.6 ? B.x0 - 0.05 - 0.03 * Math.sin(t * 9) : B.x0 - 0.05 - (t - 0.6) * 1.2,
      z = -2.95 + 0.05 * Math.sin(t * 11);
    P.push(x, y, z - 0.016, x, y, z + 0.016);
    if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const o = mesh(g, mat(0xc4342c, 0.4, { side: T.DoubleSide }), 0, 0, 0);
  G.add(o);
  G.userData.ribbon = o;
}

// 이불 덮은 식탁. 어른 손은 못 들어갈 높이의 틈이 하나 있다
import * as T from '../../vendor/lib.js';
import { TENT as N, CHAIR } from './plan.js';
import { mat, mesh, box, quilt, tex } from './mats.js';

const v = new T.Vector3();
// 식탁 의자 넷을 바깥으로 조금 뺀다. 하나는 싱크대 옆으로 옮겨 사장님이 잔다
export function moveChairs(house) {
  const C = [
    [5.42, -5.3, 0.23, 0, 0.16],
    [6.3, -5.34, 0.23, 0, 0.2],
    [5.45, -6.5, 0.24, 0, -9],
    [6.36, -6.58, 0.27, CHAIR.x - 6.36, CHAIR.z + 6.58],
  ];
  house.root.traverse(o => {
    if (!o.isMesh || /floor|wall|ceil/.test(o.material.name)) return;
    const a = o.geometry.attributes.position;
    let ch = 0;
    const im = o.matrixWorld.clone().invert();
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.x < 5 || b.min.x > 6.9 || b.min.z > -5 || b.max.z < -6.9) return;
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
      if (v.y > 1.1) continue;
      const leg =
        Math.min(Math.abs(v.x - 5.1), Math.abs(v.x - 6.65)) < 0.045 &&
        Math.min(Math.abs(v.z + 5.55), Math.abs(v.z + 6.25)) < 0.045;
      const top = v.y > 0.62 && v.z > -6.37 && v.z < -5.43;
      if (leg || top) continue;
      for (const [x, z, r, dx, dz] of C)
        if (Math.abs(v.x - x) < r && Math.abs(v.z - z) < r + 0.02) {
          if (dz < -5) v.y -= 9;
          else {
            v.x += dx;
            v.z += dz;
          }
          v.applyMatrix4(im);
          a.setXYZ(i, v.x, v.y, v.z);
          ch = 1;
          break;
        }
    }
    if (ch) {
      a.needsUpdate = true;
      o.geometry.computeBoundingSphere();
      o.geometry.computeBoundingBox();
    }
  });
  // 의자 다리 사이는 먼지 몸과 거의 같아 한번 들어가면 못 나온다. 다리에 걸린 것으로 친다
  for (const [x, z, , dx, dz] of C)
    if (dz > -5) {
      const X = x + dx,
        Z = z + dz;
      house.solids.push({ x0: X - 0.17, x1: X + 0.17, z0: Z - 0.17, z1: Z + 0.17, y0: 0, y1: 0.06, tag: 'seat' });
    }
  const L = house.lv;
  const near = (q, x, z) => C.find(c => Math.abs(x - c[0]) < c[2] && Math.abs(z - c[1]) < c[2] + 0.02);
  for (let i = L.circles.length - 1; i >= 0; i--) {
    const c = L.circles[i];
    if (!(c.y1 < 0.5 && c.r < 0.02)) continue;
    const q = near(0, c.x, c.z);
    if (!q) continue;
    if (q[4] < -5) L.circles.splice(i, 1);
    else {
      c.x += q[3];
      c.z += q[4];
    }
  }
  for (let i = L.under.length - 1; i >= 0; i--) {
    const u = L.under[i];
    if (u.h !== 0.43) continue;
    const q = near(0, (u.x0 + u.x1) / 2, (u.z0 + u.z1) / 2);
    if (!q) continue;
    if (q[4] < -5) L.under.splice(i, 1);
    else {
      u.x0 += q[3];
      u.x1 += q[3];
      u.z0 += q[4];
      u.z1 += q[4];
    }
  }
}
export function buildTent(S) {
  const o = {},
    m = mat(0xffffff, 1, { map: quilt(), side: T.DoubleSide }),
    H = 0.765,
    tx0 = 4.94,
    tx1 = 6.81,
    tz0 = -6.4,
    tz1 = -5.4;
  // 위판과 네 옆면을 한 장으로: 둘레를 따라 돌며 아래로 갈수록 벌어진다
  const cx = (N.x0 + N.x1) / 2,
    cz = (N.z0 + N.z1) / 2,
    n = 200,
    k = 14,
    p = [],
    uv = [],
    I = [];
  const per = 2 * (tx1 - tx0 + tz1 - tz0),
    rect = (s, x0, x1, z0, z1) => {
      const a = tx1 - tx0,
        b = tz1 - tz0;
      let t = s * per;
      if (t < a) return [x0 + ((x1 - x0) * t) / a, z1];
      if ((t -= a) < b) return [x1, z1 + ((z0 - z1) * t) / b];
      if ((t -= b) < a) return [x1 + ((x0 - x1) * t) / a, z0];
      return [x0, z0 + ((z1 - z0) * (t - a)) / b];
    };
  for (let j = 0; j <= k; j++)
    for (let i = 0; i <= n; i++) {
      const s = (i / n) % 1,
        t = j / k,
        A = rect(s, tx0, tx1, tz0, tz1),
        B = rect(s, N.x0, N.x1, N.z0, N.z1),
        e = t * t * 0.6 + t * 0.4;
      let x = A[0] + (B[0] - A[0]) * e,
        z = A[1] + (B[1] - A[1]) * e,
        y = H * (1 - t) + 0.004;
      const f = Math.sin(s * per * 21) * 0.016 * t + Math.sin(s * per * 9 + 1) * 0.012 * t,
        dx = x - cx,
        dz = z - cz,
        l = Math.hypot(dx, dz);
      x += (dx / l) * f;
      z += (dz / l) * f;
      const w = 1 - Math.min(1, Math.max(0, (Math.abs(z - (N.g0 + N.g1) / 2) - 0.16) / 0.15)); // 들린 틈
      if (dx > 0.8) {
        const up = N.gh * 1.12 * w * w * (3 - 2 * w);
        if (y < up) y = up + (up - y) * 0.05;
      }
      p.push(x - cx, y, z - cz);
      uv.push((s * per) / 2.4, t * 0.62);
      if (i < n && j < k) {
        const q = j * (n + 1) + i;
        I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  o.cloth = mesh(g, m, cx, 0, cz);
  S.add(o.cloth);
  const tp = new T.PlaneGeometry(tx1 - tx0, tz1 - tz0, 30, 16).rotateX(-Math.PI / 2),
    q = tp.attributes.position;
  for (let i = 0; i < q.count; i++) q.setY(i, 0.003 * Math.sin(q.getX(i) * 23) * Math.cos(q.getZ(i) * 19));
  tp.computeVertexNormals();
  o.top = mesh(tp, m, (tx0 + tx1) / 2, H + 0.003, (tz0 + tz1) / 2);
  S.add(o.top);
  // 바닥에 붙인 테이프. 틈 옆의 것은 들려 있다
  const tape = mat(0xe8d9a0, 0.45, { transparent: true, opacity: 0.85, side: T.DoubleSide }),
    put = (x, z, r) => {
      const t = box(0.05, 0.003, 0.13, tape, x, 0.006, z);
      t.rotation.y = r;
      S.add(t);
    };
  for (const x of [5.1, 5.75, 6.4]) {
    put(x, N.z0 - 0.015, 0);
    put(x + 0.1, N.z1 + 0.015, 0.1);
  }
  for (const z of [-6.25, -5.6]) put(N.x0 - 0.015, z, 1.57);
  put(N.x1 + 0.015, -6.38, 1.5);
  put(N.x1 + 0.015, -5.42, 1.65);
  const lf = box(0.05, 0.003, 0.12, tape, N.x1 + 0.035, 0.175, -6.02);
  lf.rotation.set(0, 1.45, 1.1);
  S.add(lf);
  // 안에 깐 담요와 살림
  const G = (o.in = new T.Group()),
    rug = mat(0x55708a, 1, {
      map: tex(
        256,
        256,
        (x, w, h) => {
          x.fillStyle = '#fff';
          x.fillRect(0, 0, w, h);
          x.fillStyle = 'rgba(255,214,150,.9)';
          for (let i = 0; i < 26; i++) {
            x.save();
            x.translate((i * 97) % w, (i * 61) % h);
            x.rotate(i);
            x.beginPath();
            for (let k = 0; k < 10; k++) {
              const r = k % 2 ? 4 : 10;
              x.lineTo(Math.cos(k * 0.628) * r, Math.sin(k * 0.628) * r);
            }
            x.fill();
            x.restore();
          }
        },
        2,
        1.2,
      ),
    });
  const r = mesh(new T.PlaneGeometry(1.86, 1.04, 18, 10).rotateX(-Math.PI / 2), rug, 5.86, 0.0045, -5.9);
  r.castShadow = false;
  G.add(r);
  const names = (t, c) =>
    mat(0xffffff, 0.5, {
      map: tex(256, 128, (x, w, h) => {
        x.fillStyle = c;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#d4452f';
        x.font = '54px Gaegu, Jua, sans-serif';
        x.textAlign = 'center';
        for (const k of [64, 192]) x.fillText(t, k, 84);
      }),
    });
  const bt = mesh(new T.CylinderGeometry(0.032, 0.032, 0.17, 24), names('건우 꺼', '#9fd0d8'), 5.7, 0.09, -6.18);
  bt.rotation.y = 1;
  G.add(bt);
  G.add(mesh(new T.CylinderGeometry(0.022, 0.026, 0.035, 20), mat(0xf1a33c, 0.5), 5.7, 0.192, -6.18));
  ['#e0533f', '#f0b63d', '#5a9a62', '#4a86c0', '#8c62ad'].forEach((c, i) => {
    const s = mesh(
      new T.CylinderGeometry(0.0045, 0.0045, 0.15, 8).rotateZ(Math.PI / 2),
      mat(c, 0.6),
      5.72 + (i % 2) * 0.02,
      0.01,
      -5.6 + i * 0.022,
    );
    s.rotation.y = 0.2 - i * 0.13;
    G.add(s);
  });
  S.add(G);
  const s = (x0, x1, z0, z1, y0 = 0) => ({ x0, x1, z0, z1, y0, y1: 0.78, tag: 'quilt' }),
    W = 0.05;
  o.solids = [
    s(N.x0, N.x0 + W, N.z0, N.z1),
    s(N.x0, N.x1, N.z0, N.z0 + W),
    s(N.x0, N.x1, N.z1 - W, N.z1),
    s(N.x1 - W, N.x1, N.z0, N.g0),
    s(N.x1 - W, N.x1, N.g1, N.z1),
    s(N.x1 - W, N.x1, N.g0, N.g1, N.gh),
  ];
  o.under = [
    { x0: N.x1 - 0.07, x1: N.x1 + 0.1, z0: N.g0 - 0.05, z1: N.g1 + 0.05, h: N.gh },
    { x0: N.x0, x1: N.x1, z0: N.z0, z1: N.z1, h: 0.66 },
  ];
  // 손전등
  o.torch = new T.SpotLight(0xffd9a0, 0, 2.6, 0.62, 0.7, 1.4);
  o.torch.position.set(5.3, 0.42, -5.72);
  o.torch.target.position.set(6.4, 0.02, -5.95);
  o.glow = new T.PointLight(0xffc27a, 0, 1.25, 1.2);
  o.glow.position.set(5.7, 0.5, -5.9);
  S.add(o.torch, o.torch.target, o.glow);
  o.lit = 0;
  o.on = v => {
    o.lit = v;
  };
  // 이불을 걷어 올리고, 들썩인다
  o.lift = k => {
    o.cloth.position.y = 0.24 * k;
    o.top.position.y = H + 0.003 + 0.24 * k;
  };
  o.shake = v => {
    o.cloth.position.y = 0.012 * v;
    o.top.position.y = H + 0.003 + 0.02 * v;
  };
  o.update = dt => {
    const k = 1 - Math.exp(-dt * 14);
    o.torch.intensity += (o.lit * 3.2 - o.torch.intensity) * k;
    o.glow.intensity += (o.lit * 0.5 - o.glow.intensity) * k;
  };
  return o;
}

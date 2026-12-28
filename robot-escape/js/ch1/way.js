// 길 찾기: 가구를 피해 가는 점들. 사람과 고양이, 저절로 가는 먼지가 쓴다
let W = null;
const g = 0.08,
  X0 = -0.1,
  Z0 = -8.2,
  NX = 170,
  NZ = 106;
export const wayIn = house => {
  W = house;
};
const SKIP = /door|gate|leaf|gift|mom|dad|kid|slide|quilt|box/i;
function hit(x, z, r, all) {
  for (const s of W.solids) {
    if (s.off || s.y0 > 0.09 || s.y1 < 0.03 || (!all && SKIP.test(s.tag || ''))) continue;
    const dx = Math.max(s.x0 - x, 0, x - s.x1),
      dz = Math.max(s.z0 - z, 0, z - s.z1);
    if (dx * dx + dz * dz < r * r) return true;
  }
  for (const c of W.circles) {
    if (c.off || c.y0 > 0.09 || /mom|dad|kid/.test(c.tag || '')) continue;
    const q = c.r + (c.r < 0.04 ? r - 0.014 : r);
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < q * q) return true;
  }
  if (all) {
    const k = W.kd.a,
      ex = Math.sin(k),
      ez = Math.cos(k),
      t = Math.max(0, Math.min(0.79, (x - 3.84) * ex + (z + 3.24) * ez));
    return Math.hypot(x - 3.84 - ex * t, z + 3.24 - ez * t) < r + 0.02;
  }
  return false;
}
// all이면 닫힌 문과 이불까지 막힌 것으로 본다
export function way(ax, az, bx, bz, r = 0.16, all = false) {
  const C = new Int8Array(NX * NZ),
    from = new Int32Array(NX * NZ).fill(-2),
    ok = (i, j) => {
      if (i < 0 || j < 0 || i >= NX || j >= NZ) return false;
      const k = j * NX + i;
      return (C[k] = C[k] || (hit(X0 + i * g, Z0 + j * g, r, all) ? 2 : 1)) === 1;
    },
    at = (v, o) => Math.round((v - o) / g);
  const si = at(ax, X0),
    sj = at(az, Z0),
    ti = at(bx, X0),
    tj = at(bz, Z0);
  let q = [sj * NX + si],
    best = q[0],
    bd = 1e9;
  from[q[0]] = -1;
  while (q.length && bd > 0) {
    const n = [];
    for (const k of q) {
      const i = k % NX,
        j = (k / NX) | 0,
        d = Math.hypot(i - ti, j - tj);
      if (d < bd) {
        bd = d;
        best = k;
      }
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++) {
          const m = (j + b) * NX + i + a;
          if ((!a && !b) || from[m] !== -2 || !ok(i + a, j + b)) continue;
          if (a && b && !(ok(i + a, j) && ok(i, j + b))) continue;
          from[m] = k;
          n.push(m);
        }
    }
    q = n;
  }
  const P = [];
  for (let k = best; k >= 0; k = from[k]) P.unshift([X0 + (k % NX) * g, Z0 + ((k / NX) | 0) * g]);
  if (bd < 1.5) P[P.length - 1] = [bx, bz];
  // 곧게 갈 수 있으면 사이 점을 뺀다
  const out = [];
  let i = 0;
  while (i < P.length - 1) {
    let j = Math.min(P.length - 1, i + 40);
    for (; j > i + 1; j--) {
      const [x, z] = P[i],
        dx = P[j][0] - x,
        dz = P[j][1] - z,
        n = Math.ceil(Math.hypot(dx, dz) / 0.06);
      let c = true;
      for (let k = 1; k < n && c; k++) c = !hit(x + (dx * k) / n, z + (dz * k) / n, r, all);
      if (c) break;
    }
    out.push(P[j]);
    i = j;
  }
  return out.length ? out : [[bx, bz]];
}

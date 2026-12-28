// 안방: 바닥, 벽, 침대, 침대 밑 상자, 널린 포장지. 문은 복도 벽에 새로 낸다
import * as T from '../../vendor/lib.js';
import { U } from '../shade.js';
import { DOOR as D, ROOM as R, BED as B } from './plan.js';
import { mat, tex, mesh, box, sr, deer, machine } from './mats.js';

const PI = Math.PI;
// 새 방에는 구운 빛이 없다. 빛 격자에 안방 등 하나를 직접 그려 넣는다
export function lightRoom(house, k) {
  const { w, h, a } = house.pb, t = U.p0.value;
  const { b } = house.pb, jh = Math.round((-5.55 + 8.1) / 8.2 * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {   // 문은 벽 속에 있어 어둡다. 복도 빛을 옮겨 온다
    const x = i / w * 15.6 - .1, z = j / h * 8.2 - 8.1; if (x < 10 || x > 11.2 || z < -5.4 || z > -5.06) continue;
    for (let q = 0; q < 4; q++) { a[(j * w + i) * 4 + q] = a[(jh * w + i) * 4 + q]; b[(j * w + i) * 4 + q] = b[(jh * w + i) * 4 + q]; }
  }
  const is = Math.round((5.12 + .1) / 15.6 * w);   // 소파 자리도 어둡게 구워져 있다. 앞 바닥의 빛을 쓴다
  for (let j = 0; j < h; j++) for (let i = 0; i < is; i++) {
    const x = i / w * 15.6 - .1, z = j / h * 8.2 - 8.1; if (x < 3.95 || z < -2.2 || z > -.2) continue;
    for (let q = 0; q < 4; q++) { a[(j * w + i) * 4 + q] = a[(j * w + is) * 4 + q]; b[(j * w + i) * 4 + q] = b[(j * w + is) * 4 + q]; }
  }
  U.p1.value.needsUpdate = true;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / w * 15.6 - .1, z = j / h * 8.2 - 8.1;
    if (x < R.x0 - .1 || x > R.x1 + .1 || z < -5.06 || z > R.z1 + .15) continue;
    const d = Math.hypot(x - 11.2, z + 3.3), v = k * (.075 + .22 * Math.exp(-d * d * .42)), n = (j * w + i) * 4;
    [1, .80, .56].forEach((c, q) => a[n + q] = Math.min(255, Math.sqrt(v * c / 4) * 255 * 1.35));
  }
  t.needsUpdate = true;
}
// 복도 벽의 문 자리를 비운다
export function cutWall(house) {
  const g = v => v.toFixed(3);
  const hole = `if (vWP.x > ${g(D.x0)} && vWP.x < ${g(D.x1)} && vWP.y > .004 && vWP.y < ${g(D.h)} && vWP.z > -5.32 && vWP.z < -5.0) discard;`;
  for (const k in house.mats) {
    if (!/^hall/.test(k)) continue; const m = house.mats[k], f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (s, r) => {
      f0(s, r); s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + hole);
    };
    m.customProgramCacheKey = () => k0() + 'cut'; m.needsUpdate = true;
  }
  const S = house.solids, i = S.findIndex(s => s.wall && s.x0 === 9.72 && s.z0 === -5.2), w = S[i];
  S.splice(i, 1, { ...w, x1: D.x0 }, { ...w, x0: D.x1 });
}
export function buildDoor(S) {
  const o = {}, W = D.x1 - D.x0, wh = mat(0xe9e2d4, .55), fr = mat(0xf3ede0, .6), br = mat(0xb99a62, .35, { metalness: .6 });
  const p = o.pivot = new T.Group(); p.position.set(D.x0 + .03, 0, D.zi - .03);
  p.add(box(W - .06, D.h - .05, .036, wh, W / 2 - .03, D.h / 2 + .005, 0));
  for (const [y, h] of [[.52, .72], [1.42, .86]]) for (const s of [-1, 1])
    p.add(box(W - .26, h, .006, fr, W / 2 - .03, y, s * .02));
  for (const s of [-1, 1]) {
    p.add(box(.012, .012, .05, br, W - .12, .98, s * .04)); p.add(box(.11, .016, .014, br, W - .16, .98, s * .062));
  }
  S.add(p); const m = (D.zo + D.zi) / 2;
  for (const x of [D.x0 + .012, D.x1 - .012]) S.add(box(.05, D.h, .15, fr, x, D.h / 2, m));
  S.add(box(W + .05, .06, .15, fr, (D.x0 + D.x1) / 2, D.h, m)); S.add(box(W, .008, .13, mat(0x9a7450, .5), (D.x0 + D.x1) / 2, .001, m));
  // 문틈으로 새는 빛
  const lm = o.leak = new T.MeshBasicMaterial({ color: new T.Color(3.2, 2.1, 1.05), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  const fl = tex(128, 64, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,200,120,.75)'); g.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  o.spill = new T.MeshBasicMaterial({ map: fl, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  const a = mesh(new T.PlaneGeometry(W - .07, .010), lm, (D.x0 + D.x1) / 2, .012, D.zo + .062, false); a.rotation.y = PI;
  const b = mesh(new T.PlaneGeometry(.007, D.h - .1), lm, D.x1 - .034, D.h / 2, D.zo + .062, false); b.rotation.y = PI;
  const c = mesh(new T.PlaneGeometry(W - .06, .46).rotateX(-PI / 2).rotateY(PI), o.spill, (D.x0 + D.x1) / 2, .006, D.zo - .18, false);
  for (const q of [a, b, c]) { q.renderOrder = 4; S.add(q); } o.leaks = [a, b, c];
  o.a = 0; o.to = 0; o.solid = { x0: D.x0, x1: D.x1, z0: D.zo + .04, z1: D.zi, y0: 0, y1: 2.05, tag: 'door', wall: 1 };
  o.leaf = { x0: D.x0 - .01, x1: D.x0 + .05, z0: D.zi, z1: D.zi + W, y0: 0, y1: 2.05, tag: 'leaf', off: true };
  o.set = (v, now) => { o.to = v; if (now) o.a = v; };
  o.update = dt => {
    o.a += Math.sign(o.to - o.a) * Math.min(Math.abs(o.to - o.a), dt * 2.6); p.rotation.y = -o.a;
    o.solid.off = o.a > .5; o.leaf.off = !(o.a > .9);
  };
  return o;
}
function floorTex() {
  return tex(512, 512, (x, w, h) => {
    for (let j = 0; j < 8; j++) for (let i = -1; i < 3; i++) {
      const v = 150 + sr() * 26; x.fillStyle = `rgb(${v + 22},${v - 14},${v - 58})`; const X = i * 220 + (j % 2) * 110;
      x.fillRect(X, j * 64, 219, 63); x.strokeStyle = 'rgba(80,45,20,.16)';
      for (let k = 0; k < 5; k++) { const y = j * 64 + 6 + sr() * 52; x.beginPath(); x.moveTo(X, y); x.bezierCurveTo(X + 70, y + 7, X + 140, y - 7, X + 219, y); x.stroke(); }
      x.fillStyle = 'rgba(50,28,12,.5)'; x.fillRect(X, j * 64 + 63, 220, 1); x.fillRect(X + 219, j * 64, 1, 64);
    }
  }, 3, 3.3);
}
export function buildRoom(S) {
  const G = new T.Group(), w = R.x1 - R.x0, d = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
  const flat = (W, H, m, x, y, z, rx, ry) => {
    const g = new T.PlaneGeometry(W, H, 14, 10); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); G.add(mesh(g, m, x, y, z)); };
  const wall = mat(0xe8dcc6, .95), trim = mat(0xf4eee2, .6);
  flat(w, d, mat(0xffffff, .6, { map: floorTex() }), cx, .0005, cz, -PI / 2); flat(w, d, wall, cx, 2.36, cz, PI / 2);
  flat(d, 2.36, wall, R.x0, 1.18, cz, 0, PI / 2); flat(d, 2.36, wall, R.x1, 1.18, cz, 0, -PI / 2);
  flat(w, 2.36, wall, cx, 1.18, R.z1, 0, PI);
  const a = D.x0 - R.x0, b = R.x1 - D.x1;
  flat(a, 2.36, wall, R.x0 + a / 2, 1.18, D.zi + .002); flat(b, 2.36, wall, D.x1 + b / 2, 1.18, D.zi + .002);
  flat(D.x1 - D.x0, .31, wall, (D.x0 + D.x1) / 2, 2.205, D.zi + .002);
  for (const [x, z, W, H] of [[R.x0 + .008, cz, .016, d], [R.x1 - .008, cz, .016, d], [cx, R.z1 - .008, w, .016],
    [R.x0 + a / 2, D.zi + .01, a, .016], [D.x1 + b / 2, D.zi + .01, b, .016]]) G.add(box(W, .07, H, trim, x, .035, z));
  // 침대: 다리 넷, 나무 테, 매트리스, 늘어진 이불
  const oak = mat(0x9c6b43, .6), bx = (B.x0 + B.x1) / 2, bz = (B.z0 + B.z1) / 2, bw = B.x1 - B.x0, bd = B.z1 - B.z0;
  for (const x of [B.x0 + .05, B.x1 - .05]) for (const z of [B.z0 + .05, B.z1 - .05]) G.add(box(.07, B.h, .07, oak, x, B.h / 2, z));
  G.add(box(bw, .1, bd, oak, bx, B.h + .05, bz)); G.add(box(bw, .75, .06, oak, bx, .55, B.z1 + .02));
  G.add(box(bw - .04, .2, bd - .05, mat(0xf3ede2, 1), bx, B.h + .2, bz));
  const blank = mat(0x7d93a3, 1), g = new T.BoxGeometry(bw + .06, .16, bd * .68, 26, 4, 26), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + .012 * Math.sin(p.getX(i) * 11 + p.getZ(i) * 5) + .008 * Math.sin(p.getZ(i) * 17));
  g.computeVertexNormals(); G.add(mesh(g, blank, bx, B.h + .29, B.z0 + bd * .33));
  for (const x of [-.36, .36]) {
    const q = new T.SphereGeometry(1, 24, 14).scale(.31, .085, .2); G.add(mesh(q, mat(0xfbf6ec, 1), bx + x, B.h + .37, B.z1 - .28));
  }
  // 침대 밑 그늘
  const sh = mesh(new T.PlaneGeometry(bw, bd).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .5, depthWrite: false }), bx, .003, bz, false);
  sh.renderOrder = 1; G.add(sh);
  // 서랍장
  const dr = mat(0xc9a47a, .6), kn = mat(0x6b4a30, .4); G.add(box(.42, .78, 1.1, dr, R.x0 + .23, .43, -2.35));
  for (const y of [.22, .46, .7]) { G.add(box(.012, .2, 1.02, mat(0xd6b48b, .55), R.x0 + .446, y, -2.35)); for (const z of [-2.62, -2.08]) G.add(box(.02, .02, .07, kn, R.x0 + .46, y, z)); }
  G.add(newBox()); scraps(G); S.add(G);
  const s = (x0, x1, z0, z1, o = {}) => ({ x0, x1, z0, z1, y0: 0, y1: 2, ...o });
  const solids = [s(R.x0 - .06, R.x0, R.z0, R.z1, { wall: 1 }), s(R.x1, R.x1 + .1, R.z0, R.z1, { wall: 1 }), s(R.x0, R.x1, R.z1, R.z1 + .1, { wall: 1 }),
    s(R.x0, R.x0 + .45, -2.9, -1.8, { y1: .8 }), s(B.x0, B.x1, B.z0, B.z1, { y0: B.h, y1: .7, tag: 'rack' }), s(12.4, 12.86, -2.12, -1.66, { y1: .2, tag: 'gift' })];
  const legs = []; for (const x of [B.x0 + .05, B.x1 - .05]) for (const z of [B.z0 + .05, B.z1 - .05]) legs.push({ x, z, r: .035, y0: 0, y1: B.h });
  return { G, solids, legs, under: { x0: B.x0, x1: B.x1, z0: B.z0, z1: B.z1, h: B.h } };
}
// 침대 밑의 상자. 옆면에 둥글고 납작한 기계
function newBox() {
  const g = new T.Group(), side = mat(0xffffff, .55, { map: tex(512, 224, (x, w, h) => {
    x.fillStyle = '#f6f3ec'; x.fillRect(0, 0, w, h); x.fillStyle = '#3f7f93'; x.fillRect(0, h - 26, w, 26); machine(x, w / 2, 92, 1.25); }) });
  const top = mat(0xf0ece2, .6), rib = mat(0xb8392f, .5); const b = new T.Mesh(new T.BoxGeometry(.46, .19, .46), [side, side, top, top, side, side]);
  b.position.y = .096; g.add(b); g.add(box(.05, .004, .464, rib, 0, .193, 0)); g.position.set(12.63, 0, -1.89); return g;
}
function scraps(G) {
  const m = mat(0xffffff, .7, { map: tex(512, 512, deer), side: T.DoubleSide });
  for (const [x, z, w, h, a] of [[10.55, -3.2, .62, .4, .4], [11.05, -2.75, .4, .3, 1.9], [10.75, -2.15, .5, .34, 2.7], [11.32, -3.75, .3, .22, .9]]) {
    const g = new T.PlaneGeometry(w, h, 14, 10).rotateX(-PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) / w, Z = p.getZ(i) / h; p.setY(i, .004 + .012 * (1 + Math.sin(X * 9 + a * 3) * Math.cos(Z * 7 + a)) + .05 * Math.max(0, Math.abs(X) - .3) ** 1.5 * 4);
      if (Math.abs(Z) > .49) p.setZ(i, p.getZ(i) + (sr() - .5) * .035);
    }
    g.computeVertexNormals(); const o = mesh(g, m, x, 0, z); o.rotation.y = a; G.add(o);
  }
}

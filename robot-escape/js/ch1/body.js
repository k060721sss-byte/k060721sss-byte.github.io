// 건우의 몸: 집에서 입는 옷으로 갈아입히고, 이불 밑에서는 손과 발만 나온다
import * as T from '../../vendor/lib.js';
import { mat, mesh } from './mats.js';

const SKIN = 0xf0b896, SOCK = 0xf3e9d6;
// 눈밭용 모델에서 모자, 목도리, 머리, 장화를 걷어 내고 양말을 신긴다
export function homeKid(k) {
  k.m.traverse(o => {
    if (!o.isMesh) return; const n = o.material.name;
    if (/hair|fur|boot|gloss|skin/.test(n)) { o.visible = false; return; }
    if (n === 'kid_coat') { o.material.map = null; o.material.vertexColors = false; o.material.color.set(0x7f9cc4); o.material.roughness = 1; o.material.needsUpdate = true; }
    if (n === 'kid_knit') {   // 손만 남긴다
      const g = o.geometry, I = g.index, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, B = o.skeleton.bones, keep = [];
      const hand = i => { let b = 0, w = -1; for (let q = 0; q < 4; q++) { const v = sw.getComponent(i, q); if (v > w) { w = v; b = si.getComponent(i, q); } } return /^hand_/.test(B[b].name); };
      for (let i = 0; i < I.count; i += 3) { const a = [0, 1, 2].map(q => I.getX(i + q)); if (a.every(hand)) keep.push(...a); }
      g.setIndex(keep); o.material.map = null; o.material.vertexColors = false; o.material.normalMap = null; o.material.color.set(SKIN); o.material.roughness = .6; o.material.needsUpdate = true;
    }
  });
  k.n.head.scale.setScalar(.001); const sock = mat(SOCK, 1), skin = mat(SKIN, .6), feet = []; k.root.updateMatrixWorld(true);
  const v = new T.Vector3(), q = new T.Quaternion();
  for (const s of ['L', 'R']) {
    const f = k.n['foot_' + s], g = foot(sock, skin); f.getWorldPosition(v); f.getWorldQuaternion(q);
    // 발목 뼈에 매단다. 발바닥이 바닥(0)에 닿게
    const w = new T.Group(); f.add(w); const sc = f.getWorldScale(new T.Vector3()).x; w.scale.setScalar(1 / sc);
    w.quaternion.copy(q.invert()); w.position.set(0, 0, 0); g.position.y = -(v.y - k.root.position.y); w.add(g); feet.push(g);
  }
  k.bare = b => feet.forEach(g => g.userData.set(b)); k.toes = v => feet.forEach(g => g.userData.curl(v)); return k;
}
// 발 하나. 발목이 원점 위, 앞은 +Z
export function foot(sock, skin) {
  const g = new T.Group(), S = new T.Group(), B = new T.Group();
  const shape = (m, G) => {
    const a = new T.SphereGeometry(1, 24, 16).scale(.036, .034, .075); a.translate(0, .032, .035); G.add(mesh(a, m));
    const h = new T.SphereGeometry(1, 20, 14).scale(.031, .036, .036); h.translate(0, .034, -.022); G.add(mesh(h, m));
    G.add(mesh(new T.CylinderGeometry(.040, .032, .10, 20), m, 0, .085, -.02)); };
  shape(sock, S); shape(skin, B); const y = mat(0xe3a63f, 1), t = new T.SphereGeometry(1, 20, 14).scale(.0345, .032, .034); t.translate(0, .032, .080); S.add(mesh(t, y));
  const hl = new T.SphereGeometry(1, 18, 12).scale(.0315, .031, .030); hl.translate(0, .032, -.031); S.add(mesh(hl, y)); for (const h of [.108, .128]) S.add(mesh(new T.CylinderGeometry(.0405, .0395, .008, 20), y, 0, h, -.02)); const toes = [];
  for (let i = 0; i < 5; i++) {
    const r = i ? .0115 - i * .0008 : .0155, t = new T.Group(); t.position.set((i - 1.9) * .0155, .018, .094 - i * i * .0018);
    t.add(mesh(new T.SphereGeometry(1, 14, 10).scale(r, r * .9, r * 1.35), skin, 0, 0, .008)); B.add(t); toes.push(t);
  }
  g.add(S, B); B.visible = false; g.userData.set = b => { S.visible = !b; B.visible = b; };
  g.userData.curl = v => toes.forEach(t => { t.rotation.x = v * .9; t.position.y = .018 + v * .004; }); return g;
}
// 손 하나. 손목이 원점, 손가락은 +Z, 손바닥은 아래
export function hand(side = 1, sleeve = 0x7f9cc4) {
  const g = new T.Group(), skin = mat(SKIN, .6), cl = mat(sleeve, 1), F = []; const palm = new T.SphereGeometry(1, 22, 14).scale(.031, .017, .036); palm.translate(0, 0, .036); g.add(mesh(palm, skin));
  const fin = (x, z, l, r, ry) => {
    const a = new T.Group(), b = new T.Group(); a.position.set(x, .001, z); a.rotation.y = ry; a.add(mesh(new T.CapsuleGeometry(r, l * .5, 5, 10).rotateX(Math.PI / 2), skin, 0, 0, l * .25));
    b.position.z = l * .5; b.add(mesh(new T.CapsuleGeometry(r * .93, l * .45, 5, 10).rotateX(Math.PI / 2), skin, 0, 0, l * .22)); a.add(b); g.add(a); F.push([a, b]); };
  for (let i = 0; i < 4; i++) fin((i - 1.5) * .0165, .060 - Math.abs(i - 1.4) * .003, .042 - Math.abs(i - 1.4) * .005, .0088, (i - 1.5) * .07);
  fin(-side * .028, .022, .036, .0095, -side * .75);
  g.add(mesh(new T.CylinderGeometry(.021, .023, .05, 16).rotateX(Math.PI / 2), skin, 0, 0, -.012)); g.add(mesh(new T.CylinderGeometry(.034, .046, .2, 18).rotateX(Math.PI / 2), cl, 0, .002, -.125));
  g.userData.grip = v => F.forEach(([a, b], i) => { a.rotation.x = v * (i < 4 ? .9 : .4); b.rotation.x = v * (i < 4 ? 1.1 : .6); }); g.userData.grip(.25); return g;
}
// 이불을 뒤집어쓰고 앉은 건우
export function denKid(S, x, z) {
  const g = new T.Group(); g.position.set(x, 0, z); const bl = mat(0x8a5a6a, 1, { side: T.DoubleSide }), py = mat(0x5f7fc8, 1), sock = mat(SOCK, 1);
  const n = 48, k = 16, p = [], I = [];   // 앞이 벌어진 이불 고깔. 안쪽은 깜깜하다
  for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) {
    const t = j / k, a = -Math.PI + .62 * t + i / n * (Math.PI * 2 - 1.24 * t) + Math.PI, r = .10 + .22 * Math.pow(t, .7) + .012 * Math.sin(a * 9 + t * 3) * t;
    p.push(Math.cos(a) * r * (Math.cos(a) > 0 ? .8 : .95) - .06, .60 * (1 - t) + (t < .15 ? -.03 * (1 - t / .15) : 0) + .004, Math.sin(a) * r * 1.15);
    if (i < n && j < k) { const q = j * (n + 1) + i; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
  }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setIndex(I); G.computeVertexNormals(); g.add(mesh(G, bl));
  g.add(mesh(new T.SphereGeometry(.112, 20, 12), bl, -.06, .555, 0)); g.add(mesh(new T.SphereGeometry(1, 20, 14).scale(.17, .27, .2), mat(0x2a2430, 1), -.08, .27, 0));
  for (const s of [-1, 1]) {   // 양반다리
    const a = new T.CapsuleGeometry(.058, .2, 6, 14).rotateZ(Math.PI / 2).rotateY(s * .75); g.add(mesh(a, py, .10, .062, s * .13));
    const b = new T.CapsuleGeometry(.05, .16, 6, 14).rotateX(Math.PI / 2).rotateY(s * -.35); g.add(mesh(b, py, .20, .052, s * .07));
    g.add(mesh(new T.SphereGeometry(1, 22, 14).scale(.038, .034, .078).rotateY(s * -.5), sock, .275, .040, s * .055));
  }
  S.add(g); return g;
}

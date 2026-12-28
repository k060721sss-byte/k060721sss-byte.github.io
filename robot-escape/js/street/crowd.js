// 출근길 사람들: 발은 땅을 디디고, 다리는 두 마디로 굽고, 얼굴은 없다. 다리와 팔은 통 하나로 한 번에 그린다
import * as T from '../../vendor/lib.js';
import { G, clamp, lerp, damp, wrap, smooth, rnd, pick } from '../core.js';
const PI = Math.PI, RR = .176, SW = .4;   // SW: 한 걸음 주기에서 발이 떠 있는 몫

// ───── 말
export const SAY = {
  office: { who: '직장인', kick: ['아, 뭐야.', '아 진짜.', '뭐야, 이거.', '아야. 뭐가 있어.'], snd: ['mumble_dad', 1.05] },
  phone: { who: '휴대폰 보는 사람', kick: ['깜짝이야! …죄송합니다.', '어, 죄송합니다. …응?'], snd: ['mumble_mom', 1.1] },
  case: { who: '캐리어 끄는 사람', kick: ['뭐가 걸렸어?', '아, 바퀴야 뭐야.'], snd: ['mumble_mom', .95] },
  call: { who: '전화하는 사람', kick: ['아니, 너 말고. 발밑에 뭐가 있어.', '잠깐만. 나 지금 뭐 찼어.'], snd: ['mumble_dad', 1.15] },
  coat: { who: '지나가던 사람', kick: ['어머, 뭐야.', '누가 이걸 길에 놔뒀어.', '아이, 깜짝이야.'], snd: ['mumble_mom', 1] },
  mean: { who: '심술 난 사람', kick: ['저리 가.'], snd: ['mumble_dad', .8] },
  kid: { who: '아이', kick: ['미안해, 청소기야.'], snd: ['mumble_kid', 1] },
};
// 이 거리(m) 안의 발에서 카메라를 가리는 것은 점점이 비운다
export const SEE = { cam: { value: new T.Vector3() }, rob: { value: new T.Vector3() } };
const SEE_P = 'uniform vec3 seeC, seeR; varying vec3 vWP;', SEE_F = `{ vec3 D = seeR - seeC, q = vWP - seeC; float t = clamp(dot(q, D) / dot(D, D), 0., .82), d = length(q - D * t), a = smoothstep(.13, .36, d); a = min(a, smoothstep(.25, .6, length(q))); if (a < .99 && a <= fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) + .01) discard; }`;
export function seeMat(m, key = '') {
  const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old && old.call(m, s, r); s.uniforms.seeC = SEE.cam; s.uniforms.seeR = SEE.rob; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        w = instanceMatrix * w;
      #endif
        vWP = (modelMatrix * w).xyz; }`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SEE_P).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + SEE_F); }; m.customProgramCacheKey = () => 'see' + key; return m;
}

// ───── 팔다리: 세 점(엉덩이·무릎·발목)을 지나는 통
const LIMB = `attribute vec3 iA, iB, iC, iF, iCol; attribute vec4 iR; attribute float iK; varying vec2 vTA; varying vec3 vCol; varying float vK;
  vec3 lN; vec3 limb(vec3 p){ float t = p.y, u = t * 2., q = sqrt((u - 1.) * (u - 1.) + .022), a1 = .5 * (u + 1. - q) , d1 = .5 * (1. - (u - 1.) / q); float a2 = u - a1;
    vec3 P = iA + (iB - iA) * a1 + (iC - iB) * a2, Tn = normalize((iB - iA) * d1 + (iC - iB) * (1. - d1)), S = normalize(cross(Tn, iF)), Fr = normalize(cross(S, Tn));
    float r = u < 1. ? mix(iR.x, iR.y, smoothstep(0., 1., u)) : mix(iR.y, iR.z, smoothstep(0., 1., u - 1.)); float an = p.x * 6.2831853;
    if (iK > 1.5 && iK < 2.5) r *= 1. + .075 * sin(t * 62.); else r *= 1. + min(iR.w, 1.) * (.05 * sin(t * 47. + sin(an * 1. + iK * 9.) * 1.7) * smoothstep(.55, .98, t) + .035 * sin(t * 60. + an) * smoothstep(.16, .0, abs(t - .5)));
    lN = S * cos(an) * .94 + Fr * sin(an); vTA = vec2(t, an); vec3 o = P + (S * cos(an) * .92 + Fr * sin(an) * 1.06) * r;
    if (iR.w > 1.) { vec2 e = o.xz - iA.xz; float l = length(e), hem = iR.w - 1.; o.xz = iA.xz + e * mix(1., min(1., .085 / max(l, .001)), smoothstep(hem - .015, hem + .05, o.y)); }   /* 옷자락 위의 다리는 옷 안으로 넣는다 */
    return o; }`;
function limbMat() {
  const m = new T.MeshStandardMaterial({ roughness: .92, side: T.DoubleSide }); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LIMB).replace('#include <beginnormal_vertex>', 'vec3 lP = limb(position); vec3 objectNormal = lN; vCol = iCol; vK = iK;').replace('#include <begin_vertex>', 'vec3 transformed = lP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vTA; varying vec3 vCol; varying float vK; float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y); }
      float fold(vec2 p){ float t = p.x, c = cos(p.y), s = sin(p.y), w = smoothstep(.6, .97, t) * .9 + .35 * smoothstep(.2, .0, abs(t - .5)) + .12; return (vn(vec2(t * 26. + c * 1.6, s * 1.8 + 7.)) * .7 + vn(vec2(t * 58. - s * 2., c * 2.6)) * .3) * w; }`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = vCol; if (vK > .5 && vK < 1.5) { float d = vn(vec2(vTA.x * 260., vTA.y * 30.)); diffuseColor.rgb *= .82 + .3 * d; diffuseColor.rgb += vec3(.10, .12, .14) * smoothstep(.35, 0., abs(vTA.x - .3)) * smoothstep(.2, 1., sin(vTA.y)); } else if (vK < .5) diffuseColor.rgb *= .92 + .16 * vn(vec2(vTA.x * 300., vTA.y * 40.));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vK > 1.5 && vK < 2.5) roughnessFactor = .48; if (vK > 2.5) roughnessFactor = .6;')
      .replace('#include <normal_fragment_maps>', `if (vK < 1.5) { float h = fold(vTA) * .012; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float e = dot(dx, a) * faceDirection; vec3 g = sign(e) * (dFdx(h) * a + dFdy(h) * b); normal = normalize(abs(e) * normal - g); }`);
  }; seeMat(m, 'limb'); return m;
}

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P3 = V(), S3 = V(1, 1, 1), C3 = new T.Color();
const lathe = (pts, seg = 22) => { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); g.scale(1, 1, .74); g.computeVertexNormals(); return g; };
// 겉옷: 밑단을 0에 두고 위로 1만큼. 높이는 사람마다 늘인다
const PUFF = () => { const a = [[.17, 0], [.215, .006]], n = 10; for (let i = 0; i < n; i++) for (const [u, b] of [[.08, .0], [.3, .022], [.6, .026], [.9, .006]]) { const y = (i + u) / n, r = lerp(.225, .205, y) - .07 * smooth(.86, 1, y); a.push([r + b, .01 + y * .99]); } return lathe(a); };
const WOOL = () => lathe([[.19, 0], [.235, .004], [.232, .03], [.222, .2], [.205, .45], [.195, .6], [.205, .8], [.19, .93], [.12, 1]]);
// 멀리 선 신발은 꼭짓점을 바둑판에 모아 성기게 그린다
function coarse(g, c) {
  const P = g.attributes.position, C = g.attributes.color, I = g.index, id = new Map(), p = [], q = [], n = [], rep = new Int32Array(P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = [x, y, z].map(v => Math.round(v / c)).join(); let j = id.get(k); if (j === undefined) { id.set(k, j = n.length); p.push([0, 0, 0]); q.push([0, 0, 0]); n.push(0); } p[j][0] += x; p[j][1] += y; p[j][2] += z; if (C) { q[j][0] += C.getX(i); q[j][1] += C.getY(i); q[j][2] += C.getZ(i); } n[j]++; rep[i] = j; }
  const O = []; for (let i = 0; i < I.count; i += 3) { const a = rep[I.getX(i)], b = rep[I.getX(i + 1)], d = rep[I.getX(i + 2)]; if (a !== b && b !== d && a !== d) O.push(a, b, d); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p.flatMap((v, i) => v.map(x => x / n[i])), 3)); if (C) o.setAttribute('color', new T.Float32BufferAttribute(q.flatMap((v, i) => v.map(x => x / n[i])), 3)); o.setIndex(O); o.computeVertexNormals(); return o;
}
const boxR = (w, h, d, r) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2); const g = new T.ExtrudeGeometry(s, { depth: d - r, bevelEnabled: true, bevelThickness: r / 2, bevelSize: r / 2, bevelSegments: 2, curveSegments: 5, steps: 1 }); g.translate(0, 0, -(d - r) / 2); g.computeVertexNormals(); return g; };
export { boxR };

const DARK = [0x1d2230, 0x24262c, 0x2f333d, 0x3a3128, 0x1a1c22, 0x43464e], DENIM = [0x2c3f63, 0x3d587f, 0x223150], COAT = [0x23262f, 0x6e5234, 0x8b7355, 0x39424f, 0x5c2f33, 0x2d3b34, 0xa59a8a], PUFC = [0x15181f, 0x20242e, 0xc9c4ba, 0x2f4a3f, 0x7a2f2c, 0x34486b];

export class Crowd {
  constructor(scene, props, max = 40) {
    this.scene = scene; this.max = max; this.p = []; this.want = 0; this.dirF = .45; const N = max + 4; this.N = N;
    const g = new T.InstancedBufferGeometry(), R = 12, K = 17, P = [], I = []; for (let j = 0; j <= K; j++) for (let i = 0; i <= R; i++) P.push(i / R, j / K, 0); for (let j = 0; j < K; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i, b = a + R + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); this.at = {}; for (const [n, k] of [['iA', 3], ['iB', 3], ['iC', 3], ['iF', 3], ['iCol', 3], ['iR', 4], ['iK', 1]]) { const a = this.at[n] = new T.InstancedBufferAttribute(new Float32Array(N * 4 * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); }
    this.limbs = new T.Mesh(g, limbMat()); this.limbs.frustumCulled = false; this.limbs.castShadow = this.limbs.receiveShadow = true; const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); dm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LIMB).replace('#include <begin_vertex>', 'vec3 transformed = limb(position); vCol = iCol; vK = iK;'); }; this.limbs.customDepthMaterial = dm; scene.add(this.limbs);
    const inst = (geo, mat, n, sh = true) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = sh; m.receiveShadow = true; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, C3.set(0xffffff)); m.count = 0; scene.add(m); return m; };
    // 신발은 현관에 있던 것들
    this.shoes = {}; props.updateMatrixWorld(true); for (const k of ['loafer', 'sneaker', 'sneaker_w', 'boot_kid']) { const o = props.getObjectByName(k), inv = o.matrixWorld.clone().invert(); const a = []; o.traverse(q => { if (!q.isMesh) return; const m = q.material.clone(); m.vertexColors = !!q.geometry.attributes.color; m.normalMap = null; m.side = T.FrontSide; const sm = seeMat(m, 'sh' + m.vertexColors); a.push({ m: inst(q.geometry, sm, N * 2, false), far: inst(coarse(q.geometry, .13), sm, N * 2, false), b: inv.clone().multiply(q.matrixWorld), rub: /rub/.test(q.material.name) }); }); this.shoes[k] = { a, n: 0, f: 0 }; }
    const cm = o => seeMat(new T.MeshStandardMaterial({ side: T.DoubleSide, ...o }), 'c'); this.coats = { puff: inst(PUFF(), cm({ roughness: .46 }), N), wool: inst(WOOL(), cm({ roughness: .96 }), N) };
    this.hands = inst(new T.SphereGeometry(1, 12, 9), cm({ roughness: .75 }), N * 2); this.bag = inst(boxR(.36, .27, .1, .03), cm({ roughness: .5 }), N); this.tote = inst(boxR(.30, .34, .09, .02), cm({ roughness: .95 }), N); this.case = inst(boxR(.36, .52, .22, .06), cm({ roughness: .42 }), N); { const w = new T.CylinderGeometry(.03, .03, .022, 14); w.rotateZ(PI / 2); this.wheel = inst(w, cm({ roughness: .7 }), N * 4); }
    // 발밑 그늘과, 곧 디딜 자리에 먼저 떨어지는 그늘
    const sg = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1).rotateX(-PI / 2)); this.sa = new T.InstancedBufferAttribute(new Float32Array(N * 4 * 4), 4); this.sb = new T.InstancedBufferAttribute(new Float32Array(N * 4 * 2), 2); sg.setAttribute('a', this.sa); sg.setAttribute('b', this.sb);
    this.sh = new T.Mesh(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute vec4 a; attribute vec2 b; varying vec2 u; varying float k; void main(){ u = uv * 2. - 1.; k = a.w; float c = cos(a.z), s = sin(a.z); vec2 p = position.xz * b; gl_Position = projectionMatrix * viewMatrix * vec4(a.x + p.x * c + p.y * s, .004, a.y - p.x * s + p.y * c, 1.); }', fragmentShader: 'varying vec2 u; varying float k; void main(){ float d = length(u); gl_FragColor = vec4(.03, .035, .07, smoothstep(1., .25, d) * k); }' })); this.sh.frustumCulled = false; this.sh.renderOrder = 2; scene.add(this.sh);
    this.tmp = V(); this.onHit = null; this.onStep = null; this.inv = 0;
  }
  // ───── 태어나고 사라지기
  make(kind, dir, x, z) {
    kind = kind || pick(['office', 'office', 'office', 'phone', 'coat', 'coat', 'call', 'case']); const kid = kind === 'kid', s = kid ? .64 : rnd(.93, 1.07), p = { kind, dir, x, z, lane: x, h: dir > 0 ? 0 : PI, s, v0: kid ? .85 : kind === 'phone' ? rnd(.85, 1.1) : kind === 'coat' ? rnd(1.0, 1.3) : rnd(1.2, 1.6), v: 0, vx: 0, ph: Math.random(), st: 'walk', t: 0, wob: rnd(9), shift: 0, shT: 0, hold: 0, seed: Math.random(), said: 0 }; p.v = p.v0;
    const suit = kind === 'office' || kind === 'mean' || kind === 'call' || kind === 'case' && Math.random() < .5; p.leg = suit ? { c: pick(DARK), k: 0, r: [.088, .073, .078] } : Math.random() < .55 ? { c: pick(DENIM), k: 1, r: [.086, .066, .062] } : { c: pick([0x17181c, 0x2a2523, 0x3b3f49]), k: 3, r: [.078, .055, .042] };
    p.shoe = kid ? 'boot_kid' : suit ? 'loafer' : p.leg.k === 3 ? pick(['sneaker_w', 'loafer']) : pick(['sneaker', 'sneaker_w']); p.sc = kid ? 1 : p.shoe === 'sneaker_w' ? 1.1 : 1; p.shC = p.shoe === 'loafer' ? pick([0xffffff, 0xffffff, 0x9a7a66]) : pick([0xffffff, 0xffffff, 0x8f98ad, 0xd8a0a0, 0x7f8f7f]);
    const puff = kid || Math.random() < (suit ? .3 : .6); p.coat = { t: puff ? 'puff' : 'wool', c: kid ? 0xe0a82e : pick(puff ? PUFC : COAT), hem: kid ? .42 : puff ? pick([.38, .44, .74]) : suit ? pick([.60, .80, .84]) : pick([.52, .66]) }; if (kid) p.leg = { c: 0x34486b, k: 1, r: [.078, .066, .064] };
    p.bag = kind === 'case' ? 'case' : kind === 'office' && Math.random() < .6 ? 'bag' : kind === 'coat' && Math.random() < .5 ? 'tote' : 0; p.bagC = pick(kind === 'case' ? [0xd8d2c6, 0x2f4a6b, 0xb8483a, 0x5d6b62] : [0x2a1c14, 0x16181d, 0x5b3b26, 0xcfc3ac]); p.skin = pick([0xd9a383, 0xe6b799, 0x23252c, 0x5a3030]);
    p.f = [0, 1].map(i => ({ x: x + (i ? -1 : 1) * .085 * dir, z, y: 0, a: 0, yaw: p.h, tx: x, tz: z, fx: x, fz: z, k: 1, vx: 0, vz: 0 })); p.cs = { x: x, z: z - dir * .5, yaw: p.h }; this.p.push(p); return p;
  }
  spawn(rz, any) { const d = Math.random() < this.dirF ? 1 : -1, side = d > 0 ? -.55 : .65; let z = any ? rz + rnd(2.4, 17) : d > 0 ? rz - rnd(3.6, 5.2) : rz + rnd(15.5, 18); if (any && Math.random() < .12) z = rz - rnd(2, 4); if (z > this.z1) z = this.z1 + rnd(0, 1); return this.make(null, d, clamp(side + rnd(-1.05, 1.05), this.x0, this.x1), z); }
  // 앞에서 듣는 안내 음성. 알아들은 사람 수를 준다
  hear(kind, r, pow) { let n = 0; for (const p of this.p) { const dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz); if (p.fix || p.dad || p.kind === 'mean' && !p.done || d > (kind === 'stop' ? 3.4 : 2.9) * pow) continue; if (kind === 'stop') { p.hold = Math.max(p.hold, 1.5 * pow + .2); n++; } else if (Math.abs(dx) < .75) { p.shift = (dx || rnd(-1, 1)) < 0 ? -1 : 1; if (p.x * p.shift > 1.25) p.shift *= -1; p.shX = r.x + p.shift * .78; p.shT = 2.4; n++; } } return n; }
  update(dt, r, W) {
    const P = this.p; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; if (p.fix || p.keep && p.z > r.z - 6) continue; if (p.z < r.z - 5.5 || p.z > r.z + 18.5 || p.z > this.z1 + 1.2) P.splice(i, 1); }
    const live = P.reduce((a, p) => a + (p.fix ? 0 : 1), 0); if (live < this.want && this.wait <= 0) { this.spawn(r.z); this.wait = .12; } this.wait = (this.wait || 0) - dt;
    for (const p of P) this.walk(p, dt, r, W); this.inv -= dt; this.touch(r, dt);
  }
  walk(p, dt, r, W) {
    p.t += dt; let v = p.v0, tx = p.lane; if (p.hold > 0) { p.hold -= dt; v = 0; } if (p.fix) v = 0; if (!W.green && !p.fix && (p.dir > 0 ? p.z > 48.5 && p.z < 50.2 : p.z > 57.8 && p.z < 59.4)) v = 0;   /* 빨간불이면 턱 앞에 선다 */
    if (p.kind === 'phone') tx += Math.sin(p.t * .7 + p.wob) * .42; if (p.kind === 'call' && !p.fix) { p.cp = (p.cp ?? rnd(2, 6)) - dt; if (p.cp < 0) { p.hold = rnd(.8, 1.6); p.cp = rnd(4, 8); } }
    if (p.shT > 0) { p.shT -= dt; tx = p.shX; }
    if (!p.fix) {
      for (const q of this.p) { if (q === p) continue; const ah = (q.z - p.z) * p.dir, dx = q.x - p.x; if (ah < -.2 || ah > 1.7 || Math.abs(dx) > .55) continue; const k = 1 - Math.max(0, ah) / 1.7; tx -= (dx || p.seed - .5 || .1) / Math.abs(dx || p.seed - .5 || .1) * .62 * k; if (q.dir === p.dir && ah > 0 && ah < .75 && Math.abs(dx) < .34) v = Math.min(v, q.v * .9); }
      for (const c of W.circles) { if (c.y1 < .2) continue; const ah = (c.z - p.z) * p.dir, dx = c.x - p.x, m = c.r + .30; if (ah < -.3 || ah > 1.6 || Math.abs(dx) > m) continue; tx = c.x - (dx > 0 ? 1 : -1) * (m + .08); }
      for (const s of W.solids) { if (s.wall) continue; const ah = p.dir > 0 ? s.z0 - p.z : p.z - s.z1, l = s.z1 - s.z0; if (ah > 1.7 || ah < -l - .3 || p.x < s.x0 - .32 || p.x > s.x1 + .32) continue; const L = s.x0 - .4, Rr = s.x1 + .4; tx = Rr > this.x1 || p.x - L < Rr - p.x && L > this.x0 ? L : Rr; }
      // 뒤에서 오는 사람은 앞의 먼지를 보고 비켜 간다. 마주 오는 사람은 못 본다
      const ah = (r.z - p.z) * p.dir, dx = r.x - p.x; if (p.dir > 0 && ah > -.2 && ah < 2.1 && Math.abs(dx) < .5 && p.kind !== 'phone') { p.side = p.side || (dx > 0 ? -1 : 1); let q = r.x + p.side * .58; if (q < this.x0 || q > this.x1) { p.side *= -1; q = r.x + p.side * .58; } tx = q; if (ah < .9 && Math.abs(dx) < .36) v = Math.min(v, .75); } else p.side = 0;
      if (p.kind === 'kid') { const d = Math.hypot(dx, r.z - p.z); if (!p.said && d < 2.3) { p.said = 1; p.hold = 2.8; p.look = 3; this.onKid && this.onKid(p); } if (p.hold <= 0 && Math.abs(dx) < .5 && ah > 0 && ah < 1.6) tx = r.x + (dx > 0 ? -1 : 1) * .7; }
    }
    if (p.kind === 'mean' && !p.done) { const q = this.mean(p, dt, r); if (q) { tx = q.x; v = q.v; } }
    tx = clamp(tx, this.x0, this.x1); const wv = clamp((tx - p.x) * 1.9, -.75, .75) * clamp(p.v / .6); p.v = damp(p.v, v, v < p.v ? 9 : 4, dt); p.vx = damp(p.vx, wv, 6, dt); const ox = p.x; p.x += p.vx * dt; p.z += p.v * p.dir * dt; p.x = clamp(p.x, this.x0 - .1, this.x1 + .1);
    let wh = p.v > .15 ? Math.atan2(p.vx * .8, p.v * p.dir) : p.h; if (p.look > 0) { p.look -= dt; if (p.v < .3) wh = Math.atan2(r.x - p.x, r.z - p.z); } if (p.fix) wh = p.fh; if (p.mk) wh = p.mk === 1 ? Math.atan2(r.x - p.x, r.z - p.z) : p.h; p.h += clamp(wrap(wh - p.h), -dt * 3.2, dt * 3.2);
    if (p.mk) { this.boot(p, dt, r); return; }
    // 걸음
    const s = p.s, T0 = clamp((.2 + .38 * p.v) * s / Math.max(p.v, .2), .34, .62), cyc = T0 * 2, turn = Math.abs(wrap(p.h - p.f[0].yaw)) + Math.abs(wrap(p.h - p.f[1].yaw)) > .7, sw = p.f.some((f, i) => (p.ph + i * .5) % 1 < SW); if (p.v > .04 || sw || turn) p.ph = (p.ph + dt / cyc) % 1;
    const hx = Math.sin(p.h), hz = Math.cos(p.h), mx = p.vx, mz = p.v * p.dir; p.f.forEach((f, i) => {
      const q = (p.ph + i * .5) % 1, side = (i ? -1 : 1) * (p.kind === 'kid' ? .065 : .082) * s; const px = f.x, pz = f.z;
      if (q < SW) {
        const k = q / SW; if (!f.up) { f.up = 1; f.fx = f.x; f.fz = f.z; f.y0 = f.yaw; } const left = (SW - q) * cyc, st = cyc * (1 - SW) * .5; if (k < .55) { f.tx = p.x + mx * (left + st) + hz * side; f.tz = p.z + mz * (left + st) - hx * side; } const e = k * k * (3 - 2 * k); f.x = lerp(f.fx, f.tx, e); f.z = lerp(f.fz, f.tz, e); f.yaw = f.y0 + wrap(p.h - f.y0) * e; const g = clamp(p.v / 1.2); f.a = lerp(.72, -.34, smooth(0, .92, k)) * g; f.y = .045 * Math.sin(PI * k) + .13 * Math.abs(Math.sin(f.a)); f.k = k;
      } else { const k = (q - SW) / (1 - SW), g = clamp(p.v / 1.2); if (f.up) { f.up = 0; f.x = f.tx; f.z = f.tz; this.onStep && this.onStep(p, f); } f.a = (k < .14 ? -.34 * (1 - k / .14) : .72 * smooth(.6, 1, k)) * g; f.y = .13 * Math.abs(Math.sin(f.a)); f.k = 1; }
      f.vx = (f.x - px) / Math.max(dt, .001); f.vz = (f.z - pz) / Math.max(dt, .001);
    });
    if (p.bag === 'case') { const c = p.cs, ax = p.x - hz * .2, az = p.z + hx * .2, dx = ax - c.x, dz = az - c.z, d = Math.hypot(dx, dz) || 1, q = d - .5; c.x += dx / d * q; c.z += dz / d * q; c.yaw = Math.atan2(dx, dz); }
  }
  // 일부러 차는 사람: 먼지 쪽으로 다가와 서고, 발을 뒤로 뺐다가 찬다. 발을 빼는 동안 비키면 헛발질이 된다
  mean(p, dt, r) {
    const dx = r.x - p.x, dz = r.z - p.z, ah = dz * p.dir, d = Math.hypot(dx, dz); if (p.mk) return { x: p.x, v: 0 }; if (this.off || ah > 3.4) return null; if (ah < .2) { if (p.story) { p.dir *= -1; return { x: r.x, v: .6 }; } p.done = 1; return null; }
    if (d < .74 && this.inv <= 0) { p.mk = 1; p.mt = 0; p.v *= .3; p.vx = 0; p.f.forEach(f => { f.up = 0; f.ox = f.x; f.oy = f.y; f.oz = f.z; f.oa = f.a; }); this.onMean && this.onMean(p, 'see'); } return { x: r.x, v: p.story ? Math.max(p.v0, 1.5) : d < 1.1 ? .8 : p.v0 };
  }
  boot(p, dt, r) {
    p.mt += dt; const s = Math.sin(p.h), c = Math.cos(p.h), [f, g] = p.f, put = (q, side, fw, y, a, k) => { q.x = lerp(q.ox, p.x + c * side + s * fw, k); q.z = lerp(q.oz, p.z - s * side + c * fw, k); q.y = lerp(q.oy, y, k); q.a = lerp(q.oa, a, k); q.yaw += wrap(p.h - q.yaw) * Math.min(1, k + .1); q.vx = q.vz = 0; };
    if (p.mk === 1) { const k = smooth(0, .3, p.mt), b = smooth(.15, .8, p.mt); put(g, -.085, .02, 0, 0, k); put(f, .07, -.32 * b, .15 * b, .85 * b, k); if (p.mt > .95) { p.mk = 2; p.mt = 0; p.did = 0; this.onMean && this.onMean(p, 'swing'); } }
    else if (p.mk === 2) { const k = Math.min(1, p.mt / .2), e = k * k * (3 - 2 * k); put(g, -.085, .02, 0, 0, 1); put(f, .05, lerp(-.32, .60, e), .15 - .11 * Math.sin(PI * Math.min(1, e * 1.1)) + .06 * e, lerp(.85, -.5, e), 1);
      if (k > .45 && !p.did) { p.did = 1; const dx = r.x - p.x, dz = r.z - p.z, fw = dx * s + dz * c, sd = Math.abs(dx * c - dz * s); if (p.story || fw > 0 && fw < .92 && sd < .28 && !this.off) { p.hit = 1; this.inv = 2.8; r.sp = 0; r.boostT = 0; r.kick(s * 10.5 + rnd(-1, 1), c * 10.5); this.onMean(p, 'hit'); } else this.onMean(p, 'miss'); } if (p.mt > .34) { p.mk = 3; p.mt = 0; p.f.forEach(q => { q.ox = q.x; q.oy = q.y; q.oz = q.z; q.oa = q.a; }); } }
    else { const k = smooth(0, .4, p.mt); put(g, -.085, .02, 0, 0, 1); put(f, .085, .02, 0, 0, k); if (p.mt > (p.hit ? .7 : 1.1)) { p.mk = 0; p.done = 1; p.ph = .45; p.f.forEach(q => { q.up = 0; q.y = q.a = 0; q.tx = q.x; q.tz = q.z; q.k = 1; }); p.lane = clamp(p.x + (p.x > r.x ? .5 : -.5), this.x0, this.x1); } }
  }
  // 먼지와 발. 떠 있는 발에 닿으면 차이고, 디딘 발에 닿으면 부딪힌다
  touch(r, dt) {
    if (this.off || r.y > .15) return; for (const p of this.p) {
      if (p.dad || Math.abs(p.z - r.z) > 1.5 || Math.abs(p.x - r.x) > 1.1) continue; const L = p.f.map(f => ({ f, x: f.x, z: f.z, yaw: f.yaw, h: p.kind === 'kid' ? .05 : .09, w: p.kind === 'kid' ? .035 : .046, y: f.y, mv: f.up && f.k < .97, vx: f.vx, vz: f.vz })); if (p.bag === 'case') L.push({ x: p.cs.x, z: p.cs.z, yaw: p.cs.yaw + PI / 2, h: .13, w: .09, y: 0, mv: p.v > .3, vx: p.vx, vz: p.v * p.dir, cs: 1 });
      for (const q of L) {
        if (q.y > .17) continue; const s = Math.sin(q.yaw), c = Math.cos(q.yaw), t = clamp((r.x - q.x) * s + (r.z - q.z) * c, -q.h, q.h); let dx = r.x - q.x - s * t, dz = r.z - q.z - c * t, d = Math.hypot(dx, dz); const R = RR + q.w - .012; if (d >= R) continue; if (d < 1e-4) { dx = 1; dz = 0; d = 1; } dx /= d; dz /= d;
        const into = -((Math.sin(r.h) * r.sp - q.vx) * dx + (Math.cos(r.h) * r.sp - q.vz) * dz); r.x += dx * (R - d) * .8; r.z += dz * (R - d) * .8; if (this.inv > 0 || p.mk) continue;
        if (q.mv && into > .5) { this.inv = 1.3; this.react(p, r); const sp = Math.min(2.6, 1 + Math.hypot(q.vx, q.vz) * .45), m = Math.hypot(q.vx, q.vz) || 1; r.kick((q.vx / m * .75 + dx * .5) * sp, (q.vz / m * .75 + dz * .5) * sp); this.onHit && this.onHit(p, 'kick', q.cs); }
        else if (into > .62) { this.inv = 1.1; this.react(p, r); r.kick(dx * into * .8, dz * into * .8); r.sp *= .2; r.boostT = 0; this.onHit && this.onHit(p, 'bump', q.cs); }
      }
    }
  }
  react(p, r) { if (p.fix) return; p.hold = Math.max(p.hold, p.kind === 'office' ? .7 : 1.3); p.look = p.kind === 'office' ? 0 : 1.6; p.lane = clamp(p.x + (p.x > r.x ? .5 : -.5), this.x0, this.x1); }

  // ───── 그리기
  draw(alpha = 1) {
    const A = this.at; let n = 0, sn = 0, hn = 0, bn = 0, tn = 0, cn = 0, wn = 0; const cc = { puff: 0, wool: 0 }; for (const k in this.shoes) this.shoes[k].n = this.shoes[k].f = 0;
    const put = (a, b, c, fx, fz, col, k, r, w) => { A.iA.setXYZ(n, a.x, a.y, a.z); A.iB.setXYZ(n, b.x, b.y, b.z); A.iC.setXYZ(n, c.x, c.y, c.z); A.iF.setXYZ(n, fx, 0, fz); C3.set(col); A.iCol.setXYZ(n, C3.r, C3.g, C3.b); A.iR.setXYZW(n, r[0], r[1], r[2], w); A.iK.setX(n, k); n++; }, a = V(), b = V(), c = V();
    const joint = (a, c, l1, l2, fx, fz, out) => { const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z, d = Math.min(l1 + l2 - .002, Math.hypot(dx, dy, dz)), q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)), ux = dx / d, uy = dy / d, uz = dz / d, dt = fx * ux + fz * uz; let vx = fx - ux * dt, vy = -uy * dt, vz = fz - uz * dt; const m = Math.hypot(vx, vy, vz) || 1; return out.set(a.x + ux * q + vx / m * h, a.y + uy * q + vy / m * h, a.z + uz * q + vz / m * h); };
    const shade = (x, z, yaw, k, w, l) => { this.sa.setXYZW(sn, x, z, yaw, k); this.sb.setXY(sn, w, l); sn++; };
    for (const p of this.p) {
      const s = p.s, hx = Math.sin(p.h), hz = Math.cos(p.h), bob = Math.cos((p.ph * 2 - .1) * 2 * PI) * .016 * clamp(p.v), hip = .875 * s + bob, sway = Math.sin(p.ph * 2 * PI) * .02 * clamp(p.v), bx = p.x + hz * sway, bz = p.z - hx * sway;
      p.f.forEach((f, i) => {
        const side = (i ? -1 : 1), fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), ca = Math.cos(f.a), sa = Math.sin(f.a), kk = p.kind === 'kid' ? .62 : p.sc; a.set(bx + hz * side * .075 * s, hip, bz - hx * side * .075 * s);
        const bk = -.055 * kk, up = (p.shoe === 'boot_kid' ? .12 : .092) * kk, lz = bk * ca + up * sa, ly = -bk * sa + up * ca; c.set(f.x + fx * lz, f.y + ly, f.z + fz * lz); joint(a, c, .435 * s, .40 * s, hx, hz, b); put(a, b, c, hx, hz, p.leg.c, p.leg.k + p.seed * .3 * (p.leg.k < 1 ? 1 : 0), p.leg.r, 1 + p.coat.hem * s + bob);
        const S = this.shoes[p.shoe]; E.set(f.a, f.yaw, 0, 'YXZ'); Q.setFromEuler(E); S3.setScalar(p.sc); if (i) S3.x *= -1; M4.compose(P3.set(f.x, f.y, f.z), Q, S3); const far = Math.hypot(f.x - SEE.cam.value.x, f.z - SEE.cam.value.z) > 4.2, ix = far ? S.f++ : S.n++; for (const q of S.a) { const o = far ? q.far : q.m; o.setMatrixAt(ix, this.m = (this.m || new T.Matrix4()).multiplyMatrices(M4, q.b)); o.setColorAt(ix, C3.set(q.rub ? 0xffffff : p.shC)); }
        shade(f.x, f.z, f.yaw, .72 * (1 - clamp(f.y / .16) * .7) * alpha, .17, .40); if (f.up) shade(f.tx, f.tz, p.h, .62 * smooth(.12, .9, f.k) * alpha, lerp(.34, .17, f.k), lerp(.62, .40, f.k));
      });
      const C = p.coat, top = 1.46 * s, hem = C.hem * s + bob, m = this.coats[C.t], lean = clamp(p.v) * .035; E.set(lean, p.h, sway * 1.2, 'YXZ'); Q.setFromEuler(E); M4.compose(P3.set(bx, hem, bz), Q, S3.set(s * (C.hem < .5 ? 1.06 : 1), top - hem, s * (C.hem < .5 ? 1.12 : 1))); m.setMatrixAt(cc[C.t], M4); m.setColorAt(cc[C.t]++, C3.set(C.c));
      for (const i of [0, 1]) { const side = i ? -1 : 1, sg = Math.sin(p.ph * 2 * PI + (i ? 0 : PI) + .6) * .20 * clamp(p.v / 1.2), hold = p.kind === 'phone' && i === 0 || p.kind === 'call' && i === 0, drag = p.bag === 'case' && i === 1; a.set(bx + hz * side * .185 * s, 1.36 * s, bz - hx * side * .185 * s); const f = hold ? .24 : drag ? -.26 : sg + .04, y = hold ? 1.12 * s : drag ? .74 * s : (.80 + Math.abs(sg) * .12) * s, w = hold ? .06 : .225; c.set(bx + hz * side * w * s + hx * f, y, bz - hx * side * w * s + hz * f); joint(a, c, .29 * s, .29 * s, -hx, -hz, b); put(a, b, c, hx, hz, C.c, C.t === 'puff' ? 2 : 0, C.t === 'puff' ? [.075, .068, .055] : [.066, .056, .05], .6); M4.compose(P3.set(c.x, c.y - .035, c.z), Q.identity(), S3.set(.036 * s, .05 * s, .042 * s)); this.hands.setMatrixAt(hn, M4); this.hands.setColorAt(hn++, C3.set(p.skin));
        if (i === 1 && (p.bag === 'bag' || p.bag === 'tote')) { E.set(sg * .5, p.h + PI / 2, 0, 'YXZ'); Q.setFromEuler(E); const q = p.bag === 'bag' ? this.bag : this.tote; M4.compose(P3.set(c.x, c.y - (p.bag === 'bag' ? .22 : .30), c.z), Q, S3.setScalar(s)); const k = p.bag === 'bag' ? bn++ : tn++; q.setMatrixAt(k, M4); q.setColorAt(k, C3.set(p.bagC)); } }
      if (p.bag === 'case') { const q = p.cs; E.set(.16, q.yaw, 0, 'YXZ'); Q.setFromEuler(E); M4.compose(P3.set(q.x, .335, q.z), Q, S3.setScalar(1)); this.case.setMatrixAt(cn, M4); this.case.setColorAt(cn++, C3.set(p.bagC)); const s1 = Math.sin(q.yaw), c1 = Math.cos(q.yaw); for (const [u, w] of [[-.14, -.06], [.14, -.06], [-.14, .09], [.14, .09]]) { E.set(0, q.yaw, 0); M4.compose(P3.set(q.x + c1 * u + s1 * w, .032, q.z - s1 * u + c1 * w), Q.setFromEuler(E), S3.setScalar(1)); this.wheel.setMatrixAt(wn, M4); this.wheel.setColorAt(wn++, C3.set(0x17181c)); } shade(q.x, q.z, q.yaw, .7 * alpha, .52, .40); a.set(q.x + s1 * .06, .56, q.z + c1 * .06); }
    }
    this.limbs.geometry.instanceCount = n; for (const k in A) A[k].needsUpdate = true; this.sh.geometry.instanceCount = sn; this.sa.needsUpdate = this.sb.needsUpdate = true;
    const fin = (m, k) => { m.count = k; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }; for (const k in this.shoes) for (const q of this.shoes[k].a) { fin(q.m, this.shoes[k].n); fin(q.far, this.shoes[k].f); } fin(this.coats.puff, cc.puff); fin(this.coats.wool, cc.wool); fin(this.hands, hn); fin(this.bag, bn); fin(this.tote, tn); fin(this.case, cn); fin(this.wheel, wn);
  }
}

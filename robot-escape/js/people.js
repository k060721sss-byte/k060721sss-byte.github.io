// 사장님(고양이), 엄마, 아빠, 아이. 그리고 라이다 기억
import * as T from '../vendor/lib.js';
import { G, clamp, lerp, damp, wrap, rnd, pick, smooth } from './core.js';
import { U, patchDyn, blob, fuzzMat } from './shade.js';
import { glb, url } from './house.js';
const PI = Math.PI;

const V = new T.Vector3(), AX = new T.Vector3(), Q1 = new T.Quaternion(), Q2 = new T.Quaternion();
export class Actor {
  // 얼굴이 있는 공간. 화면에 들이지 않으려고 카메라가 묻는다
  face(o) { const h = this.n.eyes; if (!h) return null; h.getWorldPosition(o); this.n.head.getWorldPosition(V); o.lerp(V, .42); return o; }
  // 웃는 얼굴 0~1
  smile(v) { this.m.traverse(o => { const i = o.morphTargetDictionary && o.morphTargetDictionary.smile; if (i !== undefined) o.morphTargetInfluences[i] = v; }); }
  constructor(g, patch = true) {
    this.root = new T.Group(); this.m = g.scene; this.root.add(this.m); this.mx = new T.AnimationMixer(this.m); this.clips = {}; g.animations.forEach(c => this.clips[c.name] = c); this.cur = null; this.n = {}; this.y = 0;
    this.m.traverse(o => { this.n[o.name] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; const m = o.material; if (patch && !m.userData.p) { m.userData.p = 1; patchDyn(m, /^cat_body/.test(o.name) ? { hero: 1, key: 'fur0', out: 'outgoingLight *= mix(1., .55, smoothstep(.7, 1., 1. - abs(dot(normal, normalize(vViewPosition)))));' } : m.name === 'cat_detail' ? { hero: 1, key: 'wsk', uniforms: { vh: U.vh }, vpars: 'uniform float vh;', vert: '{ vec2 q = step(abs(uv - vec2(.125, .75)), vec2(.11, .2)); if (q.x * q.y > .5) { vec4 mv = modelViewMatrix * vec4(transformed, 1.); transformed += normalize(objectNormal) * max(0., -mv.z * 1.9 / (projectionMatrix[1][1] * vh) - .00012); } }' /* 수염은 멀어져도 한 화소보다 가늘어지지 않는다 */ } : { hero: 1 });   /* 털 밑의 몸은 가장자리를 어둡게 해서 털 사이로 흰 점이 비치지 않게 한다 */ if (/hair/.test(m.name)) { m.roughness = .82; m.envMapIntensity = .35; m.normalScale && m.normalScale.setScalar(.55); } } } });
  }
  // 발밑 그림자. 이게 없으면 발이 바닥에서 떠 보인다
  ground() { this.feet = ['L', 'R'].map(s => this.n['toe_' + s] || this.n['foot_' + s]).filter(Boolean).map(b => { const m = blob(.21, .36, .7); this.root.add(m); return [b, m]; }); this.fy = 9; this.root.updateMatrixWorld(true); for (const [b] of this.feet) { b.getWorldPosition(V); this.fy = Math.min(this.fy, this.root.worldToLocal(V).y); } return this; }
  // 양털 가운: 짧고 곱슬한 털을 몇 겹 입힌다
  fuzz(re, N, A2C = true) {
    this.shells = []; if (!N) return this; const L = []; this.m.traverse(o => { if (o.isSkinnedMesh && re.test(o.material.name)) L.push(o); });
    for (const src of L) for (let i = 1; i <= N; i++) {
      const m = fuzzMat(src.material, i / N, .0115, 230, A2C, { hero: 1 });
      const s = src.clone(); s.material = m; s.castShadow = false; s.frustumCulled = false; s.bind(src.skeleton, src.bindMatrix); src.parent.add(s); this.shells.push(s);
    } return this; }
  play(n, o = {}) { const c = this.clips[n]; if (!c || (this.curN === n && !o.again)) return this.act; const a = this.mx.clipAction(c); a.reset(); a.setLoop(o.once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = true; a.timeScale = o.speed || 1; if (this.act && this.act !== a) { a.crossFadeFrom(this.act, o.fade ?? .25, false); } a.play(); this.act = a; this.curN = n; if (this.n.glass) this.n.glass.visible = n === 'drink'; return a; }
  dur(n) { return this.clips[n] ? this.clips[n].duration : 1; }
  at(x, z, h, y = 0) { this.root.position.set(x, y, z); if (h !== undefined) this.root.rotation.y = h; }
  update(dt) { if (this.tn) for (const o of this.tn) { o.quaternion.copy(o.userData.q0); o.userData.tn = 0; } this.tn = null; if (this.feet) { const y = this.root.position.y; for (const [b, m] of this.feet) { b.getWorldPosition(V); this.root.worldToLocal(V); m.position.set(V.x, .003, V.z - .05); m.material.opacity = .7 * Math.max(0, 1 - Math.max(0, V.y - this.fy) * 6); if (this.onStep) { const h = V.y - this.fy; if (h < .022 && !m.userData.dn) { m.userData.dn = 1; b.getWorldPosition(V); this.onStep(V.x, V.z, this.root.rotation.y); } else if (h > .04) m.userData.dn = 0; } } } this.mx.update(dt); if (this.n.eyes) this.n.eyes.scale.setScalar(1e-3);   /* 얼굴은 어디에도 나오지 않는다 */ if (this.tk) this.gesture(dt); }
  // 뼈 하나를 몸 기준 축으로 더 돌린다
  turn(n, x, y, z, a) { const o = this.n[n]; if (!o || !o.isBone) return; if (!o.userData.tn) { o.userData.tn = 1; (o.userData.q0 = o.userData.q0 || new T.Quaternion()).copy(o.quaternion); (this.tn = this.tn || []).push(o); } o.parent.updateWorldMatrix(true, false); o.parent.getWorldQuaternion(Q1).invert(); AX.set(x, y, z).applyQuaternion(this.root.getWorldQuaternion(Q2)).applyQuaternion(Q1).normalize(); o.quaternion.premultiply(Q2.setFromAxisAngle(AX, a)); }
  // 말할 때 한쪽 팔을 들어 손짓한다. side는 'L'·'R'
  talk(side, d, amp = 1, x = 0) { this.tk = { side, d, t: 0, amp, x }; }   // x: 팔뚝을 배 앞으로 가로질러 옆모습이 보이게 한다
  gesture(dt) {
    const k = this.tk; k.t += dt; if (k.t > k.d + .5) { this.tk = null; return; } const e = smooth(0, .45, k.t) * smooth(k.d + .5, k.d, k.t), b = Math.sin(k.t * 7.2) * .5 + Math.sin(k.t * 4.3 + 1) * .5, s = k.side === 'L' ? 1 : -1, q = k.side, turn = (n, x, y, z, a) => this.turn(n, x, y, z, a * e);
    turn('spine', 1, 0, 0, .05 + b * .015); turn('chest', 0, 1, 0, s * (.06 + b * .03)); if (k.x) { turn('upperarm_' + q, 1, 0, 0, -.10 - b * .05); turn('forearm_' + q, 1, 0, 0, -1.42 - b * .16); turn('forearm_' + q, 0, 1, 0, s * (-1.02 + b * .20) * k.x); turn('hand_' + q, 0, 1, 0, s * (.18 + b * .18)); return; } turn('upperarm_' + q, 1, 0, 0, (-.38 - b * .08) * k.amp); turn('forearm_' + q, 1, 0, 0, (-.95 - b * .22) * k.amp); turn('forearm_' + q, 0, 0, 1, s * -.18); turn('hand_' + q, 0, 1, 0, s * (-.5 + b * .2));
  }
}

export class Cat extends Actor {
  static async load(house, furN) { const [g, lod] = await Promise.all([glb('cat'), fetch(url('cat_lod.bin')).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)]); const c = new Cat(g); c.lod = lod; c.fur(furN); c.house = house; c.init(); return c; }
  fur(N, A2C = true) {   // 털: 몸통을 겹겹이 부풀린 껍질
    this.fl = { value: .02 };
    const b = this.body = this.n.cat_body; if (!b) return; const list = b.isSkinnedMesh ? [b] : b.children.filter(o => o.isSkinnedMesh); this.shells = []; if (!list.length) return; for (const o of list) { o.material.vertexColors = false; o.material.needsUpdate = true; } // 꼭짓점 색은 털 길이라 색으로 쓰지 않는다
    for (const src of list) { const hasCol = !!src.geometry.attributes.color; let geo = src.geometry;
      if (this.lod) { const h = new Uint32Array(this.lod, 0, 2); if (h[0] === geo.attributes.position.count) { const a = geo; geo = new T.BufferGeometry(); for (const k in a.attributes) geo.setAttribute(k, a.attributes[k]); geo.setIndex(new T.BufferAttribute(new Uint16Array(this.lod, 8, h[1]), 1)); geo.boundingSphere = a.boundingSphere; } }
     for (let i = 1; i <= N; i++) {
      const m = src.material.clone(); m.vertexColors = false; m.userData = {}; m.normalMap = null; m.roughness = .95; const k = i / N;
      patchDyn(m, { key: 'fur', hero: 1, uniforms: { sh: { value: k }, flen: this.fl }, vpars: `uniform float sh, flen; varying vec3 vR; ${hasCol ? 'attribute vec4 color;' : ''}`, vert: `vR = position; { float L = ${hasCol ? 'color.r' : '.8'}; vec3 nn = normalize(objectNormal); transformed += nn * flen * L * sh; transformed.y -= flen * L * sh * sh * .35; }`,
        fpars: `varying vec3 vR; uniform float sh; float h3(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }`,
        frag: `{ vec3 q = vR * 520.; vec3 i = floor(q); vec3 f = fract(q) - .5; float h = h3(i); float r = length(f); float R0 = .62 * (1.15 - sh), fw = max(max(fwidth(q.x), fwidth(q.y)), fwidth(q.z)), on = step(sh * .92, h); float a = on * (1. - smoothstep(R0 - fw * .5, R0 + fw * .5, r)); a = mix(a, (1. - sh * .92) * min(1., R0 * R0 * 4.4), smoothstep(.75, 2., fw)); float ed = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); a *= mix(1., .55, smoothstep(.6, 1., ed) * sh); ${A2C ? 'if (a < .04) discard; diffuseColor.a = a;' : 'if (a < .5) discard;'} diffuseColor.rgb *= mix(.62, 1.14, sh); }`, out: 'outgoingLight -= totalSpecular * .9; { float edg = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); outgoingLight *= mix(1., .62, smoothstep(.72, 1., edg) * sh); }' }); m.alphaToCoverage = A2C;
      const s = src.clone(); s.geometry = geo; s.material = m; s.castShadow = false; s.frustumCulled = false; if (src.isSkinnedMesh) s.bind(src.skeleton, src.bindMatrix); src.parent.add(s); this.shells.push(s);
    } }
  }
  init() { if (this.bl) return; { const get = (c, n) => { const t = c && c.tracks.find(t => t.name === n); return t && [...t.values.slice(0, t.getValueSize())]; }, set = (c, sd) => ['eye_', 'lidU_', 'lidD_'].flatMap(k => sd.map(q => k + q)).filter(n => this.n[n] && get(c, n + '.quaternion') && get(c, n + '.scale')).map(n => [this.n[n], new T.Quaternion(...get(c, n + '.quaternion')), new T.Vector3(...get(c, n + '.scale'))]); this.lids = set(this.clips.sit, ['R']); this.shut = set(this.clips.loaf, ['R', 'L']); this.wide = set(this.clips.walk, ['R', 'L']); } this.bl = blob(.62, .72, .8); this.root.add(this.bl); this.bl.position.y = .003; this.tdK = -1.1; this.state = 'loaf'; this.home = [7.15, -3.5]; this.at(7.15, -3.5, -2.2, .045); this.play('loaf'); this.hy = 0; this.t = 0; this.jump = null; }
  // 폴짝: a에서 b로 포물선
  leap(tx, ty, tz, h, d = .55, up = .32) { const p = this.root.position; this.jump = { t: 0, d, a: p.clone(), b: new T.Vector3(tx, ty, tz), h0: this.root.rotation.y, h1: h, up }; this.play('jump', { once: true, again: true, speed: this.dur('jump') / d, fade: .08 }); return new Promise(r => this.jump.r = r); }
  update(dt, rob) {
    if (this.shells) { const v = this.fl.value > .004; if (v !== this.furry) { this.furry = v; for (const s of this.shells) s.visible = v && s.userData.on !== 0; } }   // 팔을 길게 뻗은 가까운 장면은 털 결이 늘어져 보여 맨몸으로 그린다
    if (this.lw) for (const [b] of this.wide) { b.quaternion.copy(b.userData.lq); b.scale.copy(b.userData.ls); } this.lw = 0; super.update(dt); this.t += dt; { const k = this.track, w = this.tkw = damp(this.tkw || 0, k ? 1 : 0, 6, dt); if (k) { const q = this.root.position; this.ty = damp(this.ty || 0, clamp(wrap(Math.atan2(k.x - q.x, k.z - q.z) - this.root.rotation.y), -.8, .8), 13, dt); } if (w > .01) { this.root.updateWorldMatrix(true, false); this.turn('neck', 0, 1, 0, this.ty * .35 * w); this.turn('head', 0, 1, 0, this.ty * .6 * w); this.turn('head', 1, 0, 0, -.12 * w); } const td = this.tdw = damp(this.tdw || 0, this.tdown || 0, 7, dt); if (td > .01) { this.turn('tail1', 1, 0, 0, this.tdK * td); }   /* 앞에서 볼 때 꼬리 끝이 귀 뒤에 걸리지 않게 눕힌다 */ const g = this.wgw = damp(this.wgw || 0, this.wiggle || 0, 5, dt); if (g > .01) { const s = Math.sin(this.t * 15); this.turn('hips', 0, 1, 0, s * .13 * g); this.turn('hips', 1, 0, 0, .10 * g); this.turn('chest', 1, 0, 0, .03 * g); this.turn('tail1', 0, 1, 0, Math.sin(this.t * 9) * .3 * g); } }
    this.wk = damp(this.wk || 0, this.wink || 0, 9, dt); this.al = damp(this.al || 0, this.alert || 0, 7, dt); this.sq = damp(this.sq || 0, this.squint || 0, 14, dt); this.lw = this.wide.length && (this.wk > .01 || this.al > .01 || this.sq > .01) ? 1 : 0; if (this.lw) { for (const [b] of this.wide) { (b.userData.lq = b.userData.lq || new T.Quaternion()).copy(b.quaternion); (b.userData.ls = b.userData.ls || new T.Vector3()).copy(b.scale); } for (const [L, k] of [[this.lids, this.wk], [this.wide, this.al], [this.shut, this.sq]]) if (k > .01) for (const [b, q, v] of L) { b.quaternion.slerp(q, k); b.scale.lerp(v, Math.min(1, k * 1.5)); } } const J = this.jump, p = this.root.position; if (J) { J.t += dt; const k = clamp(J.t / J.d), e = clamp((k - .22) / .78); if (J.follow) { J.b.set(rob.x, rob.y + .094, rob.z); J.h1 = rob.h; } p.lerpVectors(J.a, J.b, e); p.y += Math.sin(e * PI) * J.up; this.root.rotation.y = J.h0 + wrap(J.h1 - J.h0) * e; if (k >= 1) { this.jump = null; J.r(); } }
    else if (this.state === 'ride') { p.set(rob.x, rob.y + .094, rob.z); this.root.rotation.y = rob.h; this.root.rotation.z = rob.roll * 1.5; const rx = rob.pitch ?? rob.tilt * .8; this.root.rotation.order = 'YXZ'; this.root.rotation.x = rx; if (rob.pitch !== null && rob.pitch !== undefined) { const f = Math.sin(rx) * .094; p.x += Math.sin(rob.h) * f; p.z += Math.cos(rob.h) * f; } }
    this.bl.visible = this.state !== 'ride' && !J; { const b = p.y > .03; this.bl.position.y = b ? .012 : .003; this.bl.scale.setScalar(b ? .74 : 1); }
  }
}

// 라이다 기억: 점으로 스캔된 옛 장면
export class Memory {
  async load() { const [j, b] = await Promise.all([fetch(url('memories.json')).then(r => r.json()), fetch(url('memories.bin')).then(r => r.arrayBuffer())]); this.j = j; this.b = b; }
  make(name) {
    if (!this.j) return new T.Points(new T.BufferGeometry());
    const j = this.j.scenes ? (Array.isArray(this.j.scenes) ? this.j.scenes.find(s => s.name === name) : this.j.scenes[name]) : this.j[name]; if (!j) return new T.Group(); const n = j.count, st = this.j.stride || 8, dv = new DataView(this.b, j.offset, n * st), p = new Float32Array(n * 3), k = new Float32Array(n * 2), sc = j.scale || this.j.scale || .001;
    for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) p[i * 3 + q] = dv.getInt16(i * st + q * 2, true) * sc; k[i * 2] = dv.getUint8(i * st + 6); k[i * 2 + 1] = dv.getUint8(i * st + 7) / 255; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('k', new T.BufferAttribute(k, 2));
    const m = this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 0 }, g: { value: 1.1 }, z: { value: 1 }, h: { value: 800 }, time: U.time, mo: { value: { crawl: 1, crayon: 2, overtime: 3, crying: 4, tooth: 5 }[name] || 0 }, el: { value: 0 } }, vertexShader: `attribute vec2 k; uniform float t, h, z, time, mo, el; varying vec3 c; varying float al;
      // 기억 속 사람이 움직인다: 기어온다, 칠하며 발을 흔든다, 꾸벅 존다, 흐느낀다, 손전등을 비춘다
      vec3 act(vec3 p, float kd){
        float am = smoothstep(.5, 1.5, el), body = kd < .5 || kd > 3.5 ? 1. : 0.; vec3 q = p;
        if (mo < 1.5) { vec2 d = vec2(.94, .342); float s = dot(p.xz, d), e = dot(p.xz + vec2(.28, .10), vec2(-d.y, d.x)), me = body + (kd > 2.5 && p.z < -.12 ? 1. : 0.), ph = el * 4.6, sg = e > 0. ? 1. : -1.; if (s > .02 && p.y > .17 && p.y < .27) sg = -1.; float lb = smoothstep(.24, .03, p.y) + (s > .04 && p.y < .27 && kd < 3.5 ? .8 : 0.); lb = min(lb, 1.); if (me > .5) { q.xz += d * (min(max(el - .9, 0.) * .052, .24) + am * lb * sg * .050 * sin(ph)); q.y += am * (lb * .016 * max(0., sg * cos(ph)) + (1. - lb) * .008 * sin(ph * 2.)); if (kd > 3.5) q.y += am * .010 * sin(ph * 2. + .8); } }
        else if (mo < 2.5) { if (p.x < -.30 && body > .5) { float w = smoothstep(.07, .30, p.y), sg = p.z > -.245 ? 1. : -1.; q.x += am * w * .055 * sin(el * 3.4 + sg * 1.4); q.y -= am * w * .012; } if (p.x > .16 && p.y > .105 && (kd < .5 || (kd > 2.5 && kd < 3.5))) { float w = smoothstep(.16, .26, p.x) * am; q.xz += w * vec2(.020 * sin(el * 5.2), .026 * cos(el * 5.2 * .5)); q.y += w * .004 * sin(el * 9.); } if (kd > 3.5) { q.x += am * .008 * sin(el * 2.6); q.z += am * .012 * cos(el * 2.6 * .5); } }
        else if (mo < 3.5) { float cy = fract(el / 2.6 + .25), nod = am * (cy < .72 ? pow(cy / .72, 2.) : pow(1. - (cy - .72) / .28, 3.)); if (body > .5) { float w = smoothstep(.50, .62, p.y); vec3 n = vec3(.03, .54, -.20), f = vec3(-.30, 0., .954); vec3 r = p - n; float a = nod * .42 * w, u = dot(r, f); q = p + f * (u * cos(a) + r.y * sin(a) - u); q.y = n.y + r.y * cos(a) - u * sin(a); if (p.x > .20 && p.y < .42) { float v = smoothstep(.20, .34, p.x) * smoothstep(.42, .20, p.y); q.y += am * v * .022 * abs(sin(el * 2.2)); } if (p.y > .2 && p.y < .56) q.z += am * .006 * sin(el * 1.7); } }
        else if (mo < 4.5) { if (body > .5) { float sb = fract(el * .62), so = am * (exp(-pow((sb - .16) / .05, 2.)) + .7 * exp(-pow((sb - .32) / .05, 2.)) + .4 * exp(-pow((sb - .46) / .06, 2.))), w = smoothstep(.18, .55, p.y); q.y += so * w * .024; q.x -= so * w * .010; q.z += am * w * .004 * sin(el * 22.) * so; } }
        else { if (kd > 1.5 && kd < 2.5 && p.y < .145 && p.z > .12 && p.x < .36) { vec2 o = vec2(-.14, .235), r = p.xz - o; float a = am * .16 * sin(el * 1.7); q.xz = o + vec2(r.x * cos(a) - r.y * sin(a), r.x * sin(a) + r.y * cos(a)); } if (body > .5) { float w = smoothstep(-.35, -.62, p.x); q.z += am * w * .020 * sin(el * 3.1); q.x += am * smoothstep(-.8, -.3, p.x) * .008 * sin(el * 1.7); } }
        return q; }
      float hh(float n){ return fract(sin(n) * 43758.5); }
      void main(){ vec3 p = act(position, k.x); float r = hh(dot(position, vec3(12.98, 78.2, 37.7))); float ap = smoothstep(r * .5 + p.y * .35, r * .5 + p.y * .35 + .35, t * 1.5); p += (vec3(hh(r * 91.), hh(r * 57.) + .3, hh(r * 23.)) - .5) * (1. - ap) * 1.6; float ds = smoothstep(1., 1.3, t - r * .3); p += (vec3(hh(r * 31.), hh(r * 17.) + .6, hh(r * 77.)) - .5) * ds * 1.4; p += sin(time * 2. + position.yzx * 14.) * .0022; if (k.x > 3.5) { p += vec3(sin(r * 40. + time * .7), cos(r * 53. + time * .8), cos(r * 31. + time * .6)) * .004; }
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float kd = k.x > 3.5 ? 0. : k.x; c = kd < .5 ? vec3(1., .66, .34) * 2.5 : kd < 1.5 ? vec3(.35, .95, 1.) * 1.7 : kd < 2.5 ? vec3(.16, .5, .8) * 1.4 : vec3(1., .9, .5) * 2.; c *= .35 + .85 * k.y; float sw = smoothstep(.06, 0., abs(p.y - mod(time * .55, 1.9))); c += vec3(.3, .9, 1.) * sw * .7; al = ap * (1. - ds); gl_PointSize = z * h * (k.x > 3.5 ? .0060 : kd > 2.5 ? .0056 : .0052) / -mv.z; if (k.x > 3.5) c *= .72; }`, fragmentShader: 'varying vec3 c; varying float al; uniform float a, g; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c * smoothstep(.5, .2, d) * al * a * g, 1.); }' });
    const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 20;
    const d = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: m.uniforms, vertexShader: m.vertexShader.replace(/gl_PointSize = [^;]*;/, 'gl_PointSize = z * h * .05 / -mv.z; if ((k.x > .5 && k.x < 3.5) || r > .16) { al = 0.; gl_Position = vec4(9., 9., 9., 1.); }'), fragmentShader: 'varying vec3 c; varying float al; uniform float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(.010, .016, .036, smoothstep(.5, .22, d) * al * min(1., a) * .62); }' }), b = new T.Points(g, d); b.frustumCulled = false; b.renderOrder = 19; o.add(b);   // 몸 뒤의 창문 불빛이 눈처럼 비치지 않게
    return o;
  }
}

// 사장님(고양이), 엄마, 아빠, 아이. 그리고 라이다 기억
import * as T from '../vendor/lib.js';
import { G, clamp, lerp, damp, wrap, rnd, pick, smooth } from './core.js';
import { U, patchDyn, blob } from './shade.js';
import { glb, url } from './house.js';
const PI = Math.PI;

const V = new T.Vector3();
export class Actor {
  // 얼굴이 있는 공간. 화면에 들이지 않으려고 카메라가 묻는다
  face(o) { const h = this.n.eyes; if (!h) return null; h.getWorldPosition(o); this.n.head.getWorldPosition(V); o.lerp(V, .42); return o; }
  // 웃는 얼굴 0~1
  smile(v) { this.m.traverse(o => { const i = o.morphTargetDictionary && o.morphTargetDictionary.smile; if (i !== undefined) o.morphTargetInfluences[i] = v; }); }
  constructor(g, patch = true) {
    this.root = new T.Group(); this.m = g.scene; this.root.add(this.m); this.mx = new T.AnimationMixer(this.m); this.clips = {}; g.animations.forEach(c => this.clips[c.name] = c); this.cur = null; this.n = {}; this.y = 0;
    this.m.traverse(o => { this.n[o.name] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; const m = o.material; if (patch && !m.userData.p) { m.userData.p = 1; patchDyn(m, { hero: 1 }); if (/hair/.test(m.name)) { m.roughness = .82; m.envMapIntensity = .35; m.normalScale && m.normalScale.setScalar(.55); } } } });
  }
  // 발밑 그림자. 이게 없으면 발이 바닥에서 떠 보인다
  ground() { this.feet = ['L', 'R'].map(s => this.n['toe_' + s] || this.n['foot_' + s]).filter(Boolean).map(b => { const m = blob(.21, .36, .7); this.root.add(m); return [b, m]; }); this.fy = 9; this.root.updateMatrixWorld(true); for (const [b] of this.feet) { b.getWorldPosition(V); this.fy = Math.min(this.fy, this.root.worldToLocal(V).y); } return this; }
  play(n, o = {}) { const c = this.clips[n]; if (!c || (this.curN === n && !o.again)) return this.act; const a = this.mx.clipAction(c); a.reset(); a.setLoop(o.once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = true; a.timeScale = o.speed || 1; if (this.act && this.act !== a) { a.crossFadeFrom(this.act, o.fade ?? .25, false); } a.play(); this.act = a; this.curN = n; if (this.n.glass) this.n.glass.visible = n === 'drink'; return a; }
  dur(n) { return this.clips[n] ? this.clips[n].duration : 1; }
  at(x, z, h, y = 0) { this.root.position.set(x, y, z); if (h !== undefined) this.root.rotation.y = h; }
  update(dt) { if (this.feet) { const y = this.root.position.y; for (const [b, m] of this.feet) { b.getWorldPosition(V); this.root.worldToLocal(V); m.position.set(V.x, .003, V.z - .05); m.material.opacity = .7 * Math.max(0, 1 - Math.max(0, V.y - this.fy) * 6); } } this.mx.update(dt); }
}

export class Cat extends Actor {
  static async load(house, furN) { const [g, lod] = await Promise.all([glb('cat'), fetch(url('cat_lod.bin')).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)]); const c = new Cat(g); c.lod = lod; c.fur(furN); c.house = house; c.init(); return c; }
  fur(N, A2C = true) {   // 털: 몸통을 겹겹이 부풀린 껍질
    const b = this.body = this.n.cat_body; if (!b) return; const list = b.isSkinnedMesh ? [b] : b.children.filter(o => o.isSkinnedMesh); this.shells = []; if (!list.length) return; for (const o of list) { o.material.vertexColors = false; o.material.needsUpdate = true; } // 꼭짓점 색은 털 길이라 색으로 쓰지 않는다
    for (const src of list) { const hasCol = !!src.geometry.attributes.color; let geo = src.geometry;
      if (this.lod) { const h = new Uint32Array(this.lod, 0, 2); if (h[0] === geo.attributes.position.count) { const a = geo; geo = new T.BufferGeometry(); for (const k in a.attributes) geo.setAttribute(k, a.attributes[k]); geo.setIndex(new T.BufferAttribute(new Uint16Array(this.lod, 8, h[1]), 1)); geo.boundingSphere = a.boundingSphere; } }
     for (let i = 1; i <= N; i++) {
      const m = src.material.clone(); m.vertexColors = false; m.userData = {}; m.normalMap = null; m.roughness = .95; const k = i / N;
      patchDyn(m, { key: 'fur', hero: 1, uniforms: { sh: { value: k }, flen: { value: .02 } }, vpars: `uniform float sh, flen; varying vec3 vR; ${hasCol ? 'attribute vec4 color;' : ''}`, vert: `vR = position; { float L = ${hasCol ? 'color.r' : '.8'}; vec3 nn = normalize(objectNormal); transformed += nn * flen * L * sh; transformed.y -= flen * L * sh * sh * .35; }`,
        fpars: `varying vec3 vR; uniform float sh; float h3(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }`,
        frag: `{ vec3 q = vR * 520.; vec3 i = floor(q); vec3 f = fract(q) - .5; float h = h3(i); float r = length(f); float R0 = .62 * (1.15 - sh), fw = max(max(fwidth(q.x), fwidth(q.y)), fwidth(q.z)), on = step(sh * .92, h); float a = on * (1. - smoothstep(R0 - fw * .5, R0 + fw * .5, r)); a = mix(a, (1. - sh * .92) * min(1., R0 * R0 * 4.4), smoothstep(.75, 2., fw)); float ed = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); a *= mix(1., .55, smoothstep(.6, 1., ed) * sh); ${A2C ? 'if (a < .04) discard; diffuseColor.a = a;' : 'if (a < .5) discard;'} diffuseColor.rgb *= mix(.62, 1.14, sh); }` }); m.alphaToCoverage = A2C;
      const s = src.clone(); s.geometry = geo; s.material = m; s.castShadow = false; s.frustumCulled = false; if (src.isSkinnedMesh) s.bind(src.skeleton, src.bindMatrix); src.parent.add(s); this.shells.push(s);
    } }
  }
  init() { if (this.bl) return; { const c = this.clips.sit; const v = n => { const t = c && c.tracks.find(t => t.name === n); return t && [...t.values.slice(0, t.getValueSize())]; }; this.lids = ['eye_R', 'lidU_R', 'lidD_R'].filter(n => this.n[n] && v(n + '.quaternion') && v(n + '.scale')).map(n => [this.n[n], new T.Quaternion(...v(n + '.quaternion')), new T.Vector3(...v(n + '.scale'))]); } this.bl = blob(.62, .72, .8); this.root.add(this.bl); this.bl.position.y = .003; this.state = 'loaf'; this.home = [7.15, -3.5]; this.at(7.15, -3.5, -2.2, .045); this.play('loaf'); this.hy = 0; this.t = 0; this.jump = null; }
  // 폴짝: a에서 b로 포물선
  leap(tx, ty, tz, h, d = .55, up = .32) { const p = this.root.position; this.jump = { t: 0, d, a: p.clone(), b: new T.Vector3(tx, ty, tz), h0: this.root.rotation.y, h1: h, up }; this.play('jump', { once: true, again: true, speed: this.dur('jump') / d, fade: .08 }); return new Promise(r => this.jump.r = r); }
  update(dt, rob) {
    super.update(dt); this.t += dt; this.wk = damp(this.wk || 0, this.wink || 0, 9, dt); if (this.wk > .01) for (const [b, q, s] of this.lids || []) { b.quaternion.slerp(q, this.wk); b.scale.lerp(s, Math.min(1, this.wk * 1.5)); } const J = this.jump, p = this.root.position; if (J) { J.t += dt; const k = clamp(J.t / J.d), e = clamp((k - .22) / .78); if (J.follow) { J.b.set(rob.x, rob.y + .094, rob.z); J.h1 = rob.h; } p.lerpVectors(J.a, J.b, e); p.y += Math.sin(e * PI) * J.up; this.root.rotation.y = J.h0 + wrap(J.h1 - J.h0) * e; if (k >= 1) { this.jump = null; J.r(); } }
    else if (this.state === 'ride') { p.set(rob.x, rob.y + .094, rob.z); this.root.rotation.y = rob.h; this.root.rotation.z = rob.roll * 1.5; this.root.rotation.x = rob.tilt * .8; }
    this.bl.visible = this.state !== 'ride' && !J;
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
    const m = this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 0 }, g: { value: 1.1 }, z: { value: 1 }, h: { value: 800 }, time: U.time }, vertexShader: `attribute vec2 k; uniform float t, h, z, time; varying vec3 c; varying float al;
      float hh(float n){ return fract(sin(n) * 43758.5); }
      void main(){ vec3 p = position; float r = hh(dot(position, vec3(12.98, 78.2, 37.7))); float ap = smoothstep(r * .5 + p.y * .35, r * .5 + p.y * .35 + .35, t * 1.5); p += (vec3(hh(r * 91.), hh(r * 57.) + .3, hh(r * 23.)) - .5) * (1. - ap) * 1.6; float ds = smoothstep(1., 1.3, t - r * .3); p += (vec3(hh(r * 31.), hh(r * 17.) + .6, hh(r * 77.)) - .5) * ds * 1.4; p += sin(time * 2. + position.yzx * 14.) * .0022; if (k.x > 3.5) { float q = fract(r * 7. + time * .11); p += vec3(sin(r * 40. + time * .7), 0., cos(r * 31. + time * .6)) * .014 * (.4 + q) + vec3(0., q * q * .07, 0.); }
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float kd = k.x > 3.5 ? 0. : k.x; c = kd < .5 ? vec3(1., .66, .34) * 2.5 : kd < 1.5 ? vec3(.35, .95, 1.) * 1.7 : kd < 2.5 ? vec3(.16, .5, .8) * 1.4 : vec3(1., .9, .5) * 2.; c *= .35 + .85 * k.y; float sw = smoothstep(.06, 0., abs(p.y - mod(time * .55, 1.9))); c += vec3(.3, .9, 1.) * sw * .7; al = ap * (1. - ds); gl_PointSize = z * h * (kd > 2.5 ? .0056 : .0052) / -mv.z; }`, fragmentShader: 'varying vec3 c; varying float al; uniform float a, g; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c * smoothstep(.5, .2, d) * al * a * g, 1.); }' });
    const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 20; return o;
  }
}

// 눈 위의 구두 자국. 아빠 것은 오른쪽 뒤꿈치가 비스듬히 닳아 있다
import * as T from '../../vendor/lib.js';
import { G, clamp, lerp } from '../core.js';
const PI = Math.PI;
// 종류: 0 멀쩡한 구두, 1 뒤꿈치 닳은 구두, 2 운동화
function sheet() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 384, 256);
  for (const k of [0, 1, 2]) {
    x.save(); x.translate(k * 128 + 64, 0); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(4, 10); x.bezierCurveTo(44, 12, 50, 62, 40, 104); x.bezierCurveTo(36, 126, 28, 140, 24, 152); x.lineTo(-24, 152); x.bezierCurveTo(-30, 126, -44, 96, -40, 62); x.bezierCurveTo(-36, 24, -18, 10, 4, 10); x.fill();
    if (k === 2) { x.fillRect(-24, 146, 50, 30); x.beginPath(); x.ellipse(0, 206, 31, 38, 0, 0, 7); x.fill(); x.fillStyle = '#000'; for (let i = 0; i < 9; i++) { x.beginPath(); for (let j = -5; j <= 5; j++) x.lineTo(j * 12, 22 + i * 25 + (j % 2 ? 7 : -1)); x.lineWidth = 6; x.strokeStyle = '#000'; x.stroke(); } }
    else { x.beginPath(); x.moveTo(-30, 176); x.lineTo(30, 176); x.lineTo(30, 214); x.bezierCurveTo(28, 250, -28, 250, -30, 214); x.fill();
      // 바깥쪽 뒤가 닳아 땅에 안 닿는다. 닳은 결만 얇게 남는다
      if (k === 1) { x.fillStyle = '#000'; x.beginPath(); x.moveTo(40, 178); x.lineTo(-34, 256); x.lineTo(60, 256); x.fill(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 3; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(31 - i * 2, 186 + i * 13); x.lineTo(6 - i * 3, 212 + i * 10); x.stroke(); } } }
    x.restore();
  }
  const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
}
export class Prints {
  constructor(scene, max = 260) {
    this.max = max; this.L = []; const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1).rotateX(-PI / 2)); this.a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b.setUsage(T.DynamicDrawUsage); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = 0;
    this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { t: { value: sheet() } },
      vertexShader: 'attribute vec4 a, b; varying vec2 u; varying vec2 k; varying float d; void main(){ u = vec2((clamp(b.w > 0. ? uv.x : 1. - uv.x, .01, .99) + b.x) / 3., uv.y); k = b.yz; float c = cos(a.z), s = sin(a.z); vec2 p = vec2(-position.x * .155, -position.z * .31) * a.w; vec4 v = viewMatrix * vec4(a.x + p.x * c + p.y * s, .003, a.y - p.x * s + p.y * c, 1.); d = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform sampler2D t; varying vec2 u, k; varying float d; void main(){ float m = smoothstep(.3, .6, texture2D(t, u).r), e = m - smoothstep(.3, .6, texture2D(t, u + vec2(.006, -.016)).r), f = smoothstep(17., 8., d); vec3 c = mix(vec3(.035, .05, .105), vec3(1.05, 1., .95), clamp(-e, 0., 1.)); c = mix(c, vec3(.30, 1.25, 1.6), k.y * .8); gl_FragColor = vec4(c, max(m * mix(.86, .95, k.y), clamp(-e, 0., 1.) * .5) * k.x * f); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 1; scene.add(this.m);
  }
  clear() { this.L.length = 0; this.m.geometry.instanceCount = 0; }
  // right: 오른발인가. on 보이는 정도, hi 센서가 짚은 빛
  add(x, z, yaw, right, kind = 0, on = 1, s = 1) { if (this.L.length >= this.max) return null; const i = this.L.length, p = { i, x, z, kind, on, to: on, hi: 0, right }; this.L.push(p); this.a.setXYZW(i, x, z, yaw, s); this.a.needsUpdate = true; this.put(p); this.m.geometry.instanceCount = i + 1; return p; }
  put(p) { this.b.setXYZW(p.i, p.kind === 1 && !p.right ? 0 : p.kind, p.on, p.hi, p.right ? 1 : -1); this.b.needsUpdate = true; }
  // 꺾은선을 따라 번갈아 딛는다
  walk(P, kind, on, step = .5) { const O = []; let r = step * .5, k = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[0] - a[0], b[1] - a[1]); for (; r < l; r += step) { const t = r / l, s = k++ % 2 ? -1 : 1, q = this.add(lerp(a[0], b[0], t) + Math.cos(h) * .085 * s, lerp(a[1], b[1], t) - Math.sin(h) * .085 * s, h + s * .09, s < 0, kind, on); q && O.push(q); } r -= l; } return O; }
  update(dt) { for (const p of this.L) { const o = p.on, h = p.hi; if (p.at && G.t > p.at) { p.at = 0; p.to = 1; p.hi = 1; } p.on += clamp(p.to - p.on, -dt * 2, dt * 3); p.hi = Math.max(p.keep || 0, p.hi - dt * .55); if (o !== p.on || h !== p.hi) this.put(p); } }
}

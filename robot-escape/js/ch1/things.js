// 삼키고 뱉는 것들과 먼지통 세 칸
import * as T from '../../vendor/lib.js';
import { G, $, clamp, tween, wrap } from '../core.js';
import * as AU from '../audio.js';
import { mat, mesh, tex, deer, machine } from './mats.js';

const PI = Math.PI, R = .176;
const merge = (n, f) => { const g = new T.Group(); for (let i = 0; i < n; i++) g.add(f(i)); return g; };
let sd = 3; const r1 = () => (sd = sd * 16807 % 2147483647) / 2147483647;
const M = {}, m = (k, f) => M[k] || (M[k] = f());
export const MAKE = {
  crumb: () => merge(13, i => {
    const a = r1() * 6.3, d = Math.sqrt(r1()) * .062, s = i < 3 ? .013 : .004 + r1() * .006, o = mesh(new T.DodecahedronGeometry(s, 0), m('cr' + i % 2, () => mat(i % 2 ? 0xe2a245 : 0xf2c46c, .9)), Math.cos(a) * d, s * .6, Math.sin(a) * d);
    o.scale.set(1, .6 + r1() * .4, 1.3); o.rotation.set(r1() * 3, r1() * 6, r1() * 3); o.castShadow = false; return o; }),
  lego: () => { const q = m('lego', () => mat(0xd8372c, .35)), g = new T.Group(); g.add(mesh(new T.BoxGeometry(.048, .02, .024), q, 0, .010, 0)); for (const x of [-18, -6, 6, 18]) for (const z of [-6, 6]) g.add(mesh(new T.CylinderGeometry(.0036, .0036, .004, 12), q, x / 1000, .022, z / 1000)); return g; },
  band: () => { const g = new T.Group(), a = mesh(new T.TorusGeometry(.026, .0062, 10, 32).rotateX(PI / 2), m('band', () => mat(0xd66b92, .9)), 0, .007, 0); a.scale.z = .8; g.add(a, mesh(new T.SphereGeometry(.011, 16, 12), m('bead', () => mat(0xf7d35c, .4)), .024, .011, .004)); return g; },
  rice: () => merge(5, i => { const o = mesh(new T.CapsuleGeometry(.0042, .008, 4, 8).rotateZ(PI / 2), m('rice', () => mat(0xfffaf0, .5)), (r1() - .5) * .05, .004, (r1() - .5) * .05); o.rotation.y = r1() * 3; return o; }),
  crayon: () => { const g = new T.Group(), q = m('crayon', () => mat(0x3f8fd0, .6)); g.add(mesh(new T.CylinderGeometry(.0072, .0072, .038, 12).rotateZ(PI / 2), q, 0, .0072, 0), mesh(new T.ConeGeometry(.0068, .014, 12).rotateZ(-PI / 2), q, .026, .0072, 0)); return g; },
  tape: () => { const g = new T.Group(); for (let i = 0; i < 3; i++) { const o = mesh(new T.CylinderGeometry(.018, .021, .02, 16, 1, true, i, 4.4), m('tape', () => mat(0xe6d49a, .35, { side: T.DoubleSide, transparent: true, opacity: .85 })), i * .012, .014, (i - 1) * .015); o.rotation.set(.4 * i, 0, 1.2 + i * .5); g.add(o); } return g; },
  deer: () => sheet(m('deer', () => mat(0xffffff, .7, { map: tex(256, 256, deer), side: T.DoubleSide })), .10, .08),
  wrap: () => sheet(m('wrap', () => mat(0xffffff, .6, { map: tex(512, 400, wrapArt), side: T.DoubleSide })), .15, .117),
};
export function wrapArt(x, w, h) { x.fillStyle = '#f6f3ec'; x.fillRect(0, 0, w, h); x.fillStyle = '#3f7f93'; x.fillRect(0, h * .87, w, h); machine(x, w / 2, h * .4, w / 300); }
function sheet(mt, w, h) {
  const g = new T.PlaneGeometry(w, h, 12, 9).rotateX(-PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) / w, Z = p.getZ(i) / h, e = Math.max(0, Math.abs(X) - .28, Math.abs(Z) - .3); p.setY(i, .004 + e * e * .28 + .002 * Math.sin(X * 11 + Z * 5));
    if (Math.abs(X) > .49 || Math.abs(Z) > .49) { p.setX(i, p.getX(i) - Math.sign(X) * r1() * .009); p.setZ(i, p.getZ(i) - Math.sign(Z) * r1() * .008); }
  }
  g.computeVertexNormals(); const o = new T.Group(); o.add(mesh(g, mt)); return o;
}
const RAD = { crumb: .05, lego: .024, sock: .055, band: .028, rice: .02, crayon: .026, mouse: .05, tape: .02, deer: .04, wrap: .055 };
export class Things {
  constructor(p) { this.p = p; this.S = p.house.scene; this.list = []; this.slot = [null, null, null]; this.btn = [...document.querySelectorAll('#bin button')]; }
  add(type, x, z, h = 0) {
    const src = type === 'sock' || type === 'mouse', o = src ? this.p.house.make(type) : MAKE[type]();
    if (type === 'sock') { o.traverse(q => { if (q.isMesh) { q.material = m('sock' + q.material.name, () => mat(/felt|white|cream/.test(q.material.name) ? 0x596273 : 0x3c4250, 1)); } }); o.scale.setScalar(1.25); }
    if (type === 'mouse') o.scale.setScalar(.62); const g = new T.Group(); g.add(o); if (src) o.position.y = .005;
    const i = { type, g, x, z, h, r: RAD[type], home: [x, z] }; g.position.set(x, this.y(x, z), z); g.rotation.y = h; this.S.add(g); this.list.push(i); return i;
  }
  y(x, z) { return this.p.house.floorY(x, z) + (z < -5 && x < 7 ? .004 : .001); }
  drop(i) { this.S.remove(i.g); this.list = this.list.filter(q => q !== i); }
  has(t) { return this.slot.some(q => q && q.type === t); }
  out(t) { return this.list.filter(i => i.type === t && !i.in); }
  move(i, x, z) { i.x = x; i.z = z; i.g.position.set(x, this.y(x, z), z); }
  // 지금 삼킬 수 있는 것 하나
  near() {
    const r = this.p.rob; let b = null, bd = 9; for (const i of this.list) {
      if (i.in || i.busy) continue; const dx = i.x - r.x, dz = i.z - r.z, d = Math.hypot(dx, dz); if (d > .40) continue;
      const a = Math.abs(wrap(Math.atan2(dx, dz) - r.h)); if (d > .21 && a > 1.45) continue; if (this.wall(r.x, r.z, i.x, i.z)) continue; const s = d + a * .08; if (s < bd) { bd = s; b = i; } }
    return b;
  }
  wall(ax, az, bx, bz) { for (let k = .2; k < 1; k += .2) if (this.solid(ax + (bx - ax) * k, az + (bz - az) * k, 0)) return true; return false; }
  solid(x, z, r) {
    const W = this.p.house; for (const s of W.solids) if (!s.off && s.y0 < .08 && s.y1 > .03 && x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) return true;
    for (const c of W.circles) if (!c.off && c.y0 < .08 && !c.a && Math.hypot(x - c.x, z - c.z) < c.r + r * .6) return true; return false;
  }
  gulp() {
    const i = this.near(); if (!i) { AU.sfx('suction', .5, 1.2); return null; } const k = this.slot.indexOf(null); if (k < 0) { this.shake(); return null; }
    this.slot[k] = i; i.in = true; const r = this.p.rob, x = i.x, z = i.z, y = i.g.position.y; AU.sfx('suction', .7, 1.3); AU.sfx('gulp', .55, 1.25, .1);
    tween(.2, q => { if (!i.in) return; i.g.position.set(x + (r.x + Math.sin(r.h) * .1 - x) * q, y + .02 * Math.sin(q * PI), z + (r.z + Math.cos(r.h) * .1 - z) * q); i.g.scale.setScalar(Math.max(.02, 1 - q)); }).then(() => { if (i.in) i.g.visible = false; });
    this.draw(); return i;
  }
  spit(n) {
    if (n === undefined) { n = 2; while (n >= 0 && !this.slot[n]) n--; } const i = this.slot[n]; if (n < 0 || !i) { AU.sfx('hiss', .25, 1.5); return null; }
    const r = this.p.rob; let P = null; for (const d of [.27, .23, .19, .12]) { for (const a of [0, .4, -.4, .8, -.8, 1.3, -1.3, 2, -2, PI]) { const x = r.x + Math.sin(r.h + a) * d, z = r.z + Math.cos(r.h + a) * d; if (!this.solid(x, z, Math.min(.03, i.r)) && !this.wall(r.x, r.z, x, z)) { P = [x, z]; break; } } if (P) break; }
    P = P || [r.x, r.z]; this.slot[n] = null; i.in = false; i.x = P[0]; i.z = P[1]; i.h = r.h + (i.type === 'wrap' ? PI : 0); i.g.visible = true; i.g.rotation.y = i.h; AU.sfx('plop', .8); AU.sfx('hiss', .2, 1.6);
    const y = this.y(...P), x0 = r.x + Math.sin(r.h) * .12, z0 = r.z + Math.cos(r.h) * .12; i.busy = true;
    tween(.24, q => { if (i.in) return; i.g.scale.setScalar(.2 + .8 * q); i.g.position.set(x0 + (P[0] - x0) * q, y + .05 * Math.sin(q * PI), z0 + (P[1] - z0) * q); }).then(() => { i.busy = false; }); this.draw(); return i;
  }
  shake() { const b = $('#bin'); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); AU.sfx('bump_soft', .6, 1.3); }
  // 레고, 방울 쥐, 양말은 밀린다. 벽에 막히면 그대로 있다
  update() {
    const r = this.p.rob; for (const i of this.list) {
      if (i.in || i.busy || !/mouse|lego|sock/.test(i.type)) continue; const dx = i.x - r.x, dz = i.z - r.z, d = Math.hypot(dx, dz) || 1e-4, q = R + i.r * .7; if (d >= q) continue;
      const x = r.x + dx / d * q, z = r.z + dz / d * q; if (this.solid(x, z, i.r * .8)) continue; const s = Math.hypot(x - i.x, z - i.z); this.move(i, x, z); i.h += s * 6; i.g.rotation.y = i.h; i.mv = G.t; this.onPush && s > .001 && this.onPush(i, s);
    }
    const n = this.near(); $('#bEat').classList.toggle('can', !!n);
  }
  draw() { this.btn.forEach((b, k) => { b.textContent = ''; const i = this.slot[k]; if (i) b.append(icon(i.type)); }); }
  stick() { const s = $('#stuck'); s.textContent = ''; s.append(icon('ball')); s.classList.add('on'); }
}
// 먼지통 칸에 그리는 작은 그림
export function icon(t) {
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.translate(48, 48); x.lineCap = x.lineJoin = 'round'; const E = (X, Y, a, b, f, r = 0) => { x.fillStyle = f; x.beginPath(); x.ellipse(X, Y, a, b, r, 0, 7); x.fill(); };
  if (t === 'crumb') for (const [a, b, s] of [[-16, 10, 13], [13, 14, 10], [2, -10, 11], [-20, -14, 5], [22, -8, 6], [-2, 26, 5]]) { x.fillStyle = '#eeb252'; x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(a + Math.cos(k + a) * s * (k % 2 ? 1 : .8), b + Math.sin(k + a) * s); x.fill(); }
  if (t === 'lego') { x.fillStyle = '#d8372c'; x.fillRect(-30, -8, 60, 28); for (const k of [-22, -6, 10]) x.fillRect(k, -18, 12, 12); }
  if (t === 'sock') { x.fillStyle = '#7a86a0'; x.beginPath(); x.moveTo(-14, -32); x.lineTo(10, -32); x.lineTo(10, 4); x.quadraticCurveTo(34, 10, 30, 26); x.lineTo(-6, 28); x.quadraticCurveTo(-16, 24, -14, 4); x.fill(); x.fillStyle = '#c9d2e2'; x.fillRect(-15, -34, 26, 9); }
  if (t === 'band') { x.strokeStyle = '#e07fa3'; x.lineWidth = 9; x.beginPath(); x.ellipse(-2, 0, 24, 19, 0, 0, 7); x.stroke(); E(24, 2, 10, 10, '#f7d35c'); }
  if (t === 'rice') for (const [a, b, r] of [[-14, -8, .5], [10, -14, -.6], [2, 8, .2], [-16, 18, -.4], [22, 14, .9]]) E(a, b, 11, 5.5, '#fffaf0', r);
  if (t === 'crayon') { x.rotate(-.6); x.fillStyle = '#4b9ade'; x.fillRect(-28, -8, 42, 16); x.beginPath(); x.moveTo(14, -8); x.lineTo(32, 0); x.lineTo(14, 8); x.fill(); }
  if (t === 'mouse') { E(4, 6, 26, 17, '#9aa3b5'); E(-16, -8, 10, 10, '#e6a6ae'); x.strokeStyle = '#e6a6ae'; x.lineWidth = 4; x.beginPath(); x.moveTo(28, 8); x.quadraticCurveTo(42, 0, 36, -16); x.stroke(); E(-15, 6, 3, 3, '#222'); E(-26, 22, 7, 7, '#f2c14e'); }
  if (t === 'tape') { x.strokeStyle = '#ead9a2'; x.lineWidth = 10; x.beginPath(); x.arc(0, 0, 19, .4, 5.4); x.stroke(); }
  if (t === 'deer') { x.save(); x.beginPath(); x.moveTo(-30, -24); x.lineTo(26, -28); x.lineTo(32, 22); x.lineTo(4, 28); x.lineTo(-28, 20); x.clip(); x.translate(-48, -48); x.scale(.375, .375); deer(x, 256, 256); x.restore(); }
  if (t === 'wrap') { x.save(); x.rotate(-.1); x.translate(-40, -31); x.scale(80 / 512, 62 / 400); wrapArt(x, 512, 400); x.restore(); }
  if (t === 'ball') { x.fillStyle = '#e9e5da'; x.beginPath(); for (let k = 0; k < 11; k++) x.lineTo(Math.cos(k * .571) * (k % 2 ? 34 : 27), Math.sin(k * .571) * (k % 2 ? 34 : 27)); x.fill(); x.strokeStyle = '#8b98a5'; x.lineWidth = 4; x.beginPath(); x.moveTo(-20, -8); x.lineTo(2, 4); x.lineTo(-6, 20); x.moveTo(2, 4); x.lineTo(20, -10); x.stroke(); E(10, 14, 10, 4, '#59626f', -.4); }
  return c;
}

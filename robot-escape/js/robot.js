// 먼지: 모델, 눈, 전조등, 주행, 카메라
import * as T from '../vendor/lib.js';
import { G, clamp, lerp, damp, wrap, smooth, rnd } from './core.js';
import { U, patchDyn, blob } from './shade.js';
import { glb, url } from './house.js';
const PI = Math.PI, R = .176;

export class Robot {
  async load() {
    const g = await glb('robot'); this.root = new T.Group(); this.body = g.scene; this.root.add(g.scene); this.n = {};
    g.scene.traverse(o => { this.n[o.name] = o; if (o.isMesh) { const m = o.material; if (m.name === 'screen') { this.eyeInit(o); } else if (m.name === 'led') { this.led = m; m.emissive = new T.Color(.25, .9, 1); m.emissiveIntensity = 2; patchDyn(m, { hero: 1 }); } else { if (m.name === 'crayon') { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; } if (!m.userData.p) { m.userData.p = 1; patchDyn(m, { hero: 1 }); } } o.castShadow = false; } });
    this.shadow = blob(.47, .47, .85); this.root.add(this.shadow); this.shadow.position.y = .0025;
    const sp = this.lamp = new T.SpotLight(0xcfe8ff, 3.4, 5.5, .66, 1, 1.5); sp.position.set(0, .066, .17); sp.target.position.set(0, .02, 1.6); this.root.add(sp, sp.target); sp.shadow.bias = -.002; sp.shadow.normalBias = .004; sp.shadow.radius = 3; sp.shadow.camera.near = .03; this.lampK = 1;
    this.x = .34; this.z = -1.75; this.y = 0; this.h = PI / 2; this.sp = 0; this.vy = 0; this.tilt = 0; this.roll = 0; this.boostT = 0; this.cool = 0; this.look = { x: 0, y: 0 }; this.mood = 'sleep'; this.blinkAt = 2; this.wob = 0; this.kx = 0; this.kz = 0; this.fall = false; this.last = { x: this.x, z: this.z }; this.spin = 0; this.carry = 0; this.poop = 0; this.act = 0;
  }
  setTier(t) { this.lamp.castShadow = !!t.shadow; if (t.shadow) { this.lamp.shadow.mapSize.set(t.shadow, t.shadow); this.lamp.shadow.map && (this.lamp.shadow.map.dispose(), this.lamp.shadow.map = null); } }
  eyeInit(o) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 104; this.ex = c.getContext('2d'); this.et = new T.CanvasTexture(c); this.et.flipY = false; this.et.colorSpace = T.SRGBColorSpace; this.et.anisotropy = 4;
    o.material = new T.MeshStandardMaterial({ color: 0x050608, roughness: .16, emissive: 0xffffff, emissiveMap: this.et, emissiveIntensity: 2.1 }); patchDyn(o.material, { hero: 1 }); this.eyeKey = '';
  }
  // 표정: 픽셀 눈
  eyes() {
    const t = G.t; let bl = 1; if (t > this.blinkAt) { const k = (t - this.blinkAt) / .16; bl = Math.abs(k * 2 - 1); if (k > 1) { this.blinkAt = t + rnd(1.6, 5); bl = 1; } }
    const m = this.mood, lx = Math.round(clamp(this.look.x, -1, 1) * 9) * 3, ly = Math.round(clamp(this.look.y, -1, 1) * 4) * 3, sh = m === 'scared' ? Math.round(Math.sin(t * 50) * 1.5) * 2 : 0, key = [m, lx, ly, sh, Math.round(bl * 6), m === 'warn' || m === 'dizzy' ? Math.floor(t * 6) : 0, this.txt || '', this.flip || 0].join(); if (key === this.eyeKey) return; this.eyeKey = key;
    const x = this.ex, W = 384, H = 104; x.fillStyle = '#04060a'; x.fillRect(0, 0, W, H); x.setTransform(1, 0, 0, 1, 0, 0); if (this.flip) x.setTransform(-1, 0, 0, -1, W, H); const col = { warn: '#ff5a3c', sad: '#6fb7ff', love: '#ffb36b', determined: '#ffc861' }[m] || '#8ff0ff'; x.fillStyle = x.strokeStyle = col; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 15;
    if (this.txt) { x.font = '62px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(this.txt, W / 2, H / 2 + 4); this.et.needsUpdate = true; return; }
    for (const s of [-1, 1]) {
      const cx = W / 2 + s * 78 + lx + sh, cy = H / 2 + ly; x.beginPath();
      if (m === 'sleep') { x.moveTo(cx - 26, cy + 6); x.quadraticCurveTo(cx, cy + 20, cx + 26, cy + 6); x.stroke(); }
      else if (m === 'happy' || m === 'love') { x.moveTo(cx - 25, cy + 14); x.quadraticCurveTo(cx, cy - 30, cx + 25, cy + 14); x.stroke(); }
      else if (m === 'dizzy') { x.moveTo(cx - 19, cy - 19); x.lineTo(cx + 19, cy + 19); x.moveTo(cx + 19, cy - 19); x.lineTo(cx - 19, cy + 19); x.stroke(); }
      else if (m === 'warn') { if (Math.floor(t * 6) % 2) { x.roundRect(cx - 8, cy - 34, 16, 42, 7); x.fill(); x.beginPath(); x.arc(cx, cy + 26, 9, 0, 7); x.fill(); } }
      else { const w = m === 'scared' ? 40 : 34, h = (m === 'scared' ? 66 : m === 'sad' ? 40 : 52) * Math.max(.1, bl); x.roundRect(cx - w / 2, cy - h / 2, w, h, Math.min(13, h / 2)); x.fill();
        if (m === 'determined' || m === 'sad') { x.fillStyle = '#04060a'; x.beginPath(); const q = m === 'sad' ? -s : s; x.moveTo(cx - 40, cy - 44); x.lineTo(cx + 40, cy - 44); x.lineTo(cx + 40, cy - 12 - q * 13); x.lineTo(cx - 40, cy - 12 + q * 13); x.fill(); x.fillStyle = col; } else { x.fillStyle = 'rgba(255,255,255,.9)'; if (h > 20) { x.beginPath(); x.arc(cx + 7, cy - h * .22, 5.5, 0, 7); x.fill(); } x.fillStyle = col; } }
    }
    this.et.needsUpdate = true;
  }
  place(x, z, h, y = 0) { this.x = x; this.z = z; if (h !== undefined) this.h = h; this.y = y; this.vy = 0; this.sp = 0; this.kx = this.kz = 0; this.last.x = x; this.last.z = z; }
  // 떠 있을 때 그림자는 바닥에 남는다
  lift(y, f = 0) { this.shadow.position.y = .0025 - (y - f); this.shadow.material.opacity = .85 * (1 - clamp((y - f) / .2) * .55); this.shadow.scale.setScalar(1 + clamp((y - f) / .2) * .35); }
  kick(x, z) { this.kx += x; this.kz += z; }
  // 원 하나를 가구·벽·의자다리에서 밀어낸다. 가장 센 충돌을 돌려준다
  collide(W) {
    let hit = null; const top = this.y + .1, bot = this.y + .024;
    for (let it = 0; it < 3; it++) {
      for (const s of W.solids || []) { if (s.off || s.y0 > (s.tag === 'rack' && this.carry ? .5 : top) || s.y1 < bot) continue; const cx = clamp(this.x, s.x0, s.x1), cz = clamp(this.z, s.z0, s.z1); let dx = this.x - cx, dz = this.z - cz, d = Math.hypot(dx, dz); if (d >= R) continue;
        if (d < 1e-5) { const a = [this.x - s.x0, s.x1 - this.x, this.z - s.z0, s.z1 - this.z], i = a.indexOf(Math.min(...a)); dx = [-1, 1, 0, 0][i]; dz = [0, 0, -1, 1][i]; this.x += dx * (a[i] + R); this.z += dz * (a[i] + R); d = 1; } else { dx /= d; dz /= d; this.x += dx * (R - d); this.z += dz * (R - d); }
        hit = { nx: dx, nz: dz, tag: s.tag, s }; }
      if (this.carry) for (const s of W.low || []) { const cx = clamp(this.x, s.x0, s.x1), cz = clamp(this.z, s.z0, s.z1); let dx = this.x - cx, dz = this.z - cz, d = Math.hypot(dx, dz); if (d >= R - .02) continue; if (d < 1e-5) { const a = [this.x - s.x0, s.x1 - this.x, this.z - s.z0, s.z1 - this.z], i = a.indexOf(Math.min(...a)); dx = [-1, 1, 0, 0][i]; dz = [0, 0, -1, 1][i]; d = -a[i]; } else { dx /= d; dz /= d; } this.x += dx * Math.min(.05, R - .02 - d); this.z += dz * Math.min(.05, R - .02 - d); hit = { nx: dx, nz: dz, tag: 'low', s }; }   // 고양이를 태우면 의자나 소파 밑으로 들어가지 못한다
      for (const c of W.circles || []) { if (c.off || c.y0 > top || c.y1 < bot) continue; let dx = this.x - c.x, dz = this.z - c.z; const d = Math.hypot(dx, dz) || 1e-5, q = R + c.r + (this.carry && c.y1 > .4 && c.r > .09 && c.tag !== 'mom' ? .07 : 0); if (d >= q) continue; dx /= d; dz /= d; this.x += dx * (q - d); this.z += dz * (q - d); hit = { nx: dx, nz: dz, tag: c.tag, c }; }
      if (W.kd) { const k = W.kd, a = k.a, hx = 3.84, hz = -3.24, ex = Math.sin(a), ez = Math.cos(a), L = .79; const px = this.x - hx, pz = this.z - hz, t = clamp(px * ex + pz * ez, 0, L); let dx = px - ex * t, dz = pz - ez * t; const d = Math.hypot(dx, dz), q = R + .02; if (d < q && d > 1e-5) { dx /= d; dz /= d; const side = dx * ez - dz * ex; this.x += dx * (q - d); this.z += dz * (q - d); hit = { nx: dx, nz: dz, tag: 'kidDoor', side, t }; } }
    }
    return hit;
  }
  update(dt, W, cam) {
    const I = G.input; let mag = 0, want = this.h; this.cool -= dt; const riding = this.carry; const boosted = this.boostT > 0;
    if (this.auto) { const dx = this.auto.x - this.x, dz = this.auto.z - this.z, d = Math.hypot(dx, dz); if (d > .03) { want = Math.atan2(dx, dz); mag = Math.min(this.auto.v || .5, d * 3 + .12) / .82; } else { const r = this.auto.r; this.auto = null; r && r(); } }
    else if (G.control && this.act <= 0) { mag = Math.min(1, Math.hypot(I.x, I.y)); if (mag > .08) { const a = cam.yaw; want = Math.atan2(Math.sin(a) * I.y - Math.cos(a) * I.x, Math.cos(a) * I.y + Math.sin(a) * I.x); } else mag = 0; }
    if (I.boost && this.cool <= 0 && G.control && this.act <= 0) { this.boostT = .42; this.cool = .95; I.boost = false; if (mag > .08) this.h = this.h + wrap(want - this.h) * .5; this.onBoost && this.onBoost(); } I.boost = false;
    const lu = this.lure; if (lu && G.control && this.act <= 0 && !this.auto) { lu.hold = Math.abs(I.y) < .35 ? 0 : Math.max(0, lu.hold - dt); if (lu.hold || Math.abs(I.y) < .6 || Math.abs(I.y) < Math.abs(I.x)) { mag = 0; want = lu.h - clamp(I.x * 1.3, -1, 1) * .85; this.h += clamp(wrap(want - this.h), -dt * 7.5, dt * 7.5); } }
    const da = wrap(want - this.h); if (mag > 0) this.h += clamp(da, -dt * (boosted ? 2.6 : 6.2), dt * (boosted ? 2.6 : 6.2));
    const slow = this.slow || 1, max = (riding ? .74 : .84) * slow; let tgt = mag * max * clamp(Math.cos(da) * 1.25, 0, 1); if (this.boostT > 0) { this.boostT -= dt; tgt = Math.max(tgt, (riding ? 1.85 : 2.05) * slow); }
    this.sp = damp(this.sp, tgt, this.boostT > 0 ? 16 : tgt > this.sp ? 6 : 8, dt); if (this.act > 0) { this.act -= dt; if (this.zig != null) { this.h = this.zig + Math.sin(this.act * 7.4) * 1.05; this.sp = damp(this.sp, .5, 8, dt); if (this.act <= 0) { this.h = this.zig; this.zig = null; } } else { this.h += dt * 5.6; this.sp = damp(this.sp, 0, 8, dt); } }
    const ox = this.x, oz = this.z; this.kx *= Math.exp(-5 * dt); this.kz *= Math.exp(-5 * dt); let vx = Math.sin(this.h) * this.sp + this.kx, vz = Math.cos(this.h) * this.sp + this.kz;
    const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .06)); let hit = null; for (let i = 0; i < n; i++) { this.x += vx * dt / n; this.z += vz * dt / n; const k = this.collide(W); if (k) hit = k; if (W.limit) { const e = W.limit(this); if (e) hit = e; } }
    if (hit) { const into = -(vx * hit.nx + vz * hit.nz); if (into > .25) { hit.v = into; if (hit.tag !== this.lastTag || G.t - (this.hitAt || 0) > .35) { this.hitAt = G.t; this.lastTag = hit.tag; this.onHit && this.onHit(hit, this.boostT > 0); } if (this.boostT > 0 && into > 1 && !hit.soft) { this.kx += hit.nx * .75; this.kz += hit.nz * .75; this.boostT = 0; this.sp *= .2; this.tilt = -.12; } } }
    // 높이
    const fy = W.floorY(this.x, this.z); if (this.y > fy + .025 || this.vy > 0) { this.vy -= 5.5 * dt; this.y += this.vy * dt; if (this.y <= fy) { this.y = fy; const v = -this.vy; this.vy = 0; if (v > .3) { this.tilt = .16; this.onLand && this.onLand(v); } } } else { this.y = damp(this.y, fy, 26, dt); this.vy = 0; }
    const real = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 1e-4); this.real = real; G.stats.dist += real * dt;
    this.tilt = damp(this.tilt, clamp((tgt - this.sp) * -.05, -.05, .05), 7, dt); this.roll = damp(this.roll, mag > 0 ? clamp(-da * .05, -.06, .06) : 0, 6, dt);
    const o = this.root, wb = riding ? Math.sin(G.t * 7) * .012 * clamp(real, 0, 1) : 0; o.position.set(this.x, this.y + (real > .05 ? Math.sin(G.t * 60) * .0006 : 0), this.z); o.rotation.set(0, this.h, 0); this.body.rotation.set(this.tilt, 0, this.roll + wb); this.shadow.visible = this.vy === 0;
    const N = this.n; N.turret && (N.turret.rotation.y += dt * (G.battery > 0 && this.mood !== 'sleep' ? 9 : 0)); N.brush_side && (N.brush_side.rotation.y -= dt * (2 + this.sp * 16) * (this.mood === 'sleep' ? 0 : 1)); ['wheel_L', 'wheel_R'].forEach(w => N[w] && (N[w].rotation.x += this.sp * dt / .034));
    if (mag > 0 && !this.lookLock) { this.look.x = damp(this.look.x, clamp(da * 1.2, -1, 1), 8, dt); this.look.y = damp(this.look.y, -.15, 5, dt); } else if (!this.lookLock) { this.look.x = damp(this.look.x, Math.sin(G.t * .7) * .5, 2, dt); this.look.y = damp(this.look.y, 0, 3, dt); } this.eyes();
    let wl = 9; for (const s of W.solids || []) { if (s.off || s.y1 < .14 || s.y0 > .3) continue; wl = Math.min(wl, ray(this.x, this.z, Math.sin(this.h), Math.cos(this.h), s, 0)); } this.lamp.intensity = damp(this.lamp.intensity, 3.4 * lerp(.10, 1, smooth(.22, 1.15, wl)) * this.lampK * (G.battery < 20 && G.running ? .5 + .5 * Math.sin(G.t * 9) : 1), 6, dt); if (this.led) { const b = clamp(G.battery / 300); this.led.emissive.setRGB(lerp(1, .25, smooth(.15, .4, b)), lerp(.2, .9, smooth(.15, .4, b)), lerp(.1, 1, smooth(.15, .4, b))); this.led.emissiveIntensity = (this.mood === 'sleep' ? .7 + .6 * Math.sin(G.t * 2) : 1.9); }
    // 자국
    const L = this.last, d = Math.hypot(this.x - L.x, this.z - L.z); if (W.trail && this.y <= fy + .03 && d > .02 && this.mood !== 'sleep') { if (d < 1) { if (this.up) { const a = this.h, c = Math.cos(a) * .115, s = Math.sin(a) * .115; for (const e of [-1, 1]) W.trail.stamp(L.x + c * e, L.z - s * e, this.x + c * e, this.z - s * e, 0, .42, .022); } else W.trail.stamp(L.x, L.z, this.x, this.z, this.poop); } const P = G.path, q = P[P.length - 1]; if (!q || Math.hypot(this.x - q[0], this.z - q[1]) > .07) { P.push([+this.x.toFixed(3), +this.z.toFixed(3), G.scene === 'yard' ? this.up ? 2 : 1 : 0, this.poop ? 1 : 0]); G.stats.cleaned += .07; } L.x = this.x; L.z = this.z; }
  }
}

export class Cam {
  constructor() { this.c = new T.PerspectiveCamera(56, 1, .025, 90); this.yaw = PI / 2; this.off = 0; this.pit = 0; this.d = .95; this.hh = .42; this.p = new T.Vector3(1, .5, -1); this.l = new T.Vector3(); this.shake = 0; this.mode = 'follow'; this.fov = 56; this.zoom = 1; }
  size(a) { this.c.aspect = a; this.port = a < .8; this.c.updateProjectionMatrix(); }
  // 연출 숏: from→to를 d초에 걸쳐
  shot(o) { this.mode = 'shot'; this.s = { t: 0, d: o.d || 1, p0: new T.Vector3(...o.p0), p1: new T.Vector3(...(o.p1 || o.p0)), l0: new T.Vector3(...o.l0), l1: new T.Vector3(...(o.l1 || o.l0)), f0: o.f0 || 50, f1: o.f1 || o.f0 || 50, e: o.e, hand: o.hand ?? .004, look: o.look, open: o.open }; this.gcut = true; this.apply(0); this.guard(0); }
  follow(cut) { this.mode = 'follow'; this.cut = cut; this.lure = null; }
  // 사람 얼굴은 화면에 들이지 않는다. 먼지의 키에서는 턱 아래까지만 보인다. 얼굴이 들어올 만큼 카메라가 고개를 숙인다
  guard(dt) {
    const c = this.c, cut = dt === 0 || this.gcut; this.gcut = false; let need = 0, now = 0; c.updateMatrixWorld(); if (!(this.s && this.mode === 'shot' && this.s.open)) for (const a of this.folk ? this.folk() : []) {
      if (!a || !a.root.visible || !a.root.parent || a.root.parent !== this.scene()) continue; const h = a.face(this.gv = this.gv || new T.Vector3()); if (!h) continue; h.applyMatrix4(c.matrixWorldInverse); const z = -h.z, r = .165, d = h.length(); if (z < .05 || d > 11) continue;
      const hy = c.fov * PI / 360, tx = Math.tan(hy) * c.aspect, x = (Math.abs(h.x) - r) / z, bar = this.bars ? this.bars() : 0, top = Math.atan(Math.tan(hy) * (1 - bar)), lo = Math.atan2(h.y, z) - Math.asin(Math.min(1, r / d)); if (lo < -hy - .25) continue; const q = top - lo + .012; if (q <= 0) continue; if (x < tx) now = Math.max(now, q); need = Math.max(need, q * smooth(tx * 1.5 + .12, tx, x)); }
    this.gd = cut ? now : Math.max(now, damp(this.gd || 0, need, need > (this.gd || 0) ? 7 : 2.2, dt)); if (this.gd > 1e-4) c.rotateX(-this.gd);
  }
  apply(dt) {
    const s = this.s; s.t += dt; let k = clamp(s.t / s.d); k = s.e === 'lin' ? k : s.e === 'out' ? 1 - (1 - k) ** 3 : k * k * (3 - 2 * k); this.p.lerpVectors(s.p0, s.p1, k); this.l.lerpVectors(s.l0, s.l1, k); if (s.look) this.l.copy(s.look()); if (s.fn) s.fn(this.p, this.l, k, dt); this.fovT = lerp(s.f0, s.f1, k); if (this.port) this.fovT = Math.min(86, this.fovT * 1.32); const h = s.hand; this.c.position.set(this.p.x + Math.sin(G.t * 1.1) * h, this.p.y + Math.sin(G.t * 1.7) * h * .7, this.p.z + Math.cos(G.t * .9) * h); this.c.fov = this.fovT; this.c.updateProjectionMatrix(); if (s.up) this.c.up.copy(s.up); this.c.lookAt(this.l); this.c.up.set(0, 1, 0); this.fdist = this.c.position.distanceTo(s.focus || this.l);
  }
  update(dt, r, W) {
    if (this.mode === 'shot') { this.apply(dt); this.guard(dt); this.jolt(dt); return; }
    if (this.top) {   // 눈밭을 위에서 본다. 위로 밀면 사진의 위쪽으로 간다
      const b = this.top, h = Math.max(b.w / Math.max(.3, this.c.aspect * (this.port ? 1 : .74)), b.d * (this.port ? 1.3 : 1.12), 6) / 2 / Math.tan(.384), P = this.tp = (this.tp || new T.Vector3()).set(b.cx, h, b.cz + h * .16), L = this.tl = (this.tl || new T.Vector3()).set(b.cx, 0, b.cz), k = 1 - Math.exp(-dt * 4.5); this.yaw = PI; this.off = 0; this.p.lerp(P, k); this.l.lerp(L, k); this.fov = damp(this.fov, 44, 5, dt); this.c.fov = this.fov; this.c.updateProjectionMatrix(); this.c.position.copy(this.p); this.c.lookAt(this.l); this.fdist = this.p.distanceTo(this.l); return;
    }
    if (this.lure) {   // 쥐를 흔들 때는 옆에서 먼지와 쥐와 고양이를 한 화면에 담는다
      const q = this.lure, dx = Math.sin(q.h), dz = Math.cos(q.h), sx = dz * q.sd, sz = -dx * q.sd, a = this.port ? [-.62, .24, .80, .44, .06] : [-.42, .66, .38, .50, .14], P = this.tp = (this.tp || new T.Vector3()).set(r.x + dx * a[0] + sx * a[1], a[2], r.z + dz * a[0] + sz * a[1]), L = this.tl = (this.tl || new T.Vector3()).set(r.x + dx * a[3], a[4], r.z + dz * a[3]), k = 1 - Math.exp(-dt * 3.6); this.p.lerp(P, k); this.l.lerp(L, k); this.yaw += wrap(Math.atan2(L.x - P.x, L.z - P.z) - this.yaw) * k; this.off = 0; this.fov = damp(this.fov, this.port ? 64 : 47, 4, dt); this.c.fov = this.fov; this.c.updateProjectionMatrix(); this.c.position.copy(this.p); this.c.lookAt(this.l); this.fdist = damp(this.fdist || 1, this.p.distanceTo(this.l), 5, dt); this.guard(dt); this.jolt(dt); return;
    }
    const mv = r.real || 0; if (mv > .12 && !this.drag) { this.yaw += clamp(wrap(r.h - this.yaw) * (1 - Math.exp(-dt * (1.5 * clamp(mv / .7, 0, 1.3)))), -1.7 * dt, 1.7 * dt) * smooth(2.9, 1.9, Math.abs(wrap(r.h - this.yaw)));   /* 옆 키를 누르고 있어도 화면이 팽이처럼 돌지 않게 */ this.off = damp(this.off, 0, 1.1, dt); }
    { let q = 0; if (this.peek) { const df = wrap(Math.atan2(this.peek.x - r.x, this.peek.z - r.z) - this.yaw - this.off), a = Math.abs(df) - (this.port ? .20 : .34); if (a > 0) { q = Math.sign(df) * Math.min(a, .85); const reach = y => { let t = 9; const u = -Math.sin(y), v = -Math.cos(y); for (const s of W.solids || []) if (!s.off && s.tag !== 'rack' && s.y1 > .3 && s.y0 < .6) t = Math.min(t, ray(r.x, r.z, u, v, s, .05)); for (const c of W.camCircles || []) if (Math.hypot(r.x - c.x, r.z - c.z) > c.r + .07) t = Math.min(t, rayC(r.x, r.z, u, v, c)); return t; }; for (const k of [1, .7, .4, .15, 0]) if (reach(this.yaw + this.off + q * k) > .8 || !k) { q *= k; break; } } } this.po = this.cut ? q : damp(this.po || 0, q, 3.4, dt); }   // 엄마가 돌아보면 몸 뒤로 돌아가 슬리퍼를 화면에 넣는다. 조작 방향은 그대로다
    const yaw = this.yaw + this.off + this.po;
    const roof = W.roof ? W.roof(r.x, r.z) : 9, low = roof < .3; let D = (low ? this.port ? .66 : .5 : roof < .9 ? .72 : W.camD || .98) * this.zoom * (this.port ? 1.16 : 1), H = low ? Math.min(.075, roof - .045) : Math.min(roof - .06, (W.camH || .42) + this.pit + (r.y < -.06 ? .24 : 0));   // 현관 바닥은 한 단 낮아서 턱에 가리지 않게 올려 본다
     const sx = -Math.sin(yaw), sz = -Math.cos(yaw);
    // 벽과 큰 가구에 막히면 당긴다
    let t = D + .1; if (W.solids) for (const s of W.solids) { if (s.off || s.tag === 'rack' || s.y1 < Math.min(H, r.carry ? .55 : .3) || s.y0 > H + r.y + .05) continue; const h = ray(r.x, r.z, sx, sz, s, .05); if (h < t) t = h; } for (const c of W.camCircles || []) { if (Math.hypot(r.x - c.x, r.z - c.z) < c.r + .07) continue; const h = rayC(r.x, r.z, sx, sz, c); if (h < t) t = h; } t = Math.max(.22, t - .06); const Dc = Math.min(D, t); if (Dc < D) H = lerp(H, Math.min(roof - .06, r.carry ? 1.05 : .5), clamp((1 - Dc / D) * (r.carry ? 1.5 : 1)) * (low ? 0 : .8)); const nr = damp(this.nr || 0, clamp(1.15 - Dc / D) * (low ? .3 : 1), 6, dt); this.nr = nr; const ah = lerp(.42, this.port ? .3 : 1.25, nr);
    this.d = Dc < this.d ? damp(this.d, Dc, 16, dt) : damp(this.d, Dc, 3.2, dt); let px = r.x + sx * this.d, pz = r.z + sz * this.d; { let bad = 0; if (W.solids && !low) for (const s of W.solids) if (!s.off && s.tag !== 'rack' && s.y1 > .6 && s.y0 < .5 && px > s.x0 - .04 && px < s.x1 + .04 && pz > s.z0 - .04 && pz < s.z1 + .04) { bad = 1; break; } const j = this.jam = damp(this.jam || 0, bad, bad ? 14 : 3, dt); if (j > .01) { px = lerp(px, r.x + sx * .05, j); pz = lerp(pz, r.z + sz * .05, j); H = lerp(H, Math.min(roof - .06, .78), j); } } if (W.roof) { const q = W.roof(px, pz); if (r.carry && q < .5) H = Math.max(H, .92); else if (q < 1.2 && q > .16) H = Math.min(H, q - .05); else if (q <= .16) H = Math.min(H, .08); } this.hh = damp(this.hh, H, low ? 9 : 4.5, dt); const y = damp(this.ry ?? r.y, r.y, 7, dt); this.ry = y;
    if (this.cut) { this.d = Dc; this.hh = H; this.ry = r.y; } const T0 = new T.Vector3(px, y + this.hh, pz), LK = new T.Vector3(r.x + Math.sin(yaw) * ah, y + (low ? .06 : .11 + this.pit * -.2 + (this.port ? 0 : nr * .09)), r.z + Math.cos(yaw) * ah); if (this.port) LK.y -= .02;
    { const pu = this.up || 0; if (this.peek && pu < .08) { const s = W.screen, vis = k => { const cx = px - Math.cos(yaw) * k, cz = pz + Math.sin(yaw) * k; for (let t = .1; t < 1; t += .04) { const x = lerp(cx, this.peek.x, t), z = lerp(cz, this.peek.z, t); if (s && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return 0; } return 1; }; this.ps = vis(.3) ? 1 : vis(-.3) ? -1 : 1; }   /* 빨래에 가리지 않는 쪽으로 비켜선다 */ const sg = pu > .02 && this.ps ? this.ps : 1; let w = (W.side || 0) * (this.port ? .3 : 1); w = lerp(w, this.port ? .13 : .30, pu); let q = w; if (w > .01 && W.solids) for (const s of W.solids) { if (s.off || s.tag === 'rack' || s.y1 < .3) continue; for (const k of [0, .5, 1]) q = Math.min(q, Math.max(0, ray(lerp(r.x, px, k), lerp(r.z, pz, k), -Math.cos(yaw) * sg, Math.sin(yaw) * sg, s, .06) - .16)); } q *= sg; this.sw = this.cut ? q : damp(this.sw || 0, q, 2.5, dt); const ox = -Math.cos(yaw) * this.sw, oz = Math.sin(yaw) * this.sw; T0.x += ox; T0.z += oz; LK.x += ox; LK.z += oz; } { const u = this.up = damp(this.up || 0, this.peek ? 1 : 0, 4, dt); if (this.peek) this.pk = (this.pk || new T.Vector3()).copy(this.peek); if (u > .01 && this.pk) { T0.y = lerp(T0.y, Math.min(Math.max(T0.y, r.carry ? 1.06 : .62), W.roof ? W.roof(px, pz) - .06 : 9), u); LK.lerp(this.pk, (this.peekK || .42) * u); { const a = Math.atan2(LK.x - T0.x, LK.z - T0.z), b = Math.atan2(r.x - T0.x, r.z - T0.z), m = this.port ? .21 : .46, df = wrap(a - b); if (Math.abs(df) > m) { const L = Math.hypot(LK.x - T0.x, LK.z - T0.z), q = lerp(a, b + Math.sign(df) * m + wrap(a - b - df), u); LK.x = T0.x + Math.sin(q) * L; LK.z = T0.z + Math.cos(q) * L; } }   /* 내가 화면 밖으로 밀려나지 않게 */ } }
    if (this.cut) { this.p.copy(T0); this.l.copy(LK); this.cut = false; this.gcut = true; } else { this.p.lerp(T0, 1 - Math.exp(-dt * 13)); this.l.lerp(LK, 1 - Math.exp(-dt * 11)); }
    for (const c of W.camCircles || []) { if (Math.hypot(r.x - c.x, r.z - c.z) < c.r + .07) continue; const dx = this.p.x - c.x, dz = this.p.z - c.z, d = Math.hypot(dx, dz); if (d < c.r && d > 1e-3) { this.p.x = c.x + dx / d * c.r; this.p.z = c.z + dz / d * c.r; } }
    this.lowk = damp(this.lowk || 0, low && this.port ? 1 : 0, 7, dt); const f = (this.port ? 68 - 15 * this.lowk + 12 * (this.up || 0) : 56) + clamp(r.sp - .9, 0, 1.2) * 8; this.fov = damp(this.fov, f, 6, dt); this.c.fov = this.fov; this.c.updateProjectionMatrix(); this.c.position.copy(this.p);
    {   // 벽에 몰려 카메라가 바싹 붙어도 먼지는 늘 화면 안에 있다
      const p = this.p, l = this.la = (this.la || new T.Vector3()).copy(this.l), fx = Math.sin(yaw), fz = Math.cos(yaw), q = Math.max(.02, (r.x - p.x) * fx + (r.z - p.z) * fz), m = Math.max(.05, Math.hypot(l.x - p.x, l.z - p.z)), pr = Math.atan2(p.y - r.y - .04, q), pl = Math.atan2(p.y - l.y, m), lim = f * PI / 360 * (this.port ? .5 : .62); if (pr - pl > lim) l.y = p.y - Math.tan(Math.min(1.45, pr - lim)) * m; this.c.lookAt(l);
    } this.fdist = damp(this.fdist || 1, Math.hypot(this.p.x - r.x, this.p.z - r.z, this.p.y), 5, dt); this.guard(dt); this.jolt(dt);
  }
  jolt(dt) { this.shake = damp(this.shake, 0, 5.5, dt); if (this.shake > .0005) { this.c.position.x += rnd(-1, 1) * this.shake; this.c.position.y += rnd(-1, 1) * this.shake; this.c.rotation.z += rnd(-1, 1) * this.shake * .6; } this.c.updateMatrixWorld(); }
}
function ray(ox, oz, dx, dz, s, pad) { let a = 0, b = 9; for (const [o, d, lo, hi] of [[ox, dx, s.x0 - pad, s.x1 + pad], [oz, dz, s.z0 - pad, s.z1 + pad]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return 9; continue; } let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); } return a <= b && a > 0.001 ? a : 9; }
function rayC(ox, oz, dx, dz, c) { const px = c.x - ox, pz = c.z - oz, t = px * dx + pz * dz; if (t < 0) return 9; const q = px * px + pz * pz - t * t, r = c.r + .06; return q > r * r ? 9 : Math.max(.1, t - Math.sqrt(r * r - q)); }

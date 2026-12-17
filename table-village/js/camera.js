/* 탁자위의 마을 3D — 3D 카메라 · 화면↔월드 좌표 · 지형 높이 */
'use strict';

/* ───────── 카메라 (3D) ───────── */
const BOARD_T = 14, HOLD_H = 34, SPR_SCALE = 1.35, WATER_Y = -1.3;
const C3 = { tx: 0, ty: 0, dist: 900, pitch: .98, yaw: 0, fitD: 900, ready: false };
let renderer, scene, camera, sun, hemi, campLight, fireLight, fxLight, world3 = null;
const ray = new THREE.Raycaster(), v3 = new THREE.Vector3(), plane3 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ndc = new THREE.Vector2();
function init3D() {
  renderer = new THREE.WebGLRenderer({ canvas: $('#g'), antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x261c16);
  scene.fog = new THREE.Fog(0x261c16, 1600, 3600);
  camera = new THREE.PerspectiveCamera(34, 1, 4, 8000);
  hemi = new THREE.HemisphereLight(0xe6f0ff, 0x6a5040, 1.15); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff0d8, 2.3); sun.castShadow = true;
  const sm = innerWidth < 700 ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  const sc = sun.shadow.camera; sc.left = -620; sc.right = 620; sc.top = 620; sc.bottom = -620; sc.near = 50; sc.far = 3000;
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .6;
  scene.add(sun, sun.target);
  campLight = new THREE.PointLight(0xff9a40, 0, 170, 0); scene.add(campLight);
  fireLight = new THREE.PointLight(0xff7a30, 0, 260, 0); scene.add(fireLight);
  fxLight = new THREE.PointLight(0xfff4d0, 0, 400, 0); scene.add(fxLight);
}
function layout() {
  VW = innerWidth; VH = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
  const top = $('#hud').getBoundingClientRect().bottom + 2, bot = VH - $('#tools').getBoundingClientRect().top + 2;
  view = { x: 4, y: top, w: VW - 8, h: Math.max(100, VH - top - bot) };
  $('#log').style.top = (top + 4) + 'px';
  if (!renderer) return;
  renderer.setPixelRatio(DPR); renderer.setSize(VW, VH, false);
  camera.aspect = VW / VH;
  const cyOff = (view.y + view.h / 2) - VH / 2;
  camera.setViewOffset(VW, VH, 0, -cyOff, VW, VH); camera.updateProjectionMatrix();
  if (!W) return;
  const tw = W.BW + W.M * 2, td = W.BH + W.M * 2, tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const p0 = .98;
  const d1 = (tw / 2) / (tanV * camera.aspect * (view.w / VW)) * 1.04;
  const d2 = (td / 2 * Math.sin(p0) + 40) / (tanV * (view.h / VH)) * 1.08;
  C3.fitD = Math.max(d1, d2);
  if (!C3.ready) { C3.ready = true; C3.dist = C3.fitD; C3.tx = W.BW / 2; C3.ty = W.BH / 2 + 10; C3.pitch = p0; C3.yaw = 0; }
  camClamp();
}
function camClamp() {
  if (!W) return;
  C3.dist = clamp(C3.dist, C3.fitD * .16, C3.fitD * 1.35); C3.pitch = clamp(C3.pitch, .42, 1.4);
  C3.tx = clamp(C3.tx, -W.M, W.BW + W.M); C3.ty = clamp(C3.ty, -W.M, W.BH + W.M);
  $('#zoomReset').style.display = (C3.dist < C3.fitD * .9 || Math.abs(C3.yaw) > .05 || Math.abs(C3.pitch - .98) > .08) ? 'block' : 'none';
}
function camApply() {
  const p = C3.pitch, y = C3.yaw, d = C3.dist;
  const s = W && W.shake ? W.shake * .45 : 0, jx = s ? rand(-s, s) : 0, jy = s ? rand(-s, s) : 0;
  camera.position.set(C3.tx + Math.sin(y) * Math.cos(p) * d + jx, Math.sin(p) * d + jy, C3.ty + Math.cos(y) * Math.cos(p) * d);
  camera.lookAt(C3.tx + jx, 0, C3.ty);
  if (scene.fog) { scene.fog.near = Math.max(1600, d * 1.8); scene.fog.far = Math.max(3600, d * 4); }
  camera.updateMatrixWorld();
}
function toWorld(sx, sy, h = 0) {
  ndc.set(sx / VW * 2 - 1, -(sy / VH) * 2 + 1); ray.setFromCamera(ndc, camera);
  plane3.constant = -h;
  if (!ray.ray.intersectPlane(plane3, v3)) return { x: -9999, y: -9999, miss: true };
  return { x: v3.x, y: v3.z };
}
function toScreen(x, y, h = 0) { v3.set(x, h, y).project(camera); return { x: (v3.x + 1) / 2 * VW, y: (1 - v3.y) / 2 * VH, behind: v3.z > 1 }; }
function hAt(x, y) {
  if (!W.th) return 0;
  const { GW, GH } = W, t = W.th;
  const fx = clamp(x / TS - .5, 0, GW - 1), fy = clamp(y / TS - .5, 0, GH - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(GW - 1, x0 + 1), y1 = Math.min(GH - 1, y0 + 1), u = fx - x0, v = fy - y0;
  const h = lerp(lerp(t[y0 * GW + x0], t[y0 * GW + x1], u), lerp(t[y1 * GW + x0], t[y1 * GW + x1], u), v);
  return h * clamp(Math.min(x, W.BW - x, y, W.BH - y) / 10, 0, 1);
}
const groundH = (x, y) => onBoard(x, y) ? hAt(x, y) : -BOARD_T;
function computeHeights() {
  if (!W.th) W.th = new Float32Array(W.n);
  for (let i = 0; i < W.n; i++) {
    const t = W.type[i]; let h;
    if (t === 2) h = -3.6 - clamp((W.wT - W.hgt[i]) * 50, 0, 5);
    else { h = clamp((W.hgt[i] - W.wT) * 30, .7, 6); if (t === 4) h += 5; }
    W.th[i] = h - W.crater[i] * 13;
  }
  W.hDirty = false;
}
function baseY(e) {
  if (e.falling) return -BOARD_T - 260 * e.fallT * e.fallT;
  if (e.swim && !e.air && !e.held) return WATER_Y - .6;
  return groundH(e.x, e.y) + e.z;
}
const headH = e => (e.kind === 'p' ? (e.age < 1 ? 15 : 20) : 13) * SPR_SCALE;

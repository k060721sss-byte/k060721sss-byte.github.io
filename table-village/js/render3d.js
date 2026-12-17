/* 탁자위의 마을 3D — 3D 월드 만들기 · 매 프레임 동기화 · 2D 오버레이 */
'use strict';

/* ───────── 3D 월드 ───────── */
let terTex, fireC, fireX, fireTex, waterC, waterX, waterTex, terMesh, terGeo;
const dmy = new THREE.Object3D(), col = new THREE.Color(), col2 = new THREE.Color();
const WHITE = new THREE.Color(0xffffff);
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function woodTex() {
  return canvasTex(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c48d58'); g.addColorStop(1, '#a66f3e'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 64; k++) {
      const yy = k * h / 64 + rand(-2, 2); x.strokeStyle = `rgba(80,45,20,${rand(.05, .16)})`; x.lineWidth = rand(.8, 2.4);
      x.beginPath(); x.moveTo(0, yy); for (let xx = 0; xx <= w; xx += 16) x.lineTo(xx, yy + Math.sin(xx * .013 + k) * 3 + Math.sin(xx * .05 + k * 2) * 1.2); x.stroke();
    }
    x.strokeStyle = 'rgba(255,230,190,.1)'; x.lineWidth = 3;
    for (let k = 0; k < 10; k++) { const yy = rand(0, h); x.beginPath(); x.moveTo(0, yy); x.lineTo(w, yy + rand(-6, 6)); x.stroke(); }
  });
}
function blobTex() {
  return canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.6, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, false);
}
function lam(c, o = {}) { return new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); }
function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m; }
function mkI(R, geo, mat, cap, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
  for (let i = 0; i < cap; i++) m.setColorAt(i, WHITE);
  m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.count = 0; R.add(m); return m;
}
function setI(m, k, x, y, z, sx, sy, sz, ry, c) {
  if (k >= m.instanceMatrix.count) return;
  dmy.position.set(x, y, z); dmy.rotation.set(0, ry || 0, 0); dmy.scale.set(sx, sy, sz); dmy.updateMatrix();
  m.setMatrixAt(k, dmy.matrix); if (c !== undefined) m.setColorAt(k, typeof c === 'number' ? col.set(c) : c);
}
function doneI(m, n) { m.count = Math.min(n, m.instanceMatrix.count); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }

function build3D() {
  if (world3) {
    scene.remove(world3.R);
    world3.R.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
  }
  const R = new THREE.Group(); scene.add(R);
  const w3 = world3 = { R, houses: new Map(), sprites: new Map(), rings: [], fireWas: 1 };
  const { BW, BH, M } = W;
  computeHeights();
  // 바닥
  const floor = mesh(new THREE.PlaneGeometry(9000, 9000), lam(0x2a1f19), BW / 2, -330, BH / 2, false); floor.rotation.x = -Math.PI / 2; R.add(floor);
  // 탁자
  const wood = woodTex(); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(1.6, 1.2);
  const tw = BW + M * 2, td = BH + M * 2;
  const side = lam(0x7a4c2a), top = lam(0xffffff, { map: wood });
  const table = mesh(new THREE.BoxGeometry(tw, 30, td), [side, side, top, side, side, side], BW / 2, -BOARD_T - 15, BH / 2); table.castShadow = false; R.add(table);
  for (const [lx, lz] of [[-M + 30, -M + 30], [BW + M - 30, -M + 30], [-M + 30, BH + M - 30], [BW + M - 30, BH + M - 30]])
    R.add(mesh(new THREE.BoxGeometry(34, 300, 34), side, lx, -BOARD_T - 30 - 150, lz, false));
  // 판 옆면
  const soil = canvasTex(256, 32, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6b4a2e'); g.addColorStop(1, '#3f2a19'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#4f7a35'; x.fillRect(0, 0, w, 3);
    for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(170,150,130,${rand(.3, .6)})`; x.beginPath(); x.arc(rand(0, w), rand(6, h), rand(.6, 1.6), 0, TAU); x.fill(); }
  });
  soil.wrapS = THREE.RepeatWrapping; soil.repeat.set(BW / 120, 1);
  const soilM = lam(0xffffff, { map: soil }), hide = new THREE.MeshBasicMaterial({ visible: false });
  R.add(mesh(new THREE.BoxGeometry(BW, BOARD_T, BH), [soilM, soilM, hide, soilM, soilM, soilM], BW / 2, -BOARD_T / 2, BH / 2));
  // 지형
  terTex = new THREE.CanvasTexture(terC); terTex.colorSpace = THREE.SRGBColorSpace; terTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  fireC = document.createElement('canvas'); fireC.width = W.GW; fireC.height = W.GH; fireX = fireC.getContext('2d');
  fireTex = new THREE.CanvasTexture(fireC); fireTex.colorSpace = THREE.SRGBColorSpace;
  waterC = document.createElement('canvas'); waterC.width = W.GW; waterC.height = W.GH; waterX = waterC.getContext('2d');
  waterTex = new THREE.CanvasTexture(waterC);
  terGeo = new THREE.PlaneGeometry(BW, BH, W.GW * 2, W.GH * 2); terGeo.rotateX(-Math.PI / 2); terGeo.translate(BW / 2, 0, BH / 2);
  terMesh = mesh(terGeo, lam(0xffffff, { map: terTex, emissiveMap: fireTex, emissive: 0xffffff }), 0, 0, 0, false); R.add(terMesh);
  const water = mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshPhongMaterial({ color: 0x3a98cc, transparent: true, opacity: .72, alphaMap: waterTex, shininess: 110, specular: 0xbfd8e8, depthWrite: false }), BW / 2, WATER_Y, BH / 2, false);
  water.rotation.x = -Math.PI / 2; water.receiveShadow = true; R.add(water);
  updateHeights();
  // 머그
  const mug = new THREE.Group(), mr = W.mug.r, white = new THREE.MeshPhongMaterial({ color: 0xf4f0e6, shininess: 70 });
  mug.position.set(W.mug.x, -BOARD_T, W.mug.y);
  mug.add(mesh(new THREE.CylinderGeometry(mr, mr * .93, 44, 36, 1, true), white, 0, 22, 0));
  mug.add(mesh(new THREE.CylinderGeometry(mr - 2, mr * .93 - 2, 43.5, 36, 1, true), lam(0xd9d2c2, { side: THREE.BackSide }), 0, 22.3, 0, false));
  const rim = mesh(new THREE.TorusGeometry(mr - 1, 1.1, 8, 40), white, 0, 44, 0); rim.rotation.x = Math.PI / 2; mug.add(rim);
  const coffee = mesh(new THREE.CircleGeometry(mr - 2, 36), new THREE.MeshPhongMaterial({ color: 0x3a2010, shininess: 140, specular: 0x886655 }), 0, 37, 0, false); coffee.rotation.x = -Math.PI / 2; mug.add(coffee);
  const handle = mesh(new THREE.TorusGeometry(10, 2.8, 10, 24, Math.PI), white, mr - 1, 22, 0); handle.rotation.z = -Math.PI / 2; mug.add(handle);
  R.add(mug);
  // 연필
  const pen = new THREE.Group(); pen.position.set(40, -BOARD_T + 3.6, BH + 40); pen.rotation.y = .06;
  const pb = mesh(new THREE.CylinderGeometry(3.6, 3.6, 100, 6), lam(0xf2c230), 50, 0, 0); pb.rotation.z = Math.PI / 2; pen.add(pb);
  const pt = mesh(new THREE.ConeGeometry(3.6, 13, 6), lam(0xf3d9b0), 106.5, 0, 0); pt.rotation.z = -Math.PI / 2; pen.add(pt);
  const pg = mesh(new THREE.ConeGeometry(1.2, 4, 6), lam(0x333333), 112, 0, 0); pg.rotation.z = -Math.PI / 2; pen.add(pg);
  const pe = mesh(new THREE.CylinderGeometry(3.6, 3.6, 8, 8), lam(0xe8a4a0), -4, 0, 0); pe.rotation.z = Math.PI / 2; pen.add(pe);
  R.add(pen);
  // 메모
  const mt = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#fff07a'; x.fillRect(0, 0, w, h); x.fillStyle = '#f5e05a'; x.fillRect(0, 0, w, 16);
    x.strokeStyle = 'rgba(60,50,120,.6)'; x.lineWidth = 2;
    for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(12, 34 + k * 22); for (let xx = 0; xx < 90 - k * 12; xx += 6) x.lineTo(12 + xx, 34 + k * 22 + Math.sin(xx + k) * 3); x.stroke(); }
  });
  const memoTop = lam(0xffffff, { map: mt }), memoSide = lam(0xf0dd60);
  const memo = mesh(new THREE.BoxGeometry(W.memoR.w, .8, W.memoR.h), [memoSide, memoSide, memoTop, memoSide, memoSide, memoSide], W.memoR.x + W.memoR.w / 2, -BOARD_T + .4, W.memoR.y + W.memoR.h / 2);
  memo.rotation.y = .08; R.add(memo);
  // 인스턴스
  const flat = c => lam(c, { flatShading: true });
  w3.trunk = mkI(R, new THREE.CylinderGeometry(1, 1.25, 1, 6).translate(0, .5, 0), flat(0xffffff), 1000);
  w3.puff = mkI(R, new THREE.IcosahedronGeometry(1, 1), flat(0xffffff), 4000);
  w3.pine = mkI(R, new THREE.ConeGeometry(1, 1, 7).translate(0, .5, 0), flat(0xffffff), 3000);
  w3.bush = mkI(R, new THREE.IcosahedronGeometry(1, 1), flat(0xffffff), 300);
  w3.berry = mkI(R, new THREE.SphereGeometry(1, 6, 4), lam(0xffffff), 300, false);
  w3.rock = mkI(R, new THREE.DodecahedronGeometry(1, 0), flat(0xffffff), 600);
  w3.box = mkI(R, new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), lam(0xffffff), 2500);
  w3.log = mkI(R, new THREE.CylinderGeometry(1, 1, 1, 7).rotateZ(Math.PI / 2), flat(0xffffff), 300);
  w3.ball = mkI(R, new THREE.SphereGeometry(1, 8, 6), lam(0xffffff), 300, false);
  // 그림자 원판
  w3.blob = blobTex();
  w3.blobGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  // 모닥불 불꽃
  w3.flame = new THREE.Group();
  w3.flameA = mesh(new THREE.ConeGeometry(3.4, 9, 7).translate(0, 4.5, 0), new THREE.MeshBasicMaterial({ color: 0xff7a28 }), 0, 0, 0, false);
  w3.flameB = mesh(new THREE.ConeGeometry(2, 6, 7).translate(0, 3, 0), new THREE.MeshBasicMaterial({ color: 0xffe08a }), 0, 0, 0, false);
  w3.flame.add(w3.flameA, w3.flameB); R.add(w3.flame);
  // 구름
  w3.cloud = new THREE.Group(); w3.cloudMat = lam(0xf2f5fa, { transparent: true, flatShading: true });
  for (const [dx, dy, dz, r] of [[-26, 2, 4, 15], [-10, 8, -4, 19], [10, 6, -2, 18], [27, 0, 4, 14], [0, -2, 10, 17], [-16, -4, 12, 12], [17, -3, 12, 12]])
    w3.cloud.add(mesh(new THREE.IcosahedronGeometry(r, 1), w3.cloudMat, dx, dy, dz, true));
  w3.cloud.visible = false; R.add(w3.cloud);
  // 커서 고리
  w3.cursor = mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false, depthTest: false }), 0, 0, 0, false);
  w3.cursor.visible = false; w3.cursor.renderOrder = 5; R.add(w3.cursor);
  // 파티클
  const CAP = 1400, pg2 = new THREE.BufferGeometry();
  w3.pPos = new Float32Array(CAP * 3); w3.pCol = new Float32Array(CAP * 4); w3.pSize = new Float32Array(CAP);
  pg2.setAttribute('position', new THREE.BufferAttribute(w3.pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pg2.setAttribute('acolor', new THREE.BufferAttribute(w3.pCol, 4).setUsage(THREE.DynamicDrawUsage));
  pg2.setAttribute('size', new THREE.BufferAttribute(w3.pSize, 1).setUsage(THREE.DynamicDrawUsage));
  w3.pMat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 acolor;attribute float size;uniform float uScale;varying vec4 vC;void main(){vC=acolor;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.,size*uScale/-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying vec4 vC;void main(){vec2 d=gl_PointCoord-.5;float r=length(d);if(r>.5)discard;gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(.5,.3,r));}',
  });
  w3.points = new THREE.Points(pg2, w3.pMat); w3.points.frustumCulled = false; w3.points.renderOrder = 4; w3.pCap = CAP; R.add(w3.points);
  w3.bolts = new Map(); w3.mets = new Map();
}
function updateHeights() {
  computeHeights();
  const pos = terGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hAt(pos.getX(i), pos.getZ(i)));
  pos.needsUpdate = true; terGeo.computeVertexNormals();
  updWaterMask();
}
function updWaterMask() {
  const id = waterX.createImageData(W.GW, W.GH), d = id.data;
  for (let i = 0; i < W.n; i++) { const v = W.type[i] === 2 ? 255 : W.cw[i] > 0 ? Math.min(255, W.cw[i] * 230) : 0; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  waterX.putImageData(id, 0, 0); waterTex.needsUpdate = true;
}
function onTerrainRedraw() { if (!world3) return; terTex.needsUpdate = true; updWaterMask(); }
function updFireMap() {
  if (!W.fireCount && !world3.fireWas) return;
  world3.fireWas = W.fireCount;
  const id = fireX.createImageData(W.GW, W.GH), d = id.data;
  for (let i = 0; i < W.n; i++) { const f = W.fire[i]; d[i * 4] = 255 * f; d[i * 4 + 1] = 110 * f; d[i * 4 + 2] = 25 * f; d[i * 4 + 3] = 255; }
  fireX.putImageData(id, 0, 0); fireTex.needsUpdate = true;
}

/* 집 / 깃발 */
function makeHouse(h) {
  const g = new THREE.Group(), built = new THREE.Group(), site = new THREE.Group();
  const wallM = lam(0xecd6a8), roofM = lam(h.roof, { flatShading: true }), winM = lam(0x8fb0c4, { emissive: 0xffc860, emissiveIntensity: 0 }), dark = lam(0x6b4428);
  built.add(mesh(new THREE.BoxGeometry(20, 12, 15), wallM, 0, 6, 0));
  const sh = new THREE.Shape(); sh.moveTo(-13, 0); sh.lineTo(0, 10.5); sh.lineTo(13, 0); sh.lineTo(-13, 0);
  const top = new THREE.Group(); top.position.y = 12; built.add(top);
  top.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 19, bevelEnabled: false }).translate(0, 0, -9.5), roofM, 0, 0, 0));
  built.add(mesh(new THREE.BoxGeometry(5, 8, .8), dark, 0, 4, 7.6, false));
  built.add(mesh(new THREE.BoxGeometry(4, 3.4, .8), winM, -6, 7, 7.6, false), mesh(new THREE.BoxGeometry(4, 3.4, .8), winM, 6, 7, 7.6, false));
  built.add(mesh(new THREE.BoxGeometry(.8, 3.4, 4), winM, 10.1, 7, 0, false));
  top.add(mesh(new THREE.BoxGeometry(3, 7, 3), lam(0x7d6a5e), 5, 7, -3));
  // 2층 (창고가 지어지면 올라옴)
  const upper = new THREE.Group(); upper.position.y = 12; upper.scale.y = .01; upper.visible = false; built.add(upper);
  upper.add(mesh(new THREE.BoxGeometry(20, 10, 15).translate(0, 5, 0), wallM, 0, 0, 0), mesh(new THREE.BoxGeometry(20.6, 1, 15.6), lam(0x8a6a46), 0, 0, 0));
  upper.add(mesh(new THREE.BoxGeometry(4, 3.4, .8), winM, -5, 5, 7.6, false), mesh(new THREE.BoxGeometry(4, 3.4, .8), winM, 5, 5, 7.6, false), mesh(new THREE.BoxGeometry(.8, 3.4, 4), winM, 10.1, 5, 0, false));
  site.add(mesh(new THREE.BoxGeometry(22, 1, 16), lam(0x9a7a56), 0, .5, 0));
  const posts = [];
  for (const [px, pz] of [[-9, -6], [9, -6], [-9, 6], [9, 6]]) { const p = mesh(new THREE.BoxGeometry(1.5, 1, 1.5).translate(0, .5, 0), dark, px, 1, pz); site.add(p); posts.push(p); }
  const wp = mesh(new THREE.BoxGeometry(18, 1, 13).translate(0, .5, 0), lam(0xecd6a8), 0, 1, 0); site.add(wp);
  g.add(built, site); world3.R.add(g);
  return { g, built, site, posts, wp, wallM, roofM, winM, top, upper, up: h.floors === 2 ? 1 : 0, roofC: new THREE.Color(h.roof) };
}
function makeShrine() {
  const g = new THREE.Group(), built = new THREE.Group(), site = new THREE.Group();
  const stone = lam(0xa39c90, { flatShading: true }), wood = lam(0x7a4e2a);
  built.add(mesh(new THREE.CylinderGeometry(7, 8.5, 3, 8), stone, 0, 1.5, 0), mesh(new THREE.CylinderGeometry(4.5, 5.5, 2.5, 8), lam(0xb8b1a5, { flatShading: true }), 0, 4.2, 0));
  built.add(mesh(new THREE.CylinderGeometry(.9, 1.1, 46, 8), wood, 0, 28, 0));
  built.add(mesh(new THREE.SphereGeometry(1.8, 12, 8), lam(0xffd24a, { emissive: 0x6a4a00 }), 0, 51.5, 0));
  // 깃발 천 (왕관 무늬)
  const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = c.getContext('2d');
  x.fillStyle = '#c8392b'; x.fillRect(0, 0, 128, 80); x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(0, 0, 10, 80);
  x.fillStyle = '#ffd24a'; x.beginPath(); x.moveTo(36, 56); x.lineTo(36, 26); x.lineTo(50, 40); x.lineTo(64, 20); x.lineTo(78, 40); x.lineTo(92, 26); x.lineTo(92, 56); x.closePath(); x.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const FW = 22, FH = 14, fgeo = new THREE.PlaneGeometry(FW, FH, 12, 2).translate(FW / 2, 0, 0);
  const flag = mesh(fgeo, lam(0xffffff, { map: tex, side: THREE.DoubleSide }), .8, 42, 0); built.add(flag);
  const base = Float32Array.from(fgeo.attributes.position.array);
  site.add(mesh(new THREE.CylinderGeometry(7, 8.5, 2, 8), stone, 0, 1, 0));
  const stub = mesh(new THREE.CylinderGeometry(.9, 1.1, 1, 8).translate(0, .5, 0), wood, 0, 2, 0); site.add(stub);
  g.add(built, site); world3.R.add(g);
  return { g, built, site, stub, flag, base, FW };
}

function makeWell() {
  const g = new THREE.Group(), built = new THREE.Group(), site = new THREE.Group();
  const stone = lam(0xa39c90, { flatShading: true }), wood = lam(0x7a4e2a), water = lam(0x4a90c8, { emissive: 0x143a5a });
  built.add(mesh(new THREE.CylinderGeometry(5.2, 5.6, 5, 12), stone, 0, 2.5, 0), mesh(new THREE.CylinderGeometry(3.8, 3.8, .4, 12), water, 0, 4.6, 0, false));
  for (const px of [-4.6, 4.6]) built.add(mesh(new THREE.BoxGeometry(1, 11, 1), wood, px, 10, 0));
  built.add(mesh(new THREE.BoxGeometry(11, 1, 1), wood, 0, 15.5, 0));
  const sh = new THREE.Shape(); sh.moveTo(-7.5, 0); sh.lineTo(0, 4.5); sh.lineTo(7.5, 0); sh.lineTo(-7.5, 0);
  built.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 9, bevelEnabled: false }).translate(0, 0, -4.5), lam(0xa04a38, { flatShading: true }), 0, 15.8, 0));
  built.add(mesh(new THREE.CylinderGeometry(.3, .3, 5, 6), lam(0xd8c8a0), 0, 12.5, 0, false), mesh(new THREE.CylinderGeometry(1, .8, 1.8, 8), wood, 0, 9.6, 0));
  const ring = mesh(new THREE.CylinderGeometry(5.2, 5.6, 1, 12).translate(0, .5, 0), stone, 0, 0, 0); site.add(ring);
  g.add(built, site); world3.R.add(g);
  return { g, built, site, grow: ring, growMax: 5 };
}
function makeStorage() {
  const g = new THREE.Group(), built = new THREE.Group(), site = new THREE.Group();
  const wall = lam(0xc9a06a), wood = lam(0x7a4e2a), roof = lam(0x8a4a30, { flatShading: true });
  built.add(mesh(new THREE.BoxGeometry(28, 13, 20), wall, 0, 6.5, 0));
  const sh = new THREE.Shape(); sh.moveTo(-17, 0); sh.lineTo(0, 11); sh.lineTo(17, 0); sh.lineTo(-17, 0);
  built.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 24, bevelEnabled: false }).translate(0, 0, -12), roof, 0, 13, 0));
  built.add(mesh(new THREE.BoxGeometry(10, 10, .8), wood, 0, 5, 10.2, false), mesh(new THREE.BoxGeometry(.8, 10, .6), lam(0x5a3a22), 0, 5, 10.7, false));
  for (const [bx, bz] of [[-10, 12], [10, 13]]) built.add(mesh(new THREE.CylinderGeometry(2.4, 2.4, 4, 10), wood, bx, 2, bz));
  built.add(mesh(new THREE.BoxGeometry(4, 3, 4), lam(0xe0c070), 10, 1.5, 11));
  site.add(mesh(new THREE.BoxGeometry(30, 1, 22), lam(0x9a7a56), 0, .5, 0));
  const posts = [];
  for (const [px, pz] of [[-13, -9], [13, -9], [-13, 9], [13, 9]]) { const p = mesh(new THREE.BoxGeometry(1.6, 1, 1.6).translate(0, .5, 0), wood, px, 1, pz); site.add(p); posts.push(p); }
  g.add(built, site); world3.R.add(g);
  return { g, built, site, posts };
}

/* 스프라이트 (2D 인물) */
const SPR_W = 26, SPR_H = 34, SPR_FOOT = 5, SPR_PX = 4;
let SPRITE = false;
function makeSprite(e) {
  const c = document.createElement('canvas'); c.width = SPR_W * SPR_PX; c.height = SPR_H * SPR_PX;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: .3 }));
  spr.center.set(.5, SPR_FOOT / SPR_H); spr.scale.set(SPR_W * SPR_SCALE, SPR_H * SPR_SCALE, 1);
  const sh = new THREE.Mesh(world3.blobGeo, new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: world3.blob, transparent: true, opacity: .3, depthWrite: false }));
  sh.renderOrder = 2;
  world3.R.add(spr, sh);
  const s = { c, x: c.getContext('2d'), tex, spr, sh };
  world3.sprites.set(e, s); return s;
}
function paintSprite(e, s) {
  const x = s.x;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, s.c.width, s.c.height);
  x.setTransform(SPR_PX, 0, 0, SPR_PX, (SPR_W / 2 - e.x) * SPR_PX, (SPR_H - SPR_FOOT - (e.y - e.z)) * SPR_PX);
  const keep = ctx; ctx = x; SPRITE = true;
  if (e.kind === 'p') drawPerson(e); else drawAnimal(e);
  SPRITE = false; ctx = keep;
  s.tex.needsUpdate = true;
}

/* 파티클 색 */
const colCache = new Map();
function rgba(s) {
  let c = colCache.get(s); if (c) return c;
  if (s[0] === '#') { let h = s.slice(1); if (h.length === 3) h = h.split('').map(q => q + q).join(''); const n = parseInt(h, 16); c = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1]; }
  else { const m = s.match(/[\d.]+/g).map(Number); c = [m[0] / 255, m[1] / 255, m[2] / 255, m[3] === undefined ? 1 : m[3]]; }
  colCache.set(s, c); return c;
}

/* 매 프레임 동기화 */
function render3D(dt) {
  const w3 = world3; if (!w3) return;
  if (W.hDirty) updateHeights();
  updFireMap();
  const dk = darkness(), nf = dk / .62;
  // 빛
  const ph = phase(), dusk = ph > .55 && ph < .74 ? Math.sin((ph - .55) / .19 * Math.PI) : 0;
  sun.intensity = lerp(2.4, .18, nf); hemi.intensity = lerp(1.15, .32, nf);
  sun.color.setRGB(1, lerp(.94, .7, dusk), lerp(.85, .55, dusk));
  hemi.color.setRGB(lerp(.9, .35, nf), lerp(.94, .42, nf), 1);
  const ang = W.time / DAY * TAU * .25 - .6;
  sun.position.set(W.BW / 2 - 380 + Math.sin(ang) * 120, 700, W.BH / 2 + 380); sun.target.position.set(W.BW / 2, 0, W.BH / 2); sun.target.updateMatrixWorld();
  scene.background.setRGB(lerp(.15, .06, nf), lerp(.11, .06, nf), lerp(.085, .1, nf)); scene.fog.color.copy(scene.background);
  const fl = .85 + Math.sin(T * 11) * .08 + Math.sin(T * 17) * .07;
  const cgh = groundH(V.cx, V.cy);
  campLight.position.set(V.cx, cgh + 14, V.cy); campLight.intensity = (.5 + nf * 3.2) * fl;
  if (W.fireCount) {
    let sx = 0, sy = 0, k = 0; for (let i = 0; i < W.n; i++) if (W.fire[i] > .2) { sx += (i % W.GW); sy += (i / W.GW) | 0; k++; }
    if (k) { fireLight.position.set((sx / k + .5) * TS, 30, (sy / k + .5) * TS); fireLight.intensity = Math.min(5, k * .18) * (.5 + nf) * fl; fireLight.distance = 160 + Math.min(300, k * 6); }
  } else fireLight.intensity = 0;
  const fx = W.lightFx;
  if (fx) { fxLight.position.set(fx.x, 50, fx.y); fxLight.intensity = Math.min(1, fx.t * 2) * 6; fxLight.distance = fx.r * 2.4; } else fxLight.intensity = 0;
  for (const m of W.meteors) { fxLight.position.set(m.x, (m.z || 0) + 20, m.y); fxLight.intensity = 5; fxLight.distance = 300; }
  // 나무
  let nt = 0, np = 0, npn = 0;
  for (const t of W.trees) {
    const g = .3 + .7 * t.growth, gh = groundH(t.x, t.y), sx = t.shake > 0 ? Math.sin(T * 60) * .8 : 0, sway = Math.sin(T * 1.3 + t.sway) * .5 * g;
    const burn = t.burning > 0, fl2 = Math.sin(T * 20 + t.sway) * .5 + .5;
    if (t.charred) { setI(w3.trunk, nt++, t.x, gh, t.y, 1.5 * g, 13 * g, 1.5 * g, 0, 0x2a2220); continue; }
    setI(w3.trunk, nt++, t.x + sx, gh, t.y, 1.3 * g, 11 * g, 1.3 * g, 0, 0x6b4428);
    if (t.pine) {
      for (let k = 0; k < 3; k++) {
        const c = burn ? (fl2 > .5 === (k % 2 === 0) ? 0xff8a30 : 0xc4431a) : [0x2b5e38, 0x3a7a46, 0x4d9455][k];
        const r = (10 - k * 2.6) * g * .85;
        setI(w3.pine, npn++, t.x + sx + sway * k * .4, gh + 5 * g + k * 5.5 * g, t.y, r, 10 * g, r, t.sway, c);
      }
    } else {
      const r = 7 * g;
      for (let k = 0; k < t.puffs.length; k++) {
        const [dx, dy, s] = t.puffs[k];
        const c = burn ? (fl2 > .5 === (k % 2 === 0) ? 0xff9a40 : 0xc4431a) : [0x3f7f3a, 0x4f9542, 0x5ea64c, 0x74b955][k];
        setI(w3.puff, np++, t.x + dx * g + sway + sx, gh + 13 * g + (2 - dy) * g * .7 + k * .5 * g, t.y + dy * g * .7, r * s * 1.15, r * s * 1.05, r * s * 1.15, t.sway + k, c);
      }
    }
  }
  doneI(w3.trunk, nt); doneI(w3.puff, np); doneI(w3.pine, npn);
  // 덤불, 바위
  let nb = 0, nbr = 0;
  const bpos = [[-2.5, 3, 1.5], [2.2, 3.4, -1], [0, 4.6, 2.6]];
  for (const b of W.bushes) {
    const gh = groundH(b.x, b.y);
    setI(w3.bush, nb++, b.x - 2.2, gh + 2.6, b.y, 4, 3.6, 4, b.x, 0x3f7a33); setI(w3.bush, nb++, b.x + 2.2, gh + 3, b.y - .5, 3.8, 3.8, 3.8, b.y, 0x5a9c46);
    for (let k = 0; k < b.berries; k++) setI(w3.berry, nbr++, b.x + bpos[k][0], gh + bpos[k][1] + 1.6, b.y + bpos[k][2], 1.2, 1.2, 1.2, 0, 0xe0303a);
  }
  doneI(w3.bush, nb); doneI(w3.berry, nbr);
  let nr = 0;
  for (const r of W.rocks) setI(w3.rock, nr++, r.x, groundH(r.x, r.y) + r.s * .35, r.y, r.s * 1.1, r.s * .7, r.s * .85, r.x * .37, (r.x | 0) % 2 ? 0x8d8a86 : 0xa09b94);
  // 상자들: 밭, 작물, 무덤, 장작, 바구니
  let nx = 0, nl = 0, nball = 0;
  for (const f of W.fields) {
    const gh = groundH(f.x, f.y);
    if (!f.built) { const p = Math.min(1, f.progress); setI(w3.box, nx++, f.x - 14 + 14 * p, gh - .4, f.y, Math.max(.1, 28 * p), 1, 18, 0, 0xb08a60); continue; }
    setI(w3.box, nx++, f.x, gh - .6, f.y, 28, 1.6, 18, 0, 0x7d5a38);
    const g = f.growth, cc = g >= 1 ? 0xe8c040 : g > .7 ? 0xb8c048 : 0x5fae44;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) setI(w3.box, nx++, f.x - 14 + 2.5 + c * 3.9 + Math.sin(T * 2 + c + r) * .2, gh + .9, f.y - 9 + 3 + r * 4.1, 1.3, .6 + g * 5, 1.3, 0, cc);
  }
  for (const gv of W.graves) { const gh = groundH(gv.x, gv.y), a = gv.t > 40 ? 1 - (gv.t - 40) / 10 : 1; setI(w3.box, nx++, gv.x, gh, gv.y, 4.6, 7 * a, 2.4, 0, 0x9a958e); setI(w3.box, nx++, gv.x, gh, gv.y + 3, 5, 1 * a, 4, 0, 0x7a5a3a); }
  for (const h of W.houses) if (!h.built) for (let k = 0; k < Math.min(h.woodIn, 6); k++) setI(w3.log, nl++, h.x - 17 + (k % 3) * .5, groundH(h.x, h.y) + 1.1 + Math.floor(k / 3) * 2.1, h.y + 9 - (k % 3) * 2.2, 4, 1, 1, 0, 0x9c6a3c);
  for (const s of [V.shrine, V.well, V.storage, ...V.sites.filter(q => q.kind === 'upgrade')]) if (s && !s.built) for (let k = 0; k < Math.min(s.woodIn, 10); k++) setI(w3.log, nl++, s.x - 18 + (k % 4) * .5, groundH(s.x, s.y) + 1.1 + Math.floor(k / 4) * 2.1, s.y + 10 - (k % 4) * 2.2, 4, 1, 1, 0, 0x9c6a3c);
  // 모닥불
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; setI(w3.rock, nr++, V.cx + Math.cos(a) * 7, cgh + .8, V.cy + Math.sin(a) * 7, 2.1, 1.6, 2.1, a, k % 2 ? 0x8d8a86 : 0xa5a19a); }
  setI(w3.log, nl++, V.cx, cgh + 1.5, V.cy, 6, 1.3, 1.3, .6, 0x5a3a22); setI(w3.log, nl++, V.cx, cgh + 1.8, V.cy, 6, 1.3, 1.3, -.6, 0x5a3a22);
  const wn = Math.min(14, Math.floor(V.wood));
  for (let k = 0; k < wn; k++) { const row = Math.floor(k / 5), c = k % 5; setI(w3.log, nl++, V.cx - 20 - row, cgh + 1.2 + row * 2.1, V.cy + 6 - c * 2.3 + row, 5, 1.05, 1.05, Math.PI / 2 + .1, k % 2 ? 0x8a5a30 : 0x9c6a3c); }
  setI(w3.box, nx++, V.cx + 20, cgh, V.cy + 4, 11, 3.5, 8, 0, 0x9a7040);
  const fn = Math.min(12, Math.floor(V.food));
  for (let k = 0; k < fn; k++) setI(w3.ball, nball++, V.cx + 16 + (k % 4) * 2.6, cgh + 4 + Math.floor(k / 4) * 1.6, V.cy + 2.5 + (k % 3) * 1.8, 1.4, 1.4, 1.4, 0, [0xd8433a, 0xf0b030, 0xe86a2a][k % 3]);
  doneI(w3.rock, nr); doneI(w3.box, nx); doneI(w3.log, nl); doneI(w3.ball, nball);
  const fs = isNight() ? 1.4 : 1;
  w3.flame.position.set(V.cx, cgh + 1.2, V.cy);
  w3.flameA.scale.set(1, fs * (.8 + Math.sin(T * 13) * .2), 1); w3.flameB.scale.set(1, fs * (.8 + Math.sin(T * 17 + 1) * .25), 1);
  w3.flameA.rotation.y = T * 3;
  // 집
  const live = new Set();
  for (const h of W.houses) {
    live.add(h); let o = w3.houses.get(h); if (!o) { o = makeHouse(h); w3.houses.set(h, o); }
    o.g.position.set(h.x, groundH(h.x, h.y), h.y);
    o.built.visible = h.built; o.site.visible = !h.built;
    if (!h.built) {
      const p = h.progress; for (const q of o.posts) q.scale.y = Math.max(.01, 12 * Math.min(1, p * 2));
      o.wp.visible = p > .5; o.wp.scale.y = Math.max(.01, (p - .5) * 2 * 12);
    } else {
      const b = h.burning ? clamp(1 - h.hp, 0, 1) : 0;
      o.wallM.color.set(0xecd6a8).lerp(col2.set(0x3a2a22), b);
      o.roofM.color.copy(o.roofC).lerp(col2.set(0x2a1a12), h.burning ? .4 + b * .5 : 0);
      const lit = dk > .15 && W.people.some(p => p.home === h && p.inside);
      o.winM.emissiveIntensity = lit ? 1.4 : 0;
      const tu = h.floors === 2 ? 1 : (h.upg && !h.upg.ask ? h.upg.progress : 0); o.up += (tu - o.up) * Math.min(1, dt * 2.2); if (Math.abs(tu - o.up) < .005) o.up = tu;
      o.upper.visible = o.up > .02; o.upper.scale.y = Math.max(.01, o.up); o.top.position.y = 12 + 10 * o.up;
    }
  }
  for (const [h, o] of w3.houses) if (!live.has(h)) { o.g.removeFromParent(); w3.houses.delete(h); }
  // 영주님 깃발
  if (V.shrine) {
    if (!w3.shrine || w3.shrineOf !== V.shrine) { if (w3.shrine) w3.shrine.g.removeFromParent(); w3.shrine = makeShrine(); w3.shrineOf = V.shrine; }
    const s = V.shrine, o = w3.shrine; o.g.position.set(s.x, groundH(s.x, s.y), s.y);
    o.built.visible = s.built; o.site.visible = !s.built; o.stub.scale.y = Math.max(.01, 44 * s.progress);
    if (s.built) { const pa = o.flag.geometry.attributes.position, b = o.base; for (let i = 0; i < pa.count; i++) { const u = b[i * 3] / o.FW; pa.array[i * 3 + 2] = Math.sin(T * 5 - u * 4) * 2.2 * u; } pa.needsUpdate = true; o.flag.geometry.computeVertexNormals(); }
  } else if (w3.shrine) { w3.shrine.g.removeFromParent(); w3.shrine = null; }
  // 우물 · 창고
  for (const [key, s, make] of [['well', V.well, makeWell], ['storage', V.storage, makeStorage]]) {
    const k = 'm_' + key;
    if (s) {
      if (!w3[k] || w3[k].of !== s) { if (w3[k]) w3[k].g.removeFromParent(); w3[k] = make(); w3[k].of = s; }
      const o = w3[k]; o.g.position.set(s.x, groundH(s.x, s.y), s.y);
      o.built.visible = s.built; o.site.visible = !s.built;
      if (!s.built) { if (o.grow) o.grow.scale.y = Math.max(.01, o.growMax * s.progress); if (o.posts) for (const q of o.posts) q.scale.y = Math.max(.01, 13 * Math.min(1, s.progress * 1.6)); }
    } else if (w3[k]) { w3[k].g.removeFromParent(); w3[k] = null; }
  }
  // 구름
  const c = W.cloud;
  w3.cloud.visible = c.a > .02;
  if (w3.cloud.visible) { w3.cloud.position.set(c.x, 92 + Math.sin(T * 1.5) * 2, c.y); w3.cloudMat.opacity = c.a * .95; w3.cloud.scale.setScalar(.8 + c.a * .2); }
  // 번개
  for (const b of W.bolts) if (!w3.bolts.has(b)) {
    const gh = groundH(b.x, b.y) + b.h, sx = b.x + rand(-70, 70), sz = b.y + rand(-70, 70), pts = [], seg = 14;
    for (let k = 0; k <= seg; k++) { const f = k / seg, j = k && k < seg ? 1 : 0; pts.push(new THREE.Vector3(lerp(sx, b.x, f) + j * rand(-12, 12), lerp(520, gh, f), lerp(sz, b.y, f) + j * rand(-12, 12))); }
    const path = new THREE.CurvePath(); for (let k = 0; k < seg; k++) path.add(new THREE.LineCurve3(pts[k], pts[k + 1]));
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TubeGeometry(path, seg * 3, 1.3, 5, false), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(path, seg * 3, 4.5, 6, false), new THREE.MeshBasicMaterial({ color: 0x9fc0ff, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false })));
    w3.R.add(g); w3.bolts.set(b, g);
  }
  for (const [b, g] of w3.bolts) {
    if (!W.bolts.includes(b)) { g.removeFromParent(); g.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); w3.bolts.delete(b); continue; }
    const a = 1 - b.t / b.max; g.children[0].material.opacity = a; g.children[1].material.opacity = .35 * a;
  }
  // 운석
  for (const m of W.meteors) if (!w3.mets.has(m)) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.IcosahedronGeometry(7, 1), lam(0x5a3a2a, { emissive: 0xff6a20, emissiveIntensity: .8, flatShading: true }), 0, 0, 0, true));
    g.add(mesh(new THREE.SphereGeometry(12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, false));
    const warn = mesh(new THREE.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3c28, transparent: true, depthWrite: false, depthTest: false }), 0, 0, 0, false);
    warn.scale.setScalar(44); w3.R.add(g, warn); w3.mets.set(m, { g, warn });
  }
  for (const [m, o] of w3.mets) {
    if (!W.meteors.includes(m)) { o.g.removeFromParent(); o.warn.removeFromParent(); w3.mets.delete(m); continue; }
    o.g.position.set(m.x, (m.z || 0) + groundH(m.tx, m.ty), m.y); o.g.rotation.x += dt * 6;
    o.warn.position.set(m.tx, groundH(m.tx, m.ty) + 1.2, m.ty); o.warn.material.opacity = .5 + Math.sin(T * 20) * .4;
  }
  // 커서
  const rad = { rain: 48, bless: 62, meteor: 44 }[tool];
  if (ptr && ptr.fine && rad && started && !ended && !gest) {
    const w = toWorld(ptr.x, ptr.y); w3.cursor.visible = !w.miss;
    w3.cursor.position.set(w.x, Math.max(groundH(w.x, w.y), WATER_Y) + 1.5, w.y); w3.cursor.scale.setScalar(rad);
    w3.cursor.material.color.set(tool === 'meteor' ? 0xff5040 : 0xffffff);
  } else w3.cursor.visible = false;
  // 링 파티클
  for (const p of W.parts) if (p.t === 'ring' && !p.mesh) {
    p.mesh = mesh(new THREE.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), 0, 0, 0, false);
    const cc = rgba(p.c); p.mesh.material.color.setRGB(cc[0], cc[1], cc[2], THREE.SRGBColorSpace); w3.R.add(p.mesh); w3.rings.push(p);
  }
  w3.rings = w3.rings.filter(p => {
    if (p.life >= p.max || !W.parts.includes(p)) { p.mesh.removeFromParent(); p.mesh.geometry.dispose(); p.mesh.material.dispose(); return false; }
    const f = p.life / p.max, r = p.grow ? p.s * (.2 + f * .8) : p.s * (1 + f * 3);
    p.mesh.position.set(p.x, groundH(p.x, p.y) + 1.5, p.y); p.mesh.scale.setScalar(r); p.mesh.material.opacity = 1 - f; return true;
  });
  // 점 파티클
  let n = 0; const P = w3.pPos, Cc = w3.pCol, S = w3.pSize;
  const put = (x, y, z, size, c, a) => { if (n >= w3.pCap) return; P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; Cc[n * 4] = c[0]; Cc[n * 4 + 1] = c[1]; Cc[n * 4 + 2] = c[2]; Cc[n * 4 + 3] = a * c[3]; S[n] = size; n++; };
  const FL = [rgba('#fff0a0'), rgba('#ffa030'), rgba('#e04a20')];
  for (const p of W.parts) {
    if (p.t === 'ring') continue;
    const f = p.life / p.max, gy = groundH(p.x, p.y) + p.z;
    switch (p.t) {
      case 'flame': put(p.x, gy, p.y, p.s * 2.2 * (1 - f * .6), FL[f < .3 ? 0 : f < .6 ? 1 : 2], 1 - f); break;
      case 'smoke': put(p.x, gy, p.y, p.s * 2.2, rgba(p.c), (1 - f) * .5); break;
      case 'steam': put(p.x, gy, p.y, 4 + f * 4, rgba(p.c), (1 - f) * .5); break;
      case 'debris': case 'chip': case 'leaf': put(p.x, gy, p.y, p.s * 1.4, rgba(p.c), f > .8 ? (1 - f) * 5 : 1); break;
      case 'dust': put(p.x, gy, p.y, p.s * 2 * (1 + f), rgba(p.c), (1 - f) * .8); break;
      case 'drop': put(p.x, gy, p.y, 1.3, rgba(p.c), .8); if (p.z <= 2 && !p.sp) { p.sp = 1; part('splash', p.x, p.y, { max: .25, s: 1.5, c: 'rgba(220,240,255,.8)' }); } break;
      case 'splash': put(p.x, gy + .3, p.y, p.s * 2 * (1 + f * 2), rgba(p.c), (1 - f) * .7); break;
      case 'heart': put(p.x, gy, p.y, p.s * 2.4, rgba(p.c), 1 - f); break;
      case 'mote': put(p.x, gy, p.y, p.s * 4.4, rgba('rgba(255,220,100,.35)'), 1 - f); put(p.x, gy, p.y, p.s * 1.4, rgba(p.c), 1 - f); break;
      case 'spark': case 'star': put(p.x, gy, p.y, p.s * 2, rgba(p.c), 1 - f); break;
      case 'ghost': put(p.x + Math.sin(p.life * 4) * 2, gy + 4, p.y, 7, rgba('#ffffff'), (1 - f) * .7); break;
    }
  }
  const pg = w3.points.geometry; pg.setDrawRange(0, n);
  pg.attributes.position.needsUpdate = true; pg.attributes.acolor.needsUpdate = true; pg.attributes.size.needsUpdate = true;
  w3.pMat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  // 스프라이트
  const lvl = 1 - nf * .62, liveS = new Set();
  const doS = e => {
    liveS.add(e); let s = w3.sprites.get(e); if (!s) s = makeSprite(e);
    if (e.inside || e.gone) { s.spr.visible = s.sh.visible = false; return; }
    s.spr.visible = true; paintSprite(e, s);
    s.spr.position.set(e.x, baseY(e), e.y);
    const dc = hyp(e.x - V.cx, e.y - V.cy), br = dc < 80 ? lerp(1, lvl, dc / 80) : lvl;
    s.spr.material.color.setScalar(br);
    s.spr.material.opacity = e.falling ? Math.max(0, 1 - e.fallT / 1.3) : 1;
    if (!e.falling && !e.swim) {
      const gh = groundH(e.x, e.y), k = 1 - Math.min(e.z, 160) / 220, ch = e.kind === 'p' && e.age < 1 ? .7 : 1;
      s.sh.visible = true; s.sh.position.set(e.x, gh + .6, e.y); s.sh.scale.set(5 * k * ch, 1, 2.8 * k * ch); s.sh.material.opacity = .35 * k;
    } else s.sh.visible = false;
  };
  for (const p of W.people) doS(p);
  for (const a of W.animals) doS(a);
  for (const [e, s] of w3.sprites) if (!liveS.has(e)) { s.spr.removeFromParent(); s.sh.removeFromParent(); s.tex.dispose(); s.spr.material.dispose(); s.sh.material.dispose(); w3.sprites.delete(e); }
  camApply();
  renderer.render(scene, camera);
}

/* 매 프레임 효과 (2D 그리기에서 옮겨옴) */
function fxTick(dt) {
  for (let i = 0; i < W.n; i++) {
    const f = W.fire[i]; if (f <= 0) continue;
    const x = ((i % W.GW) + .5) * TS, y = (((i / W.GW) | 0) + .5) * TS;
    if (R() < f * .5) part('flame', x + rand(-7, 7), y + rand(-7, 7), { vz: rand(15, 35), max: rand(.35, .7), s: rand(1.5, 3.2) * (.5 + f) });
    if (R() < f * .05) part('smoke', x, y, { z: 10, vz: 16, max: rand(1.5, 2.5), s: 3, c: 'rgba(60,55,52,.7)' });
  }
  if (R() < .05) part('steam', W.mug.x + rand(-8, 8), W.mug.y + rand(-6, 6), { z: 52, vz: 10, vx: rand(-2, 2), max: 2.5, s: 2, c: 'rgba(255,255,255,.4)' });
  if (R() < .12) part('spark', V.cx + rand(-2, 2), V.cy, { z: 7, vz: rand(20, 40), vx: rand(-6, 6), max: rand(.5, 1), c: '#ffc060', s: .9 });
}

/* 2D 오버레이: 말풍선, 이름표, 커서 */
function drawUI() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  if (W.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${W.flash * .6})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const fs = VW < 640 ? 12 : 14;
  ctx.font = `${fs}px Jua, "Apple SD Gothic Neo", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const bub = e => {
    if (!e.bubble || e.inside) return;
    const b = e.bubble, s = toScreen(e.x, e.y, baseY(e) + headH(e)); if (s.behind) return;
    const a = Math.min(1, b.t * 3, (b.max - b.t) * 8 + .2);
    const tw = ctx.measureText(b.text).width + 14, th = fs + 10, y = s.y - th / 2 - 6;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; rr(s.x - tw / 2 + 1, y - th / 2 + 2, tw, th, th / 2); ctx.fill();
    ctx.fillStyle = '#fffaf0'; rr(s.x - tw / 2, y - th / 2, tw, th, th / 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s.x - 4, y + th / 2 - 1); ctx.lineTo(s.x, y + th / 2 + 5); ctx.lineTo(s.x + 4, y + th / 2 - 1); ctx.fill();
    ctx.fillStyle = '#2a2220'; ctx.fillText(b.text, s.x, y + 1);
    ctx.globalAlpha = 1;
  };
  for (const p of W.people) bub(p);
  for (const a of W.animals) bub(a);
  // 영주님 허락을 기다리는 터: 물음표 (화면 밖이면 가장자리에 표시)
  for (const s of V.sites) if (s.ask && !s.gone) {
    const q = toScreen(s.x, s.y, groundH(s.x, s.y) + 34);
    let qx = q.x, qy = q.y; const m = 24, off = q.behind || qx < m || qx > VW - m || qy < 70 || qy > VH - 90;
    if (off) { qx = clamp(q.behind ? VW / 2 : qx, m, VW - m); qy = clamp(q.behind ? VH - 100 : qy, 78, VH - 100); }
    const by = qy + Math.sin(T * 4) * 2, r = off ? 15 : 14;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(qx + 1, by + 2, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.arc(qx, by, r, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = '#2a2220'; ctx.font = `bold ${fs + 6}px Jua, sans-serif`; ctx.fillText('?', qx, by + 1); ctx.font = `${fs}px Jua, "Apple SD Gothic Neo", sans-serif`;
  }
  if (hoverE && !hoverE.gone && hoverE.kind === 'p' && !hoverE.inside && !hoverE.bubble) {
    const e = hoverE, s = toScreen(e.x, e.y, baseY(e) + headH(e));
    const job = e.held ? '하늘을 나는 중' : e.daze > 0 ? '어질어질' : e.kneel > 0 ? '엎드린 중' : TASKNAME[e.task && e.task.type] || '멍때리는 중';
    const txt = `${e.name}${e.age < 1 ? ' (아기)' : ''} · ${job}`;
    const sub = `배고픔 ${Math.round(e.hunger * 100)}% · ${e.love > e.fear ? '❤ 영주님을 따름' : e.fear > .4 ? '😨 영주님을 두려워함' : '🙂 그럭저럭'}`;
    const w1 = Math.max(ctx.measureText(txt).width, ctx.measureText(sub).width * .9) + 18;
    ctx.fillStyle = 'rgba(32,24,20,.88)'; rr(s.x - w1 / 2, s.y - 48, w1, 38, 10); ctx.fill();
    ctx.fillStyle = '#ffe9b8'; ctx.fillText(txt, s.x, s.y - 37);
    ctx.font = `${fs - 2}px Jua, sans-serif`; ctx.fillStyle = '#d9c7ad'; ctx.fillText(sub, s.x, s.y - 21);
  }
  if (ptr && ptr.fine && tool && started && !ended && !gest) {
    ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const holding = tool === 'hand' && act && act.type === 'hold';
    const ic = tool === 'hand' ? (holding ? '🤏' : '✋') : TOOL[tool].ico;
    ctx.save(); ctx.translate(ptr.x + (tool === 'hand' ? 4 : 16), ptr.y - (holding ? 18 : tool === 'hand' ? 12 : 16)); if (tool === 'hand') ctx.rotate(-.2);
    ctx.fillText(ic, 0, 0); ctx.restore();
  }
}

// 집: 구운 빛 입히기, 문, 소품 물리, 텔레비전, 창밖의 눈, 바닥 반사
import * as T from '../vendor/lib.js';
import { G, clamp, lerp, damp, smooth, rnd } from './core.js';
import { U, HOUSE, patchEnv, patchDyn, Trail, blob } from './shade.js';
const C = T.CANNON, PI = Math.PI;
const load = (l, u) => new Promise((a, b) => l.load(u, a, undefined, b));
export const gltf = new T.GLTFLoader(); gltf.setMeshoptDecoder(T.MeshoptDecoder);
export const V = window.ASSET_V || '';
export const url = f => `assets/${f}${V}`;
// glz = gzip으로 한 번 더 누른 glb
export const glb = async n => { const r = await fetch(url(n + '.glz')); if (!r.ok) throw new Error(n + ' ' + r.status); const b = window.DecompressionStream ? await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : (await import('../vendor/gunzip.js')).gunzip(new Uint8Array(await r.arrayBuffer())).buffer; return gltf.parseAsync(b, ''); };

export class House {
  async load(R, onp) {
    this.R = R; const S = this.scene = new T.Scene(), tl = new T.TextureLoader(), sm = R.tier.name === 'high' ? '' : '_s';
    const [L, lv] = await Promise.all([fetch(url('light.json')).then(r => r.json()), fetch(url('level.json')).then(r => r.json())]); this.lv = lv; onp(.05);
    const tx = async (n, srgb) => { const t = await load(tl, url(n + sm + '.webp')); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.anisotropy = 2; return R.polish(t); };
    const atlas = {}; await Promise.all(['kid', 'living', 'kitchen', 'hall'].map(async g => { const [lm, dyn] = await Promise.all([tx('lm_' + g), tx('dyn_' + g)]); atlas[g] = { lm, dyn, s: L[g], hall: g === 'hall' }; onp(.08); }));
    const P = L.probe, dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), pb = P.data.map(dec), n = P.w * P.h, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { a[i * 4 + k] = pb[0][i * 3 + k]; b[i * 4 + k] = pb[k + 1][i]; } a[i * 4 + 3] = b[i * 4 + 3] = 255; }
    const dt = d => { const t = new T.DataTexture(d, P.w, P.h); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }; U.p0.value = dt(a); U.p1.value = dt(b); this.pb = { a, b, w: P.w, h: P.h };
    const [H, pr] = await Promise.all([glb('house'), glb('props')]); onp(.3);
    this.trail = new Trail(R.r, HOUSE, R.tier.name === 'low' ? 1024 : 2048); U.trail.value = this.trail.rt.texture;
    this.groups = {}; this.floorMats = [];
    H.scene.updateMatrixWorld(true);
    { let a, b; H.scene.traverse(o => { if (o.isMesh && o.parent.name === 'H_living') { if (o.material.name === 'photo1') a = o; if (o.material.name === 'photo2') b = o; } }); if (a && b && b.geometry.attributes.normal.getX(0) > 0) { const n = b.geometry.attributes.normal, u = b.geometry.attributes.uv1, w = a.geometry.attributes.uv1; let x = 0, y = 0; for (let i = 0; i < w.count; i++) { x += w.getX(i) / w.count; y += w.getY(i) / w.count; } for (let i = 0; i < n.count; i++) { n.setX(i, -n.getX(i)); u.setXY(i, x, y); } } }   // 벽 쪽을 보고 구워져 까맣던 액자를 옆 액자의 빛으로 밝힌다
    H.scene.traverse(o => { if (!o.isMesh) return; let p = o; while (p.parent && !/^H_/.test(p.name)) p = p.parent; const g = p.name.replace('H_', ''); (this.groups[g] = this.groups[g] || []).push(o);
      const m0 = o.material, name = m0.name; [m0.map, m0.normalMap, m0.roughnessMap].forEach(t => t && (t.anisotropy = name === 'floor' ? 8 : 3));
      if (/^crayon/.test(name)) { o.material = new T.MeshBasicMaterial({ map: m0.map, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }); if (name === 'crayon_home') { this.homeDraw = { value: 1 }; o.material.onBeforeCompile = sh => { sh.uniforms.uK = this.homeDraw; sh.fragmentShader = 'uniform float uK;\n' + sh.fragmentShader.replace(/\}\s*$/, '  gl_FragColor.rgb = mix(vec3(1.), gl_FragColor.rgb, uK);\n}'); }; } o.castShadow = o.receiveShadow = false; return; }   // 크레파스 낙서는 벽 빛에 곱한다
      if (g === 'free') { const m = o.material = m0.clone(); if (/bulb|star/.test(name)) { m.emissiveIntensity = 3.4; (this.bulbs = this.bulbs || []).push(m); m.color.set(0); } if (name === 'needles') { o.castShadow = false; m.side = T.DoubleSide; this.needles = m; patchDyn(m, { key: 'tree', diff: '{ vec3 q = diffuseColor.rgb; float w = smoothstep(.62, .92, min(q.r, q.b) / max(q.g, .001)); float R = max(.05, .66 * (1. - (vWP.y - .12) / 1.62)), k = clamp(distance(vWP.xz, vec2(8.72, -.82)) / R, 0., 1.); diffuseColor.rgb = mix(q * vec3(.40, .46, .30), q * vec3(.62, .66, .70), w) * mix(.22, 1., k * k); }', out: '{ float dd = distance(vWP, vec3(8.72, vWP.y, -.82)); outgoingLight += diffuseColor.rgb * treeG * vec3(1., .5, .18) * (1.6 - dd * 1.2); }', fpars: 'uniform float treeG;', uniforms: { treeG: this.treeG = { value: 1.2 } } }); } else patchDyn(m); return; }
      const key = g + name; this.mats = this.mats || {}; let m = this.mats[key];
      if (!m) { m = this.mats[key] = m0.clone(); const isF = name === 'floor'; patchEnv(m, atlas[g], isF ? 'floor' : 'env'); if (isF) this.floorMats.push(m); if (/glow_/.test(name)) { m.emissiveIntensity = { glow_warm: 2.6, glow_moon: 1.5, glow_green: 3, glow_strip: 1.6 }[name] || 1.5; m.color.multiplyScalar(.2); } if (m.transparent) { m.depthWrite = false; m.opacity = name === 'ribbed_glass' ? .5 : .14; m.envMapIntensity = 2; } if (name === 'black_gloss') m.envMapIntensity = 1.6; if (g === 'hall' && name === 'black') { m.color.setRGB(.075, .058, .046); m.emissive.setRGB(.011, .008, .006); } if (g === 'hall' && name === 'metal') { m.metalness = .15; m.color.setRGB(.50, .44, .36); m.emissive.setRGB(.035, .028, .021); } }
      o.material = m; o.castShadow = !m.transparent && !/wall|ceil|floor|growth|family|photo|notice/.test(name); o.receiveShadow = !m.transparent; o.matrixAutoUpdate = false; });
    S.add(H.scene); this.root = H.scene;
    this.src = {}; pr.scene.children.slice().forEach(o => { this.src[o.name] = o; o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (!m.material.userData.p) { m.material.userData.p = 1; patchDyn(m.material); if (m.material.transparent) m.material.depthWrite = false; } } }); });
    this.sled(); this.doors(); this.window(tl); this.tv(); this.physics(); this.dust(); this.shafts(); this.setRefl();
  }
  // 벽에 기대 둔 눈썰매: 나무 날 두 개와 가로대, 끄는 끈
  sled() {
    const g = new T.Group(), ca = Math.cos(74 * PI / 180), sa = Math.sin(74 * PI / 180), at = (a, b, z) => new T.Vector3(14.1 - a, -.11 + b * sa + z * ca, -4.98 + b * ca - z * sa), mk = (c, r) => patchDyn(new T.MeshStandardMaterial({ color: c, roughness: r })), wood = mk(0xc98a4b, .55), rope = mk(0xf3e3bf, .95), tube = (p, r, m) => { const o = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 28, r, 8), m); o.castShadow = false; o.receiveShadow = true; g.add(o); };
    for (const s of [-1, 1]) tube([at(s * .145, .01, .05), at(s * .145, .25, .048), at(s * .145, .48, .052), at(s * .145, .58, .085), at(s * .145, .625, .145), at(s * .145, .59, .19)], .0125, wood);
    for (const b of [.10, .24, .38, .52]) tube([at(-.17, b, .062), at(0, b, .064), at(.17, b, .062)], .011, wood);
    tube([at(-.145, .59, .19), at(-.135, .47, .20), at(-.085, .35, .15), at(-.01, .305, .11), at(.07, .34, .13), at(.13, .47, .19), at(.145, .59, .19)], .0055, rope); this.scene.add(g);
  }
  // 상자 라벨. 이야기 중에는 먼지가 못 알아들은 만큼만 보이고, 마지막에 온전히 보인다
  label(full) {
    const en = window.LANG === 'en', key = full + '' + en, K = this.lbl = this.lbl || {}; if (K[key]) return K[key]; const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 420, x = c.getContext('2d'), F = (z, f) => x.font = `${z}px "${f}", Jua, sans-serif`; x.fillStyle = '#fbf3e4'; x.fillRect(0, 0, W, H); x.strokeStyle = '#d9543a'; x.lineWidth = 10; x.beginPath(); x.roundRect(14, 14, W - 28, H - 28, 22); x.stroke(); x.textBaseline = 'middle';
    const noise = (a, b, w, h) => { let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647, q = 16; for (let i = 0; i < w; i += q) for (let j = 0; j < h; j += q) { x.fillStyle = ['#d9543a', '#e98a70', '#f3c3ae', '#b8402a', '#fbf3e4'][r() * 5 | 0]; x.fillRect(a + i, b + j, q, q); } };
    F(en ? 132 : 146, 'Bagel Fat One'); x.fillStyle = '#d9543a'; const a = en ? 'NEW ' : '신형 ', b = en ? 'BATTERY' : '배터리', w = x.measureText(a).width; x.fillText(a, 58, 124); if (full) x.fillText(b, 58 + w, 124); else noise(58 + w, 66, 448, 112);
    F(58, 'Jua'); x.fillStyle = '#5a4636'; if (full) x.fillText(en ? 'Fits 6-year-old robot vacuums' : '로봇청소기 6년형 호환', 62, 250); else noise(62, 224, 560, 48);
    F(70, 'Gaegu'); x.fillStyle = '#3a7fb5'; if (full) x.fillText(en ? 'To  Dusty (먼지)' : '받는 이  먼지', 62, 336); else noise(62, 306, 320, 64);
    const t = K[key] = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  relabel() { this.newbox.traverse(o => { if (o.isMesh && o.material.name === 'p_label') { if (!o.userData.l) { o.material = o.material.clone(); o.userData.l = 1; patchDyn(o.material); } o.material.map = this.label(false); o.material.needsUpdate = true; } }); }
  make(n) { const o = this.src[n].clone(); o.traverse(m => { m.position && (m.frustumCulled = true); }); return o; }
  doors() {
    { // 고양이 방석: 가까이 잡는 장면이 많아 둥글고 폭신하게 덧씌운다
      let nm = null; this.src.sock.traverse(m => { if (m.isMesh && m.material.name === 'p_knit') nm = m.material.normalMap; }); const g = new T.TorusGeometry(.336, .090, 26, 144); g.rotateX(Math.PI / 2); const P = g.attributes.position, v = new T.Vector3(), c = new T.Vector3();
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const a = Math.atan2(v.z, v.x), k = .88 + .14 * Math.pow(Math.abs(Math.sin(a * 5)), .42); c.set(Math.cos(a) * .336, 0, Math.sin(a) * .336); v.sub(c); if (v.y < 0) { const r = Math.hypot(v.x, v.z), q = .09 * Math.pow(r / .09, .3) / (r || 1); v.x *= q; v.z *= q; } v.multiplyScalar(k); v.y *= v.y < 0 ? .64 : .78; v.add(c); P.setXYZ(i, v.x, v.y + .055, v.z); } g.computeVertexNormals();
      const N = g.attributes.normal, w = 145; for (let j = 0; j <= 26; j++) { const A = j * w, B = A + 144, x = N.getX(A) + N.getX(B), y = N.getY(A) + N.getY(B), z = N.getZ(A) + N.getZ(B), l = Math.hypot(x, y, z); N.setXYZ(A, x / l, y / l, z / l); N.setXYZ(B, x / l, y / l, z / l); }
      const m = new T.MeshStandardMaterial({ color: 0x4d759f, roughness: 1 }); if (nm) { m.normalMap = nm.clone(); m.normalMap.wrapS = m.normalMap.wrapT = T.RepeatWrapping; m.normalMap.repeat.set(10, 2); m.normalMap.needsUpdate = true; m.normalScale.set(2, 2); } patchDyn(m); const o = new T.Mesh(g, m); o.position.set(7.15, 0, -3.5); o.castShadow = o.receiveShadow = true; this.scene.add(o); this.bed = o; }
    const S = this.scene, add = (n, x, y, z) => { const p = new T.Group(); p.position.set(x, y, z); p.add(this.make(n)); S.add(p); return p; };
    this.kidDoor = add('kid_door', 3.84, 0, -3.24); this.kidDoor.rotation.y = .16; this.kd = { a: .16, v: 0, max: 1.75 };
    { const tm = new T.MeshStandardMaterial({ color: 0xd9d2c6, roughness: .5 }); patchDyn(tm); for (const [x0, x1, z] of [[9.588, 9.732, -5.206], [9.588, 9.732, -6.494]]) { const m = new T.Mesh(new T.BoxGeometry(x1 - x0, .07, .014), tm); m.position.set((x0 + x1) / 2, .035, z); S.add(m); } }   // 트인 벽 끝의 걸레받이
    this.slide = add('slide_door', 13.252, 0, -5.85); this.lever = add('lever', 13.235, .95, -5.26); this.slideX = 0; this.slide.add(this.lever); this.lever.position.set(-.017, .95, .59); this.lever.rotation.y = 0;
    this.front = add('front_door', 15.36, -.12, -6.24); this.front.rotation.y = .62; this.fridge = add('fridge_door', 8.305, 0, -7.26); this.fridge.rotation.y = 0;
    this.dock = add('dock', 0, 0, -1.75); this.newbox = add('newbox', 11.05, 0, -6.12); this.newbox.rotation.y = -.55; this.ribbon = add('ribbon', 0, 0, 0); this.newbox.add(this.ribbon);
    const bs = [[11.05, -6.12, .82, .76], [.12, -1.75, .42, .5]]; bs.forEach(([x, z, w, d]) => { const b = blob(w, d, .8); b.position.set(x, .002, z); S.add(b); });
    this.solids = this.lv.solids; this.circles = this.lv.circles; this.solids.push({ x0: 10.76, x1: 11.34, z0: -6.5, z1: -5.86, y0: 0, y1: .36, tag: 'newbox' });
    this.slideSolid = { x0: 13.22, x1: 13.29, z0: -5.86, z1: -5.2, y0: 0, y1: 2, tag: 'slide', wall: 1 }; this.solids.push(this.slideSolid);
    this.solids.push({ x0: 7.22, x1: 8.28, z0: -5.26, z1: -4.70, y0: .14, y1: 1.4, tag: 'rack' }, { x0: 0, x1: .11, z0: -1.9, z1: -1.6, y0: 0, y1: .3, tag: 'dock' }, this.frontGate = { x0: 15.5, x1: 15.7, z0: -6.3, z1: -5.3, y0: -.2, y1: 2 });
  }
  window(tl) {
    // 창밖: 번진 아파트 불빛 + 떨어지는 눈
    const c = document.createElement('canvas'), W = c.width = 2048, H = c.height = 1024, x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d1734'); g.addColorStop(.55, '#22365f'); g.addColorStop(1, '#5b6c92'); x.fillStyle = g; x.fillRect(0, 0, W, H); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (const [far, list] of [[1, [[0, 190, 470], [230, 150, 380], [430, 240, 520], [900, 200, 430], [1240, 170, 360], [1500, 230, 500], [1800, 248, 420]]], [0, [[60, 300, 250], [620, 330, 170], [1080, 250, 300], [1420, 350, 120]]]]) for (const [bx, bw, top] of list) {
      const q0 = x.createLinearGradient(0, top, 0, H); q0.addColorStop(0, far ? '#23345c' : '#141d38'); q0.addColorStop(1, far ? '#4a5a82' : '#2c3a5e'); x.fillStyle = q0; x.fillRect(bx, top, bw, H); x.fillStyle = 'rgba(214,226,255,.55)'; x.fillRect(bx, top - 4, bw, 6); const st = far ? 15 : 25, ww = far ? 6 : 13, hh = far ? 6 : 12; for (let y = top + st; y < H; y += st) for (let q = bx + 12; q < bx + bw - ww - 6; q += far ? 13 : 27) { const on = r(); if (on < .3) { x.fillStyle = ['#ffd28a', '#ffe6bd', '#c3d8ff', '#ffb765'][r() * 4 | 0]; x.globalAlpha = far ? .6 : 1; } else { x.fillStyle = far ? '#1c2a4c' : '#0c142a'; x.globalAlpha = .6; } x.fillRect(q, y, ww, hh); x.globalAlpha = 1; } }
    const b = document.createElement('canvas'); b.width = 1024; b.height = 512; const y = b.getContext('2d'); y.filter = 'blur(1.1px)'; y.drawImage(c, 0, 0, 1024, 512); const t = new T.CanvasTexture(b); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const mk = (w, h, px, py, pz) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, color: 0x9fb2da, side: T.DoubleSide })); m.position.set(px, py, pz); m.rotation.y = PI; this.scene.add(m); return m; }; mk(11, 5.5, 6.85, 1.6, 2.6); mk(5, 2.6, 1.7, 1.6, 1.4);
    const N = 900, p = new Float32Array(N * 3), v = new Float32Array(N); for (let i = 0; i < N; i++) { const kid = i % 5 === 0; p[i * 3] = kid ? rnd(.6, 2.8) : rnd(4.2, 9.5); p[i * 3 + 1] = rnd(0, 2.6); p[i * 3 + 2] = rnd(.2, kid ? 1.2 : 2.3); v[i] = rnd(.18, .42); }
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(p, 3)); ge.setAttribute('v', new T.BufferAttribute(v, 1)); ge.boundingSphere = new T.Sphere(new T.Vector3(5, 1, 1), 9);
    this.flake = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: U.time, h: { value: 800 } }, vertexShader: 'attribute float v; uniform float time, h; varying float a; void main(){ vec3 p = position; p.y = mod(p.y - time * v, 2.6); p.x += sin(time * .7 + position.z * 9. + p.y * 2.) * .09; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = h * .0125 / -m.z * (.45 + v * 1.7); a = .8; }', fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.72, .82, 1.) * 1.15, a * smoothstep(.5, .12, d)); }' });
    this.scene.add(new T.Points(ge, this.flake));
    const o = new T.Mesh(new T.PlaneGeometry(2.4, 3), this.outM = new T.ShaderMaterial({ uniforms: { time: U.time }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; uniform float time; float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){ vec3 c = mix(vec3(.95, 1.2, 1.7), vec3(.16, .24, .5), smoothstep(.05, .7, u.y)); for (int k = 0; k < 3; k++) { float s = 9. + float(k) * 7.; vec2 p = u * vec2(1., 1.25) * s + vec2(sin(time * .5 + float(k)) * .4, time * (1.6 + float(k) * .5)); vec2 i = floor(p); vec2 f = fract(p) - .5 - (vec2(hh(i), hh(i + 7.)) - .5) * .6; c += smoothstep(.16, .04, length(f)) * step(.45, hh(i + 3.)) * vec3(1., 1.05, 1.2) * .9; } gl_FragColor = vec4(c, 1.); }` })); o.position.set(16.6, 1, -5.8); o.rotation.y = -PI / 2; this.scene.add(o);
  }
  tv() {
    const c = this.tvc = document.createElement('canvas'); c.width = 512; c.height = 292; this.tvx = c.getContext('2d'); const t = this.tvt = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(1.5, .84), new T.MeshBasicMaterial({ map: t })); m.material.color.setScalar(1.5); m.position.set(9.497, 1.005, -2.68); m.rotation.y = -PI / 2; this.scene.add(m); this.tvN = 0; this.tvL = 1; this.drawTV(0);
  }
  drawTV(t) {   // 홈쇼핑: 신형 로봇청소기 특가. 하필 지금
    const x = this.tvx, k = Math.floor(t / 4.2) % 4, u = t % 4.2, en = window.LANG === 'en', f = (s, w = '') => `${w} ${s}px Jua, sans-serif`; const bg = [['#ffb03a', '#e8452f'], ['#2a6fd1', '#0d2f7a'], ['#f4f1ea', '#cfd8e6'], ['#d1322b', '#7c0f16']][k], g = x.createLinearGradient(0, 0, 512, 292); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); x.fillStyle = g; x.fillRect(0, 0, 512, 292);
    const rob = (X, Y, s) => { x.save(); x.translate(X, Y); x.scale(s, s); x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(0, 34, 96, 16, 0, 0, 7); x.fill(); x.fillStyle = '#15171c'; x.beginPath(); x.roundRect(-90, -16, 180, 44, 20); x.fill(); x.fillStyle = '#2b2f38'; x.beginPath(); x.ellipse(0, -14, 90, 24, 0, 0, 7); x.fill(); x.fillStyle = '#5fe0ff'; x.fillRect(-26, 2, 52, 5); x.restore(); };
    x.textAlign = 'center'; x.fillStyle = k === 2 ? '#1c2a44' : '#fff'; const z = 1 + .03 * Math.sin(u * 6);
    if (k === 0) { x.font = f(64); x.fillText(en ? 'NEW MODEL' : '신형 출시', 256, 84); rob(256, 165, 1.25 * z); x.font = f(30); x.fillText(en ? 'Your old one had a good run' : '구형은 이제 보내주세요', 256, 262); }
    if (k === 1) { x.font = f(44); x.fillText(en ? 'Empties itself' : '스스로 비웁니다', 256, 70); rob(256 + Math.sin(u * 2) * 110, 170, 1); x.font = f(30); x.fillText(en ? 'Never runs away' : '가출하지 않습니다', 256, 262); }
    if (k === 2) { x.font = f(34); x.fillText(en ? 'Trade in your old robot' : '쓰던 로봇청소기 반납하면', 256, 78); x.fillStyle = '#d1322b'; x.font = f(86); x.fillText(en ? '$20 OFF' : '3만원', 256, 176); x.fillStyle = '#1c2a44'; x.font = f(28); x.fillText(en ? 'We will take good care of it. Maybe.' : '좋은 곳으로 갑니다. 아마도', 256, 246); }
    if (k === 3) { x.font = f(74); x.fillStyle = u * 3 % 1 > .5 ? '#ffe14a' : '#fff'; x.fillText(en ? 'LAST CALL' : '마감 임박', 256, 130); x.fillStyle = '#fff'; x.font = f(40); x.fillText('05:00', 256, 200); }
    x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 272, 512, 20); this.tvt.needsUpdate = true; this.tvBase = [1.15, .75, 1.25, .8][k];
  }
  physics() {
    const w = this.w = new C.World({ gravity: new C.Vec3(0, -7.5, 0), allowSleep: true }); w.broadphase = new C.SAPBroadphase(w); w.solver.iterations = 8; const mt = this.pm = new C.Material(); w.addContactMaterial(new C.ContactMaterial(mt, mt, { friction: .35, restitution: .22, contactEquationStiffness: 8e6 }));
    const st = (x0, x1, y0, y1, z0, z1) => { const b = new C.Body({ mass: 0, material: mt }); b.addShape(new C.Box(new C.Vec3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2))); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); w.addBody(b); return b; };
    st(-1, 13.75, -1, 0, -9, 1); st(13.7, 17, -1.12, -.12, -8, -4); this.lv.solids.forEach(s => { const b = st(s.x0, s.x1, Math.max(s.y0, -.12), Math.min(s.y1, 2.2), s.z0, s.z1); s.body = b; }); this.lv.circles.forEach(c => { if (c.tag !== 'catbed') st(c.x - c.r * .8, c.x + c.r * .8, c.y0, Math.min(c.y1, 1), c.z - c.r * .8, c.z + c.r * .8); });
    const tb = new C.Body({ mass: 0, material: mt }); tb.addShape(new C.Cylinder(.52, .52, .04, 20)); tb.position.set(6.35, .357, -1.4); w.addBody(tb);
    const r = this.rb = new C.Body({ mass: 0, type: C.Body.KINEMATIC, material: mt }); r.addShape(new C.Cylinder(.176, .176, .1, 16)); w.addBody(r);
    this.items = [];
    const it = (n, x, y, z, sh, m, ry = 0, off = 0) => { const o = this.make(n), b = new C.Body({ mass: m, material: mt, angularDamping: .35, linearDamping: .22 }); b.addShape(sh); b.position.set(x, y, z); b.quaternion.setFromEuler(0, ry, 0); b.allowSleep = true; b.sleepSpeedLimit = .12; b.sleepTimeLimit = .5; w.addBody(b); this.scene.add(o); const i = { o, b, n, off, home: [x, y, z, ry] }; this.items.push(i); return i; };
    const box = (a, b, c) => new C.Box(new C.Vec3(a / 2, b / 2, c / 2)); let k = 0;
    for (const [x, z, y, a] of [[3.32, -2.6, 0, .2], [3.34, -2.71, 0, -.1], [3.3, -2.86, 0, .5], [3.36, -2.98, 0, .1], [3.33, -2.655, 1, .3], [3.33, -2.92, 1, -.3], [3.33, -2.79, 0, .05], [3.32, -2.79, 1, .12], [3.33, -2.72, 2, .4], [3.32, -2.86, 2, -.2], [3.33, -2.79, 3, .1], [2.6, -2.5, 0, .9], [1.2, -2.7, 0, .3], [3.0, -1.6, 0, 1.2]]) it('block' + k++ % 6, x, .04 + y * .0785, z, box(.078, .078, .078), .05, a);
    it('ball', 2.75, .086, -1.55, new C.Sphere(.085), .07); it('ornament', 8.05, .035, -1.75, new C.Sphere(.034), .03); it('ornament', 7.95, .035, -.62, new C.Sphere(.034), .03);
    this.oranges = []; for (let i = 0; i < 6; i++) { const a = i * 1.257, q = i < 5 ? .062 : 0; this.oranges.push(it('mandarin', 6.27 + Math.cos(a) * q, .437 + (i === 5 ? .05 : 0), -1.48 + Math.sin(a) * q, new C.Sphere(.031), .06)); } this.bowlOn = true; this.oranges.forEach(o => o.b.sleep());
    const sh = (n, x, z, ry, L, y = -.12) => it(n, x, y + .046, z, box(L * .36, .09, L), .35, ry, -.046); sh('sneaker', 14.3, -5.55, .3, .27); sh('sneaker', 14.42, -5.6, .1, .27); sh('sneaker_w', 14.62, -6.12, 1.4, .235); sh('sneaker_w', 14.66, -6.0, 1.8, .235); sh('boot_kid', 14.1, -6.15, .2, .18); sh('boot_kid', 14.21, -6.17, -.1, .18); sh('loafer', 14.85, -5.5, -.3, .28); sh('loafer', 14.98, -5.62, .5, .28); sh('slide', 14.75, -5.82, 1.1, .25);
    this.items.forEach(i => { i.b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > .45 && this.onHit) this.onHit(i, v); }); });
    this.w.step(1 / 60);
  }
  dust() {   // 빛 속을 떠다니는 먼지
    const N = 420, p = new Float32Array(N * 3), s = new Float32Array(N); for (let i = 0; i < N; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); s[i] = Math.random(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1));
    this.mote = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: U.time, c: { value: new T.Vector3() }, h: { value: 800 }, p0: U.p0, p1: U.p1, dR: U.dR, dTV: U.dTV, dB: U.dB, base: U.base }, vertexShader: `attribute float s; uniform float time, h, base; uniform vec3 c, dR, dTV, dB; uniform sampler2D p0, p1; varying vec3 col; varying float a;
      void main(){ vec3 B = vec3(4.4, 1.5, 4.4); vec3 q = position * B + vec3(sin(time * .13 + s * 40.) * .35, sin(time * .09 + s * 70.) * .25, cos(time * .11 + s * 50.) * .35) - vec3(0., time * .008, 0.); q = mod(q - c + B * .5, B) + c - B * .5; q.y = mod(q.y, 1.5); vec2 u = vec2((q.x + .1) / 15.6, (q.z + 8.1) / 8.2); vec3 b = texture2D(p0, u).rgb, d = texture2D(p1, u).rgb; b *= b * 4. * base; d *= d * 4.; col = b + d.r * dR + d.g * dTV + d.b * dB; vec4 m = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; float z = -m.z; gl_PointSize = clamp(h * (.0022 + .0035 * s * s) / z, 1., 26.); a = smoothstep(.12, .5, z) * smoothstep(3.6, 2., z) * (.5 + .5 * sin(time * (.4 + s) + s * 60.)); }`, fragmentShader: 'varying vec3 col; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(col * a * smoothstep(.5, .1, d) * .55, 1.); }' });
    const m = new T.Points(g, this.mote); m.frustumCulled = false; this.scene.add(m);
  }
  shafts() {   // 창에서 비스듬히 떨어지는 달빛
    const mt = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time: U.time }, vertexShader: 'varying vec2 u; varying float z; void main(){ u = uv; vec4 m = modelViewMatrix * vec4(position, 1.); z = -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 u; varying float z; uniform float time; void main(){ float e = smoothstep(0., .22, u.x) * smoothstep(1., .78, u.x); float s = .7 + .3 * sin(u.x * 38. + sin(time * .1) * 3.); gl_FragColor = vec4(vec3(.32, .46, .85) * e * s * smoothstep(0., .16, u.y) * pow(1. - u.y, 1.5) * .05 * smoothstep(.2, 1.4, z), 1.); }' });
    const add = (x, w, top, L) => { const g = new T.BufferGeometry(), dx = .42, dz = -1, dy = -.6, k = L; for (let q = 0; q < 1; q++); const P = []; const T0 = [x, top, .05]; P.push(T0[0], T0[1], T0[2], T0[0] + w, T0[1], T0[2], T0[0] + dx * k, T0[1] + dy * k, T0[2] + dz * k, T0[0] + w + dx * k, T0[1] + dy * k, T0[2] + dz * k); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 2, 1, 1, 2, 3]); const m = new T.Mesh(g, mt); m.renderOrder = 5; this.scene.add(m); };
    for (const t of [2.05, 1.6, 1.1, .6]) for (const x of [4.95, 6.2, 7.58]) add(x, 1.15, t, 3.4); for (const t of [1.9, 1.5, 1.1]) add(.95, 1.5, t, 2.8);
  }
  // 집 안을 한 번 찍어 반사용 환경맵으로
  capture(pos) { const r = this.R.r, rt = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }), c = new T.CubeCamera(.05, 30, rt); c.position.copy(pos); this.scene.add(c); U.reflOn.value = 0; c.update(r, this.scene); const pm = new T.PMREMGenerator(r), t = pm.fromCubemap(rt.texture).texture; this.scene.remove(c); rt.dispose(); this.scene.environment = t; return t; }
  setRefl() {
    const k = this.R.tier.refl; this.floorMats.forEach(m => { m.defines = m.defines || {}; if (k) m.defines.REFL = 1; else delete m.defines.REFL; m.needsUpdate = true; });
    if (k && !this.rfl) { this.rfl = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.rc = new T.PerspectiveCamera(); U.refl.value = this.rfl.texture; }
  }
  reflect(cam) {
    if (!this.R.tier.refl || cam.position.y < .02) { U.reflOn.value = 0; return; } const c = this.rc, r = this.R.r, W = this.R.W, H = this.R.H; this.rfl.setSize(Math.max(4, W * this.R.tier.refl | 0), Math.max(4, H * this.R.tier.refl | 0)); U.res.value.set(W, H);
    // y=0 평면에 비친 카메라. 좌우를 한 번 더 뒤집어 앞뒷면이 유지되게 하고, 셰이더에서 가로를 되돌려 읽는다
    c.matrixAutoUpdate = false; c.projectionMatrix.copy(cam.projectionMatrix); c.matrixWorld.makeScale(1, -1, 1).multiply(cam.matrixWorld).multiply(new T.Matrix4().makeScale(-1, 1, 1)); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.near = cam.near; c.far = cam.far;
    const p = new T.Plane(new T.Vector3(0, 1, 0), -.004).applyMatrix4(c.matrixWorldInverse), cp = new T.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), P = c.projectionMatrix, q = new T.Vector4((Math.sign(cp.x) + P.elements[8]) / P.elements[0], (Math.sign(cp.y) + P.elements[9]) / P.elements[5], -1, (1 + P.elements[10]) / P.elements[14]); cp.multiplyScalar(2 / cp.dot(q)); P.elements[2] = cp.x; P.elements[6] = cp.y; P.elements[10] = cp.z + 1; P.elements[14] = cp.w; c.projectionMatrixInverse.copy(P).invert();
    U.reflOn.value = 0; const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.floorMats.forEach(f => f.visible = false); const hid = (this.noRefl || []).filter(o => o.visible); hid.forEach(o => o.visible = false); r.setRenderTarget(this.rfl); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c); r.setRenderTarget(null); this.floorMats.forEach(f => f.visible = true); hid.forEach(o => o.visible = true); r.shadowMap.autoUpdate = sh; U.reflOn.value = 1;
  }
  light(x, z) { const { a, b, w, h } = this.pb, i = clamp(Math.round((x + .1) / 15.6 * w), 0, w - 1), j = clamp(Math.round((z + 8.1) / 8.2 * h), 0, h - 1), k = (j * w + i) * 4; let s = 0; for (let q = 0; q < 3; q++) { const v = a[k + q] / 255; s += v * v * 4 * [.3, .55, .15][q]; } return s; }
  floorY(x, z) { if (x > 13.75 && z < -4.8) return -.12; for (const r of this.lv.rugs) if (r.r ? (x - r.x) ** 2 + (z - r.z) ** 2 < r.r ** 2 : x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r.h; if (Math.abs(x - 13.25) < .07 && z < -5.2 && z > -6.5) return .02; return 0; }
  roof(x, z) { let h = 9; for (const u of this.lv.under) if (x > u.x0 && x < u.x1 && z > u.z0 && z < u.z1) h = Math.min(h, u.h); return h; }
  // 귤 쏟기
  spill() { if (!this.bowlOn) return; this.bowlOn = false; this.oranges.forEach((o, i) => { o.b.wakeUp(); const a = i * 1.2 + .5; o.b.position.y += .09; o.b.velocity.set(Math.cos(a) * 1.0, .9, Math.sin(a) * 1.0); }); }
  update(dt, rob) {
    const t = G.t; U.time.value = t; this.flake.uniforms.h.value = this.mote.uniforms.h.value = this.R.H;
    if (t - this.tvN > .12) { this.tvN = t; this.drawTV(t); } this.tvL = damp(this.tvL, (this.tvBase || 1) * (.85 + .15 * Math.sin(t * 9) * Math.sin(t * 3.7)), 8, dt); this.lvl = this.lvl || { r: 1, g: 1, s: 0, b: 0 }; const l = this.lvl;
    const tw = l.r * (1 + .06 * Math.sin(t * 2.1) + .04 * Math.sin(t * 5.3)); U.dR.value.setRGB(1, .56, .24).multiplyScalar(tw * 1.05); U.dTV.value.setRGB(.62, .78, 1).multiplyScalar(this.tvL * l.g * .85); U.dS.value.setRGB(1, .82, .58).multiplyScalar(l.s); U.dB.value.setRGB(.9, .96, 1).multiplyScalar(l.b); if (this.treeG) this.treeG.value = tw * 1.1; (this.bulbs || []).forEach((m, i) => m.emissiveIntensity = l.r * (3 + 1.8 * Math.sin(t * 2.2 + i * 2.1)));
    // 방문
    const k = this.kd; k.a += k.v * dt; k.v *= Math.exp(-2.6 * dt); if (k.a > k.max) { k.a = k.max; k.v *= -.25; } if (G.mode === 'play' && k.a > .95) k.open = true; const lo = k.open ? .95 : .05; if (k.a < lo) { k.a = lo; k.v = 0; } this.kidDoor.rotation.y = k.a;
    this.mote.uniforms.c.value.set(rob.x, .5, rob.z);
    if (G.scene !== 'house') return;
    this.rb.velocity.set((rob.x - this.rb.position.x) / Math.max(dt, .004), 0, (rob.z - this.rb.position.z) / Math.max(dt, .004)); const vv = this.rb.velocity, sp = Math.hypot(vv.x, vv.z); if (sp > 4) { this.rb.position.set(rob.x, rob.y + .05, rob.z); vv.set(0, 0, 0); } this.rb.position.y = rob.y + .052;
    this.w.step(1 / 60, dt, 3); for (const i of this.items) { const b = i.b; if (b.position.y < -1) { b.position.set(...i.home.slice(0, 3)); b.velocity.set(0, 0, 0); } i.o.position.copy(b.position); i.o.quaternion.copy(b.quaternion); if (i.off) i.o.translateY(i.off); else if (i.n === 'mandarin') i.o.translateY(-.026); }
  }
}

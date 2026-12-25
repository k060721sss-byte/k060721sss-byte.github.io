// 재질 고치기: 구운 빛 + 깜빡이는 빛 세 갈래 + 라이다 물결 + 먼지 자국 + 바닥 반사
import * as T from '../vendor/lib.js';
import { G } from './core.js';
const PI = Math.PI, LB = 1.65, LD = 1.3 /* 구운 빛을 화면 밝기에 맞추는 배수 */, C = (r, g, b) => new T.Color(r, g, b);
export const U = {
  dR: { value: C(1, .56, .24) }, dTV: { value: C(.6, .75, 1) }, dS: { value: C(1, .82, .6) }, dB: { value: C(.92, .97, 1) }, base: { value: 1 }, heroK: { value: 1 },
  p0: { value: null }, p1: { value: null }, scan: { value: new T.Vector4(0, 0, 0, -1) }, scanA: { value: 0 }, time: { value: 0 },
  trail: { value: null }, refl: { value: null }, reflOn: { value: 0 }, res: { value: new T.Vector2(1, 1) }, envK: { value: 1 }, key: { value: 1 }, low: { value: C(0, 0, 0) }, fillX: { value: C(0, 0, 0) }, fill: { value: C(.085, .095, .125) }, ext: { value: 0 } /* 1이면 마당: 집 빛 격자를 쓰지 않는다 */,
};
export const HOUSE = { x: -.2, z: -8.3, w: 15.8, h: 8.5 };   // 자국 텍스처가 덮는 범위
const SCAN_F = `
  uniform vec4 scan; uniform float scanA;
  vec3 scanLight(vec3 wp, vec3 wn){
    if (scanA < .002) return vec3(0.);
    float d = distance(wp, scan.xyz), R = scan.w; if (d > R + .05) return vec3(0.);
    vec3 an = abs(wn); vec2 p = an.y > .6 ? wp.xz : an.x > an.z ? wp.zy : wp.xy; vec2 g = fract(p * 17.) - .5;
    float px = fwidth(p.x) * 17. + fwidth(p.y) * 17.; float dots = smoothstep(.13 + px * .5, .05, length(g)) * smoothstep(1.4, .3, px) + .1 * smoothstep(.6, 1.6, px);
    float ring = smoothstep(.10, 0., abs(d - R)), tail = exp(-(R - d) * 1.35) * step(d, R);
    return (vec3(.2, .85, 1.) * dots * tail * .62 + vec3(.2, .85, 1.) * ring * .75) * scanA * exp(-d * .05);
  }`;

// 구운 빛을 쓰는 집 재질
export function patchEnv(m, L, kind) {
  m.lightMap = L.lm; m.lightMapIntensity = L.s.base * PI * LB; m.envMapIntensity = 1; m.lightMap.channel = 1;
  const floor = kind === 'floor';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { dyn: { value: L.dyn }, dK: { value: new T.Vector3(L.s.r, L.s.g, L.s.b).multiplyScalar(PI * LD) }, dR: U.dR, dG: L.hall ? U.dS : U.dTV, dB: U.dB, base: U.base, scan: U.scan, scanA: U.scanA, trail: U.trail, refl: U.refl, reflOn: U.reflOn, res: U.res, envK: U.envK, time: U.time, key: U.key, low: U.low });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform sampler2D dyn; uniform vec3 dK, dR, dG, dB, low; uniform float base, envK, time, key; ${floor ? 'uniform sampler2D trail; uniform sampler2D refl; uniform float reflOn; uniform vec2 res; float gClean; float gPoop;' : ''}
      float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y); }
      ${SCAN_F}`);
    f = f.replace('#include <lights_fragment_maps>', `
      irradiance = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity * base;
      { vec3 dt = texture2D(dyn, vLightMapUv).rgb * dK; irradiance += dt.r * dR + dt.g * dG + dt.b * dB + low; float q = max(irradiance.r, max(irradiance.g, irradiance.b)); if (q > 2.) irradiance *= (2. + 1.5 * (1. - exp((2. - q) / 1.5))) / q; vec3 dd = reflectedLight.directDiffuse * key; q = max(dd.r, max(dd.g, dd.b)); if (q > .35) dd *= (.35 + .35 * (1. - exp((.35 - q) / .35))) / q; reflectedLight.directDiffuse = dd; reflectedLight.directSpecular *= key; }   // 창가가 하얗게 날아가지 않게 누른다
      #ifdef USE_ENVMAP
      { float li = dot(irradiance, vec3(.3, .55, .15)); radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * envK * clamp(li * 1.1 + .03, 0., 1.3); }
      #endif`);
    if (floor) {
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 tu = vec2((vWP.x - ${HOUSE.x.toFixed(2)}) / ${HOUSE.w.toFixed(2)}, (vWP.z - ${HOUSE.z.toFixed(2)}) / ${HOUSE.h.toFixed(2)}); vec4 tr = texture2D(trail, tu); gClean = tr.r; gPoop = tr.b;
          float fz = vn(vWP.xz * 7.) * .6 + vn(vWP.xz * 23.) * .4; float dust = (1. - gClean) * (.16 + .22 * fz); dust += (1. - gClean) * smoothstep(.72, .95, vn(vWP.xz * 34.)) * .22 * smoothstep(.45, .8, fz);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .565, .52), dust); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.35, .5, .15))) * vec3(1.07, 1.02, .94), gClean * .82) * mix(1., 1.06, gClean);
          vec2 pq = mat2(.8, .6, -.6, .8) * vWP.xz; float pn = vn(pq * 17.) * .5 + vn(pq.yx * 41. + 7.) * .32 + vn(pq * 97.) * .18; float pm = smoothstep(.40, .52, gPoop + (pn - .5) * .62) * (.86 + .28 * vn(pq * 60.)); gPoop = pm; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.11, .05, .018), clamp(pm, 0., 1.)); }`);
      f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor * .72 + .3, roughnessFactor * .5 + .1, gClean); roughnessFactor = mix(roughnessFactor, .28, gPoop);`);
      f = f.replace('#include <opaque_fragment>', `
        #ifdef REFL
        if (reflOn > .5) { vec2 su = gl_FragCoord.xy / res; vec3 wn = inverseTransformDirection(normal, viewMatrix); su += wn.xz * .035; float lod = clamp(1. + roughnessFactor * 5.2, 0., 6.); vec3 rc = min(textureLod(refl, vec2(1. - su.x, su.y), lod).rgb, vec3(6.)); float fr = .035 + .75 * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.6); outgoingLight += rc * fr * mix(.55, 1.15, gClean) * (1. - gPoop * .5); }
        #endif
        #include <opaque_fragment>`);
    }
    f = f.replace('#include <opaque_fragment>', `outgoingLight += scanLight(vWP, inverseTransformDirection(normal, viewMatrix));\n#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'env' + kind + (m.defines && m.defines.REFL ? 1 : 0);
  return m;
}

// 움직이는 물건: 집 안 빛 격자(프로브)를 읽어 주변과 같은 빛을 받는다
export function patchDyn(m, o = {}) {
  m.envMapIntensity = 1;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { p0: U.p0, p1: U.p1, dR: U.dR, dTV: U.dTV, dS: U.dS, dB: U.dB, base: U.base, heroK: U.heroK, envK: U.envK, fill: U.fill, fillX: U.fillX, ext: U.ext, scan: U.scan, scanA: U.scanA, ...(o.uniforms || {}) });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP, vPI, vPD; uniform sampler2D p0, p1; uniform vec3 dR, dTV, dS, dB; uniform float base, ext, heroK; ${o.vpars || ''}
      vec3 probe(vec2 p){ if (ext > .5) return vec3(0.); vec2 u = vec2((p.x + .1) / 15.6, (p.y + 8.1) / 8.2); vec3 b = texture2D(p0, u).rgb, d = texture2D(p1, u).rgb; b *= b * ${(4 * LB).toFixed(2)} * base${o.hero ? ' * heroK' : ''}; d *= d * ${(4 * LD).toFixed(2)}; return b + d.r * dR + d.g * mix(dTV, dS, smoothstep(9.4, 9.9, p.x)) + d.b * dB; }`)
      .replace('#include <project_vertex>', `${o.vert || ''}\n#include <project_vertex>
        vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vec3 lk = vec3(.3, .55, .15);
        { vec2 c = (modelMatrix * vec4(0., 0., 0., 1.)).xz; c = mix(c, vWP.xz, .6); vPI = probe(c); float e = .28; vPD = vec3(dot(probe(c + vec2(e, 0.)) - probe(c - vec2(e, 0.)), lk), 0., dot(probe(c + vec2(0., e)) - probe(c - vec2(0., e)), lk)) / (dot(vPI, lk) + .02); }`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP, vPI, vPD; uniform float envK, ext; uniform vec3 fill, fillX; ${o.fpars || ''}\n${SCAN_F}`);
    f = f.replace('#include <lights_fragment_maps>', `
      ${o.hero ? '' : '{ vec3 dd = reflectedLight.directDiffuse; float q = max(dd.r, max(dd.g, dd.b)); if (q > .35) reflectedLight.directDiffuse = dd * (.35 + .35 * (1. - exp((.35 - q) / .35))) / q; }'}
      { vec3 wn = inverseTransformDirection(geometryNormal, viewMatrix); vec3 ld = normalize(vec3(clamp(vPD.x, -1.4, 1.4), .75, clamp(vPD.z, -1.4, 1.4))); float w = dot(wn, ld) * .5 + .5; irradiance += vPI * PI * mix(.30, 1.22, w * w) + mix(fill, fillX, ext) * ${o.hero ? '2.2' : '1.'} * (.65 + .35 * wn.y); }
      #ifdef USE_ENVMAP
      { float li = dot(vPI, vec3(.3, .55, .15)) * PI; radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * envK * (clamp(li * 1.2 + .06, 0., 1.4) + ext); }
      #ifdef USE_CLEARCOAT
        clearcoatRadiance += getIBLRadiance(geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness) * envK * (clamp(dot(vPI, vec3(1.)) * 1.2 + .08, 0., 1.4) + ext);
      #endif
      #endif`);
    if (o.frag) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n' + o.frag);
    if (o.diff) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.diff);
    s.fragmentShader = f.replace('#include <opaque_fragment>', `outgoingLight += scanLight(vWP, inverseTransformDirection(normal, viewMatrix)) * .8;\n${o.hero && o.key !== 'fur' ? 'outgoingLight += (vPI * .55 + fill) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * .32;' : ''}${o.out || ''}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dyn' + (o.key || '') + (o.hero ? 'h' : '');
  return m;
}

// 지나간 자리를 칠하는 도화지 (집: 닦인 먼지, 마당: 파인 눈). r=길, g=가장자리, b=참사
export class Trail {
  constructor(r, box, size, w = .172) {
    this.r = r; this.box = box; this.rt = new T.WebGLRenderTarget(size, Math.round(size * box.h / box.w), { depthBuffer: false, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true }); this.rt.texture.anisotropy = 4;
    this.cam = new T.OrthographicCamera(0, 1, 1, 0, -1, 1); this.sc = new T.Scene(); this.w = w;
    this.w0 = w; this.m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { a: { value: new T.Vector2() }, b: { value: new T.Vector2() }, w: { value: w }, k: { value: 1 }, poop: { value: 0 }, bx: { value: new T.Vector4(box.x, box.z, box.w, box.h) } },
      vertexShader: 'varying vec2 p; uniform vec4 bx; uniform vec2 a, b; uniform float w; void main(){ vec2 lo = min(a, b) - w * 2.2, hi = max(a, b) + w * 2.2; p = mix(lo, hi, uv); vec2 n = (p - bx.xy) / bx.zw; gl_Position = vec4(n * 2. - 1., 0., 1.); }',
      fragmentShader: `varying vec2 p; uniform vec2 a, b; uniform float w, k, poop; float hh(vec2 q){ return fract(sin(dot(q, vec2(41.3, 289.1))) * 43758.5); } float vn(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y); }
        void main(){ vec2 d = b - a; float t = clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0., 1.); float l = length(p - a - d * t) + (vn(p * 26.) - .5) * w * .09; float c = smoothstep(w, w * .82, l); float rim = smoothstep(w * .8, w * 1.06, l) * smoothstep(w * 1.75, w * 1.1, l) * (.55 + .75 * vn(p * 15.)); float s = poop * smoothstep(w * .86, w * .22, l); gl_FragColor = vec4(c * k, rim * k, s, 1.); }` });
    const q = new T.Mesh(new T.PlaneGeometry(1, 1), this.m); q.frustumCulled = false; this.sc.add(q); this.clear();
  }
  clear() { const c = new T.Color(); this.r.getClearColor(c); const a = this.r.getClearAlpha(); this.r.setRenderTarget(this.rt); this.r.setClearColor(0, 1); this.r.clear(); this.r.setRenderTarget(null); this.r.setClearColor(c, a); }
  stamp(ax, az, bx, bz, poop = 0, k = 1, w = 0) { const u = this.m.uniforms; u.w.value = w || this.w0; u.a.value.set(ax, az); u.b.value.set(bx, bz); u.poop.value = poop; u.k.value = k; const ac = this.r.autoClear; this.r.autoClear = false; this.r.setRenderTarget(this.rt); this.r.render(this.sc, this.cam); this.r.setRenderTarget(null); this.r.autoClear = ac; }
}

// 발밑 그늘
let blobTex;
export function blob(w, d, a = .75) {
  if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.55, 'rgba(0,0,0,.78)'); g.addColorStop(.8, 'rgba(0,0,0,.26)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); blobTex = new T.CanvasTexture(c); }
  const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, color: 0 })); m.renderOrder = 1; return m;
}
export const hex = h => new T.Color(h);

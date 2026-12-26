// 재질 고치기: 구운 빛 + 깜빡이는 빛 세 갈래 + 라이다 물결 + 먼지 자국 + 바닥 반사
import * as T from '../vendor/lib.js';
import { G } from './core.js';
const PI = Math.PI, LB = 1.65, LD = 1.3 /* 구운 빛을 화면 밝기에 맞추는 배수 */, C = (r, g, b) => new T.Color(r, g, b);
export const U = { vh: { value: 720 },
  dR: { value: C(1, .56, .24) }, dTV: { value: C(.6, .75, 1) }, dS: { value: C(1, .82, .6) }, dB: { value: C(.92, .97, 1) }, base: { value: 1 }, heroK: { value: 1 },
  p0: { value: null }, p1: { value: null }, scan: { value: new T.Vector4(0, 0, 0, -1) }, scanA: { value: 0 }, occ: { value: new T.Vector4() }, chr: { value: [new T.Vector4(), new T.Vector4()] }, time: { value: 0 },
  trail: { value: null }, refl: { value: null }, reflOn: { value: 0 }, res: { value: new T.Vector2(1, 1) }, envK: { value: 1 }, key: { value: 1 }, low: { value: C(0, 0, 0) }, fillX: { value: C(0, 0, 0) }, fill: { value: C(.085, .095, .125) }, ext: { value: 0 } /* 1이면 마당: 집 빛 격자를 쓰지 않는다 */,
};
export const HOUSE = { x: -.2, z: -8.3, w: 15.8, h: 8.5 };   // 자국 텍스처가 덮는 범위
const SCAN_F = `
  uniform vec4 scan, occ, chr[2]; uniform float scanA;
  // 카메라와 먼지 사이를 가리는 의자 다리나 문틀은 점점이 비운다. 깔개(1.7cm)는 바닥이다
  // 식탁과 의자, 건조대, 탁자, 책상처럼 다리만 있는 가구에서만. 소파나 문짝처럼 속이 찬 것은 뚫지 않고 카메라가 비켜 간다
  bool legs(vec3 p){ return (p.x > 4.9 && p.x < 6.9 && p.z > -6.9 && p.z < -4.8) || (p.x > 7.1 && p.x < 8.4 && p.z > -5.45 && p.z < -4.55) || (p.x > .1 && p.x < 1.36 && p.z < -2.95 && p.z > -3.6 && p.y < .57); }
  void seeThrough(vec3 wp){ if (occ.w < .02 || !legs(wp)) return; for (int i = 0; i < 2; i++) { vec4 c = chr[i]; if (c.w > .01 && wp.y > (c.z > .4 ? .019 : .004) && abs(wp.x - c.x) < c.z && abs(wp.z - c.y) < c.z && !(wp.y > .55 && wp.x > 4.95 && wp.x < 6.8 && wp.z > -6.4 && wp.z < -5.4) && c.w > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }   // 화면 바로 앞 의자는 통째로 비킨다
    if (occ.w < .02 || wp.y < .019 || (wp.x > 12.8 && wp.y < .13)) return; vec3 a = occ.xyz - cameraPosition, q = wp - cameraPosition; float L = length(a), t = dot(q, a) / (L * L); if (t > .84) return; vec3 od = q - a * max(t, 0.); if (od.y < 0.) od.y *= .08; float r = length(od), w = mix(.10, .20, clamp(t, 0., 1.)); float k = t < -.1 ? 0. : smoothstep(w * 1.32, w * 1.16, r) * smoothstep(.84, .77, t) * 1.02; float ql = length(q); k = max(k, smoothstep(.34, .27, ql) * smoothstep(.66, .80, dot(q, a) / (ql * L + 1e-5)) * 1.02) * occ.w; if (k > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }
  vec3 scanLight(vec3 wp, vec3 wn){
    if (scanA < .002) return vec3(0.);
    float d = distance(wp, scan.xyz), R = scan.w; if (d > R + .05) return vec3(0.);
    vec3 an = abs(wn); vec2 p = an.y > .6 ? wp.xz : an.x > an.z ? wp.zy : wp.xy; vec2 g = fract(p * 17.) - .5;
    float px = fwidth(p.x) * 17. + fwidth(p.y) * 17.; float dots = smoothstep(.13 + px * .5, .05, length(g)) * smoothstep(1.4, .3, px) + .1 * smoothstep(.6, 1.6, px);
    float ring = smoothstep(.10, 0., abs(d - R)), tail = exp(-(R - d) * 1.35) * step(d, R);
    return (vec3(.2, .85, 1.) * dots * tail * .62 + vec3(.2, .85, 1.) * ring * .75) * scanA * exp(-d * .05) * smoothstep(.20, .46, d);
  }`;

// 구운 빛을 쓰는 집 재질
// 건조대에 넌 빨래: 세로 주름을 잡고 밑단을 물결지게 한다. 굽지 않고 여기서 얹는다
const RACK = `float rack(vec3 p){ return step(7.2, p.x) * step(p.x, 8.3) * step(-5.27, p.z) * step(p.z, -4.7) * step(.08, p.y) * step(p.y, .86); }
float fold(vec3 p, float e){ float s = p.z > -4.98 ? 1.7 : 4.1, x = p.x + e + .012 * sin(p.y * 9. + s); return (sin(x * 43. + s) * .55 + sin(x * 71. + s * 2.3) * .30 + sin(x * 113. + s) * .15); }`;
const CLOTH_V = `{ vec3 q = (modelMatrix * vec4(transformed, 1.)).xyz; if (rack(q) > 0.) { float h = smoothstep(.80, .30, q.y), sc = length(modelMatrix[0].xyz), a = fold(q, 0.); transformed.z += a * .021 * h / sc; transformed.y += (.016 * sin(q.x * 13. + (q.z > -4.98 ? 1. : 3.)) + a * .009) * h / sc; } }
`;
export function patchEnv(m, L, kind) {
  (L.ms = L.ms || []).push(m); m.lightMap = L.lm; m.lightMapIntensity = L.s.base * PI * LB; m.envMapIntensity = 1; m.lightMap.channel = 1;
  const floor = kind === 'floor', rug = kind === 'rug' || kind === 'rugk';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { dyn: L.ud = L.ud || { value: L.dyn }, dK: { value: new T.Vector3(L.s.r, L.s.g, L.s.b).multiplyScalar(PI * LD) }, dR: U.dR, dG: L.hall ? U.dS : U.dTV, dB: U.dB, base: U.base, scan: U.scan, scanA: U.scanA, occ: U.occ, chr: U.chr, trail: U.trail, refl: U.refl, reflOn: U.reflOn, res: U.res, envK: U.envK, time: U.time, key: U.key, low: U.low });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (kind === 'cloth' ? '\n' + RACK : '')).replace('#include <project_vertex>', (kind === 'cloth' ? CLOTH_V : '') + '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform sampler2D dyn; uniform vec3 dK, dR, dG, dB, low; uniform float base, envK, time, key; ${floor ? 'uniform sampler2D trail; uniform sampler2D refl; uniform float reflOn; uniform vec2 res; float gClean; float gPoop; vec3 gN;' : rug ? 'uniform sampler2D trail;' : ''}
      float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y); }
      ${floor ? 'float ph(vec2 p, float b){ vec2 q = mat2(.8, .6, -.6, .8) * p; return b * (.62 + .76 * (vn(q * 19.) * .66 + vn(q.yx * 47. + 7.) * .28 + vn(q * 120.) * .06)); }' : ''}
      ${SCAN_F}`);
    f = f.replace('#include <lights_fragment_maps>', `
      irradiance = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity * base;
      { vec3 dt = texture2D(dyn, vLightMapUv).rgb * dK; irradiance += dt.r * dR + dt.g * dG + dt.b * dB + low; float q = max(irradiance.r, max(irradiance.g, irradiance.b)); if (q > 2.) irradiance *= (2. + 1.5 * (1. - exp((2. - q) / 1.5))) / q; vec3 dd = reflectedLight.directDiffuse * key; q = max(dd.r, max(dd.g, dd.b)); if (q > .35) dd *= (.35 + .35 * (1. - exp((.35 - q) / .35))) / q; reflectedLight.directDiffuse = dd; reflectedLight.directSpecular *= key; }   // 창가가 하얗게 날아가지 않게 누른다
      #ifdef USE_ENVMAP
      { float li = dot(irradiance, vec3(.3, .55, .15)); radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * envK * clamp(li * 1.1 + .03, 0., 1.3); }
      #endif`);
    if (kind === 'cloth') f = f.replace('#include <map_fragment>', `#include <map_fragment>\n{ vec2 k = vec2(rack(vWP), smoothstep(.80, .42, vWP.y)); if (k.x > 0.) { float a = fold(vWP, 0.), b = fold(vWP, .006); diffuseColor.rgb *= clamp(1. + k.y * (a * .30 + (b - a) * 1.15), .45, 1.4); } }`).replace('#include <opaque_fragment>', `{ float k = rack(vWP); if (k > 0.) { vec3 c = diffuseColor.rgb; float L = dot(outgoingLight, vec3(.33)), want = dot(c, vec3(.33)) * .17; outgoingLight += c * vec3(1.06, .98, .90) * .17 * clamp(1. - L / max(want * 1.6, 1e-4), 0., 1.); } }   /* 천을 뚫고 드는 빛. 안쪽 면이 새까맣지 않게 */\n#include <opaque_fragment>`).replace('void main() {', RACK + '\nvoid main() {');
    // 러그: 털실을 엇갈려 짠 결. 가까이서만 보이고 멀어지면 잦아든다
    if (kind === 'rug') f = f.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 p = vWP.xz / vec2(.0125, .0072); float fw = max(fwidth(p.x), fwidth(p.y)), k = smoothstep(.95, .30, fw), w = floor(p.y); vec2 c = vec2(fract(p.x + .5 * mod(w, 2.)) - .5, fract(p.y) - .5); float h = 1. - dot(c * c, vec2(2.0, 3.0)), n = hh(vec2(w, floor(p.x + .5 * mod(w, 2.)))), b = vn(vWP.xz * 26.) * .6 + vn(vWP.xz * 70.) * .4;
        diffuseColor.rgb *= mix(.94, (.50 + .56 * h + .16 * (c.x * .6 - c.y)) * (.93 + .14 * n), k) * (.94 + .10 * b); }`);
    // 러그에도 지나간 자국이 남는다: 밀고 간 자리는 털이 밝게 눕고, 참사는 실에 배어든다
    if (rug) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n if (rP > .01) normal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), rP * .6));`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .42, rP);`).replace('#include <color_fragment>', `#include <color_fragment>
      float rP = 0.; { vec4 tr = texture2D(trail, vec2((vWP.x - ${HOUSE.x.toFixed(2)}) / ${HOUSE.w.toFixed(2)}, (vWP.z - ${HOUSE.z.toFixed(2)}) / ${HOUSE.h.toFixed(2)})); diffuseColor.rgb *= mix(.93, 1.05, tr.r);
        if (tr.b > .004) { vec2 q = mat2(.8, .6, -.6, .8) * vWP.xz; float n = vn(q * 19.) * .5 + vn(q.yx * 60. + 7.) * .5, h = tr.b * (.55 + .9 * n), tk = smoothstep(.30, .95, h); rP = smoothstep(.06, .46, h); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.19, .092, .036), vec3(.070, .030, .012), tk) * (.55 + .9 * dot(diffuseColor.rgb, vec3(.33)) * (1. - tk) + .35 * n), rP * .94); } }`);
    if (!floor && kind !== 'wall') f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nseeThrough(vWP);');
    if (floor) {
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 tu = vec2((vWP.x - ${HOUSE.x.toFixed(2)}) / ${HOUSE.w.toFixed(2)}, (vWP.z - ${HOUSE.z.toFixed(2)}) / ${HOUSE.h.toFixed(2)}); vec4 tr = texture2D(trail, tu); gClean = tr.r; gPoop = tr.b;
          float fz = vn(vWP.xz * 7.) * .6 + vn(vWP.xz * 23.) * .4; float dust = (1. - gClean) * (.16 + .22 * fz); dust += (1. - gClean) * smoothstep(.72, .95, vn(vWP.xz * 34.)) * .22 * smoothstep(.45, .8, fz);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .565, .52), dust); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.35, .5, .15))) * vec3(1.07, 1.02, .94), gClean * .82) * mix(1., 1.06, gClean);
          if (gPoop > .004) {   // 참사: 솔이 짓이긴 결, 가장자리로 밀린 덩어리, 젖은 윤기
            float e = .006, h0 = ph(vWP.xz, gPoop), hx = ph(vWP.xz + vec2(e, 0.), texture2D(trail, tu + vec2(e / ${HOUSE.w.toFixed(2)}, 0.)).b), hz = ph(vWP.xz + vec2(0., e), texture2D(trail, tu + vec2(0., e / ${HOUSE.h.toFixed(2)})).b);
            gN = normalize(vec3((h0 - hx) * .016, e, (h0 - hz) * .016)); float pm = smoothstep(.07, .44, h0), tk = smoothstep(.30, .95, h0), rl = dot(gN.xz, vec2(-.62, -.55));
            vec3 pc = mix(vec3(.175, .083, .030), vec3(.060, .025, .010), tk) * clamp(1. + rl * .75, .55, 1.6) + vec3(.26, .20, .14) * smoothstep(.22, .60, rl) * tk * .7; diffuseColor.rgb = mix(diffuseColor.rgb, pc, pm * (.80 + .20 * tk)); gPoop = pm; } }`);
      f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (gPoop > .004) normal = normalize(mix(normal, normalize((viewMatrix * vec4(gN, 0.)).xyz), gPoop));');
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
    Object.assign(s.uniforms, { p0: U.p0, p1: U.p1, dR: U.dR, dTV: U.dTV, dS: U.dS, dB: U.dB, base: U.base, heroK: U.heroK, envK: U.envK, fill: U.fill, fillX: U.fillX, ext: U.ext, scan: U.scan, scanA: U.scanA, occ: U.occ, chr: U.chr, ...(o.uniforms || {}) });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP, vPI, vPD; uniform sampler2D p0, p1; uniform vec3 dR, dTV, dS, dB; uniform float base, ext, heroK; ${o.vpars || ''}
      vec3 probe(vec2 p){ if (ext > .5) return vec3(0.); vec2 u = vec2((p.x + .1) / 15.6, (p.y + 8.1) / 8.2); vec3 b = texture2D(p0, u).rgb, d = texture2D(p1, u).rgb; b *= b * ${(4 * LB).toFixed(2)} * base${o.hero ? ' * heroK' : ''}; d *= d * ${(4 * LD).toFixed(2)}; return b + d.r * dR + d.g * mix(dTV, dS, smoothstep(9.4, 9.9, p.x))${o.hero ? ' * mix(1., .58, smoothstep(13.1, 13.9, p.x))' : ''} + d.b * dB; }`)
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
    if (!o.hero) f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nseeThrough(vWP);');
    if (o.frag) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n' + o.frag);
    if (o.diff) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.diff);
    s.fragmentShader = f.replace('#include <opaque_fragment>', `outgoingLight += scanLight(vWP, inverseTransformDirection(normal, viewMatrix)) * .8;\n${o.hero && !/^fur/.test(o.key || '') ? 'outgoingLight += (vPI * .55 + fill) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * .32;' : ''}${o.out || ''}\n#include <opaque_fragment>`);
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
        void main(){ vec2 d = b - a; float t = clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0., 1.); vec2 q1 = mat2(.8, .6, -.6, .8) * p, q2 = mat2(.38, .925, -.925, .38) * p; q1 += (vn(q2 * 3.1) - .5) * .32; q2 += (vn(q1 * 5.3 + 7.) - .5) * .22; /* 격자가 드러나지 않게 돌리고 휜다 */ float l = length(p - a - d * t) + (vn(q1 * 4.1) - .5) * w * .20 + (vn(q2 * 11.) - .5) * w * .09 + (vn(q1 * 29.) - .5) * w * .035; float c = smoothstep(w, w * .74, l); float rim = smoothstep(w * .8, w * 1.06, l) * smoothstep(w * 1.75, w * 1.1, l) * (.34 + .30 * vn(q2 * 9.) + .86 * vn(q1 * 3.3 + 8.)); float s = 0.; if (poop > 1.5) { s = smoothstep(w, w * .7, l); c = 0.; rim *= .45; } else if (poop > .5) { vec2 n = length(d) > 1e-5 ? normalize(d) : vec2(1., 0.); float la = dot(p - a, vec2(-n.y, n.x)) / w, q = l / w; s = smoothstep(1.12, .42, q + (vn(p * 7.) - .5) * .42 + (vn(p * 31.) - .5) * .16) * clamp(.20 + .72 * vn(p * 3.6 + 2.) + .22 * vn(p * 12. + 4.) + .16 * vn(vec2(la * 4. + 9., 3.)), 0., 1.); c = 0.; } gl_FragColor = vec4(c * k, rim * k, s, 1.); }` });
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
// 짧고 곱슬한 양털 껍질 한 겹. k는 0~1 높이, len은 털 길이, n은 1단위에 든 털 뭉치 수
export function fuzzMat(src, k, len, n, A2C, o = {}) {
  const m = src.clone(); m.userData = {}; m.normalMap = null; m.roughness = 1;
  patchDyn(m, { key: 'fuzz' + n + A2C, ...o, uniforms: { sh: { value: k }, flen: { value: len } }, vpars: 'uniform float sh, flen; varying vec3 vR;', vert: 'vR = position; { vec3 nn = normalize(objectNormal); transformed += nn * flen * sh; }',
    fpars: 'varying vec3 vR; uniform float sh; float h3(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }',
    frag: `{ vec3 q = vR * ${n.toFixed(1)}; q += .55 * sin(q.yzx * 1.7 + sh * 2.6) + .35 * sin(q.zxy * 3.1 - sh * 3.4); vec3 i = floor(q), f = fract(q) - .5; float h = h3(i), r = length(f), R0 = .74 * sqrt(max(0., 1.08 - sh * (.62 + .5 * h))), fw = max(max(fwidth(q.x), fwidth(q.y)), fwidth(q.z)); float a = 1. - smoothstep(R0 - .30 - fw * .6, R0 + .04 + fw * .6, r); a = mix(a, 1. - sh * .8, smoothstep(.60, 1.6, fw)); { float ed = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); a *= mix(1., .38, smoothstep(.45, .95, ed) * sh); a += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * .22 * step(.02, a) * step(a, .98); }   /* 옆에서 본 털끝은 옅게 흩어 계단이 지지 않게 */ ${A2C ? 'if (a < .04) discard; diffuseColor.a = a;' : 'if (a < .5) discard;'} diffuseColor.rgb *= mix(.80, 1.10, sh) * (.94 + .1 * h); }` });
  m.alphaToCoverage = A2C; return m;
}

// 그리기: 장면 → 번짐(블룸) → 초점 흐림·색보정까지 한 번에
import * as T from '../vendor/lib.js';
import { clamp, G } from './core.js';
import { U } from './shade.js';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });

export const TIERS = [
  { name: 'low', dpr: 1, msaa: 0, bloom: 3, refl: 0, shadow: 0, dof: 0, fur: 6 },
  { name: 'mid', dpr: 1.4, msaa: 4, bloom: 4, refl: 0, shadow: 512, dof: 0, fur: 9 },
  { name: 'high', dpr: 1.75, msaa: 4, bloom: 5, refl: .5, shadow: 1024, dof: 1, fur: 15 },
];
export const isTouch = matchMedia('(pointer: coarse)').matches;

export class Render {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = false;
    const q = /[?&]q=(low|mid|high)/.exec(location.search);
    this.fixed = !!q; this.tier = q ? TIERS.find(t => t.name === q[1]) : isTouch ? TIERS[1] : TIERS[2];
    this.down = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(24.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 2.2, l); } return c; }
      void main(){ vec3 c = s(vec2(0.)) * .25; c += (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125; c += (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .0625; gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    this.up = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 d = i < 2 ? vec2(float(i) * 2. - 1., 0.) : vec2(0., float(i) * 2. - 5.); c += texture2D(t, vUv + d * px).rgb * 2.; vec2 e = vec2(i < 2 ? -1. : 1., mod(float(i), 2.) * 2. - 1.); c += texture2D(t, vUv + e * px).rgb; } gl_FragColor = vec4(c / 16. * k, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } });
    this.up.blending = T.AdditiveBlending; this.up.transparent = true;
    const u = this.u = { tC: { value: null }, tB: { value: null }, tD: { value: null }, asp: { value: 1 }, res: { value: new T.Vector2() }, near: { value: .02 }, far: { value: 60 }, time: { value: 0 }, toneMappingExposure: { value: 1 },
      focus: { value: 1 }, dof: { value: 0 }, bloom: { value: .5 }, fade: { value: 1 }, fadeC: { value: new T.Color(0, 0, 0) }, glitch: { value: 0 }, mem: { value: 0 }, vig: { value: .42 }, sat: { value: 1.06 }, warm: { value: 0 }, grain: { value: .019 }, slow: { value: 0 }, bars: { value: 0 }, lids: { value: 0 }, barK: { value: .085 } };
    this.fin = pass(`varying vec2 vUv; uniform sampler2D tC, tB; uniform highp sampler2D tD; uniform vec2 res; uniform float asp, near, far, time, focus, dof, bloom, fade, glitch, mem, vig, sat, warm, grain, slow, bars, lids, barK; uniform vec3 fadeC;
      #include <common>
      #include <tonemapping_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float lin(float d){ float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
      void main(){
        vec2 uv = vUv;
        if (glitch > .001) { float b = floor(uv.y * 26.); float n = h(vec2(b, floor(time * 17.))); if (n > 1. - glitch * .45) uv.x += (h(vec2(b, floor(time * 23.))) - .5) * .13 * glitch; uv.y += (h(vec2(floor(time * 11.), 3.)) - .5) * .012 * glitch; }
        vec3 c;
        #ifdef DOF
          float z = lin(texture2D(tD, uv).r); float coc = clamp(abs(z - focus) / max(z, .05) * dof, 0., 1.);
          if (z < focus) coc *= .8;
          if (coc > .06) { c = vec3(0.); float a0 = h(uv * res) * 1.4; float w = 0.; for (int i = 0; i < DOF; i++) { float a = a0 + float(i) * 2.399963; float rr = sqrt((float(i) + .5) / float(DOF)); vec2 o = vec2(cos(a) / asp, sin(a)) * rr * coc * .017; float z2 = lin(texture2D(tD, uv + o).r); float c2 = clamp(abs(z2 - focus) / max(z2, .05) * dof, 0., 1.) * (z2 < focus ? .8 : 1.); float k = z2 > z - .12 ? 1. : clamp((c2 - rr * coc) * 9. + .6, .03, 1.); c += min(textureLod(tC, uv + o, coc * 2.2).rgb, vec3(9.)) * k; w += k; } c /= w; }
          else c = texture2D(tC, uv).rgb;
        #else
          c = textureLod(tC, uv, 0.).rgb;
        #endif
        #ifdef FXAA
          { vec2 px = 1. / res; vec3 LW = vec3(.3, .59, .11); 
            #define TL(o) dot(sqrt(min(textureLod(tC, uv + (o) * px, 0.).rgb, vec3(4.))), LW)
            float lm = dot(sqrt(min(c, vec3(4.))), LW), a = TL(vec2(-1., -1.)), b = TL(vec2(1., -1.)), d = TL(vec2(-1., 1.)), e = TL(vec2(1., 1.)); float mn = min(lm, min(min(a, b), min(d, e))), mx = max(lm, max(max(a, b), max(d, e)));
            if (mx - mn > max(.03, mx * .12)) { vec2 g = vec2(-((a + b) - (d + e)), (a + d) - (b + e)); g = clamp(g / (min(abs(g.x), abs(g.y)) + max((a + b + d + e) * .03, .008)), -8., 8.) * px;
              vec3 A = .5 * (min(textureLod(tC, uv + g * (1. / 3. - .5), 0.).rgb, vec3(4.)) + min(textureLod(tC, uv + g * (2. / 3. - .5), 0.).rgb, vec3(4.))); vec3 B = A * .5 + .25 * (min(textureLod(tC, uv - g * .5, 0.).rgb, vec3(4.)) + min(textureLod(tC, uv + g * .5, 0.).rgb, vec3(4.))); float lb = dot(sqrt(B), LW); c = lb < mn || lb > mx ? A : B; } }
        #endif
        if (glitch > .001) { c.r = textureLod(tC, uv + vec2(.006 * glitch, 0.), 0.).r; c.b = textureLod(tC, uv - vec2(.006 * glitch, 0.), 0.).b; }
        c += texture2D(tB, uv).rgb * bloom;
        vec2 q = (uv - .5) * vec2(mix(1., asp, .35), 1.); float v = dot(q, q); c *= 1. - vig * smoothstep(.12, .85, v * 1.7);
        if (mem > 0.) { float l = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(.018, .05, .085) * (.25 + l * 1.6) , mem * .88); }
        c = AgXToneMapping(c);
        float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, sat), 0.);
        c = pow(c, vec3(1.14)); c *= 1.16;                                   // AgX의 물 빠진 느낌을 조인다
        c = mix(c, c * vec3(1.07, 1., .9), warm); c = mix(c, c * c * (3. - 2. * c), .16);
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c));
        c += (h(uv * res + fract(time) * 91.) - .5) * grain;
        c = mix(c, fadeC, fade); if (lids > 0.) { float q = (vUv.x - .5) * 1.7, e = (1. - lids) * .74 * sqrt(max(0., 1. - q * q * .7)); c *= smoothstep(e + .05, e - .05, abs(vUv.y - .5)); } if (bars > 0. && abs(vUv.y - .5) > .5 - bars * barK) c = vec3(0.);
        gl_FragColor = vec4(c, 1.);
      }`, u);
    this.make();
  }
  // 사진 찍는 동안만 갈아 끼우는 작은 버퍼 한 벌. 돌려놓는 함수를 준다
  album(w, h) {
    const t = this.tier, u = this.u, K = [this.rt, this.bl, this.W, this.H, u.res.value.clone(), u.asp.value]; if (!this.alb || this.alb.t !== t) { if (this.alb) { this.alb.rt.dispose(); this.alb.out.dispose(); this.alb.bl.forEach(x => x.dispose()); } let q = w >> 1, z = h >> 1; this.alb = { t, rt: this.rt.clone(), out: new T.WebGLRenderTarget(w, h, { depthBuffer: false }), bl: this.bl.map(() => { const x = new T.WebGLRenderTarget(Math.max(2, q), Math.max(2, z), { type: T.HalfFloatType, depthBuffer: false }); q >>= 1; z >>= 1; return x; }) }; this.alb.rt.setSize(w, h); }
    const set = (rt, bl, W, H, r, a) => { this.rt = rt; this.bl = bl; this.W = W; this.H = H; u.res.value.copy(r); u.asp.value = a; u.tC.value = rt.texture; u.tB.value = bl[0].texture; u.tD.value = t.dof ? rt.depthTexture : null; }; set(this.alb.rt, this.alb.bl, w, h, new T.Vector2(w, h), w / h); return () => set(...K);
  }
  make() {
    const t = this.tier; this.rt && this.rt.dispose(); (this.bl || []).forEach(x => x.dispose());
    const rt = this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: t.msaa, minFilter: t.dof ? T.LinearMipmapLinearFilter : T.LinearFilter, generateMipmaps: !!t.dof, depthTexture: t.dof ? new T.DepthTexture(4, 4, T.UnsignedIntType) : null });
    this.bl = Array.from({ length: t.bloom }, () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
    this.fin.defines = Object.assign({}, t.dof && { DOF: t.name === 'high' ? 16 : 10 }, !t.msaa && { FXAA: 1 }); this.fin.needsUpdate = true;
    this.u.tC.value = rt.texture; this.u.tB.value = this.bl[0].texture; this.u.tD.value = t.dof ? rt.depthTexture : null;
    this.size();
  }
  // 실제로 그릴 곳(HDR)을 걸어 두고 미리 굽는다. 안 그러면 쓰지도 않을 셰이더가 한 벌 더 생긴다
  compile(what, cam, scene = null) { const r = this.r; if (!r.compileAsync) return Promise.resolve(); r.setRenderTarget(this.rt); const p = r.compileAsync(what, cam, scene); r.setRenderTarget(null); return Promise.race([p, new Promise(q => setTimeout(q, 9000))]).catch(() => {}); }
  // 반사가 아직 없을 때 자리만 채우는 까만 환경 (있고 없고에 따라 셰이더가 달라지므로)
  blankEnv(n) { const rt = new T.WebGLCubeRenderTarget(n, { type: T.HalfFloatType }), t = new T.PMREMGenerator(this.r).fromCubemap(rt.texture).texture; rt.dispose(); return t; }
  // 시작 전에 몇 장 그려 보고, 느리면 한 단계씩 낮춘다 (readPixels로 GPU가 끝나길 기다려 잰다)
  bench(draw) {
    const gl = this.r.getContext(), px = new Uint8Array(4), one = () => { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    try { for (let n = 0; n < 2; n++) { one(); one(); const t = []; for (let i = 0; i < 4; i++) { const a = performance.now(); one(); t.push(performance.now() - a); } const ms = Math.min(...t), i = TIERS.indexOf(this.tier); this.ms = ms; if (ms < 20 || !i) break; this.setTier(ms > 45 ? 0 : i - 1); } } catch (e) {}
  }
  setTier(i) { this.tier = TIERS[clamp(i, 0, 2)]; this.make(); this.onTier && this.onTier(this.tier); }
  size() {
    const w = innerWidth, h = innerHeight, d = this.dprForce || Math.min(devicePixelRatio || 1, this.tier.dpr) * (this.fine && !this.tier.msaa ? 1.4 : 1); this.r.setPixelRatio(d);   /* 위에서 볼 때는 그릴 것이 적으니 낮은 화질도 촘촘히 그린다 */ this.r.setSize(w, h, false);
    const W = this.W = Math.max(2, Math.floor(w * d)), H = this.H = Math.max(2, Math.floor(h * d)); this.rt.setSize(W, H); let a = W >> 1, b = H >> 1; for (const x of this.bl) { x.setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; }
    this.u.res.value.set(W, H); this.u.asp.value = w / h; U.vh.value = H;
  }
  // 구운 빛의 압축 얼룩을 켤 때 한 번 편다. 밝기가 비슷한 이웃끼리만 섞어서 그림자 경계는 남긴다
  polish(t) {
    const w = t.image.width, h = t.image.height, o = { colorSpace: T.SRGBColorSpace, depthBuffer: false, generateMipmaps: false }, m = this.pol = this.pol || pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float st, last;
      void main(){ vec3 c = sqrt(texture2D(t, vUv).rgb), s = c, d; float w = 1., k; for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + st * .37; d = sqrt(texture2D(t, vUv + vec2(cos(a), sin(a)) * px * st).rgb); vec3 e = d - c; k = exp(-dot(e, e) / (.0011 + .0035 * dot(c, c))); s += d * k; w += k; }
        s /= w; if (last > .5) s += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; s = max(s, 0.); gl_FragColor = vec4(s * s, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, st: { value: 1 }, last: { value: 0 } });
    let a = new T.WebGLRenderTarget(w, h, o), b = new T.WebGLRenderTarget(w, h, o); m.uniforms.px.value.set(1 / w, 1 / h); let src = t; for (const st of [15, 8, 4, 2, 1.2]) { m.uniforms.t.value = src; m.uniforms.st.value = st; m.uniforms.last.value = st < 2 ? 1 : 0; this.full(m, a); src = a.texture; [a, b] = [b, a]; }
    this.r.setRenderTarget(null); a.dispose(); t.dispose(); b.texture.anisotropy = t.anisotropy; return b.texture;
  }
  full(m, rt) { quad.material = m; this.r.setRenderTarget(rt); this.r.render(qs, qc); }
  frame(scene, cam, target = null) {
    const r = this.r; r.info.reset(); if (this.lite) { r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = this.odd = !this.odd; }   /* 느린 기기는 그림자를 두 번에 한 번만 새로 */ if (this.pre) this.pre(scene, cam);
    r.setRenderTarget(this.rt); r.setClearColor(0x05070d, 1); r.clear(); r.render(scene, cam);
    let src = this.rt; const D = this.down.uniforms, U = this.up.uniforms;
    this.bl.forEach((b, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.full(this.down, b); src = b; });
    r.autoClear = false; for (let i = this.bl.length - 1; i > 0; i--) { const b = this.bl[i]; U.t.value = b.texture; U.px.value.set(1 / b.width, 1 / b.height); U.k.value = .85; this.full(this.up, this.bl[i - 1]); } r.autoClear = true;
    this.u.near.value = cam.near; this.u.far.value = cam.far; this.u.time.value = G.t % 100; this.full(this.fin, target); r.setRenderTarget(null);
  }
}

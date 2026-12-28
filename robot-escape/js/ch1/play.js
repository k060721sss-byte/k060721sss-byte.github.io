// 1장의 틀: 물건 놓기, 단추, 매 순간 살피기. 장면은 scenes.js, 집 안의 반응은 free.js
import * as T from '../../vendor/lib.js';
import { G, $, clamp, damp, wait, clearWaits, clearTweens, tween } from '../core.js';
import { U } from '../shade.js';
import * as AU from '../audio.js';
import * as SY from './synth.js';
import * as UI from './talk.js';
import { cast } from './folk.js';
import { Things } from './things.js';
import { drawMap } from './map.js';
import { DOOR, DOCK, CHAIR } from './plan.js';
import { dawn, evening, den, deliver } from './scenes.js';
import { Free } from './free.js';

export class Play {
  constructor(o) {
    Object.assign(this, o); cast(this); const H = this.house, S = H.scene;
    H.dock.position.set(13.2, 0, DOCK.z); H.dock.rotation.y = Math.PI; H.solids.push({ x0: 13.09, x1: 13.2, z0: DOCK.z - .15, z1: DOCK.z + .15, y0: 0, y1: .3, tag: 'dock' });
    H.solids.push({ x0: 13.06, x1: 13.3, z0: -6.5, z1: -5.2, y0: .1, y1: 2, tag: 'slide', wall: 1 }, { x0: 13.2, x1: 13.3, z0: -6.5, z1: -5.2, y0: 0, y1: 2, tag: 'slide', wall: 1 });
    this.green = new T.Mesh(new T.SphereGeometry(.009, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(.3, 5, 1.2) })); this.green.position.set(13.08, .2, DOCK.z);
    this.halo = new T.Sprite(new T.SpriteMaterial({ color: new T.Color(.12, 1.5, .4), map: dot(), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); this.halo.scale.setScalar(.34); this.halo.position.set(13.06, .2, DOCK.z); S.add(this.green, this.halo);
    this.gate = { x0: DOOR.x0, x1: DOOR.x1, z0: DOOR.zo - .05, z1: DOOR.zi, y0: 0, y1: 2, tag: 'gate', off: true }; H.solids.push(this.gate); H.circles.push(this.M.c, this.K.c);
    this.box = big(); this.dad.root.add(this.box); this.box.visible = false; this.th = new Things(this); this.free = new Free(this);
    this.cat.at(CHAIR.x, CHAIR.z, .3, CHAIR.y); this.cat.play('loaf', { fade: 0 }); this.cat.fl.value = .02; this.lv = null; this.stage = 'title'; this.quiet = 1;
    const t = this.th, put = (...a) => t.add(...a);
    for (const [x, z] of [[5.30, -.78], [5.42, -1.20], [5.26, -1.62], [5.55, -1.92], [5.62, -.62]]) put('crumb', x, z, x * 9);
    put('mouse', 4.62, -1.05, 1.2); put('sock', 5.20, -2.55, .8); put('band', 9.98, -5.4, .3); put('rice', 6.0, -7.18); put('rice', 7.1, -7.12, 1); put('lego', 2.35, -1.75, .6); put('lego', 1.62, -2.2, 2); put('crayon', 1.15, -1.85, .5);
    put('tape', 10.5, -2.55); put('tape', 11.15, -3.35, 2); put('deer', 10.95, -2.05, .6); this.wrap = put('wrap', 11.43, -2.28, -1.35);
  }
  folk() { return [this.mom, this.dad, this.kid]; }
  // 불빛. 새벽, 저녁, 불 끈 거실
  light(n) {
    const H = this.house, L = { dawn: [.10, 0, 0, 0, .34], eve: [.55, 1, .8, .75, 1], night: [.14, 0, 0, 0, .42] }[n]; H.lvl = { r: L[0], g: L[1], s: L[2], b: L[3] }; H.tvOff = !L[1]; H.tvN = -9; U.base.value = L[4]; this.lv = n;
    U.fill.value.setRGB(...(n === 'eve' ? [.085, .095, .125] : [.035, .045, .075]));
  }
  // 문틈으로 빛이 샌다
  leak(v) { const d = this.door; d.leak.opacity = v; d.spill.opacity = v * .8; d.leaks.forEach(o => o.visible = v > 0); }
  title() {
    UI.mode('title'); this.light('eve'); this.leak(0); this.R.u.fade.value = 0; this.rob.place(7.9, -5.7, -1.7); this.rob.mood = 'neutral'; this.rob.update(.01, { floorY: () => 0 }, this.cam);
    this.cam.shot({ p0: [8.65, .3, -5.5], l0: [6.6, .34, -5.95], d: 9, f0: 50 }); this.tent.on(1);
  }
  scene() { UI.mode('scene'); G.control = false; G.input.x = G.input.y = 0; }
  go(cut) { UI.mode('play'); G.control = true; this.cam.follow(cut); }
  async fade(v, d = .6) { const u = this.R.u.fade, a = u.value; await tween(d, k => { u.value = a + (v - a) * k; }); }
  async run(from) {   // from: 시험할 때 중간부터
    clearWaits(); clearTweens(); UI.clear(); SY.make(); UI.cls('nosnd', true); UI.cls('nobin', true); this.den.show(false); this.tent.on(0);
    if (!from) await dawn(this); if (!from || from === 'eve') await evening(this); else { this.light('eve'); this.rob.place(DOCK.x, DOCK.z, DOCK.h); }
    UI.cls('nobin', false); this.den.show(true); this.tent.on(1); this.sofa.visible = true; this.stage = 'free'; this.go(true); this.cam.yaw = this.rob.h; this.free.start(); 
  }
  async enterDen() { this.stage = 'den'; this.met = true; await den(this); this.stage = 'free'; this.free.t0 = G.t; }
  async give() { this.stage = 'give'; this.free.stop(); await deliver(this); }
  end() { UI.mode('end'); this.stage = 'end'; G.control = false; $('#again').onclick = () => location.reload(); }

  gulp() { if (!G.control || this.stage !== 'free' && this.stage !== 'follow') return; const i = this.th.gulp(); if (i) this.free.ate(i); }
  spit(n) { if (!G.control || this.stage !== 'free' && this.stage !== 'follow') return; const i = this.th.spit(n); if (i) this.free.spat(i); }
  beep(k) {
    if (document.body.classList.contains('nosnd') || G.t < (this.bt || 0)) return; this.bt = G.t + 1.6; this.rob.mood = k ? 'happy' : 'warn'; const m = this.mt = G.t + 1.5; wait(1.5).then(() => { if (this.mt === m) this.rob.mood = this.mood || 'neutral'; });
    UI.line('먼지', k ? '청소를 시작합니다.' : '장애물이 감지되었습니다.'); if (this.onBeep) this.onBeep(k); else if (this.stage === 'free') this.free.beep(k);
  }
  tap() { UI.poke(); }
  hit(h, b) {
    const v = clamp((h.v || .5) / 1.6), soft = /quilt|mom|kid|gate/.test(h.tag || ''); AU.sfx(soft ? 'cloth' : b ? 'bump_hard' : 'bump_soft', soft ? .4 : .3 + v * .6); if (b) this.cam.shake = Math.max(this.cam.shake, .010);
    if (h.tag === 'kidDoor') this.house.kd.v += h.side * -1.6 * v; if (this.stage === 'free') this.free.hit(h, b);
  }
  update(dt) {
    const r = this.rob; this.door.update(dt); this.tent.update(dt); this.den.update(dt); for (const w of [this.M, this.D, this.K]) w.update(dt); if (this.stage === 'free') this.free.update(dt);
    this.th.update(); $('#bBoost').classList.toggle('cool', r.cool > .25); drawMap(this.house, r, this.door);
    const st = this.stage === 'dawn' || this.stage === 'follow' || this.stage === 'free', wd = this.house.floorY(r.x, r.z) < .005, v = clamp(r.real || 0, 0, 2); this.wood = damp(this.wood ?? 1, wd ? 1 : 0, 9, dt);
    r.slow = this.stuck ? .0001 : this.stage === 'dawn' ? this.weak * (wd ? 1 : .72) : 1; const on = st && G.control ? 1 : 0;
    AU.loop('motor', on * (this.stuck && Math.hypot(G.input.x, G.input.y) > .1 ? .5 : (.05 + .13 * this.wood) + v * (.05 + .42 * this.wood)), this.stuck ? .6 : .74 + .14 * this.wood + v * .32); AU.loop('suction', on * .06, 1);
    const wa = this.water || 0, d = Math.hypot(r.x - 7.8, r.z + 7.3); AU.loop('water', wa * clamp(1.1 - d * .13, .1, 1) * .5); if (this.lv === 'eve' && /play|scene/.test(G.mode)) SY.toon(.34 * clamp(1.15 - Math.hypot(r.x - 9.3, r.z + 2.7) * .12, .12, 1));
  }
  late() { const p = this.cat.root.position; this.cat.bl.position.y = p.y > .1 ? -9 : .003; }
}
function dot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
}
import { mat, box, tex } from './mats.js';
// 이모가 보낸 커다란 상자
function big() {
  const g = new T.Group(), k = mat(0xffffff, .9, { map: tex(256, 256, (x, w, h) => { x.fillStyle = '#c39a68'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(90,60,30,.10)'; for (let i = 0; i < 60; i++) x.fillRect(0, i * 4.3, w, 1.4); x.fillStyle = 'rgba(236,216,160,.9)'; x.fillRect(w * .42, 0, w * .16, h); }) });
  g.add(box(.62, .36, .52, k, 0, 0, 0)); g.position.set(0, .66, .44); return g;
}

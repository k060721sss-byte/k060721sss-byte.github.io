// 1장의 틀: 물건 놓기, 단추, 매 순간 살피기. 장면은 scenes.js, den.js, deliver.js, 집 안의 반응은 free.js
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
import { dawn, evening } from './scenes.js';
import { den } from './den.js';
import { deliver } from './deliver.js';
import { Free } from './free.js';

const PI = Math.PI;
export class Play {
  constructor(o) {
    Object.assign(this, o);
    cast(this);
    const H = this.house,
      S = H.scene;
    H.dock.position.set(13.2, 0, DOCK.z);
    H.dock.rotation.y = Math.PI;
    H.solids.push({ x0: 13.09, x1: 13.2, z0: DOCK.z - 0.15, z1: DOCK.z + 0.15, y0: 0, y1: 0.3, tag: 'dock' });
    H.solids.push(
      { x0: 13.06, x1: 13.3, z0: -6.5, z1: -5.2, y0: 0.1, y1: 2, tag: 'slide', wall: 1 },
      { x0: 13.2, x1: 13.3, z0: -6.5, z1: -5.2, y0: 0, y1: 2, tag: 'slide', wall: 1 },
    );
    this.green = new T.Mesh(
      new T.SphereGeometry(0.009, 12, 8),
      new T.MeshBasicMaterial({ color: new T.Color(0.3, 5, 1.2) }),
    );
    this.green.position.set(13.08, 0.2, DOCK.z);
    this.halo = new T.Sprite(
      new T.SpriteMaterial({
        color: new T.Color(0.12, 1.5, 0.4),
        map: dot(),
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.halo.scale.setScalar(0.34);
    this.halo.position.set(13.06, 0.2, DOCK.z);
    S.add(this.green, this.halo);
    this.gate = { x0: DOOR.x0, x1: DOOR.x1, z0: DOOR.zo - 0.05, z1: DOOR.zi, y0: 0, y1: 2, tag: 'gate', off: true };
    H.solids.push(this.gate);
    H.circles.push(this.M.c, this.K.c);
    this.box = big();
    this.dad.root.add(this.box);
    this.box.visible = false;
    this.th = new Things(this);
    this.free = new Free(this);
    this.cat.at(CHAIR.x, CHAIR.z, 0.3, CHAIR.y);
    this.cat.play('loaf', { fade: 0 });
    this.cat.fl.value = 0.02;
    this.lv = null;
    this.stage = 'title';
    this.quiet = 1;
    const t = this.th,
      put = (...a) => t.add(...a);
    for (const [x, z] of [
      [5.3, -0.78],
      [5.42, -1.2],
      [5.26, -1.62],
      [5.55, -1.92],
      [5.62, -0.62],
    ])
      put('crumb', x, z, x * 9);
    put('mouse', 4.62, -1.05, 1.2);
    put('sock', 5.2, -2.55, 0.8);
    put('band', 9.98, -5.4, 0.3);
    put('rice', 6.0, -7.18);
    put('rice', 7.1, -7.12, 1);
    put('lego', 2.35, -1.75, 0.6);
    put('lego', 1.62, -2.2, 2);
    put('crayon', 1.15, -1.85, 0.5);
    put('tape', 10.5, -2.55);
    put('tape', 11.15, -3.35, 2);
    put('deer', 10.95, -2.05, 0.6);
    this.wrap = put('wrap', 11.43, -2.28, -1.35);
  }
  folk() {
    return [this.mom, this.dad, this.kid];
  }
  // 불빛. 새벽, 저녁, 불 끈 거실
  light(n) {
    const H = this.house,
      L = { dawn: [0.1, 0, 0, 0, 0.34], eve: [0.55, 1, 0.8, 0.75, 1], night: [0.14, 0, 0, 0, 0.42] }[n];
    H.lvl = { r: L[0], g: L[1], s: L[2], b: L[3] };
    H.tvOff = !L[1];
    H.tvN = -9;
    U.base.value = L[4];
    this.lv = n;
    U.fill.value.setRGB(...(n === 'eve' ? [0.085, 0.095, 0.125] : [0.035, 0.045, 0.075]));
  }
  // 문틈으로 빛이 샌다
  leak(v) {
    const d = this.door;
    d.leak.opacity = v;
    d.spill.opacity = v * 0.8;
    d.leaks.forEach(o => (o.visible = v > 0));
  }
  title() {
    UI.mode('title');
    this.light('eve');
    this.leak(0);
    this.R.u.fade.value = 0;
    this.rob.place(7.9, -5.7, -1.7);
    this.rob.mood = 'neutral';
    this.rob.update(0.01, { floorY: () => 0 }, this.cam);
    this.cam.shot({ p0: [8.65, 0.3, -5.5], l0: [6.6, 0.34, -5.95], d: 9, f0: 50 });
    this.tent.on(1);
  }
  scene() {
    UI.mode('scene');
    G.control = false;
    G.input.x = G.input.y = 0;
  }
  go(cut) {
    UI.mode('play');
    G.control = true;
    this.cam.follow(cut);
  }
  async fade(v, d = 0.6) {
    const u = this.R.u.fade,
      a = u.value;
    await tween(d, k => {
      u.value = a + (v - a) * k;
    });
  }
  async run(from) {
    // from: 시험할 때 중간부터
    clearWaits();
    clearTweens();
    UI.clear();
    SY.make();
    UI.cls('nosnd', true);
    UI.cls('nobin', true);
    this.den.show(false);
    this.tent.on(0);
    if (!from) await dawn(this);
    if (!from || from === 'eve') await evening(this);
    else {
      this.light('eve');
      this.rob.place(DOCK.x, DOCK.z, DOCK.h);
    }
    UI.cls('nobin', false);
    this.den.show(true);
    this.tent.on(1);
    this.sofa.visible = true;
    this.stage = 'free';
    this.rob.place(12.3, -6.05, -PI / 2);
    this.go(true);
    this.cam.yaw = -PI / 2;
    this.free.start();
  }
  async enterDen() {
    this.stage = 'den';
    this.met = true;
    await den(this);
    this.stage = 'free';
    this.free.t0 = G.t;
  }
  async give() {
    this.stage = 'give';
    this.free.stop();
    await deliver(this);
  }
  end() {
    UI.mode('end');
    this.stage = 'end';
    G.control = false;
    $('#again').onclick = () => location.reload();
  }

  gulp() {
    if (!G.control || (this.stage !== 'free' && this.stage !== 'follow')) return;
    const i = this.th.gulp();
    if (i) this.free.ate(i);
  }
  spit(n) {
    if (!G.control || (this.stage !== 'free' && this.stage !== 'follow')) return;
    const i = this.th.spit(n);
    if (i) this.free.spat(i);
  }
  beep(k) {
    if (document.body.classList.contains('nosnd') || G.t < (this.bt || 0)) return;
    this.bt = G.t + 1.6;
    this.rob.mood = k ? 'happy' : 'warn';
    const m = (this.mt = G.t + 1.5);
    wait(1.5).then(() => {
      if (this.mt === m) this.rob.mood = this.mood || 'neutral';
    });
    UI.line('먼지', k ? '청소를 시작합니다.' : '장애물이 감지되었습니다.');
    if (this.onBeep) this.onBeep(k);
    else if (this.stage === 'free') this.free.beep(k);
  }
  tap() {
    UI.poke();
  }
  hit(h, b) {
    const v = clamp((h.v || 0.5) / 1.6),
      soft = /quilt|mom|kid|gate/.test(h.tag || '');
    AU.sfx(soft ? 'cloth' : b ? 'bump_hard' : 'bump_soft', soft ? 0.4 : 0.3 + v * 0.6);
    if (b) this.cam.shake = Math.max(this.cam.shake, 0.01);
    if (h.tag === 'kidDoor') this.house.kd.v += h.side * -1.6 * v;
    if (this.stage === 'free') this.free.hit(h, b);
  }
  update(dt) {
    const r = this.rob;
    this.door.update(dt);
    this.tent.update(dt);
    this.den.update(dt);
    for (const w of [this.M, this.D, this.K]) w.update(dt);
    if (this.stage === 'free') this.free.update(dt);
    this.th.update();
    $('#bBoost').classList.toggle('cool', r.cool > 0.25);
    drawMap(this.house, r, this.door);
    const st = this.stage === 'dawn' || this.stage === 'follow' || this.stage === 'free',
      wd = this.house.floorY(r.x, r.z) < 0.005,
      v = clamp(r.real || 0, 0, 2);
    this.wood = damp(this.wood ?? 1, wd ? 1 : 0, 9, dt);
    r.slow = this.stuck ? 0.0001 : this.stage === 'dawn' ? this.weak * (wd ? 1 : 0.72) : 1;
    const on = st && G.control ? 1 : 0;
    AU.loop(
      'motor',
      on *
        (this.stuck && Math.hypot(G.input.x, G.input.y) > 0.1
          ? 0.5
          : 0.05 + 0.13 * this.wood + v * (0.05 + 0.42 * this.wood)),
      this.stuck ? 0.6 : 0.74 + 0.14 * this.wood + v * 0.32,
    );
    AU.loop('suction', on * 0.06, 1);
    const wa = this.water || 0,
      d = Math.hypot(r.x - 7.8, r.z + 7.3);
    AU.loop('water', wa * clamp(1.1 - d * 0.13, 0.1, 1) * 0.5);
    if (this.lv === 'eve' && /play|scene/.test(G.mode))
      SY.toon(0.34 * clamp(1.15 - Math.hypot(r.x - 9.3, r.z + 2.7) * 0.12, 0.12, 1));
  }
  late() {
    const p = this.cat.root.position;
    this.cat.bl.position.y = p.y > 0.1 ? -9 : 0.003;
  }
}
function dot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.25, 'rgba(255,255,255,.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
import { mat, box, tex } from './mats.js';
// 이모가 보낸 커다란 상자
function big() {
  const g = new T.Group(),
    k = mat(0xffffff, 0.9, {
      map: tex(256, 256, (x, w, h) => {
        x.fillStyle = '#c39a68';
        x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(90,60,30,.10)';
        for (let i = 0; i < 60; i++) x.fillRect(0, i * 4.3, w, 1.4);
        x.fillStyle = 'rgba(236,216,160,.9)';
        x.fillRect(w * 0.42, 0, w * 0.16, h);
      }),
    });
  g.add(box(0.62, 0.36, 0.52, k, 0, 0, 0));
  g.position.set(0, 0.66, 0.44);
  return g;
}

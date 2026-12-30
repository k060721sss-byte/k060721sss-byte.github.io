// 1장의 틀: 물건 놓기, 단추, 매 순간 살피기. 장면은 s01.js~s12.js, 막힌 것은 puzzle.js
import * as T from '../../vendor/lib.js';
import { G, $, clamp, damp, wait, until, clearWaits, clearTweens } from '../core.js';
import { U } from '../shade.js';
import * as AU from '../audio.js';
import * as SY from './synth.js';
import * as UI from './talk.js';
import { cast } from './folk.js';
import { Things } from './things.js';
import { drawMap } from './map.js';
import { way, wayIn } from './way.js';
import { DOOR, BDOOR, DOCK, inRoom, inBath } from './plan.js';
import { React } from './react.js';
import { Cats } from './cats.js';
import { Teach } from './teach.js';
import { Show } from './show.js';
import { SCENES } from './story.js';
import { mat, box, tex } from './mats.js';

const PI = Math.PI;
export class Play {
  constructor(o) {
    Object.assign(this, o);
    cast(this);
    const H = this.house,
      S = H.scene;
    wayIn(H);
    H.dock.position.set(13.2, 0, DOCK.z);
    H.dock.rotation.y = PI;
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
    // 어른이 문간에 있는 동안 막는 자리
    this.gate = { x0: DOOR.x0, x1: DOOR.x1, z0: DOOR.zo - 0.05, z1: DOOR.zi, y0: 0, y1: 2, tag: 'gate', off: true };
    this.gateK = { x0: 3.8, x1: 3.9, z0: -3.25, z1: -2.45, y0: 0, y1: 2, tag: 'gate', off: true };
    this.gateB = {
      x0: BDOOR.x0,
      x1: BDOOR.x1,
      z0: BDOOR.zi,
      z1: BDOOR.zo + 0.02,
      y0: 0,
      y1: 2,
      tag: 'gate',
      off: true,
    };
    H.solids.push(this.gate, this.gateK, this.gateB);
    for (const w of this.folks) H.circles.push(w.c, ...w.f);
    this.box = big();
    this.dad.root.add(this.box);
    this.box.visible = false;
    this.th = new Things(this);
    this.re = new React(this);
    this.cats = new Cats(this);
    this.teach = new Teach(this);
    this.show = new Show(this);
    this.kdTo = 0;
    this.stage = 'title';
    this.idle = 0;
    this.noise = {};
    this.th.add('sock', 4.75, -2.42, 0.8);
    this.th.add('tape', 10.5, -2.55);
    this.th.add('deer', 10.95, -2.05, 0.6);
    this.th.add('ribbon', 10.85, -3.0, 0.4);
    this.lego = this.th.add('lego', 0.3, -0.3, 0.6);
    this.card = this.th.add('card', 13.13, -2.35, -PI / 2);
    this.card.fix = true;
    this.card.o.rotation.x = -0.12;
  }
  folk() {
    return [this.mom, this.dad, this.kid];
  }
  // 불빛. 저녁과 밤. k: 저녁(0)에서 밤(1)까지
  light(k) {
    const L = [0.55, 1, 0.8, 0.75, 1].map((a, i) => a + ([0.12, 0, 0, 0, 0.36][i] - a) * k),
      H = this.house;
    H.lvl = { r: L[0], g: L[1], s: L[2], b: L[3] };
    H.tvOff = L[1] < 0.5;
    U.base.value = L[4];
    this.night = k;
    const c = [0.085, 0.095, 0.125].map((a, i) => a + ([0.035, 0.045, 0.075][i] - a) * k);
    U.fill.value.setRGB(...c);
  }
  title() {
    UI.mode('title');
    this.light(0);
    this.R.u.fade.value = 0;
    this.house.kd.open = false;
    this.house.kd.a = 0.05;
    this.rob.place(7.9, -5.7, -1.7);
    this.rob.mood = 'neutral';
    this.rob.update(0.01, { floorY: () => 0 }, this.cam);
    this.cam.shot({ p0: [8.65, 0.3, -5.5], l0: [6.6, 0.34, -5.95], d: 9, f0: 50 });
    this.tent.on(1);
    this.cats.home(true);
    this.cat.root.visible = false;
  }
  // 이야기 장면: 조작을 멈춘다. id는 장면 이름
  scene(id = '') {
    this.show.begin(id);
    this.eyed = null;
    UI.mode('scene');
    G.control = false;
    G.input.x = G.input.y = 0;
    this.stopDrive();
  }
  // 조작을 돌려준다. 누르고 있던 방향은 그대로 이어진다
  go(cut) {
    const was = this.show.end();
    UI.mode('play');
    G.control = true;
    this.cam.follow(cut || was);
    if (this.again) this.again();
  }
  // from: 시험할 때 몇 번째 장면부터
  async run(from = 1) {
    clearWaits();
    clearTweens();
    UI.clear();
    SY.make();
    this.teach.reset(from);
    this.den.show(false);
    this.tent.on(0);
    this.D.hide();
    this.door.set(0, true);
    this.bdoor.set(0, true);
    this.gift.visible = false;
    G.running = false;
    G.battery = 300;
    this.rob.mood = this.mood = 'neutral';
    if (from > 1) {
      this.th.move(this.lego, 5.9, -2.3);
      SCENES[from - 1].prep(this);
    }
    for (let i = from - 1; i < SCENES.length; i++) {
      this.stage = SCENES[i].id;
      await SCENES[i].run(this);
    }
    this.end();
  }
  end() {
    UI.mode('end');
    this.stage = 'end';
    G.control = false;
    this.scene();
    UI.mode('end');
    $('#again').onclick = () => location.reload();
  }
  // 손을 놓고 있으면 먼지가 하던 일을 스스로 한다. force면 손을 대도 그대로 간다
  drive(x, z, o = {}) {
    const r = this.rob,
      D = (this.drv = { pts: way(r.x, r.z, x, z, 0.2, true), force: o.force, t: G.t });
    const next = () => {
      if (this.drv !== D) return;
      const q = D.pts.shift();
      if (!q) {
        this.stopDrive();
        return;
      }
      r.auto = { x: q[0], z: q[1], v: o.v || 0.5, r: next };
    };
    next();
    return until(() => {
      if (this.drv === D && G.t - D.t > (o.max || 30)) this.stopDrive();
      return this.drv !== D;
    });
  }
  stopDrive() {
    this.drv = null;
    this.rob.auto = null;
  }
  press(id) {
    this.idle = 0;
    this.teach.hit(id);
  }
  gulp() {
    if (!G.control || !this.teach.on.eat) return null;
    this.press('eat');
    const i = this.th.gulp();
    if (i) this.re.ate(i);
    return i;
  }
  spit(n) {
    if (!G.control || !this.teach.on.spit) return null;
    this.press('spit');
    const i = this.th.spit(n);
    if (i) this.re.spat(i);
    return i;
  }
  // 소리 단추. k: 0 멈춤, 1 시작
  beep(k, self) {
    if (!self && (!this.teach.on[k ? 's2' : 's1'] || G.t < (this.bt || 0))) return;
    if (!self) this.press(k ? 's2' : 's1');
    this.bt = G.t + 1.5;
    this.rob.mood = k ? 'happy' : 'warn';
    const m = (this.mt = G.t + 1.5);
    wait(1.5).then(() => {
      if (this.mt === m) this.rob.mood = this.mood || 'neutral';
    });
    UI.line('먼지', k ? '청소를 시작합니다.' : '장애물이 감지되었습니다.');
    if (self) return;
    if (this.onBeep) this.onBeep(k);
    else this.re.beep(k);
  }
  boost() {
    if (!this.teach.on.boost || !G.control) return;
    this.press('boost');
    G.input.boost = true;
  }
  tap() {
    this.idle = 0;
  }
  hit(h, b) {
    const v = clamp((h.v || 0.5) / 1.6),
      soft = /quilt|mom|kid|dad|gate/.test(h.tag || '');
    AU.sfx(soft ? 'cloth' : b ? 'bump_hard' : 'bump_soft', soft ? 0.4 : 0.3 + v * 0.6);
    if (b) this.cam.shake = Math.max(this.cam.shake, 0.01);
    this.lastHit = { tag: h.tag, t: G.t };
    this.re.hit(h, b);
  }
  // 문을 닫는다. 문간에 먼지가 있으면 나갈 때까지 기다린다
  async shut(d, v = 0.7) {
    const r = this.rob,
      z = (d.D.zo + d.D.zi) / 2,
      t = G.t,
      on = () => r.x > d.D.x0 - 0.25 && r.x < d.D.x1 + 0.25 && Math.abs(r.z - z) < 0.27;
    await until(() => {
      if (!on()) return true;
      if (G.t - t > 2.5) r.kick(0, (r.z > z ? 1 : -1) * 0.12);
      return G.t - t > 14;
    });
    d.set(0);
    AU.sfx('bump_soft', v * this.near(d.D.x0 + 0.4, z), 0.7);
  }
  open(d) {
    AU.sfx('door_lever', 0.8 * this.near(d.D.x0 + 0.4, d.D.zo));
    d.set(1.5);
  }
  // 화면에서 먼지 앞쪽의 빈자리. 누가 다가올 때 보이는 데로 온다
  front(d) {
    const r = this.rob,
      y = this.cam.yaw + this.cam.off;
    for (const a of [0.35, -0.35, 0, 0.8, -0.8, 1.3, -1.3, PI]) {
      const x = r.x + Math.sin(y + a) * d,
        z = r.z + Math.cos(y + a) * d;
      if (x > 3.95 && z > -7.4 && !this.th.solid(x, z, 0.14) && !this.th.wall(r.x, r.z, x, z)) return [x, z];
    }
    return [r.x, r.z];
  }
  // 먼지에게 들리는 크기
  near(x, z) {
    return Math.max(0.12, 1 - Math.hypot(this.rob.x - x, this.rob.z - z) * 0.12);
  }
  // 되풀이되는 소리: 도마, 과자, 젓가락
  noises() {
    for (const [k, o] of Object.entries(this.noise)) {
      if (!o || G.t < (o.at || 0)) continue;
      const gap = o.gap || [0.3, 0.42];
      o.at = G.t + gap[0] + Math.random() * (gap[1] - gap[0]);
      if (o.rest && Math.random() < 0.12) o.at += o.rest;
      AU.sfx(k === 'munch' ? 'crunch' : o.s || 'chop', (o.v || 0.6) * this.near(o.x, o.z), o.r || 1);
    }
  }
  // 바싹 대고 들여다보기. 다가가면 보이고, 물러나면 돌아온다
  peep(dt) {
    const o = this.eye,
      r = this.rob;
    if (o && this.eyed !== o && G.mode === 'play' && o.test(r) && this.cam.mode === 'follow') {
      this.eyed = o;
      this.eyeT = 0;
      this.cam.shot({ ...o.shot, d: 1, hand: 0.001 });
    }
    if (!this.eyed) return;
    this.eyeT += dt;
    if (this.eyed !== o || !o.test(r, true)) {
      this.eyed = null;
      if (this.cam.mode === 'shot' && G.mode === 'play') this.cam.follow(true);
    }
  }
  update(dt) {
    const r = this.rob,
      I = G.input,
      k = this.house.kd;
    this.idle = Math.hypot(I.x, I.y) > 0.15 ? 0 : this.idle + dt;
    if (this.drv && !this.drv.force && this.idle === 0) this.stopDrive();
    k.a += Math.sign(this.kdTo - k.a) * Math.min(Math.abs(this.kdTo - k.a), dt * 2.4);
    k.v = 0;
    k.open = false;
    this.door.update(dt);
    this.bdoor.update(dt);
    this.room.visible = this.door.a > 0.01 || inRoom(r.x, r.z) || !!this.eyed;
    this.bath.G.visible = this.bdoor.a > 0.01 || inBath(r.x, r.z);
    this.tent.update(dt);
    this.den.update(dt);
    for (const w of this.folks) w.update(dt);
    this.cats.update(dt);
    this.re.update(dt);
    if (this.tick) this.tick(dt);
    this.th.update();
    this.teach.update();
    this.show.update(dt);
    this.noises();
    this.peep(dt);
    $('#bBoost').classList.toggle('cool', r.cool > 0.25);
    drawMap(this.house, r, this.door, this.bdoor);
    if (inBath(r.x, r.z) && !this.held) {
      // 물바닥에서는 미끄러진다
      const s = Math.max(0, (r.real || 0) - 0.12);
      r.kx = damp(r.kx, r.kx + Math.sin(r.h) * s * 0.16, 9, dt);
      r.kz = damp(r.kz, r.kz + Math.cos(r.h) * s * 0.16, 9, dt);
    }
    // 충전대 불빛은 가까이서 보면 옅다
    this.halo.material.opacity = clamp(this.cam.c.position.distanceTo(this.halo.position) / 4 - 0.1, 0.1, 1);
    this.sounds(dt);
  }
  sounds(dt) {
    const r = this.rob,
      wd = this.house.floorY(r.x, r.z) < 0.005,
      v = clamp(r.real || 0, 0, 2),
      on = G.control && G.mode === 'play' ? 1 : 0;
    this.wood = damp(this.wood ?? 1, wd ? 1 : 0, 9, dt);
    r.slow = this.weak ? this.weak * (wd ? 1 : 0.8) : 1;
    AU.loop(
      'motor',
      on * (0.05 + 0.13 * this.wood + v * (0.05 + 0.42 * this.wood)) * (this.night > 0.5 ? 1.25 : 1),
      0.74 + 0.14 * this.wood + v * 0.32,
    );
    AU.loop('suction', on * 0.06, 1);
    const w = this.water,
      d = w ? Math.hypot(r.x - w[0], r.z - w[1]) : 9;
    AU.loop('water', w ? clamp(1.1 - d * 0.13, 0.1, 1) * 0.42 : 0);
    if (this.night < 0.5 && /play|scene/.test(G.mode))
      SY.toon(0.34 * clamp(1.15 - Math.hypot(r.x - 9.3, r.z + 2.7) * 0.12, 0.12, 1));
  }
  late(dt) {
    for (const w of this.folks) w.late(dt);
    this.cats.late(dt);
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

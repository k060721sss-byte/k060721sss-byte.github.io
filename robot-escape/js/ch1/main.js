// 1장 "상자": 불러오기, 조작, 한 걸음, 그리기
import * as T from '../../vendor/lib.js';
import { G, $, clamp, tickWaits, tickTweens } from '../core.js';
import { Render, TIERS } from '../render.js';
import { U } from '../shade.js';
import { House, glb } from '../house.js';
import { Robot, Cam } from '../robot.js';
import { Cat, Actor } from '../people.js';
import * as AU from '../audio.js';
import { TENT, BDOOR } from './plan.js';
import { buildRoom, buildDoor, cutWall, lightRoom } from './room.js';
import { buildTent, moveChairs } from './tent.js';
import { buildBath, buildTable } from './bath.js';
import { Play } from './play.js';
import { input } from './input.js';
import * as UI from './talk.js';

if (window.PACKURL) T.DefaultLoadingManager.setURLModifier(window.PACKURL); // 파일 하나로 묶었을 때
let R;
try {
  R = new Render($('#c'));
} catch (e) {
  document.body.classList.add('nogl');
  throw e;
}
const house = new House(),
  rob = new Robot(),
  cam = new Cam();
let play = null,
  cat,
  ready = false,
  pr = 0;
const prog = d => {
  pr = Math.min(1, pr + d);
  $('#startB').style.width = pr * 100 + '%';
};
document.body.classList.toggle('muted', AU.A.muted);

const cartoon = {
  // 텔레비전에는 만화가 나온다
  drawTV(t) {
    const x = this.tvx,
      u = t % 9,
      W = 512,
      H = 292;
    x.fillStyle = '#8fd3f0';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) {
      const X = ((i * 170 - ((t * 24) % 680) + 680) % 680) - 80;
      x.beginPath();
      x.ellipse(X, 54 + (i % 2) * 34, 44, 17, 0, 0, 7);
      x.fill();
    }
    x.fillStyle = '#7cbf5a';
    x.fillRect(0, 214, W, 78);
    x.fillStyle = '#5da03f';
    for (let i = 0; i < 9; i++) x.fillRect(((i * 70 - ((t * 130) % 630) + 630) % 630) - 50, 232, 34, 8);
    const jy = Math.abs(Math.sin(t * 5)) * 30,
      a = (X, Y, c, e) => {
        x.fillStyle = c;
        x.beginPath();
        x.roundRect(X - 34, Y - 62, 68, 66, 28);
        x.fill();
        if (e) {
          x.beginPath();
          x.moveTo(X - 30, Y - 52);
          x.lineTo(X - 22, Y - 84);
          x.lineTo(X - 4, Y - 58);
          x.moveTo(X + 30, Y - 52);
          x.lineTo(X + 22, Y - 84);
          x.lineTo(X + 4, Y - 58);
          x.fill();
        }
        x.fillStyle = '#222';
        for (const s of [-1, 1]) {
          x.beginPath();
          x.arc(X + s * 13 + 4, Y - 34, 5, 0, 7);
          x.fill();
        }
      };
    a(170 + Math.sin(t) * 30, 216 - jy, '#f2a23a', 1);
    a(330 + Math.sin(t * 1.3) * 26, 216 - (30 - jy), '#b7a4e0', 0);
    if (u > 7.6) {
      x.fillStyle = '#ffe36b';
      x.beginPath();
      for (let k = 0; k < 20; k++) {
        const r = k % 2 ? 60 : 118,
          q = k * 0.314;
        x.lineTo(256 + Math.cos(q) * r, 130 + Math.sin(q) * r);
      }
      x.fill();
    }
    this.tvt.needsUpdate = true;
    this.tvBase = this.tvOff ? 0 : 0.95;
  },
};
async function boot() {
  R.size();
  cam.size(innerWidth / innerHeight);
  house.drawTV = cartoon.drawTV;
  const [, , c, m, d, k] = await Promise.all([
    house.load(R, x => prog(x)),
    rob.load(),
    Cat.load(house, R.tier.fur),
    glb('mom').then(g => new Actor(g)),
    glb('dad').then(g => new Actor(g)),
    glb('kid').then(g => new Actor(g)),
  ]);
  cat = c;
  prog(0.2);
  await house.fine().catch(() => {});
  await AU.preload(true);
  AU.preload(false);
  const S = house.scene;
  S.updateMatrixWorld(true);
  moveChairs(house);
  cutWall(house);
  const room = buildRoom(S),
    door = buildDoor(S),
    bdoor = buildDoor(S, BDOOR),
    bath = buildBath(S),
    table = buildTable(S),
    tent = buildTent(S);
  house.solids.push(...room.solids, ...tent.solids, ...bath.solids);
  house.solids.push(door.solid, door.leaf, bdoor.solid, bdoor.leaf);
  house.circles.push(...room.legs, ...table.circles, ...bath.circles);
  house.lv.under.push(room.under, table.under, ...tent.under);
  lightRoom(house, 1);
  // 예전 이야기의 상자와 열린 문은 치운다
  house.newbox.visible = false;
  for (let i = house.solids.length - 1; i >= 0; i--)
    if (/newbox|^dock/.test(house.solids[i].tag || '')) house.solids.splice(i, 1);
  house.scene.children.forEach(o => {
    if (
      o.isMesh &&
      o.material.transparent &&
      Math.abs(o.position.x - 11.05) < 0.01 &&
      Math.abs(o.position.z + 6.12) < 0.01
    )
      o.visible = false;
  });
  house.front.rotation.y = 0;
  house.kd.a = 0.05;
  house.kd.open = false;
  rob.setTier(R.tier);
  S.add(rob.root, cat.root);
  const o = { R, house, rob, cam, cat, mom: m, dad: d, kid: k, door, bdoor, bath, table, tent };
  play = new Play({ ...o, room: room.G, gift: room.gift });
  // 엎드린 건우는 뒤통수만 보인다
  cam.folk = () => play.folk().filter(a => a !== play.kid || !(play.K.bow > 0.1));
  cam.scene = () => S;
  cam.bars = () => play.show.bars();
  S.environment = R.blankEnv(128);
  U.envK.value = 0;
  U.trail.value = house.trail.rt.texture;
  play.title();
  step(0.016);
  await R.compile(S, cam.c);
  house.capture(new T.Vector3(6.6, 0.7, -3.2));
  U.envK.value = 1;
  R.pre = (s, q) => house.reflect(q);
  R.onTier = t => {
    house.setRefl();
    rob.setTier(t);
  };
  rob.onHit = (h, b) => play.hit(h, b);
  rob.onBoost = () => {
    AU.sfx('boost', 0.7);
    cam.shake = 0.004;
  };
  rob.onLand = v => AU.sfx('bump_soft', clamp(v * 0.6));
  house.onHit = (i, v) => {
    if (G.mode === 'play') AU.sfx('blocks', clamp(v * 0.3), 1.1);
  };
  play.draw = draw;
  input({ rob, cam, play });
  ready = true;
  prog(1);
  document.body.classList.add('ready');
  if (!R.fixed) R.bench(() => draw());
  window.GAME = { G, R, T, U, AU, UI, house, rob, cam, cat, play, step, draw, TENT };
  const b = $('#start');
  b.disabled = false;
  b.classList.add('go');
  const go = () => {
    if (G.mode !== 'title') return;
    AU.unlock();
    AU.sfx('ui_ok');
    play.run();
  };
  b.onclick = go;
}
const world = () => {
  const l = house.lv;
  return {
    solids: house.solids,
    circles: house.circles,
    camCircles: l.leafy,
    trail: house.trail,
    floorY: (x, z) => (x > 13.7 ? 0 : house.floorY(x, z)),
    roof: (x, z) => house.roof(x, z),
    low: [],
    kd: house.kd,
    screen: l.screen,
    side: 0,
    camD: 0.98,
    camH: 0.42,
  };
};
export function step(dt) {
  if (G.paused) return;
  G.t += dt;
  tickWaits();
  tickTweens(dt);
  play.update(dt);
  if (!play.held) rob.update(dt, world(), cam);
  else rob.eyes();
  cat.update(dt, rob);
  for (const a of [play.mom, play.dad, play.kid]) if (a.root.visible) a.update(dt);
  play.late(dt);
  house.update(dt, rob);
  cam.update(dt, rob, world());
  const o = U.occ.value,
    on = cam.mode === 'follow' && G.mode === 'play';
  o.set(rob.x, rob.y + 0.06, rob.z, on ? 1 : 0);
  UI.update();
}
const draw = () => {
  house.far(cam.c.position, null, G.mode === 'play' && cam.mode === 'follow' ? rob : null);
  R.frame(house.scene, cam.c);
};
let last = 0,
  acc = [];
function loop(t) {
  requestAnimationFrame(loop);
  const raw = (t - last) / 1000;
  last = t;
  if (!ready || document.hidden || window.HOLD) return;
  step(Math.min(0.05, raw || 0.016));
  draw();
  if (!R.fixed && raw < 0.4) {
    acc.push(raw);
    if (acc.length >= 60) {
      acc.sort((a, b) => a - b);
      const med = acc[30],
        i = TIERS.indexOf(R.tier);
      acc = [];
      if (med > 1 / 26 && i > 0) R.setTier(i - 1);
    }
  }
}
addEventListener('resize', () => {
  R.size();
  cam.size(innerWidth / innerHeight);
});
$('#c').addEventListener('webglcontextlost', e => {
  e.preventDefault();
  setTimeout(() => location.reload(), 900);
});
boot()
  .then(() => requestAnimationFrame(loop))
  .catch(e => {
    console.error(e);
    document.body.classList.add('nonet');
  });

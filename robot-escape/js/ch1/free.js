// 집 안을 마음대로 다니는 동안: 엄마의 오가기, 사장님, 틀린 시도에 대한 반응
import { G, wait, until, wrap, damp, pick } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { P, DOOR, CHAIR, inTent, inRoom, atDoor, nearDoor } from './plan.js';
import { ASK, fall } from './scenes.js';

const PI = Math.PI, SOFA = { x: 5.1, z: -1.3 };
const HERE = '어머, 여기 또 흘렸네. 먼지야, 여기!';
export class Free {
  constructor(p) { this.p = p; this.cd = {}; this.on = false; this.eaten = 0; this.st = 'in'; }
  get now() { return this.t1 || 0; }
  // 같은 반응이 겹쳐 나오지 않게
  ready(k, s) { if (G.t < (this.cd[k] || 0)) return false; this.cd[k] = G.t + s; return true; }
  start() {
    const p = this.p; this.on = true; this.t0 = G.t; this.hold = false; this.solved = false; this.rid = (this.rid || 0) + 1; p.gate.off = false; p.M.put(...P.desk, 2.4); this.mom(this.rid); this.catHome(true);
    p.th.onPush = i => { if (i.type === 'mouse') this.bell(); else if (i.type === 'lego' && this.ready('lego', .3)) AU.sfx('rattle', .4); };
  }
  stop() { this.on = false; this.rid++; if (this.p.stuck) this.unstick(); }
  pause(v) { this.hold = v; this.t1 = G.t; this.p.M.halt = v; }
  // 엄마: 안방에서 무언가를 하다가 가끔 부엌에 나온다. 나올 때마다 문을 닫는다
  async mom(id) {
    const p = this.p, { M, door } = p, ok = () => this.on && id === this.rid, rest = s => { const t = G.t; let h = 0; return until(() => { if (this.hold) h += 1 / 60; return !ok() || G.t - t - h > s || (this.rush && G.t - t > 2.5); }); };
    const free = () => until(() => !ok() || !this.hold); let first = true;
    while (ok()) {
      this.st = 'in'; this.rush = false; await rest(first ? 14 : 19); first = false; await free(); if (!ok()) return;
      await M.go([P.inDoor], .8); if (!ok()) return; this.open(); await wait(.5); M.go([P.sill, [DOOR.x0 + .4, -5.40]], .7); await until(() => !ok() || !M.path.length); if (!ok()) return; this.st = 'out';
      if (this.stepOn()) return this.solve(id); await M.go([P.outDoor], .75); if (!ok()) return; this.close();
      const nt = this.notice, more = this.more; this.notice = this.more = false;
      if (nt || more) {
        await this.walk(id, [P.mouth, P.mid, P.low, P.sofa]); if (!ok()) return; M.look(SOFA.x + .2, SOFA.z); if (more) AU.sfx('crunch', .9);
        await this.call(more ? '먼지야! 여기!' : HERE); if (!ok()) return; await wait(2.5); if (!ok()) return; await this.walk(id, [P.low, P.mid, P.kit, P.sink]);
      } else await this.walk(id, [P.mouth, P.kit, P.sink]);
      if (!ok()) return; this.st = 'kit'; M.face(PI); UI.sound('물소리'); p.water = 1; await rest(15); p.water = 0; await free(); if (!ok()) return; this.st = 'back';
      await this.walk(id, [P.kit, P.mouth, [10.42, -5.62]]); if (!ok()) return; if (this.stepOn()) return this.solve(id);
      this.open(); await wait(.5); await M.go([P.sill, P.inDoor], .75); if (!ok()) return; this.close(); await M.go([P.desk], .8); M.face(2.4);
    }
  }
  // 걷다가 부스러기를 보면 먼지를 부른다
  async walk(id, pts) {
    const { M, th } = this.p; let done = false; M.go(pts).then(() => { done = true; });
    while (!done && this.on && id === this.rid) { await until(() => done || !this.on || id !== this.rid || (this.seen = th.out('crumb').find(i => i.say !== i.x + i.z && !i.busy && Math.hypot(i.x - M.x, i.z - M.z) < .42 && Math.hypot(i.x - SOFA.x, i.z - SOFA.z) > 1.4 && !atDoor(i.x, i.z)))); if (done || !this.seen) return; const c = this.seen; c.say = c.x + c.z; M.halt = true; AU.sfx('crunch', .6); await this.call(HERE); await wait(.6); M.halt = this.hold; }
  }
  async call(t) { UI.line('엄마', t); await wait(.7); for (let i = 0; i < 3; i++) { AU.sfx('slipper', .9, 1.25); await wait(.24); } await wait(1.2); }
  stepOn() { return this.p.th.out('crumb').some(i => atDoor(i.x, i.z)); }
  open() { AU.sfx('door_lever', .7 * this.vol()); this.p.door.set(1.5); }
  close() { this.p.door.set(0); AU.sfx('bump_soft', .7 * this.vol(), .7); }
  vol() { const r = this.p.rob; return Math.max(.12, 1 - Math.hypot(r.x - 10.6, r.z + 5.2) * .14); }
  // 넘어가는 장면
  async solve(id) {
    const p = this.p, { M, th } = p; this.solved = true; this.st = 'call'; this.hold = false; M.halt = false; p.den.frozen = false; AU.sfx('crunch', 1); M.look(p.rob.x, p.rob.z); await wait(.8); p.door.set(1.5); p.gate.off = true;
    UI.line('엄마', '아, 진짜. 누가 여기서 과자 먹었어. 먼지야! 이리 와, 여기.'); await wait(2.2); for (let i = 0; i < 4; i++) { AU.sfx('slipper', 1, 1.3); await wait(.2); }
    const g = th.add('crumb', 10.66, -4.74, 1); g.busy = false; th.add('crumb', 10.40, -4.42, 3); await M.go([[10.5, -5.4], P.sill, P.inDoor, P.desk], .8); if (id !== this.rid) return; M.look(10.6, -4.9); this.st = 'room';
    let t = G.t; await until(() => { if (id !== this.rid) return true; if (G.t - t > 13 && !inRoom(p.rob.x, p.rob.z) && !this.hold) { t = G.t; this.call('먼지야! 여기!'); } return inRoom(p.rob.x, p.rob.z); }); if (id !== this.rid) return;
    M.look(p.rob.x, p.rob.z); UI.line('엄마', '여기도. 들어온 김에 침대 밑도 좀 해.'); await wait(2.5); if (id === this.rid) M.look(12.3, -2.4);
  }

  // 삼켰을 때
  ate(i) {
    const p = this.p; if (i.type === 'mouse') this.bell(); if (i.type === 'crumb' && Math.hypot(i.x - SOFA.x, i.z - SOFA.z) < 1.4 && ++this.eaten >= 2 && !this.told) { this.told = true; this.notice = this.rush = true; }
    if (i.type === 'sock') { p.stuck = true; AU.sfx('jingle_error', .5); p.mood = p.rob.mood = 'dizzy'; }
    if (i.type === 'lego') { this.rt = G.t; if (this.on) wait(1.1).then(() => { if (this.on && !this.hold && this.ready('legoSay', 4)) UI.line('엄마', '건우야, 또 먹는다! 핀셋 갖고 와!', { far: !this.close2(2.5) }); }); }
  }
  unstick() { const p = this.p; p.stuck = false; p.mood = p.rob.mood = 'neutral'; const k = p.th.slot.findIndex(i => i && i.type === 'sock'); if (k >= 0) p.th.spit(k); }
  close2(d) { const { M, rob } = this.p; return this.st !== 'in' && Math.hypot(M.x - rob.x, M.z - rob.z) < d; }
  // 뱉었을 때
  spat(i) {
    const p = this.p; if (i.type === 'mouse') this.bell(); if (i.type === 'sock' && !p.th.has('sock')) { p.stuck = false; p.mood = p.rob.mood = 'neutral'; }
    if (p.stage === 'free' && p.met && inTent(i.x, i.z)) { if (i.type === 'wrap') { p.den.down = false; p.give(); } else this.kid(i); }
  }
  // 이불 밑에 엉뚱한 것을 갖다 주면
  async kid(i) {
    const p = this.p, d = p.den; if (d.frozen || d.down || this.kb) return; this.kb = true; const T = { sock: '이거 아빠 거야. 냄새나.', lego: '어, 이거 찾고 있었는데. 근데 이거 말고.', band: '상자에 머리끈이 들었어? 아니지?' }[i.type];
    i.busy = true; await wait(.35); if (!this.on) { i.busy = false; this.kb = false; return; } d.reach(i.x, i.z); await wait(.45); UI.line('건우', T || ASK); await wait(.8);
    if (i.type === 'lego') { p.th.drop(i); d.L.userData.grip(1); AU.sfx('rattle', .6); } else { const tx = Math.min(6.62, i.x + .25), a = [i.x, i.z], tz = Math.max(-6.12, Math.min(-5.7, i.z)); d.reach(tx, tz); AU.sfx('swipe', .4); let k = 0; await until(() => { k = Math.min(1, k + .06); if (!i.in) p.th.move(i, a[0] + (tx - a[0]) * k, a[1] + (tz - a[1]) * k); return k >= 1; }); }
    i.busy = false; await wait(.5); d.rest(); this.kb = false;
  }
  // 소리 단추
  async beep(k) {
    const p = this.p, r = p.rob, d = p.den, id = this.rid, live = () => this.on && id === this.rid && p.stage === 'free', den = inTent(r.x, r.z), dad = Math.hypot(r.x - SOFA.x, r.z - SOFA.z) < 1.35, mom = this.st === 'kit' && Math.hypot(r.x - p.M.x, r.z - p.M.z) < 1.7, dr = this.st === 'in' && nearDoor(r.x, r.z);
    await wait(1.5); if (!live()) return; if (den) {
      if (!k && !d.frozen && !d.down) { d.frozen = true; this.fz = G.t; UI.line('건우', '얼음!'); } else if (k && d.frozen) { d.frozen = false; d.rest(); UI.line('건우', '땡!'); }
    } else if (dr) UI.line('엄마', k ? '먼지야, 거기 아까 했잖아.' : '거기 문이야, 문.', { far: true });
    else if (!k && dad) { await UI.say('건우', '아빠도 얼음!', { far: true }); if (live()) UI.line('아빠', '아빠는 아까부터 얼음이었어.'); }
    else if (!k && mom) { await UI.say('건우', '엄마는 맨날 안 해.', { far: true }); if (live()) UI.line('엄마', '엄마 설거지하잖아. 이따가.'); }
  }
  // 부딪혔을 때
  hit(h, b) {
    const p = this.p; if (h.tag === 'gate') { p.rob.kick(0, -.5); if (this.ready('gate', 3.2)) { AU.sfx('slipper', 1, 1.1); UI.line('엄마', '어어, 지금 말고.'); } }
    if (h.tag === 'door' && this.st === 'in' && this.ready('door', 4)) wait(.5).then(() => { if (this.on && this.st === 'in') UI.line('엄마', '먼지야, 거기 아까 했잖아.', { far: true }); });
    if (p.th.has('lego')) AU.sfx('rattle', .7);
  }

  bell() { AU.sfx('ornament', .35, 1.7); this.ear = G.t; if (this.ready('bellLog', 6)) UI.sound('방울 소리'); }
  catHome(now) { if (!now) return; this.cs = 'sleep'; const c = this.p.cat; c.jump = null; c.state = 'loaf'; c.at(CHAIR.x, CHAIR.z, .3, CHAIR.y); c.play('loaf', { fade: 0 }); }
  catGo(pts, dt, v = .8) {
    const c = this.p.cat, R = c.root, q = pts[0]; if (!q) return true; const dx = q[0] - R.position.x, dz = q[1] - R.position.z, d = Math.hypot(dx, dz); if (d < .05) { pts.shift(); return !pts.length; }
    R.rotation.y += Math.max(-dt * 6, Math.min(dt * 6, wrap(Math.atan2(dx, dz) - R.rotation.y))); const s = Math.min(d, v * dt); R.position.x += dx / d * s; R.position.z += dz / d * s; c.play('walk'); return false;
  }
  // 사장님: 방울 쥐가 안방 문 앞에 있으면 가서 문을 긁는다
  cats(dt) {
    const p = this.p, c = p.cat, m = p.th.list.find(i => i.type === 'mouse'), lure = m && !m.in && !m.busy && atDoor(m.x, m.z) && !this.solved;
    if (this.ear && G.t - this.ear < .5 && this.cs === 'sleep') c.turn('ear_L', 0, 0, 1, Math.sin((G.t - this.ear) * 25) * .5);
    if (this.cs === 'sleep') { if (lure) { this.cs = 'wait'; this.ct = G.t + 1.2; } return; }
    if (this.cs === 'wait') { if (!lure) { this.cs = 'sleep'; return; } if (G.t > this.ct) { this.cs = 'jump'; AU.sfx('meow_1', .5); c.leap(7.62, 0, -6.02, .6, .5, .12).then(() => { this.cs = 'go'; this.cp = [[8.7, -5.9], [10.2, -5.86], [10.42, -5.52]]; }); } return; }
    if (this.cs === 'go') { if (!lure) return this.back(); if (this.catGo(this.cp, dt)) { this.cs = 'dig'; this.dg = 0; this.sc = G.t + .5; this.said = 0; } return; }
    if (this.cs === 'dig') {
      if (!lure) return this.back(); c.root.rotation.y += wrap(.12 - c.root.rotation.y) * Math.min(1, dt * 6); if (this.st !== 'in') { c.play('sit'); return; } c.play('reach'); this.dg += dt; if (G.t > this.sc) { this.sc = G.t + pick([.42, .5, .95]); AU.sfx('scratch', .9 * this.vol(), .9 + Math.random() * .2); }
      if (this.dg > 2.4 && this.said < 3 && this.ready('cat', 9)) { this.said++; UI.sound('문 긁는 소리'); UI.line('엄마', '사장님, 안 돼. 리본 물어.', { far: true }); } return;
    }
    if (this.cs === 'back') { if (this.catGo(this.cp, dt)) { this.cs = 'up'; c.leap(CHAIR.x, CHAIR.y, CHAIR.z, .3, .55, .2).then(() => { this.cs = 'sleep'; c.play('loaf'); }); } }
  }
  back() { this.cs = 'back'; this.cp = [[10.0, -5.86], [8.7, -5.9], [7.62, -6.0]]; }

  update(dt) {
    const p = this.p, r = p.rob, d = p.den, t = G.t; p.gate.off = this.solved || p.door.a < .5; this.cats(dt); if (this.hold) return;
    if (inTent(r.x, r.z) && r.x < 6.6 && this.on) {
      if (!p.met) { this.t1 = t; if (p.stuck) this.unstick(); p.enterDen(); return; }
      if (!this.inn) { this.inn = true; if (!p.th.has('wrap') && this.ready('ask', 40)) UI.line('건우', ASK); }
    } else if (!inTent(r.x, r.z)) this.inn = false;
    if (d.frozen && t - this.fz > 9 && !this.kb) { this.kb = true; fall(p).then(() => { this.kb = false; }); }
    if (p.th.has('lego') && r.real > .15 && t > (this.rt || 0)) { this.rt = t + .34; AU.sfx('rattle', .55, .9 + Math.random() * .25); }
    // 밀어서 이불 밑에 넣은 것도 건우가 본다
    if (p.met && !this.kb) { const i = p.th.list.find(q => q.mv && !q.in && t - q.mv > .8 && inTent(q.x, q.z)); if (i) { i.mv = 0; this.kid(i); } }
    // 안에서 무언가를 하는 소리
    if (this.st === 'in' && !this.solved && nearDoor(r.x, r.z, 2.2) && this.ready('tape', 5.5)) { AU.sfx('tape', .5 * this.vol()); UI.sound('테이프 뜯는 소리'); }
    // 오래 막히면 아빠가 과자를 새로 뜯는다
    if (!this.solved && t - this.t0 > 95 && this.st === 'in') {
      this.t0 = t; this.more = this.rush = true; AU.sfx('paper', .9, .7); UI.sound('과자 봉지 뜯는 소리'); if (p.th.list.filter(i => i.type === 'crumb').length < 12) wait(1).then(() => { for (const q of [[5.36, -.95], [5.48, -1.5], [5.28, -1.95]]) p.th.add('crumb', q[0] + Math.random() * .1, q[1], q[1]); AU.sfx('crunch', .6); });
    }
  }
}

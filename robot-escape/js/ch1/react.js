// 언제든 되는 반응: 얼음과 땡, 부딪힘, 이불 밑에 갖다 준 것
import { G, wait, until } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { inTent, inBath } from './plan.js';

// 이불 틈에 반쯤 걸친 것도 건우 손이 닿는다
export const atGap = (x, z) => inTent(x, z) || (x > 6.8 && x < 7.1 && z > -6.3 && z < -5.5);
export class React {
  constructor(p) {
    this.p = p;
    this.cd = {};
    p.th.onPush = i => {
      if (i.type === 'mouse') p.cats.bell();
      else if (i.type === 'lego' && this.ready('lego', 0.3)) AU.sfx('rattle', 0.4);
    };
  }
  ready(k, s) {
    if (G.t < (this.cd[k] || 0)) return false;
    this.cd[k] = G.t + s;
    return true;
  }
  // 얼음과 땡. 1-2 뒤로는 건우 가까이면 언제든 된다
  beep(k) {
    const p = this.p,
      K = p.K,
      d = p.den,
      den = d.g.visible,
      r = p.rob;
    if (!p.ice) return;
    const near = den ? Math.hypot(r.x - 5.6, r.z + 5.9) < 4.2 : p.kid.root.visible && K.dist() < 2.2;
    if (!near || p.noIce) return;
    wait(1.3).then(() => {
      if (p.noIce || (den ? !d.g.visible : !p.kid.root.visible)) return;
      const f = den ? d.frozen : K.fr;
      if (!k && !f) {
        den ? (d.frozen = true) : K.freeze(true);
        this.fz = G.t;
        UI.line('건우', '얼음!');
        if (den && this.ready('hid', 25))
          wait(1.6).then(() => {
            if (!d.g.visible) return;
            UI.line('엄마', '건우 너 거기 있어?', { far: true });
            d.frozen = false;
            d.rest();
            d.hush = G.t + 4;
          });
      } else if (k && f) this.thaw();
    });
  }
  thaw() {
    const p = this.p;
    if (p.K.fr) p.K.freeze(false);
    if (p.den.frozen) p.den.rest();
    p.den.frozen = false;
  }
  hit(h, b) {
    const p = this.p;
    if (h.tag === 'gate' && p.gateSay) {
      if (this.ready('gate', 4)) UI.line(...p.gateSay);
      p.rob.kick(0, p.rob.z > -5.2 ? 0 : -0.3);
    } else if (/^dad/.test(h.tag || '') && p.box.visible && this.ready('dad', 6))
      UI.line('아빠', '어어, 먼지야. 아빠 넘어져.');
    if (p.onHit) p.onHit(h, b);
    if (p.th.has('lego')) AU.sfx('rattle', 0.7);
  }
  ate(i) {
    const p = this.p;
    i.used = false;
    if (i.type === 'mouse') p.cats.bell();
    if (i.type === 'lego') this.rt = G.t;
    if (p.onAte) p.onAte(i);
  }
  spat(i) {
    const p = this.p;
    if (i.type === 'mouse') p.cats.bell();
    if (p.onSpat) p.onSpat(i);
    if (p.onGive && atGap(i.x, i.z)) this.give(i);
  }
  // 이불 밑에 무엇을 갖다 주면
  async give(i) {
    const p = this.p,
      d = p.den;
    if (this.kb || i.busy2) return;
    this.kb = true;
    i.busy2 = true;
    i.mv = 0;
    await wait(0.4);
    i.busy = true;
    d.reach(i.x, i.z);
    await wait(0.5);
    const keep = await p.onGive(i);
    if (!keep) {
      // 도로 밀어 놓는다. 방울 쥐는 이불 밖까지 내보낸다
      const out = i.type === 'mouse',
        tx = out ? 7.35 : Math.min(6.6, i.x + 0.25),
        tz = Math.max(-6.1, Math.min(-5.72, i.z)),
        a = [i.x, i.z];
      d.reach(Math.min(6.5, tx), tz);
      AU.sfx('swipe', 0.4);
      let k = 0;
      await until(() => {
        k = Math.min(1, k + 0.05);
        if (!i.in) p.th.move(i, a[0] + (tx - a[0]) * k, a[1] + (tz - a[1]) * k);
        return k >= 1;
      });
      if (out) p.cats.bell();
      i.busy = false;
      await wait(0.3);
      d.rest();
    }
    i.busy2 = false;
    this.kb = false;
  }
  update() {
    const p = this.p,
      r = p.rob,
      t = G.t;
    if ((p.K.fr || p.den.frozen) && !p.onBeep && t - (this.fz || 0) > 9) this.thaw();
    if (p.th.has('lego') && r.real > 0.15 && t > (this.rt || 0)) {
      this.rt = t + 0.34;
      AU.sfx('rattle', 0.55, 0.9 + Math.random() * 0.25);
    }
    if (p.th.has('mouse') && r.real > 0.3 && this.ready('mb', 0.6)) p.cats.bell(0.25);
    // 밀어서 이불 밑에 넣은 것도 건우가 본다
    if (p.onGive && !this.kb) {
      const i = p.th.list.find(q => q.mv && !q.in && !q.busy && t - q.mv > 0.8 && atGap(q.x, q.z));
      if (i) this.give(i);
    }
    const w = inBath(r.x, r.z);
    if (w && !this.inb && p.bathSay && this.ready('bath', 30)) UI.line(...p.bathSay);
    this.inb = w;
  }
}

// 틀린 시도에 대한 대답: 이불 밑에 갖다 준 것, 소리 단추, 부딪힘
import { G, wait, until } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { inTent, nearDoor } from './plan.js';
import { ASK } from './den.js';
import { Cats } from './cats.js';

export const PI = Math.PI,
  SOFA = { x: 5.1, z: -1.3 };
// 이불 틈에 반쯤 걸친 것도 건우 손이 닿는다
export const atGap = (x, z) => inTent(x, z) || (x > 6.8 && x < 7.1 && z > -6.3 && z < -5.5);

export class React extends Cats {
  // 이불 밑에 엉뚱한 것을 갖다 주면
  async kid(i) {
    const p = this.p,
      d = p.den;
    if (d.frozen || d.down || this.kb) return;
    this.kb = true;
    const T = {
      sock: '이거 아빠 거야. 냄새나.',
      lego: '어, 이거 찾고 있었는데. 근데 이거 말고.',
      band: '상자에 머리끈이 들었어? 아니지?',
    }[i.type];
    i.busy = true;
    await wait(0.35);
    if (!this.on) {
      i.busy = false;
      this.kb = false;
      return;
    }
    d.reach(i.x, i.z);
    await wait(0.45);
    UI.line('건우', T || ASK);
    await wait(0.8);
    if (i.type === 'lego') {
      p.th.drop(i);
      d.L.userData.grip(1);
      AU.sfx('rattle', 0.6);
    } else {
      const tx = Math.min(6.62, i.x + 0.25),
        a = [i.x, i.z],
        tz = Math.max(-6.12, Math.min(-5.7, i.z));
      d.reach(tx, tz);
      AU.sfx('swipe', 0.4);
      let k = 0;
      await until(() => {
        k = Math.min(1, k + 0.06);
        if (!i.in) p.th.move(i, a[0] + (tx - a[0]) * k, a[1] + (tz - a[1]) * k);
        return k >= 1;
      });
    }
    i.busy = false;
    await wait(0.5);
    d.rest();
    this.kb = false;
  }
  // 소리 단추
  async beep(k) {
    const p = this.p,
      r = p.rob,
      d = p.den,
      id = this.rid,
      live = () => this.on && id === this.rid && p.stage === 'free',
      den = inTent(r.x, r.z),
      dad = Math.hypot(r.x - SOFA.x, r.z - SOFA.z) < 1.35,
      mom = this.st === 'kit' && Math.hypot(r.x - p.M.x, r.z - p.M.z) < 1.7,
      dr = this.st === 'in' && nearDoor(r.x, r.z);
    await wait(1.5);
    if (!live()) return;
    if (den) {
      if (!k && !d.frozen && !d.down) {
        d.frozen = true;
        this.fz = G.t;
        UI.line('건우', '얼음!');
      } else if (k && d.frozen) {
        d.frozen = false;
        d.rest();
        UI.line('건우', '땡!');
      }
    } else if (dr) UI.line('엄마', k ? '먼지야, 거기 아까 했잖아.' : '거기 문이야, 문.', { far: true });
    else if (!k && dad) {
      await UI.say('건우', '아빠도 얼음!', { far: true });
      if (live()) UI.line('아빠', '아빠는 아까부터 얼음이었어.');
    } else if (!k && mom) {
      await UI.say('건우', '엄마는 맨날 안 해.', { far: true });
      if (live()) UI.line('엄마', '엄마 설거지하잖아. 이따가.');
    }
  }
  // 부딪혔을 때
  hit(h, b) {
    const p = this.p;
    if (h.tag === 'gate') {
      p.rob.kick(0, -0.5);
      if (this.ready('gate', 3.2)) {
        AU.sfx('slipper', 1, 1.1);
        UI.line('엄마', '어어, 지금 말고.');
      }
    }
    if (h.tag === 'door' && this.st === 'in' && this.ready('door', 4))
      wait(0.5).then(() => {
        if (this.on && this.st === 'in') UI.line('엄마', '먼지야, 거기 아까 했잖아.', { far: true });
      });
    if (p.th.has('lego')) AU.sfx('rattle', 0.7);
  }
}

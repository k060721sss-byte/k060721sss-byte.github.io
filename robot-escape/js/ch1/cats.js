// 사장님: 의자에서 자다가, 방울 쥐가 있는 문을 긁는다
import { G, wait, wrap, pick } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';
import { CHAIR, atDoor } from './plan.js';

export class Cats {
  bell() {
    AU.sfx('ornament', 0.35, 1.7);
    this.ear = G.t;
    if (this.ready('bellLog', 6)) UI.sound('방울 소리');
  }
  catHome(now) {
    if (!now) return;
    this.cs = 'sleep';
    const c = this.p.cat;
    c.jump = null;
    c.state = 'loaf';
    c.at(CHAIR.x, CHAIR.z, 0.3, CHAIR.y);
    c.play('loaf', { fade: 0 });
  }
  catGo(pts, dt, v = 0.8) {
    const c = this.p.cat,
      R = c.root,
      q = pts[0];
    if (!q) return true;
    const dx = q[0] - R.position.x,
      dz = q[1] - R.position.z,
      d = Math.hypot(dx, dz);
    if (d < 0.05) {
      pts.shift();
      return !pts.length;
    }
    R.rotation.y += Math.max(-dt * 6, Math.min(dt * 6, wrap(Math.atan2(dx, dz) - R.rotation.y)));
    const s = Math.min(d, v * dt);
    R.position.x += (dx / d) * s;
    R.position.z += (dz / d) * s;
    c.play('walk');
    return false;
  }
  // 사장님: 방울 쥐가 안방 문 앞에 있으면 가서 문을 긁는다
  cats(dt) {
    const p = this.p,
      c = p.cat,
      m = p.th.list.find(i => i.type === 'mouse'),
      lure = m && !m.in && !m.busy && atDoor(m.x, m.z) && !this.solved;
    if (this.ear && G.t - this.ear < 0.5 && this.cs === 'sleep')
      c.turn('ear_L', 0, 0, 1, Math.sin((G.t - this.ear) * 25) * 0.5);
    if (this.cs === 'sleep') {
      if (lure) {
        this.cs = 'wait';
        this.ct = G.t + 1.2;
      }
      return;
    }
    if (this.cs === 'wait') {
      if (!lure) {
        this.cs = 'sleep';
        return;
      }
      if (G.t > this.ct) {
        this.cs = 'jump';
        AU.sfx('meow_1', 0.5);
        c.leap(7.62, 0, -6.02, 0.6, 0.5, 0.12).then(() => {
          this.cs = 'go';
          this.cp = [
            [8.7, -5.9],
            [10.2, -5.86],
            [10.42, -5.52],
          ];
        });
      }
      return;
    }
    if (this.cs === 'go') {
      if (!lure) return this.back();
      if (this.catGo(this.cp, dt)) {
        this.cs = 'dig';
        this.dg = 0;
        this.sc = G.t + 0.5;
        this.said = 0;
      }
      return;
    }
    if (this.cs === 'dig') {
      if (!lure) return this.back();
      c.root.rotation.y += wrap(0.12 - c.root.rotation.y) * Math.min(1, dt * 6);
      if (this.st !== 'in') {
        c.play('sit');
        return;
      }
      c.play('reach');
      this.dg += dt;
      if (G.t > this.sc) {
        this.sc = G.t + pick([0.42, 0.5, 0.95]);
        AU.sfx('scratch', 0.9 * this.vol(), 0.9 + Math.random() * 0.2);
      }
      if (this.dg > 2.4 && this.said < 3 && this.ready('cat', 9)) {
        this.said++;
        UI.sound('문 긁는 소리');
        UI.line('엄마', '사장님, 안 돼. 리본 물어.', { far: true });
      }
      return;
    }
    if (this.cs === 'back') {
      if (this.catGo(this.cp, dt)) {
        this.cs = 'up';
        c.leap(CHAIR.x, CHAIR.y, CHAIR.z, 0.3, 0.55, 0.2).then(() => {
          this.cs = 'sleep';
          c.play('loaf');
        });
      }
    }
  }
  back() {
    this.cs = 'back';
    this.cp = [
      [10.0, -5.86],
      [8.7, -5.9],
      [7.62, -6.0],
    ];
  }
}

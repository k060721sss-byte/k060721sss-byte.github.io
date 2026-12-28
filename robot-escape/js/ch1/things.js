// 삼키고 뱉는 것들과 먼지통 세 칸
import * as T from '../../vendor/lib.js';
import { G, $, tween, wrap } from '../core.js';
import * as AU from '../audio.js';
import { mat } from './mats.js';
import { MAKE, m } from './make.js';
import { icon } from './icon.js';

const PI = Math.PI,
  R = 0.176;
const RAD = {
  crumb: 0.05,
  lego: 0.024,
  sock: 0.055,
  rice: 0.02,
  crayon: 0.026,
  mouse: 0.05,
  tape: 0.02,
  deer: 0.04,
  ribbon: 0.03,
  card: 0.05,
};
export class Things {
  constructor(p) {
    this.p = p;
    this.S = p.house.scene;
    this.list = [];
    this.slot = [null, null, null];
    this.btn = [...document.querySelectorAll('#bin button')];
  }
  add(type, x, z, h = 0) {
    const src = type === 'sock' || type === 'mouse',
      o = src ? this.p.house.make(type) : MAKE[type]();
    if (type === 'sock') {
      o.traverse(q => {
        if (q.isMesh) {
          q.material = m('sock' + q.material.name, () =>
            mat(/felt|white|cream/.test(q.material.name) ? 0x596273 : 0x3c4250, 1),
          );
        }
      });
      o.scale.multiplyScalar(1.25);
    }
    if (type === 'mouse') o.scale.multiplyScalar(0.62);
    const g = new T.Group();
    g.add(o);
    if (src) o.position.y = 0.005;
    const i = { type, g, x, z, h, r: RAD[type], home: [x, z] };
    i.o = o;
    g.position.set(x, this.y(x, z), z);
    g.rotation.y = h;
    this.S.add(g);
    this.list.push(i);
    return i;
  }
  y(x, z) {
    return this.p.house.floorY(x, z) + (z < -5 && x < 7 ? 0.004 : 0.001);
  }
  drop(i) {
    this.S.remove(i.g);
    this.list = this.list.filter(q => q !== i);
  }
  has(t) {
    return this.slot.some(q => q && q.type === t);
  }
  out(t) {
    return this.list.filter(i => i.type === t && !i.in);
  }
  move(i, x, z) {
    i.x = x;
    i.z = z;
    i.g.position.set(x, this.y(x, z), z);
  }
  // 지금 삼킬 수 있는 것 하나
  near() {
    const r = this.p.rob;
    let b = null,
      bd = 9;
    for (const i of this.list) {
      if (i.in || i.busy) continue;
      const dx = i.x - r.x,
        dz = i.z - r.z,
        d = Math.hypot(dx, dz);
      if (d > 0.4) continue;
      const a = Math.abs(wrap(Math.atan2(dx, dz) - r.h));
      if (d > 0.21 && a > 1.45) continue;
      if (this.wall(r.x, r.z, i.x, i.z)) continue;
      const s = d + a * 0.08;
      if (s < bd) {
        bd = s;
        b = i;
      }
    }
    return b;
  }
  wall(ax, az, bx, bz) {
    for (let k = 0.2; k < 1; k += 0.2) if (this.solid(ax + (bx - ax) * k, az + (bz - az) * k, 0)) return true;
    return false;
  }
  solid(x, z, r) {
    const W = this.p.house;
    for (const s of W.solids)
      if (!s.off && s.y0 < 0.08 && s.y1 > 0.03 && x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r)
        return true;
    for (const c of W.circles)
      if (!c.off && c.y0 < 0.08 && !c.a && Math.hypot(x - c.x, z - c.z) < c.r + r * 0.6) return true;
    return false;
  }
  gulp() {
    const i = this.near();
    if (!i) {
      AU.sfx('suction', 0.5, 1.2);
      return null;
    }
    // 부스러기는 한 칸에 모인다
    const same = i.type === 'crumb' && this.slot.find(q => q && q.type === 'crumb'),
      k = same ? -1 : this.slot.indexOf(null);
    if (k < 0 && !same) {
      this.shake();
      return null;
    }
    if (same) (same.pack = same.pack || []).push(i);
    else this.slot[k] = i;
    i.in = true;
    const r = this.p.rob,
      x = i.x,
      z = i.z,
      y = i.g.position.y;
    AU.sfx('suction', 0.7, 1.3);
    AU.sfx('gulp', 0.55, 1.25, 0.1);
    tween(0.2, q => {
      if (!i.in) return;
      i.g.position.set(
        x + (r.x + Math.sin(r.h) * 0.1 - x) * q,
        y + 0.02 * Math.sin(q * PI),
        z + (r.z + Math.cos(r.h) * 0.1 - z) * q,
      );
      i.g.scale.setScalar(Math.max(0.02, 1 - q));
    }).then(() => {
      if (i.in) i.g.visible = false;
    });
    this.draw();
    return i;
  }
  spit(n) {
    if (n === undefined) {
      n = 2;
      while (n >= 0 && !this.slot[n]) n--;
    }
    const top = this.slot[n],
      packed = !!(top && top.pack && top.pack.length),
      i = packed ? top.pack.pop() : top;
    if (n < 0 || !i) {
      AU.sfx('hiss', 0.25, 1.5);
      return null;
    }
    const r = this.p.rob;
    let P = null;
    for (const d of [0.27, 0.23, 0.19, 0.12]) {
      for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, PI]) {
        const x = r.x + Math.sin(r.h + a) * d,
          z = r.z + Math.cos(r.h + a) * d;
        if (!this.solid(x, z, Math.min(0.03, i.r)) && !this.wall(r.x, r.z, x, z)) {
          P = [x, z];
          break;
        }
      }
      if (P) break;
    }
    P = P || [r.x, r.z];
    if (!packed) this.slot[n] = null;
    i.in = false;
    i.x = P[0];
    i.z = P[1];
    i.h = r.h + (i.type === 'card' ? PI : 0);
    if (i.type === 'card') i.o.rotation.x = -0.85;
    i.g.visible = true;
    i.g.rotation.y = i.h;
    AU.sfx('plop', 0.8);
    AU.sfx('hiss', 0.2, 1.6);
    const y = this.y(...P),
      x0 = r.x + Math.sin(r.h) * 0.12,
      z0 = r.z + Math.cos(r.h) * 0.12;
    i.busy = true;
    tween(0.24, q => {
      if (i.in) return;
      i.g.scale.setScalar(0.2 + 0.8 * q);
      i.g.position.set(x0 + (P[0] - x0) * q, y + 0.05 * Math.sin(q * PI), z0 + (P[1] - z0) * q);
    }).then(() => {
      i.busy = false;
    });
    this.draw();
    return i;
  }
  shake() {
    const b = $('#bin');
    b.classList.remove('no');
    b.classList.add('no');
    AU.sfx('bump_soft', 0.6, 1.3);
  }
  // 레고, 방울 쥐, 양말은 밀린다. 벽에 막히면 그대로 있다
  update() {
    const r = this.p.rob;
    for (const i of this.list) {
      if (i.in || i.busy || i.fix || !/mouse|lego|sock|card/.test(i.type)) continue;
      const dx = i.x - r.x,
        dz = i.z - r.z,
        d = Math.hypot(dx, dz) || 1e-4,
        q = R + i.r * 0.7;
      if (d >= q) continue;
      let x = r.x + (dx / d) * q,
        z = r.z + (dz / d) * q;
      const e = i.r * 0.5;
      if (this.solid(x, z, e)) {
        if (!this.solid(x, i.z, e)) z = i.z;
        else if (!this.solid(i.x, z, e)) x = i.x;
        else continue;
      }
      const s = Math.hypot(x - i.x, z - i.z);
      this.move(i, x, z);
      i.h += s * 6;
      i.g.rotation.y = i.h;
      i.mv = G.t;
      this.onPush && s > 0.001 && this.onPush(i, s);
    }
    const n = this.near();
    $('#bEat').classList.toggle('can', !!n);
  }
  draw() {
    this.btn.forEach((b, k) => {
      b.textContent = '';
      const i = this.slot[k];
      if (i) b.append(icon(i.type));
    });
  }
  stick() {
    const s = $('#stuck');
    s.textContent = '';
    s.append(icon('card'));
    s.classList.add('on');
  }
}

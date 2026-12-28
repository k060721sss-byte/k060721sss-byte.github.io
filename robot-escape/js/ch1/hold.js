// 장면들이 같이 쓰는 것: 말, 눈꺼풀, 손으로 옮기기
import { tween } from '../core.js';
import * as UI from './talk.js';

export const PI = Math.PI,
  say = UI.say,
  lids = (p, v, d) => {
    const u = p.R.u.lids,
      a = u.value;
    return tween(d, k => {
      u.value = a + (v - a) * k;
    });
  };
// 먼지를 손으로 옮긴다. 바퀴는 안 돈다
export const carry = (p, to, d, o = {}) => {
  const r = p.rob,
    a = [r.x, r.root.position.y, r.z, r.h];
  p.held = true;
  return tween(d, k => {
    const y = a[1] + (to[1] - a[1]) * k + (o.arc || 0) * Math.sin(k * PI);
    r.x = a[0] + (to[0] - a[0]) * k;
    r.z = a[2] + (to[2] - a[2]) * k;
    r.h = a[3] + ((to[3] ?? a[3]) - a[3]) * k;
    r.root.position.set(r.x, y, r.z);
    r.root.rotation.set(o.tip ? o.tip * Math.sin(k * PI) : 0, r.h, 0);
    r.lift(y);
    if (p.hh != null) hands(p, 0.03);
  });
};
export const setDown = p => {
  const r = p.rob;
  r.place(r.x, r.z, r.h);
  r.lift(0);
  r.root.rotation.set(0, r.h, 0);
  p.held = false;
};
// 건우의 두 손을 먼지 몸 뒤에 댄다
export function hands(p, y) {
  const d = p.den,
    r = p.rob,
    H = p.hh ?? r.h;
  d.L.visible = d.R.visible = y >= 0;
  if (y < 0) return;
  const s = Math.sin(H),
    c = Math.cos(H),
    Y = r.root.position.y + y;
  d.L.position.set(r.x - s * 0.235 + c * 0.085, Y, r.z - c * 0.235 - s * 0.085);
  d.R.position.set(r.x - s * 0.235 - c * 0.085, Y, r.z - c * 0.235 + s * 0.085);
  for (const h of [d.L, d.R]) {
    h.rotation.set(0.05, H, 0, 'YXZ');
    h.userData.grip(0.15);
  }
}

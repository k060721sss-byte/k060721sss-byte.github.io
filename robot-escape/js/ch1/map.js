// 구석의 작은 지도. 6년 동안 닦은 집이 그려져 있다. 어디로 가라고는 하지 않는다
import { $, clamp } from '../core.js';
import { DOOR, BDOOR, BATH, ROOM, BED, TENT } from './plan.js';

const c = $('#map'),
  x = c.getContext('2d'),
  S = 17.2,
  OX = 10,
  OZ = 143 - 6;
let base = null;
const X = v => OX + v * S,
  Z = v => OZ + v * (S * 0.97);
function plan(house) {
  const b = document.createElement('canvas');
  b.width = c.width;
  b.height = c.height;
  const g = b.getContext('2d');
  g.fillStyle = 'rgba(143,240,255,.13)';
  for (const [a, d, e, f] of [
    [0, -3.6, 3.8, 0],
    [3.94, -8, 9.6, 0],
    [9.6, -6.5, 13.2, -5.2],
    [ROOM.x0, ROOM.z0, ROOM.x1, ROOM.z1],
    [BATH.x0, BATH.z0, BATH.x1, BATH.z1],
  ])
    g.fillRect(X(a), Z(d), (e - a) * S, (f - d) * S * 0.97);
  for (const s of house.solids) {
    if (s.x0 > 13.3 || /gate|door|leaf|rack|slide|gift|seat/.test(s.tag || '') || s.y0 > 0.1) continue;
    g.fillStyle = s.wall ? 'rgba(143,240,255,.85)' : 'rgba(143,240,255,.32)';
    g.fillRect(X(s.x0), Z(s.z0), Math.max(1.6, (s.x1 - s.x0) * S), Math.max(1.6, (s.z1 - s.z0) * S));
  }
  g.strokeStyle = 'rgba(143,240,255,.4)';
  g.lineWidth = 1.2;
  g.strokeRect(X(BED.x0), Z(BED.z0), (BED.x1 - BED.x0) * S, (BED.z1 - BED.z0) * S);
  g.strokeRect(X(TENT.x0), Z(TENT.z0), (TENT.x1 - TENT.x0) * S, (TENT.z1 - TENT.z0) * S);
  for (const q of house.circles)
    if (q.r > 0.1 && q.y1 > 0.2 && !q.tag) {
      g.fillStyle = 'rgba(143,240,255,.3)';
      g.beginPath();
      g.arc(X(q.x), Z(q.z), q.r * S, 0, 7);
      g.fill();
    }
  return b;
}
let n = 0;
export function drawMap(house, rob, door, bdoor) {
  if (n++ % 4) return;
  base = base || plan(house);
  x.clearRect(0, 0, c.width, c.height);
  x.drawImage(base, 0, 0);
  if (door.solid && !door.solid.off) {
    x.fillStyle = 'rgba(143,240,255,.85)';
    x.fillRect(X(DOOR.x0), Z(DOOR.zo), (DOOR.x1 - DOOR.x0) * S, 2);
  }
  if (!bdoor.solid.off) {
    x.fillStyle = 'rgba(143,240,255,.85)';
    x.fillRect(X(BDOOR.x0), Z(BDOOR.zi), (BDOOR.x1 - BDOOR.x0) * S, 2);
  }
  if (house.kd.a < 0.5) {
    x.fillStyle = 'rgba(143,240,255,.85)';
    x.fillRect(X(3.8), Z(-3.25), 2, 0.8 * S * 0.97);
  }
  x.save();
  x.translate(clamp(X(rob.x), 6, 242), clamp(Z(rob.z), 6, 130));
  x.rotate(-rob.h);
  x.fillStyle = '#ffb45a';
  x.beginPath();
  x.moveTo(0, 9);
  x.lineTo(6.5, -6);
  x.lineTo(0, -3);
  x.lineTo(-6.5, -6);
  x.fill();
  x.restore();
}

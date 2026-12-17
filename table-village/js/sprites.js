/* 탁자위의 마을 3D — 2D 인물/동물 그림 (스프라이트용) */
'use strict';

/* ───────── 그리기 ───────── */
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function shadow(x, y, rx, ry, a) { ctx.fillStyle = `rgba(30,20,10,${a})`; ctx.beginPath(); ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); ctx.fill(); }

function drawPerson(p) {
  if (p.inside) return;
  const k = p.age < 1 ? .6 + .4 * p.age : 1;
  let x = p.x, y = p.y, z = p.z, sc = k, a = 1;
  if (p.falling && !SPRITE) { const f = Math.min(1, p.fallT / 1.3); sc *= 1 - f * .75; a = 1 - f; y += f * 26; }
  if (!p.falling && !SPRITE) shadow(x, y, 4 * k * (1 - Math.min(z, 160) / 220), 1.8 * k, .26 * (1 - Math.min(z, 160) / 200));
  ctx.save(); ctx.globalAlpha = a;
  let jx = 0; if (p.held) jx = Math.sin(T * 40) * .6;
  if (p.cheer > 0 && !p.held && !p.falling) z += Math.abs(Math.sin(T * 9 + p.id)) * 3.2;
  ctx.translate(x + jx, y - z); ctx.scale(sc, sc);
  if (p.swim) {
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.ellipse(0, 0, 5 + Math.sin(T * 4) * .6, 2, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = p.skin; circ(0, -2.5, 2.9); ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(0, -2.9, 3, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.restore(); return;
  }
  const sleeping = p.task && p.task.type === 'sleep' && !p.moving;
  if (sleeping) { // 누워 자기
    ctx.fillStyle = p.tunic; rr(-5, -3.5, 8, 3.5, 1.5); ctx.fill();
    ctx.fillStyle = p.skin; circ(4.5, -2, 2.4); ctx.fillStyle = p.hair; circ(5.5, -2.5, 1.8);
    ctx.restore(); return;
  }
  const kneel = p.praying || p.kneel > 0;
  const walk = p.moving ? Math.sin(p.walk) * 2 : 0;
  ctx.strokeStyle = '#4a3a30'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  const by = kneel ? 2.6 : 0;
  ctx.beginPath();
  if (p.held) { const s = Math.sin(T * 22) * 2; ctx.moveTo(-1.2, -4); ctx.lineTo(-1.2 + s, .5); ctx.moveTo(1.2, -4); ctx.lineTo(1.2 - s, .5); }
  else if (kneel) { ctx.moveTo(-1.2, -1.5); ctx.lineTo(-3, 0); ctx.moveTo(1.2, -1.5); ctx.lineTo(-.5, 0); }
  else { ctx.moveTo(-1.2, -4); ctx.lineTo(-1.2 + walk * .6, 0); ctx.moveTo(1.2, -4); ctx.lineTo(1.2 - walk * .6, 0); }
  ctx.stroke();
  // 몸
  ctx.fillStyle = p.tunic; rr(-2.9, -9.6 + by, 5.8, 6.4, 1.8); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(-2.9, -4.5 + by, 5.8, 1.2);
  // 팔
  ctx.strokeStyle = p.skin; ctx.lineWidth = 1.2; ctx.beginPath();
  const fleeing = p.task && p.task.type === 'flee';
  const working = p.task && ((p.task.type === 'chop' && p.task.ph === 1) || (p.task.type === 'build' && !p.moving && !p.carry && p.task.t && p.task.t.woodIn >= p.task.t.woodNeed));
  if (p.held || fleeing || p.praying || p.kneel > 0 || p.carry || p.cheer > 0 || p.drawing) { const s = p.held ? Math.sin(T * 25) * 1.5 : 0; ctx.moveTo(-2.6, -8.5 + by); ctx.lineTo(-4.2, -12.5 + by + s); ctx.moveTo(2.6, -8.5 + by); ctx.lineTo(4.2, -12.5 + by - s); }
  else if (working) { const s = Math.sin(T * 14); ctx.moveTo(2.6 * p.face, -8.5); ctx.lineTo(5 * p.face, -9 + s * 3); ctx.moveTo(-2.6 * p.face, -8.5); ctx.lineTo(-3.4 * p.face, -5.5); }
  else { ctx.moveTo(-2.7, -8.6 + by); ctx.lineTo(-3.4 - walk * .3, -5.3 + by); ctx.moveTo(2.7, -8.6 + by); ctx.lineTo(3.4 + walk * .3, -5.3 + by); }
  ctx.stroke();
  if (working && p.task.type === 'chop') { const s = Math.sin(T * 14); ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(5 * p.face, -9 + s * 3); ctx.lineTo(7 * p.face, -12 + s * 3); ctx.stroke(); ctx.fillStyle = '#b8b8c0'; ctx.fillRect(6.2 * p.face - 1, -13 + s * 3, 2.2, 2); }
  // 머리
  ctx.fillStyle = p.char > 0 ? '#4a3a34' : p.skin; circ(0, -12.4 + by, 3);
  ctx.fillStyle = p.hair;
  if (p.char > 0) { ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = .8; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(i, -14.5 + by); ctx.lineTo(i * 1.6, -17.5 + by); } ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(0, -12.8 + by, 3.1, Math.PI * 1.02, Math.PI * 1.98); ctx.fill(); }
  ctx.fillStyle = '#222';
  if (p.held || fleeing) { ctx.fillRect(-1.6 + p.face * .5, -12.8 + by, .8, .8); ctx.fillRect(.8 + p.face * .5, -12.8 + by, .8, .8); ctx.beginPath(); ctx.arc(p.face * .5, -10.8 + by, .7, 0, TAU); ctx.fill(); }
  else if (p.praying || p.kneel > 0) { ctx.fillRect(-1.6 + p.face * .5, -12.2 + by, .9, .35); ctx.fillRect(.8 + p.face * .5, -12.2 + by, .9, .35); }
  else { ctx.fillRect(-1.5 + p.face * .6, -12.6 + by, .75, .9); ctx.fillRect(.8 + p.face * .6, -12.6 + by, .75, .9); }
  if (p.love > .5 && !p.held) { ctx.fillStyle = 'rgba(255,120,140,.5)'; circ(-1.9, -11.2 + by, .7); circ(1.9, -11.2 + by, .7); }
  // 짐
  if (p.carry === 'wood') { ctx.fillStyle = '#8a5a30'; rr(-4.5, -17.3 + by, 9, 2.5, 1.2); ctx.fill(); ctx.fillStyle = '#d8aa70'; circ(4.3, -16 + by, 1.1); }
  if (p.carry === 'food') { ctx.fillStyle = '#d8433a'; circ(-1.3, -16.8 + by, 1.7); ctx.fillStyle = '#f0b030'; circ(1.5, -16.6 + by, 1.6); }
  if (p.daze > 0 && !p.held) for (let i = 0; i < 3; i++) { const an = T * 6 + i * 2.1; ctx.fillStyle = '#ffd34a'; circ(Math.cos(an) * 4.5, -17 + Math.sin(an) * 1.5, .9); }
  ctx.restore();
}
function drawAnimal(a) {
  let x = a.x, y = a.y, z = a.z, sc = a.lamb ? .65 + .35 * (1 - a.lamb) : 1, al = 1;
  if (a.falling && !SPRITE) { const f = Math.min(1, a.fallT / 1.3); sc *= 1 - f * .75; al = 1 - f; y += f * 26; }
  if (!a.falling && !SPRITE) shadow(x, y, 5.5 * sc, 2 * sc, .24 * (1 - Math.min(z, 160) / 200));
  ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y - z); ctx.scale(sc * a.face, sc);
  const w = a.moving ? Math.sin(a.walk * 1.4) * 1.2 : 0;
  if (a.swim) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.ellipse(0, 0, 6, 2, 0, 0, TAU); ctx.stroke(); }
  if (a.kind === 'sheep') {
    if (!a.swim) { ctx.strokeStyle = '#3a3430'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-2.5, -3); ctx.lineTo(-2.5 + w, 0); ctx.moveTo(2.5, -3); ctx.lineTo(2.5 - w, 0); ctx.stroke(); }
    const by = a.swim ? 2 : 0;
    ctx.fillStyle = '#e8e4dc'; circ(-2.5, -5 + by, 3.2); circ(1.5, -5.4 + by, 3.4); circ(-.5, -7 + by, 3);
    ctx.fillStyle = '#fbf9f4'; circ(-1, -7.4 + by, 1.8);
    ctx.fillStyle = '#3a3430'; ctx.beginPath(); ctx.ellipse(5, -6.2 + by, 2.1, 1.7, .3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(5.4, -6.8 + by, .7, .7);
    if (a.held) { ctx.strokeStyle = '#3a3430'; ctx.lineWidth = 1.1; ctx.beginPath(); const s = Math.sin(T * 20) * 1.5; ctx.moveTo(-2.5, -3); ctx.lineTo(-3 + s, .5); ctx.moveTo(2.5, -3); ctx.lineTo(3 - s, .5); ctx.stroke(); }
  } else {
    if (!a.swim) { ctx.strokeStyle = '#4a4c54'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-3.5, -3); ctx.lineTo(-3.5 + w, 0); ctx.moveTo(3.5, -3); ctx.lineTo(3.5 - w, 0); ctx.stroke(); }
    ctx.fillStyle = '#6d6f78'; ctx.beginPath(); ctx.ellipse(0, -5, 6, 3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#6d6f78'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-5.5, -5.5); ctx.quadraticCurveTo(-9, -6 + Math.sin(T * 8) * 1.5, -9.5, -8.5); ctx.stroke();
    ctx.fillStyle = '#7d7f88'; circ(6, -7.2, 2.6);
    ctx.beginPath(); ctx.moveTo(4.8, -9); ctx.lineTo(5.2, -11.8); ctx.lineTo(6.4, -9.4); ctx.fill(); ctx.beginPath(); ctx.moveTo(6.4, -9.2); ctx.lineTo(7.4, -11.6); ctx.lineTo(7.8, -8.8); ctx.fill();
    ctx.fillStyle = '#5a5c64'; ctx.beginPath(); ctx.ellipse(8.4, -6.6, 1.8, 1.1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = darkness() > .2 ? '#ff4030' : '#222'; ctx.fillRect(6.4, -8, .9, .8);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(0, -6.6, 4, 1.2, 0, 0, TAU); ctx.fill();
  }
  if (a.daze > 0) { ctx.scale(a.face, 1); for (let i = 0; i < 3; i++) { const an = T * 6 + i * 2.1; ctx.fillStyle = '#ffd34a'; circ(Math.cos(an) * 4, -12 + Math.sin(an) * 1.4, .8); } }
  ctx.restore();
}

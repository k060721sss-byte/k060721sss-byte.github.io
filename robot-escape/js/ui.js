// 화면 위 글자들
import * as T from '../vendor/lib.js';
import { G, $, clamp, wait, save } from './core.js';
import { say, sfx } from './audio.js';
const el = { sub: $('#sub'), goal: $('#goal'), gT: $('#goalT'), gS: $('#goalS'), rec: $('#rec'), big: $('#big'), eye: $('#eye'), eyeB: $('#eyeB'), mark: $('#mark'), bat: $('#batBar'), batT: $('#batT'), mems: [...document.querySelectorAll('#mems i')] };
export const touch = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('touch', touch);
const subs = [];
// 못 알아들은 말: 가로로 찢긴 신호 잡음
let nzu; const noise = () => { if (nzu) return nzu; const c = document.createElement('canvas'), W = c.width = 160, H = c.height = 14, x = c.getContext('2d'); for (let y = 0; y < H; y++) { const e = Math.sin((y + .5) / H * Math.PI), g = Math.random() < .22; for (let i = -4; i < W;) { const w = g ? 8 + Math.random() * 26 | 0 : 1 + Math.random() * Math.random() * 9 | 0, v = Math.random(); if (v < .72 * e + .1) { const l = 120 + Math.random() * 135 | 0; x.fillStyle = v < .07 ? `rgba(120,236,255,${.95 * e})` : v < .10 ? `rgba(255,150,110,${.9 * e})` : `rgba(${l},${l + 6},${l + 12},${.35 + .6 * e})`; x.fillRect(i, y, w, 1); } i += w; } } return nzu = `url(${c.toDataURL()})`; };
// kind: say(사람 말) bot(안내 음성) in(속마음) loud
export function line(kind, text, o = {}) {
  const p = document.createElement('p'); p.className = o.low ? kind + ' low' : kind; const s = tr(text); if (o.who) { const b = document.createElement('b'); b.textContent = tr(o.who); p.append(b); }
  if (o.em) { const [a, ...r] = s.split(tr(o.em)); p.append(a); const e = document.createElement('em'); e.textContent = tr(o.em); p.append(e, r.join(tr(o.em))); } else for (const q of s.split(/(▒+)/)) if (q[0] === '▒') { const n = document.createElement('i'); n.className = 'nz'; n.style.backgroundImage = noise(); n.style.animationDelay = -Math.random() + 's'; n.style.width = q.length * .66 + 'em'; p.append(n); } else p.append(q);
  if (o.solo !== false) while (el.sub.children.length > (o.stack || 0)) { el.sub.firstChild.remove(); subs.shift(); } el.sub.append(p); if (el.sub.children.length > 2) { el.sub.firstChild.remove(); subs.shift(); } const d = o.d || clamp(1.1 + s.length * .075, 1.7, 4); subs.push({ p, at: G.t + d }); if (kind === 'bot' && !o.mute) say(s); if (o.snd) sfx(o.snd, .8); return d;
}
export const clearLines = () => { el.sub.textContent = ''; subs.length = 0; };
let gKey = ''; export function goal(t, s = '') { const k = t + s + LANG; if (k === gKey) return; gKey = k; el.gT.textContent = t ? tr(t) : ''; el.gS.textContent = s ? tr(s) : ''; el.goal.classList.remove('pop'); void el.goal.offsetWidth; t && el.goal.classList.add('pop'); }
export function rec(t) { el.rec.classList.toggle('on', !!t); if (t) el.rec.textContent = tr(t); }
export function big(t, s, hi) { el.big.classList.toggle('on', !!t); if (t) { el.big.classList.toggle('hi', !!hi); el.big.textContent = tr(t); if (s) { const m = document.createElement('small'); m.textContent = tr(s); el.big.append(m); } } }
let eyeOn = false, eyeP = null; const eyeXY = [-1, 0];
let eyeS = 0;
export function eye(v, look, p, hid) { const on = !!(v > .01 || look); if (on && !eyeOn) eyeXY[0] = -1; eyeOn = on; eyeP = p || null; el.eye.classList.toggle('on', !!on); el.eye.classList.toggle('hot', v > .45); el.eye.classList.toggle('hid', !!hid && v < .45); el.eyeB.style.width = clamp(v) * 100 + '%'; }
export const cls = (c, v) => document.body.classList.toggle(c, !!v);
export const mode = m => { G.mode = m; document.body.dataset.mode = m; };
export const fmt = s => { s = Math.max(0, s); if (s >= 3600) return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60 % 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0'); return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
let mk = null; export const marked = () => mk; export const remark = m => { mark(m ? m.p.toArray() : null, m && m.label); }; export function mark(p, label) { mk = p ? { p: new T.Vector3(...p), label } : null; el.mark.classList.toggle('on', !!mk); if (mk) el.mark.lastElementChild.textContent = label ? tr(label) : ''; return mk; }
// 결말 카드 사진: 앱 안 브라우저에서도 길게 눌러 저장되게 진짜 그림으로 바꿔 둔다
let pu = null; export function photo() { const c = $('#pc'), i = $('#pi'); i.classList.remove('on'); c.toBlob(b => { if (!b) return; if (pu) URL.revokeObjectURL(pu); i.src = pu = URL.createObjectURL(b); i.onload = () => i.classList.add('on'); }, 'image/jpeg', .92); }
export function tabs(names, f) { const t = $('#pt'); t.textContent = ''; if (!names) return; names.forEach((n, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.className = k ? '' : 'on'; b.onclick = () => { [...t.children].forEach(x => x.classList.toggle('on', x === b)); f(k); }; t.append(b); }); }
export function tab(k) { [...$('#pt').children].forEach((x, i) => x.classList.toggle('on', i === k)); }
export function linkBox(u) { let i = $('#lk'); if (!i) { i = document.createElement('input'); i.id = 'lk'; i.readOnly = true; $('#cShare').after(i); } i.value = u; i.focus(); i.select(); }
export function flash() { const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
export function drain(n) { const e = document.createElement('em'); e.textContent = '-' + n; document.querySelectorAll('#bat em').forEach(x => x.remove()); $('#bat').append(e); setTimeout(() => e.remove(), 900); }
export let askAt = 0;
export function askBox(q, y, n, safe) { askAt = performance.now(); const a = $('#ask'); a.classList.add('on'); a.firstElementChild.textContent = tr(q); $('#askY').textContent = tr(y); $('#askN').textContent = tr(n); return new Promise(r => { const f = v => { a.classList.remove('on'); G.asking = false; r(v); }; G.asking = f; $('#askY').onclick = () => f(true); $('#askN').onclick = () => f(false); $(safe ? '#askN' : '#askY').focus({ preventScroll: true }); }); }
let lastB = '', gN = 0, gB = 0, gT = 0; const v = new T.Vector3();
export function update(cam) {
  for (let i = subs.length - 1; i >= 0; i--) if (G.t > subs[i].at) { subs[i].p.remove(); subs.splice(i, 1); }
  const t = fmt(Math.ceil(G.battery)), tk = t + (G.batMax || ''); if (tk !== lastB) { lastB = tk; el.batT.textContent = t; const k = clamp(G.battery / (G.batMax || 300)); el.bat.style.transform = `scaleY(${k})`; cls('warn', k < .4 && k >= .2); cls('crit', k < .2 && !G.batMax); }
  el.mems.forEach((m, i) => m.classList.toggle('on', i < G.mem.size));
  if (mk && !(gN++ % 15)) { const r = el.goal.getBoundingClientRect(), s = el.sub.lastElementChild?.getBoundingClientRect(); gT = innerWidth < innerHeight ? Math.max(r.bottom, s && s.top < innerHeight * .4 ? s.bottom : 0) + 34 : 0; } gB += (gT - gB) * .2;   // 화살표가 두 줄짜리 목표 글에 겹치지 않게
  if (mk) { v.copy(mk.p).project(cam); let x = (v.x * .5 + .5) * innerWidth, y = (-v.y * .5 + .5) * innerHeight; const back = v.z > 1; if (back) { x = innerWidth - x; y = innerHeight * .8; } const px = clamp(x, 46, innerWidth - 46); let py = clamp(y, Math.max(120, gB), innerHeight - (touch ? 210 : 120)); if (px > innerWidth - 230) py = Math.min(py, innerHeight - 230); const off = back || Math.abs(x - px) > 2 || y - py > 40 || py - y > 60; if (off !== mk.off) { mk.off = off; el.mark.classList.toggle('off', off); } if (off) el.mark.style.setProperty('--a', Math.atan2(back ? .35 * innerHeight : y - innerHeight * .5, x - innerWidth / 2) + 'rad'); el.mark.style.transform = `translate(${px}px, ${py}px)`; }
  if (eyeOn) { const g = (subs.length && touch && innerWidth < innerHeight ? el.sub : el.goal).getBoundingClientRect(); let x = innerWidth / 2, y = g.bottom + 12; let sd = 0; if (eyeP) { v.copy(eyeP).project(cam); const X = v.x * (v.z < 1 ? 1 : -1); if (v.z >= 1 || Math.abs(X) > 1.04) sd = X < 0 ? -1 : 1; else x = clamp((X * .5 + .5) * innerWidth, 250, innerWidth - 130); } if (innerWidth < innerHeight) { x = clamp(x, 210, Math.max(210, innerWidth - 150)); y = 14; } if (sd) { x = sd < 0 ? 78 : innerWidth - 78; y = innerHeight * (innerWidth < innerHeight ? .34 : .42); if (subs.length && innerWidth < innerHeight) { const b = el.sub.getBoundingClientRect(); if (b.top < y + 40) y = Math.max(y, b.bottom + 38); } } if (sd !== eyeS) { eyeS = sd; eyeXY[0] = -1; el.eye.classList.toggle('el', sd < 0); el.eye.classList.toggle('er', sd > 0); }   /* 화면 밖에서 보고 있으면 그쪽 가장자리에 화살표와 같이 띄운다 */ if (eyeXY[0] < 0) { eyeXY[0] = x; eyeXY[1] = y; } eyeXY[0] += (x - eyeXY[0]) * .2; eyeXY[1] += (y - eyeXY[1]) * .2; el.eye.style.transform = `translate(${eyeXY[0].toFixed(1)}px, ${eyeXY[1].toFixed(1)}px)`; }
}
export const ENDS = [
  null, ['세상에서 제일 큰 먼지', '눈밭까지 나갔다.', '눈밭으로 나간다'], ['공범', '사장님과 함께 나갔다.', '사장님을 태운 채 나간다'], ['집으로 가는 지도', '기억 다섯 개를 전부 가지고 나갔다.', '기억 다섯 개를 모아 나간다'],
  ['5분이 지났다', '문도 5분, 나도 5분이었다. 문이 이겼다.', '배터리가 다 된다'], ['참사', '고양이가 남긴 것을 온 집에 발랐다.', '밟으면 안 되는 것을 밟는다'], ['퇴근', '가출하러 나갔다가 6년 만에 정시에 퇴근했다.', '충전대로 돌아간다'],
];
export function endList(box, cur) {
  box.textContent = ''; const d = document.createElement('div'); d.className = 'el'; const s = document.createElement('span'); s.textContent = `${tr('결말')} ${save.ends.length}/6`; d.append(s); for (let i = 1; i <= 6; i++) { const e = document.createElement('i'), on = save.ends.includes(i); e.textContent = on ? i : '?'; e.classList.toggle('on', on); e.title = on ? tr(ENDS[i][0]) : '?'; d.append(e); } box.append(d);
  if (cur) { const nx = [1, 2, 3, 6, 5, 4].find(i => !save.ends.includes(i)); if (nx) { const p = document.createElement('p'); p.style.cssText = 'margin:10px 0 0;font-size:16px;color:#a9b6d6'; p.textContent = `${tr('다음엔')}: ${tr(ENDS[nx][2])}`; box.append(p); } }
}

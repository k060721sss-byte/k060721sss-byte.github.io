// 자막과 들은 말
import { G, $, clamp, wait, until } from '../core.js';
import * as AU from '../audio.js';

const VO = { 엄마: ['mumble_mom', 1], 아빠: ['mumble_dad', 1], 건우: ['mumble_kid', 1] },
  C = { 엄마: 'mo', 아빠: 'da', 건우: 'ki', 먼지: 'bot' };
export const heard = [];
let tap = 0;
const sub = $('#sub');
const keep = (who, text) => {
  const l = heard[heard.length - 1];
  if (l && l.who === who && l.text === text) return;
  if (!who && heard.slice(-6).some(q => q.text === text)) return;
  heard.push({ who, text });
  if (heard.length > 240) heard.shift();
  $('#bLog').classList.add('new');
};
// 한 마디. 화면에 남는 시간을 돌려준다. far: 멀거나 벽 너머
export function line(who, text, o = {}) {
  const p = document.createElement('p'),
    d = o.d || clamp(1.15 + text.length * 0.085, 1.6, 5.2);
  p.className = C[who] || 'snd';
  if (o.far) p.classList.add('far');
  if (who && who !== '먼지') {
    const b = document.createElement('b');
    b.textContent = who;
    p.append(b);
  }
  const s = document.createElement('span');
  s.textContent = text;
  p.append(s);
  // 말이 겹치면 둘까지 함께 보인다. 둘 다 길면 새 말만 남는다
  while (sub.children.length > 1) sub.firstChild.remove();
  if (sub.textContent.length + text.length > 56) sub.textContent = '';
  sub.append(p);
  p.at = G.t + d;
  keep(who, text);
  if (who === '먼지') AU.say(text);
  else if (VO[who]) {
    const v = VO[who];
    AU.sfx(v[0], o.far ? 0.4 : 0.8, v[1] * (o.rate || 1) * (0.97 + Math.random() * 0.06));
  }
  return d;
}
export const sound = (text, n, vol = 0.8, rate = 1) => {
  if (n) AU.sfx(n, vol, rate);
  keep('', text);
};
// 말하고 다 읽을 때까지 기다린다. 두드리면 넘어간다
export async function say(who, text, o = {}) {
  const d = line(who, text, o),
    n = tap,
    at = G.t + d + (o.gap ?? 0.45),
    t0 = G.t;
  await until(() => G.t >= at || (o.skip && tap !== n && G.t > t0 + 0.35));
}
export const poke = () => {
  tap++;
};
export const clear = () => {
  sub.textContent = '';
};
export const talking = () => !!sub.children.length;
export function update() {
  for (const p of [...sub.children]) if (G.t > p.at) p.remove();
}
export function showLog(v) {
  const e = $('#log'),
    on = v === undefined ? !e.classList.contains('on') : v;
  e.classList.toggle('on', on);
  if (!on) return false;
  $('#bLog').classList.remove('new');
  const l = $('#logL');
  l.textContent = '';
  for (const h of heard) {
    const p = document.createElement('p');
    p.className = C[h.who] || 'snd';
    if (h.who) {
      const b = document.createElement('b');
      b.textContent = h.who;
      p.append(b);
    }
    p.append(h.text);
    l.append(p);
  }
  l.scrollTop = l.scrollHeight;
  return true;
}
export const mode = m => {
  G.mode = m;
  document.body.dataset.mode = m;
};
export const cls = (c, v) => document.body.classList.toggle(c, !!v);
export { wait };

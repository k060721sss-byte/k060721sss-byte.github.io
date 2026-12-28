// 녹음에 없는 소리를 만든다: 물, 테이프, 과자, 긁기, 달그락, 만화
import { G, rnd } from '../core.js';
import { A, sfx, loop } from '../audio.js';

const mk = (n, d, f, m = {}) => {
  const r = A.ctx.sampleRate, b = A.ctx.createBuffer(1, d * r | 0, r), x = b.getChannelData(0); f(x, r); A.buf[n] = b; A.meta[n] = m; };
const N = () => Math.random() * 2 - 1;
let made = false;
export function make() {
  if (made || !A.ctx) return; made = true;
  mk('water', 2.4, (x, r) => { let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const n = N(); a += (n - a) * .22; b += (a - b) * .02; x[i] = (a - b) * .5 * (.85 + .15 * Math.sin(i / r * 5.236)); } }, { loop: true });
  mk('tape', .75, (x, r) => { let a = 0; for (let i = 0; i < x.length; i++) { const t = i / r, k = Math.min(1, t * 20) * Math.min(1, (.75 - t) * 9); a += (N() - a) * (.35 + .4 * t); x[i] = a * k * .7 * (.35 + .65 * (Math.sin(t * (900 + t * 700)) > .1 ? 1 : 0)); } });
  mk('crunch', .42, (x, r) => { for (let q = 0; q < 26; q++) { const s = Math.random() ** 1.5 * .32 * r | 0, l = rnd(60, 420) | 0, v = rnd(.15, .8); for (let i = 0; i < l && s + i < x.length; i++) x[s + i] += N() * v * Math.exp(-i / l * 5); } });
  mk('scratch', .34, (x, r) => { let a = 0; for (let i = 0; i < x.length; i++) { const t = i / r, k = Math.sin(Math.min(1, t / .34) * Math.PI); a += (N() - a) * .5; x[i] = (N() - a) * k * .28 * (.6 + .4 * Math.sin(t * 420)); } });
  mk('rattle', .16, (x, r) => { for (const [s, f] of [[0, 1900], [.05, 2500], [.09, 1600]]) for (let i = s * r | 0; i < x.length; i++) { const t = i / r - s; x[i] += Math.sin(t * f * 6.283) * Math.exp(-t * 90) * .5; } });
  mk('crayon', .5, (x, r) => { let a = 0; for (let i = 0; i < x.length; i++) { const t = i / r; a += (N() - a) * .16; x[i] = a * Math.abs(Math.sin(t * 12.566)) * .8; } });
  mk('plop', .16, (x, r) => { let p = 0; for (let i = 0; i < x.length; i++) { const t = i / r; p += (260 + 900 * t) / r * 6.283; x[i] = Math.sin(p) * Math.exp(-t * 26) * .7; } });
}
// 텔레비전 만화: 통통 튀는 소리 몇 개를 멀리서
let at = 0; const SC = [0, 2, 4, 7, 9, 12];
export function toon(vol) {
  if (vol < .02 || G.t < at) return; at = G.t + rnd(.16, .42); if (Math.random() < .16) at += rnd(.5, 1.2);
  sfx(Math.random() < .75 ? 'voice_blip' : 'tick', vol * rnd(.25, .5), 2 ** (SC[Math.random() * 6 | 0] / 12) * (Math.random() < .3 ? .6 : 1.1));
}
export { loop };

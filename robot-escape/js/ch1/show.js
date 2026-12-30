// 이야기 장면. 조작이 멈추고 위아래에 띠가 내려온다. 시작과 끝은 화면이 겹치며 넘어간다
import { G, $, damp } from '../core.js';

export const BAR = 0.09; // 띠 하나의 높이. 화면 높이에 대한 비율
export class Show {
  constructor(p) {
    this.p = p;
    this.log = []; // 멈춘 장면: { id, t0, t1 }. 시험이 읽는다
    this.now = null;
    this.k = 0;
    this.el = ['#barT', '#barB'].map($);
  }
  begin(id) {
    if (this.now) return;
    this.melt();
    this.now = { id, t0: G.t, t1: null };
    this.log.push(this.now);
  }
  end() {
    if (!this.now) return false;
    this.now.t1 = G.t;
    this.now = null;
    this.melt();
    return true;
  }
  // 지금 화면을 한 장 떠서 위에 덮고 서서히 걷는다. 까만 화면이 끼지 않는다
  melt() {
    const c = $('#melt'),
      s = $('#c');
    if (!this.p.draw || (window.HOLD && !window.MELT)) return;
    this.p.draw();
    c.width = Math.max(1, s.width >> 1);
    c.height = Math.max(1, s.height >> 1);
    c.getContext('2d').drawImage(s, 0, 0, c.width, c.height);
    c.classList.remove('off');
    void c.offsetWidth;
    c.classList.add('off');
  }
  // 띠가 가린 만큼은 얼굴 막기에서 뺀다
  bars() {
    return this.k * BAR * 2;
  }
  update(dt) {
    const on = G.mode === 'scene' ? 1 : 0,
      k = damp(this.k, on, 7, dt);
    this.k = Math.abs(k - on) < 0.004 ? on : k;
    if (this.k === this.was) return;
    this.was = this.k;
    for (const e of this.el) e.style.height = this.k * BAR * 100 + '%';
  }
}

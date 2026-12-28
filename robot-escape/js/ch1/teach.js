// 단추 가르치기: 처음 필요한 순간에 하나씩 나타나 깜빡인다. 푸는 법은 말하지 않는다
import { G, $, until } from '../core.js';
import * as UI from './talk.js';

const B = { eat: '#bEat', spit: '#bSpit', s1: '#bS1', s2: '#bS2', boost: '#bBoost', log: '#bLog' };
export class Teach {
  constructor() {
    this.on = {};
    this.n = {};
    this.now = null;
  }
  // from: 몇 번째 장면부터 시작하는지. 앞 장면에서 배운 단추는 켜 둔다
  reset(from) {
    this.on = {};
    const have = [[], ['eat', 'spit'], ['eat', 'spit', 's1', 's2']];
    for (const k of Object.keys(B)) UI.cls('h-' + k, false);
    const L = from < 4 ? have[from - 1] : [...have[2], 'boost', 'log'];
    for (const k of L) this.show(k);
    this.stop();
  }
  show(k) {
    this.on[k] = true;
    UI.cls('h-' + k, true);
  }
  // 나타나 깜빡인다. solo면 누를 때까지 다른 단추가 흐리다
  call(k, solo = true) {
    this.stop();
    this.show(k);
    this.now = k;
    this.at = G.t;
    $(B[k]).classList.add('call');
    $('#btns').classList.toggle('teach', solo);
  }
  stop() {
    this.now = null;
    for (const s of Object.values(B)) $(s).classList.remove('call');
    $('#btns').classList.remove('teach');
  }
  hit(k) {
    this.n[k] = (this.n[k] || 0) + 1;
    if (this.now === k) this.stop();
  }
  // 저절로 한 번 눌리는 모습
  async self(k) {
    this.show(k);
    const b = $(B[k]);
    b.classList.add('dn', 'pop');
    const t = G.t;
    await until(() => G.t > t + 0.9);
    b.classList.remove('dn', 'pop');
  }
  update() {
    // 누르지 않아도 언젠가는 흐린 단추가 돌아온다
    if (this.now && G.t - this.at > 40) this.stop();
  }
}

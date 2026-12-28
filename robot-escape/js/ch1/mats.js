// 1장에서 새로 만드는 물건의 재질과 그림
import * as T from '../../vendor/lib.js';
import { patchDyn } from '../shade.js';

// 상자 글씨. 휴대폰마다 있는 굵은 한글 글꼴
export const KF = "'Apple SD Gothic Neo','Noto Sans KR','Noto Sans CJK KR','Malgun Gothic',sans-serif";
export const mat = (c, r = 0.85, o = {}) => patchDyn(new T.MeshStandardMaterial({ color: c, roughness: r, ...o }));
export function tex(w, h, f, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  if (rx !== 1 || ry !== 1) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry);
  }
  return t;
}
export const mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = sh;
  return o;
};
export const box = (w, h, d, m, x, y, z) => mesh(new T.BoxGeometry(w, h, d, 2, 2, 2), m, x, y, z);
let seed = 5;
export const sr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// 조각보 이불
export const quilt = () =>
  tex(1024, 512, (x, w, h) => {
    const C = ['#d98b6a', '#f0dcb8', '#6f8fa8', '#e7b75e', '#8ea47c', '#f4ead8', '#b9606a'],
      s = 64;
    for (let j = 0; j < h / s; j++)
      for (let i = 0; i < w / s; i++) {
        x.fillStyle = C[(i * 3 + j * 5 + ((i * j) % 3)) % 7];
        x.fillRect(i * s, j * s, s, s);
        x.fillStyle = 'rgba(255,255,255,.28)';
        if ((i + j) % 3 === 0)
          for (let k = 0; k < 9; k++) {
            x.beginPath();
            x.arc(i * s + 12 + (k % 3) * 20, j * s + 12 + ((k / 3) | 0) * 20, 4, 0, 7);
            x.fill();
          }
        if ((i + j) % 3 === 1) for (let k = 0; k < 4; k++) x.fillRect(i * s, j * s + 6 + k * 16, s, 5);
        x.strokeStyle = 'rgba(70,50,40,.35)';
        x.lineWidth = 2;
        x.setLineDash([5, 4]);
        x.strokeRect(i * s + 4, j * s + 4, s - 8, s - 8);
      }
  });
// 사슴 그려진 포장지
export function deer(x, w, h) {
  x.fillStyle = '#b8392f';
  x.fillRect(0, 0, w, h);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const X = (((i + 0.5 + (j % 2) * 0.5) * w) / 4) % w,
        Y = ((j + 0.5) * h) / 4;
      x.save();
      x.translate(X, Y);
      x.scale(w / 512, w / 512);
      x.fillStyle = x.strokeStyle = '#fbeed2';
      x.lineWidth = 5;
      x.lineCap = 'round';
      x.beginPath();
      x.ellipse(0, 6, 25, 13, 0, 0, 7);
      x.fill();
      x.beginPath();
      x.ellipse(31, -20, 12, 8, 0.5, 0, 7);
      x.fill();
      const L = (...p) => {
        x.beginPath();
        x.moveTo(p[0], p[1]);
        for (let k = 2; k < p.length; k += 2) x.lineTo(p[k], p[k + 1]);
        x.stroke();
      };
      L(18, 0, 27, -18);
      for (const q of [-18, -9, 10, 19]) L(q, 12, q, 38);
      L(26, -26, 18, -46, 8, -50);
      L(20, -40, 26, -52);
      L(32, -27, 36, -47, 46, -50);
      L(35, -40, 28, -50);
      x.restore();
    }
}
// 상자 옆면에 그려진 둥글고 납작한 기계
export function machine(x, X, Y, s, bg = '#f6f3ec') {
  x.save();
  x.translate(X, Y);
  x.scale(s, s);
  x.fillStyle = 'rgba(40,50,70,.16)';
  x.beginPath();
  x.ellipse(0, 38, 128, 20, 0, 0, 7);
  x.fill();
  x.fillStyle = '#2d333d';
  x.beginPath();
  x.ellipse(0, 18, 122, 36, 0, 0, 7);
  x.fill();
  x.fillRect(-122, 0, 244, 18);
  x.fillStyle = '#59626f';
  x.beginPath();
  x.ellipse(0, 0, 122, 36, 0, 0, 7);
  x.fill();
  x.fillStyle = '#7d8896';
  x.beginPath();
  x.ellipse(0, -2, 104, 28, 0, 0, 7);
  x.fill();
  x.fillStyle = '#2d333d';
  x.beginPath();
  x.ellipse(0, -8, 30, 10, 0, 0, 7);
  x.fill();
  x.fillStyle = '#7fe3ff';
  x.beginPath();
  x.roundRect(-34, 30, 68, 7, 3);
  x.fill();
  x.restore();
}

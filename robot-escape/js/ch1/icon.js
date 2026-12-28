import { deer } from './mats.js';
import { cardArt } from './make.js';

// 먼지통 칸에 그리는 작은 그림
export function icon(t) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const x = c.getContext('2d');
  x.translate(48, 48);
  x.lineCap = x.lineJoin = 'round';
  const E = (X, Y, a, b, f, r = 0) => {
    x.fillStyle = f;
    x.beginPath();
    x.ellipse(X, Y, a, b, r, 0, 7);
    x.fill();
  };
  if (t === 'crumb')
    for (const [a, b, s] of [
      [-16, 10, 13],
      [13, 14, 10],
      [2, -10, 11],
      [-20, -14, 5],
      [22, -8, 6],
      [-2, 26, 5],
    ]) {
      x.fillStyle = '#eeb252';
      x.beginPath();
      for (let k = 0; k < 6; k++) x.lineTo(a + Math.cos(k + a) * s * (k % 2 ? 1 : 0.8), b + Math.sin(k + a) * s);
      x.fill();
    }
  if (t === 'lego') {
    x.fillStyle = '#d8372c';
    x.fillRect(-30, -8, 60, 28);
    for (const k of [-22, -6, 10]) x.fillRect(k, -18, 12, 12);
  }
  if (t === 'sock') {
    x.fillStyle = '#7a86a0';
    x.beginPath();
    x.moveTo(-14, -32);
    x.lineTo(10, -32);
    x.lineTo(10, 4);
    x.quadraticCurveTo(34, 10, 30, 26);
    x.lineTo(-6, 28);
    x.quadraticCurveTo(-16, 24, -14, 4);
    x.fill();
    x.fillStyle = '#c9d2e2';
    x.fillRect(-15, -34, 26, 9);
  }
  if (t === 'rice')
    for (const [a, b, r] of [
      [-14, -8, 0.5],
      [10, -14, -0.6],
      [2, 8, 0.2],
      [-16, 18, -0.4],
      [22, 14, 0.9],
    ])
      E(a, b, 11, 5.5, '#fffaf0', r);
  if (t === 'crayon') {
    x.rotate(-0.6);
    x.fillStyle = '#4b9ade';
    x.fillRect(-28, -8, 42, 16);
    x.beginPath();
    x.moveTo(14, -8);
    x.lineTo(32, 0);
    x.lineTo(14, 8);
    x.fill();
  }
  if (t === 'mouse') {
    E(4, 6, 26, 17, '#9aa3b5');
    E(-16, -8, 10, 10, '#e6a6ae');
    x.strokeStyle = '#e6a6ae';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(28, 8);
    x.quadraticCurveTo(42, 0, 36, -16);
    x.stroke();
    E(-15, 6, 3, 3, '#222');
    E(-26, 22, 7, 7, '#f2c14e');
  }
  if (t === 'tape') {
    x.strokeStyle = '#ead9a2';
    x.lineWidth = 10;
    x.beginPath();
    x.arc(0, 0, 19, 0.4, 5.4);
    x.stroke();
  }
  if (t === 'deer') {
    x.save();
    x.beginPath();
    x.moveTo(-30, -24);
    x.lineTo(26, -28);
    x.lineTo(32, 22);
    x.lineTo(4, 28);
    x.lineTo(-28, 20);
    x.clip();
    x.translate(-48, -48);
    x.scale(0.375, 0.375);
    deer(x, 256, 256);
    x.restore();
  }
  if (t === 'ribbon') {
    x.strokeStyle = '#d8443a';
    x.lineWidth = 11;
    x.beginPath();
    x.arc(-8, 0, 17, 0.5, 5.6);
    x.stroke();
    x.beginPath();
    x.moveTo(6, 10);
    x.quadraticCurveTo(20, 24, 32, 8);
    x.stroke();
  }
  if (t === 'card') {
    x.translate(-46, -23);
    x.scale(92 / 1024, 46 / 512);
    cardArt(x, 1024, 512);
  }
  return c;
}

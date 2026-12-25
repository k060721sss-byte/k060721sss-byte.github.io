// 눈밭 그림 카드와, 그림이 든 링크 (서버 없이 주소에 길을 담는다)
import { G, $, clamp } from './core.js';
import { fmt } from './ui.js';
export { decode, decodeMess } from './path.js';
const URL0 = 'https://5bunman.kr/robot-escape/';
export const en = () => LANG === 'en' ? '-en' : '';   // 미리보기 글과 그림도 보내는 사람 말로
export function encode(path, meta = {}, raw) {   // 점 최대 110개(이어 그린 그림은 200개), 좌표 하나에 1바이트
  const p = path, step = Math.max(.09, yl(p) / (raw ? 84 : meta.n > 1 ? 190 : 104)), q = [p[0]]; let acc = 0;
  for (let i = 1; i < p.length; i++) { if (p[i][2]) { q.push(p[i][2] === 2 ? 1 : 0, p[i]); acc = 0; continue; } acc += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (acc >= step || i === p.length - 1 || p[i + 1][2]) { q.push(p[i]); acc = 0; } }   // 획이 끊기는 곳은 0,0, 그린 사람이 바뀌는 곳은 0,1로 적는다
  const b = new Uint8Array(3 + q.length * 2); b[0] = 1 | (meta.cat ? 2 : 0) | (meta.all ? 4 : 0) | (Math.min(31, (meta.n || 1) - 1) << 3); const sec = clamp(Math.round(meta.time || 0), 0, 3599); b[1] = sec >> 8; b[2] = sec & 255; q.forEach((a, i) => { if (!a) return; if (a === 1) { b[4 + i * 2] = 1; return; } b[3 + i * 2] = clamp(Math.round((a[0] + 9.6) / 19.2 * 255), 1, 255); b[4 + i * 2] = clamp(Math.round((a[1] + 9.6) / 19.2 * 255), 1, 255); });
  while (raw && raw.length > 1100) { const o = []; let k = 0; for (let i = 0; i < raw.length; i += 2) { const cut = !raw[i] || !raw[i - 2] || !raw[i + 2]; if (cut || k++ % 3) o.push(raw[i], raw[i + 1]); } if (o.length >= raw.length) break; raw = Uint8Array.from(o); }
  if (raw && raw.length) { const o = new Uint8Array(b.length + 2 + raw.length); o.set(b.subarray(0, 3)); o.set(raw, 3); o[4 + raw.length] = 1; o.set(b.subarray(3), 5 + raw.length); return b64(o); }   /* 받은 점은 다시 고르지 않고 그대로 싣는다. 몇 사람을 거쳐도 앞 그림이 뭉개지지 않는다 */
  return b64(b);
}
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// 집 안에서 저지른 참사: 지나온 길과, 몇 번째부터 묻히고 다녔는지
export function messLink(path) {
  const k0 = path.findIndex(p => p[3]), step = Math.max(.12, yl(path) / 104), q = []; let acc = 9, k = 0; path.forEach((p, i) => { if (i) acc += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); if (acc >= step || i === k0 || i === path.length - 1) { if (i === k0) k = q.length; q.push(p); acc = 0; } }); if (q.length < 4) return URL0;
  const b = new Uint8Array(2 + q.length * 2); b[0] = 1; b[1] = Math.min(255, k); q.forEach((a, i) => { b[2 + i * 2] = clamp(Math.round(a[0] / 15.8 * 255), 0, 255); b[3 + i * 2] = clamp(Math.round((a[1] + 8.1) / 8.2 * 255), 0, 255); }); return URL0 + 's/mess' + en() + '/?mess=' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// 무엇을 그렸는지 알아보면 그 모양의 미리보기를 붙인다. 서버가 없으니 미리 그려 둔 그림 가운데 가장 닮은 것을 고른다
const arc = (x, y, r, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }), TP = Math.PI * 2;
export const SHAPES = {
  heart: [Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TP; return [16 * Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; })],
  star: [Array.from({ length: 6 }, (_, i) => [Math.sin(i * TP * .4), -Math.cos(i * TP * .4)])], circle: [arc(0, 0, 1, 0, TP)], spiral: [Array.from({ length: 70 }, (_, i) => { const t = i / 69; return [Math.cos(t * TP * 2.6) * (.08 + t * .92), Math.sin(t * TP * 2.6) * (.08 + t * .92)]; })],
  smile: [arc(0, 0, 1, 0, TP), arc(-.36, -.28, .07, 0, TP, 8), arc(.36, -.28, .07, 0, TP, 8), arc(0, .08, .52, .35, 2.79)], eight: [Array.from({ length: 97 }, (_, i) => { const t = i / 96 * TP; return [Math.sin(t) * 1.15, Math.sin(t) * Math.cos(t) * 1.15]; })],
  house: [[[-.75, 1], [-.75, -.1], [0, -.95], [.75, -.1], [.75, 1], [-.75, 1]]], tree: [[[0, -1], [.8, .7], [-.8, .7], [0, -1]]] };
function sig(S) {   // 획들을 14x14 칸에 흐리게 찍는다
  const P = []; let L = 0; S.forEach(s => s.forEach((p, i) => i && (L += Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1])))); S.forEach(s => { for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / L * 260)); for (let k = 0; k < n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } });
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } const z = Math.max(b - a, d - c) || 1, N = 14, g = new Float32Array(N * N); for (const [x, y] of P) { const u = ((x - (a + b) / 2) / z + .5) * 10 + 1.5, v = ((y - (c + d) / 2) / z + .5) * 10 + 1.5; for (let j = Math.max(0, Math.floor(v - 2)); j < Math.min(N, v + 3); j++) for (let i = Math.max(0, Math.floor(u - 2)); i < Math.min(N, u + 3); i++) g[j * N + i] = Math.max(g[j * N + i], Math.exp(-((i - u) ** 2 + (j - v) ** 2) / 1.5)); }
  const m = Math.hypot(...g) || 1; return g.map(q => q / m);
}
let SIG = null;
export function shapeOf(path) {
  const S = []; path.forEach((p, i) => { if (!i || (p[2] && p.length === 3)) S.push([]); S[S.length - 1].push(p); }); if (yl(path) < 3) return ''; if (!SIG) { SIG = []; for (const k in SHAPES) for (const r of k === 'circle' ? [0] : k === 'spiral' ? [0, 1.57, 3.14, 4.71] : k === 'eight' ? [0, 1.57, .3, -.3] : [0, .28, -.28]) for (const f of k === 'spiral' ? [1, -1] : [1]) SIG.push([k, sig(SHAPES[k].map(s => s.map(([x, y]) => [(x * Math.cos(r) - y * Math.sin(r)) * f, x * Math.sin(r) + y * Math.cos(r)])))]); }
  const g = sig(S), B = {}; for (const [k, t] of SIG) { let d = 0; for (let i = 0; i < g.length; i++) d += g[i] * t[i]; B[k] = Math.max(B[k] || 0, d); } if (S.length < 3) delete B.smile; else delete B.spiral; const o = Object.entries(B).sort((a, b) => b[1] - a[1]); shapeOf.o = o; return o[0][1] > .84 && o[0][1] - o[1][1] > .02 ? o[0][0] : '';
}
export const link = (path, meta, raw) => URL0 + 's/' + (shapeOf(path) || (meta && meta.cat ? 'cat' : 'snow')) + en() + '/?snow=' + encode(path, meta, raw);

const yl = path => path.reduce((s, a, i) => i && !(a[2] && a.length === 3) ? s + Math.hypot(a[0] - path[i - 1][0], a[1] - path[i - 1][1]) : s, 0);
export const lengthOf = yl;
// 폴라로이드 한 장
export function polaroid(cv, img, o) {
  const x = cv.getContext('2d'), W = 1080, H = 1350; x.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); x.fillStyle = '#fdf6e8'; x.fillRect(0, 0, W, H); x.save(); x.beginPath(); x.rect(48, 48, 984, 960); x.clip(); x.fillStyle = '#0a1020'; x.fillRect(48, 48, 984, 960); if (img) x.drawImage(img, 0, 0, img.width, img.height, 48, 48, 984, 960); if (o.over) o.over(x); const g = x.createLinearGradient(0, 48, 0, 1008); g.addColorStop(0, 'rgba(255,190,110,.05)'); g.addColorStop(1, 'rgba(10,16,40,.14)'); x.fillStyle = g; x.fillRect(48, 48, 984, 960); x.restore();
  x.textAlign = 'left'; x.fillStyle = '#b34a20'; let fs = 84; do { x.font = `${fs}px "Bagel Fat One", Jua, sans-serif`; fs -= 3; } while (x.measureText(o.title).width > 960 && fs > 40); x.fillText(o.title, 54, 1112); x.fillStyle = '#4a3d33'; let cs = 38; do { x.font = cs + 'px Jua, sans-serif'; cs -= 1; } while (x.measureText(o.copy).width > (o.time ? 790 : 968) && cs > 24); x.fillText(o.copy, 56, 1178); x.fillStyle = '#8a7a6a'; x.font = '34px Jua, sans-serif'; x.fillText(o.stat, 56, 1238); if (o.time) { x.textAlign = 'right'; x.font = '30px Jua, sans-serif'; x.fillText(tr('탈출 시간'), 1026, 1172 - 0); x.fillStyle = '#b34a20'; x.font = '82px "Bagel Fat One", Jua, sans-serif'; x.fillText(o.time, 1028, 1248); x.textAlign = 'left'; } x.fillStyle = '#d9622f'; x.font = '34px Jua, sans-serif'; x.fillText('5bunman.kr', 56, 1302); x.textAlign = 'right'; x.fillStyle = '#8a7a6a'; x.fillText(tr('로봇청소기 탈출'), 1026, 1302); x.textAlign = 'left';
}
const blobOf = cv => new Promise(r => cv.toBlob(r, 'image/jpeg', .92));
export function savePic(cv) { if (/KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER|Threads|TikTok|Barcelona/i.test(navigator.userAgent)) return 'hold'; blobOf(cv).then(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'robot-escape.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); return 'saved'; }
export const canPic = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'a.jpg', { type: 'image/jpeg' })] })); } catch (e) { return false; } };
export const canCopyPic = () => !!(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write);
export async function copyPic(cv) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise(r => cv.toBlob(r, 'image/png')) })]); return 'copied'; } catch (e) { return savePic(cv) === 'saved' ? 'copied-file' : 'fail'; } }
export async function shareLink(text, url) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: tr('로봇청소기 탈출'), text, url }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  try { await navigator.clipboard.writeText(text + '\n' + url); return 'copied'; } catch (e) { return 'fail'; }
}
export async function share(cv, text, url) {
  const b = await blobOf(cv), f = new File([b], 'robot-escape.jpg', { type: 'image/jpeg' }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: text + '\n' + url }); return 'shared'; } if (navigator.share) { await navigator.share({ title: tr('로봇청소기 탈출'), text, url }); return 'shared'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  try { await navigator.clipboard.writeText(text + '\n' + url); return 'copied'; } catch (e) { return 'fail'; }
}

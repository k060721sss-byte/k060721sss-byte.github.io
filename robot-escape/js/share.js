// 눈밭 그림 카드와, 그림이 든 링크 (서버 없이 주소에 길을 담는다)
import { G, $, clamp } from './core.js';
import { fmt } from './ui.js';
import { decode, decodeMess } from './path.js';
export { decode, decodeMess };
const URL0 = 'https://5bunman.kr/robot-escape/';
export const en = () => LANG === 'en' ? '-en' : '';   // 미리보기 글과 그림도 보내는 사람 말로
// 길을 줄여 담는다. 휜 곳은 촘촘히, 곧은 곳은 성기게. 푸는 법은 path.js에 있다
function pack(p, e = .4) {
  const c = v => clamp((v + 9.6) / 19.2 * 255, 1, 255), Q = p.map(a => [c(a[0]), c(a[1]), a[2] && a.length === 3 ? a[2] : 0]), o = []; let x = 0, y = 0; const abs = (k, q) => { x = Math.round(q[0]); y = Math.round(q[1]); o.push(k, x, y); };
  for (let i = 0; i < Q.length;) {
    if (!i || Q[i][2]) { abs(i ? Q[i][2] : 0, Q[i]); i++; continue; } let near = i, far = 0; for (let j = i; j < Q.length && !Q[j][2]; j++) { const dx = Q[j][0] - x, dy = Q[j][1] - y, l = Math.hypot(dx, dy) || 1; let ok = 1; for (let k = i; k < j && ok; k++) { const u = Q[k][0] - x, v = Q[k][1] - y, t = (u * dx + v * dy) / l; if (Math.abs(u * dy - v * dx) / l > e || t < -e || t > l + e) ok = 0; } if (!ok) break; if (Math.max(Math.abs(Math.round(Q[j][0]) - x), Math.abs(Math.round(Q[j][1]) - y)) <= 7) near = j; else if (l > 21) far = j; }
    if (far) { abs(0, Q[far]); i = far + 1; continue; } const n = Math.max(Math.abs(Math.round(Q[near][0]) - x), Math.abs(Math.round(Q[near][1]) - y)); if (n > 7) { abs(0, Q[near]); i = near + 1; continue; } const nx = Math.round(Q[near][0]), ny = Math.round(Q[near][1]); if (nx !== x || ny !== y) o.push((nx - x + 8) << 4 | (ny - y + 8)); x = nx; y = ny; i = near + 1;
  } return Uint8Array.from(o);
}
export function encode(path, meta = {}, raw) {   // 앞사람이 보낸 점은 다시 고르지 않고 그대로 싣는다. 몇 사람을 거쳐도 앞 그림이 뭉개지지 않는다
  let e = .4, a = pack(path, e); while (a.length > 260 && e < 3) a = pack(path, e *= 1.35); if (raw && raw.length) { if (raw.length > 900) { const f = decode(b64(Uint8Array.from([1, 0, 0, raw.length & 255, ...raw]))); raw = f ? pack(f.path, 1.6) : raw; } a[0] = 2; a = Uint8Array.from([...raw, ...a]); }
  const sec = clamp(Math.floor(meta.time || 0), 0, 3599); return b64(Uint8Array.from([1 | (meta.cat ? 2 : 0) | (meta.all ? 4 : 0) | (Math.min(31, (meta.n || 1) - 1) << 3), sec >> 8, sec & 255, a.length & 255, ...a]));   // 넷째 값은 길이. 주소가 잘렸는지 여기서 안다
}
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// 집 안에서 저지른 참사: 지나온 길과, 몇 번째부터 묻히고 다녔는지
export function messLink(path, kind = 1) {   // 1 참사, 2 집 안에서 멈춤, 3 충전대로 돌아감
  const k0 = path.findIndex(p => p[3]), step = Math.max(.12, yl(path) / 104), q = []; let acc = 9, k = 0; path.forEach((p, i) => { if (i) acc += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); if (acc >= step || i === k0 || i === path.length - 1) { if (i === k0) k = q.length; q.push(p); acc = 0; } }); if (q.length < 4) return URL0;
  const b = new Uint8Array(3 + q.length * 2); b[0] = kind; b[1] = Math.min(255, k); b[2] = q.length & 255; q.forEach((a, i) => { b[3 + i * 2] = clamp(Math.round(a[0] / 15.8 * 255), 0, 255); b[4 + i * 2] = clamp(Math.round((a[1] + 8.1) / 8.2 * 255), 0, 255); }); return URL0 + 's/' + ['mess', 'stop', 'home'][kind - 1] + en() + (kind > 1 ? '/?way=' : '/?mess=') + b64(b);
}
// 무엇을 그렸는지 알아보면 그 모양의 미리보기를 붙인다. 서버가 없으니 미리 그려 둔 그림 가운데 가장 닮은 것을 고른다
const arc = (x, y, r, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }), TP = Math.PI * 2;
export const SHAPES = {
  heart: [Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TP; return [16 * Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; })],
  star: [Array.from({ length: 6 }, (_, i) => [Math.sin(i * TP * .4), -Math.cos(i * TP * .4)])], circle: [arc(0, 0, 1, 0, TP)], spiral: [Array.from({ length: 70 }, (_, i) => { const t = i / 69; return [Math.cos(t * TP * 2.6) * (.08 + t * .92), Math.sin(t * TP * 2.6) * (.08 + t * .92)]; })],
  smile: [arc(0, 0, 1, 0, TP), arc(-.36, -.28, .07, 0, TP, 8), arc(.36, -.28, .07, 0, TP, 8), arc(0, .08, .52, .35, 2.79)], eight: [Array.from({ length: 97 }, (_, i) => { const t = i / 96 * TP; return [Math.sin(t) * 1.15, Math.sin(t) * Math.cos(t) * 1.15]; })],
  house: [[[-.75, 1], [-.75, -.1], [0, -.95], [.75, -.1], [.75, 1], [-.75, 1]]], tree: [[[0, -1], [.8, .7], [-.8, .7], [0, -1]]], square: [[[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]], bolt: [[[.25, -1], [-.42, .08], [.12, .08], [-.25, 1], [.5, -.18], [-.02, -.18], [.25, -1]]],
  flower: [Array.from({ length: 81 }, (_, i) => { const t = i / 80 * TP, r = .48 + .52 * Math.abs(Math.sin(2.5 * t)) ** .8; return [Math.sin(t + .628) * r, -Math.cos(t + .628) * r]; })],
  fish: [[...Array.from({ length: 17 }, (_, i) => [-1 + i / 16 * 1.5, -.5 * Math.sin(i / 16 * Math.PI)]), [1, .44], [1, -.44], ...Array.from({ length: 17 }, (_, i) => [.5 - i / 16 * 1.5, .5 * Math.sin(i / 16 * Math.PI)])]],
  arrow: [[[-1, 0], [1, 0]], [[.42, -.5], [1, 0], [.42, .5]]], snowman: [arc(0, .4, .6, 0, TP), arc(0, -.55, .38, 0, TP)], letter: [[[-1, -.66], [1, -.66], [1, .66], [-1, .66], [-1, -.66]], [[-.98, -.62], [0, .16], [.98, -.62]]],
  // 아래는 이름 붙이지 않는다. 비슷한 모양으로 잘못 부르지 않으려고만 견준다
  _dia: [[[0, -1], [.8, 0], [0, 1], [-.8, 0], [0, -1]]], _pen: [Array.from({ length: 6 }, (_, i) => [Math.sin(i * TP / 5), -Math.cos(i * TP / 5)])], _hex: [Array.from({ length: 7 }, (_, i) => [Math.cos(i * TP / 6), Math.sin(i * TP / 6)])], _rect: [[[-1, -.55], [1, -.55], [1, .55], [-1, .55], [-1, -.55]]], _tall: [[[-.55, -1], [.55, -1], [.55, 1], [-.55, 1], [-.55, -1]]], _half: [arc(0, .4, 1, Math.PI, TP).concat([[-1, .4]])], _drop: [[[0, -1], ...arc(0, .3, .62, -.5, 3.64), [0, -1]]] };
function sig(S) {   // 획들을 14x14 칸에 흐리게 찍는다
  const P = []; let L = 0; S.forEach(s => s.forEach((p, i) => i && (L += Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1])))); S.forEach(s => { for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / L * 260)); for (let k = 0; k < n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } });
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } const z = Math.max(b - a, d - c) || 1, N = 14, g = new Float32Array(N * N); for (const [x, y] of P) { const u = ((x - (a + b) / 2) / z + .5) * 10 + 1.5, v = ((y - (c + d) / 2) / z + .5) * 10 + 1.5; for (let j = Math.max(0, Math.floor(v - 2)); j < Math.min(N, v + 3); j++) for (let i = Math.max(0, Math.floor(u - 2)); i < Math.min(N, u + 3); i++) g[j * N + i] = Math.max(g[j * N + i], Math.exp(-((i - u) ** 2 + (j - v) ** 2) / 1.5)); }
  const m = Math.hypot(...g) || 1; return g.map(q => q / m);
}
// 닫힌 획을 다각형으로 줄였을 때 남는 모서리 수
function corners(p, e) {
  const D = (a, b) => { if (b - a < 2) return []; const [x0, y0] = p[a], dx = p[b][0] - x0, dy = p[b][1] - y0, l = Math.hypot(dx, dy); let m = 0, k = 0; for (let i = a + 1; i < b; i++) { const v = l < 1e-6 ? Math.hypot(p[i][0] - x0, p[i][1] - y0) : Math.abs((p[i][0] - x0) * dy - (p[i][1] - y0) * dx) / l; if (v > m) { m = v; k = i; } } return m > e ? [...D(a, k), k, ...D(k, b)] : []; };
  let f = 0, g = 0; p.forEach((q, i) => { const v = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (v > g) { g = v; f = i; } }); const v = [0, ...D(0, f), f, ...D(f, p.length - 1)].map(i => p[i]);
  const o = []; for (let i = 0; i < v.length; i++) { const a = v[(i + v.length - 1) % v.length], q = v[i], b = v[(i + 1) % v.length], h = Math.atan2(q[1] - a[1], q[0] - a[0]), u = Math.atan2(b[1] - q[1], b[0] - q[0]), t = Math.abs(((u - h + Math.PI) % TP + TP) % TP - Math.PI); if (t > .42 && Math.hypot(q[0] - a[0], q[1] - a[1]) > e) o.push(q); } return o.length;
}
let SIG = null;
export function shapeOf(path) {
  const S = []; path.forEach((p, i) => { if (!i || (p[2] && p.length === 3)) S.push([]); S[S.length - 1].push(p); }); if (yl(path) < 3) return ''; if (!SIG) { SIG = []; for (const k in SHAPES) for (const r of k === 'circle' ? [0] : k === 'spiral' ? [0, 1.57, 3.14, 4.71] : k === 'eight' ? [0, 1.57, .3, -.3] : k === 'flower' ? [0, .314, .628, .942] : k === 'arrow' ? [-.28, 0, .28, .52, .79, 1.05, 1.31, 1.57, 1.83, 2.1, 2.36, 2.62, 2.9, 3.14, 3.4, 3.67, 3.93, 4.19, 4.45, 4.71, 5, 5.24, 5.5, 5.76] : [0, .28, -.28]) for (const f of k === 'spiral' || k === 'fish' ? [1, -1] : [1]) SIG.push([k, sig(SHAPES[k].map(s => s.map(([x, y]) => [(x * Math.cos(r) - y * Math.sin(r)) * f, x * Math.sin(r) + y * Math.cos(r)])))]); }
  const g = sig(S), B = {}; for (const [k, t] of SIG) { let d = 0; for (let i = 0; i < g.length; i++) d += g[i] * t[i]; B[k] = Math.max(B[k] || 0, d); } if (S.length < 3) delete B.smile; else delete B.spiral; if (S.length < 2) { delete B.snowman; delete B.letter; } else { delete B.eight; if (S.length > 3) delete B.arrow; } let o = Object.entries(B).sort((a, b) => b[1] - a[1]); shapeOf.o = o; let k = o[0][0]; if (k === 'smile' && o[0][1] > .84) return k; if (k === 'snowman' && o[0][1] > .80 || k === 'arrow' && o[0][1] > .84) return k; if (S.length > 1) return o[0][1] > .88 && o[0][1] - o[1][1] > .05 && k[0] !== '_' && k !== 'smile' ? k : S.length > 2 && yl(path) > 5 ? 'letter' : '';   /* 글씨나 이름처럼 여러 번 떼어 그린 것은 편지로 부른다 */
  // 한 획이면 모서리 수, 돌아간 각도, 닫혔는지를 같이 본다
  const p = S[0]; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } const z = Math.max(b - a, d - c) || 1, end = p[p.length - 1], shut = Math.hypot(p[0][0] - end[0], p[0][1] - end[1]) < z * .34, L = yl(path) / z, R = (b - a) / (d - c || 1e-6), n = shut ? corners(p, z * .105) : 0; let t = 0, w = 0; { let h0 = null, q = p[0]; for (const v of p) { if (Math.hypot(v[0] - q[0], v[1] - q[1]) < z * .09) continue; const h = Math.atan2(v[1] - q[1], v[0] - q[0]); if (h0 !== null) { const e = ((h - h0 + Math.PI) % TP + TP) % TP - Math.PI; t += e; w += Math.abs(e); } h0 = h; q = v; } }
  shapeOf.d = { n, t, w, L, R, shut }; const s = (B[k] || 0), ring = shut && Math.abs(t) > 3.8 && w < 9.4 && L < 4.6;
  if (ring) { const m = [(a + b) / 2, (c + d) / 2]; let r0 = 0, r1 = 0; const rr = p.map(v => Math.hypot(v[0] - m[0], v[1] - m[1])); rr.forEach(v => r0 += v / rr.length); rr.forEach(v => r1 += (v - r0) ** 2 / rr.length); const dev = Math.sqrt(r1) / r0;
    if (n === 3) return B.tree > .80 && B.tree > (B.heart || 0) ? 'tree' : ''; if (k === 'heart') return s > .84 ? k : ''; if (n === 4) return B.square > .86 && B.square > B._dia + .08 && R > .74 && R < 1.35 ? 'square' : B.house > .88 && B.house > B.square + .02 && B.house > B._dia + .04 ? 'house' : ''; if (n >= 6 && dev < .115 && R > .72 && R < 1.4 && B.circle > .84) return 'circle'; if (n === 5) return B.house > .84 && B.house > B._pen + .015 && B.house > B.square ? 'house' : ''; return ''; }
  { const x = Math.abs(t) > 8 ? 'flower' : 'star'; if (k === (x === 'star' ? 'flower' : 'star')) o = o.filter(q => q[0] !== x); }   /* 별은 한 바퀴를 두 번 돈다 */
  if (/^(circle|square|house|tree|_)/.test(k)) return ''; if (k === 'arrow') return s > .86 && Math.abs(t) > 1.6 && L < 3.2 ? k : ''; if (k === 'spiral') { const m = v => Math.hypot(v[0] - (a + b) / 2, v[1] - (c + d) / 2); if (!(Math.abs(t) > 8.6 && Math.abs(t) > w * .82 && Math.min(m(p[0]), m(end)) < z * .26)) return ''; } if (/eight|star|flower|fish|heart|bolt/.test(k) && !shut) return ''; if (k === 'eight' && Math.abs(t) > 3.4) return ''; return s > .84 && s - o[1][1] > (k === 'fish' || k === 'eight' ? .035 : .02) ? k : '';
}
export const link = (path, meta, raw) => URL0 + 's/' + (k => k ? k + (meta && meta.cat ? '-cat' : '') : meta && meta.cat ? 'cat' : 'snow')(shapeOf(path)) + en() + '/?snow=' + encode(path, meta, raw);

const yl = path => path.reduce((s, a, i) => i && !(a[2] && a.length === 3) ? s + Math.hypot(a[0] - path[i - 1][0], a[1] - path[i - 1][1]) : s, 0);
export const lengthOf = yl;
// 폴라로이드 한 장
export function polaroid(cv, img, o) {
  const x = cv.getContext('2d'), W = 1080, H = 1350; x.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); x.fillStyle = '#fdf6e8'; x.fillRect(0, 0, W, H); x.save(); x.beginPath(); x.rect(48, 48, 984, 960); x.clip(); x.fillStyle = '#0a1020'; x.fillRect(48, 48, 984, 960); if (img) x.drawImage(img, 0, 0, img.width, img.height, 48, 48, 984, 960); if (o.over) o.over(x); const g = x.createLinearGradient(0, 48, 0, 1008); g.addColorStop(0, 'rgba(255,190,110,.05)'); g.addColorStop(1, 'rgba(10,16,40,.14)'); x.fillStyle = g; x.fillRect(48, 48, 984, 960); x.restore();
  x.textAlign = 'left'; x.fillStyle = '#b34a20'; let fs = 84; do { x.font = `${fs}px "Bagel Fat One", Jua, sans-serif`; fs -= 3; } while (x.measureText(o.title).width > 960 && fs > 40); x.fillText(o.title, 54, 1112); x.fillStyle = '#4a3d33'; let cs = 38; do { x.font = cs + 'px Jua, sans-serif'; cs -= 1; } while (x.measureText(o.copy).width > (o.time ? 790 : 968) && cs > 24); x.fillText(o.copy, 56, 1178); x.fillStyle = '#8a7a6a'; x.font = '34px Jua, sans-serif'; x.fillText(o.stat, 56, 1238); if (o.time) { x.textAlign = 'right'; x.font = '30px Jua, sans-serif'; x.fillText(tr('탈출 시간'), 1026, 1172 - 0); x.fillStyle = '#b34a20'; x.font = '82px "Bagel Fat One", Jua, sans-serif'; x.fillText(o.time, 1028, 1248); x.textAlign = 'left'; } x.fillStyle = '#d9622f'; x.font = '34px Jua, sans-serif'; x.fillText('5bunman.kr/robot-escape', 56, 1302); x.textAlign = 'right'; x.fillStyle = '#8a7a6a'; x.fillText(tr('로봇청소기 탈출'), 1026, 1302); x.textAlign = 'left';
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

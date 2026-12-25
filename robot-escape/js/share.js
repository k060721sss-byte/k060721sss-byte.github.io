// 눈밭 그림 카드와, 그림이 든 링크 (서버 없이 주소에 길을 담는다)
import { G, $, clamp } from './core.js';
import { fmt } from './ui.js';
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
const jumpy = p => p.some((a, i) => i && !a[2] && Math.hypot(a[0] - p[i - 1][0], a[1] - p[i - 1][1]) > 3.4);   // 망가진 주소는 점이 멀리 튄다

export function decode(s) { try { s = /^[\w-]*/.exec(s)[0]; s = s.slice(0, s.length - (s.length % 4 === 1)); const r = atob(s.replace(/-/g, '+').replace(/_/g, '/')), b = Uint8Array.from(r, c => c.charCodeAt(0)); if (!(b[0] & 1) || b.length < 9) return null; const p = []; let cut = 0; for (let i = 3; i + 1 < b.length; i += 2) { if (!b[i]) { cut = !p.length ? 0 : b[i + 1] === 1 ? 2 : 1; continue; } p.push([b[i] / 255 * 19.2 - 9.6, b[i + 1] / 255 * 19.2 - 9.6, cut]); cut = 0; } if (p.length < 3 || jumpy(p)) return null; for (let r = 0; r < 2; r++) { const o = p.map(a => [a[0], a[1]]); for (let i = 1; i < p.length - 1; i++) if (!p[i][2] && !p[i + 1][2] && Math.abs(Math.atan2((o[i][0] - o[i - 1][0]) * (o[i + 1][1] - o[i][1]) - (o[i][1] - o[i - 1][1]) * (o[i + 1][0] - o[i][0]), (o[i][0] - o[i - 1][0]) * (o[i + 1][0] - o[i][0]) + (o[i][1] - o[i - 1][1]) * (o[i + 1][1] - o[i][1]))) < .75) for (const k of [0, 1]) p[i][k] = o[i][k] * .5 + (o[i - 1][k] + o[i + 1][k]) * .25; }   /* 1바이트로 줄이며 생긴 잔떨림을 편다. 별 모서리처럼 크게 꺾이는 곳은 그대로 둔다 */ const t = (b[1] << 8) | b[2]; return { raw: b.slice(3, 3 + (b.length - 3 >> 1) * 2), n: (b[0] >> 3) + 1, cat: !!(b[0] & 2), all: !!(b[0] & 4), time: t >= 10 && t < 3600 ? t : 0, path: p }; } catch (e) { return null; } }
// 집 안에서 저지른 참사: 지나온 길과, 몇 번째부터 묻히고 다녔는지
export function messLink(path) {
  const k0 = path.findIndex(p => p[3]), step = Math.max(.12, yl(path) / 104), q = []; let acc = 9, k = 0; path.forEach((p, i) => { if (i) acc += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); if (acc >= step || i === k0 || i === path.length - 1) { if (i === k0) k = q.length; q.push(p); acc = 0; } }); if (q.length < 4) return URL0;
  const b = new Uint8Array(2 + q.length * 2); b[0] = 1; b[1] = Math.min(255, k); q.forEach((a, i) => { b[2 + i * 2] = clamp(Math.round(a[0] / 15.8 * 255), 0, 255); b[3 + i * 2] = clamp(Math.round((a[1] + 8.1) / 8.2 * 255), 0, 255); }); return URL0 + 's/mess' + en() + '/?mess=' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeMess(s) { try { s = /^[\w-]*/.exec(s)[0]; s = s.slice(0, s.length - (s.length % 4 === 1)); const r = atob(s.replace(/-/g, '+').replace(/_/g, '/')), b = Uint8Array.from(r, c => c.charCodeAt(0)); if (b[0] !== 1 || b.length < 10) return null; const p = []; for (let i = 2; i + 1 < b.length; i += 2) p.push([b[i] / 255 * 15.8, b[i + 1] / 255 * 8.2 - 8.1]); if (jumpy(p)) return null; return { mess: true, k: b[1], path: p }; } catch (e) { return null; } }
export const link = (path, meta, raw) => URL0 + (meta && meta.cat ? 's/cat' : 's/snow') + en() + '/?snow=' + encode(path, meta, raw);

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

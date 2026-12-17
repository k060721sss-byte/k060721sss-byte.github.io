/* 탁자위의 마을 3D — 저장하고 나가기 / 이어하기 */
'use strict';

const SAVE_KEY = 'tv_save_v1';
const b64enc = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64dec = str => { const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

// 게임 상태(W, V)를 같은 객체를 가리키는 연결까지 그대로 JSON 으로 만든다
function packState() {
  const ids = new Map(), table = [];
  const enc = v => {
    if (v === undefined || typeof v === 'function') return null;
    if (v === null || typeof v !== 'object') return (typeof v === 'number' && !isFinite(v)) ? { $n: String(v) } : v;
    if (ArrayBuffer.isView(v)) return { $t: v.constructor.name, b: b64enc(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (ids.has(v)) return { $r: ids.get(v) };
    const id = table.length; ids.set(v, id);
    const out = Array.isArray(v) ? [] : {}; table.push(out);
    if (Array.isArray(v)) for (let i = 0; i < v.length; i++) out[i] = enc(v[i]);
    else for (const k of Object.keys(v)) { const e = enc(v[k]); if (e !== null || v[k] === null) out[k] = e; }
    return { $r: id };
  };
  const keep = { parts: W.parts, bolts: W.bolts, meteors: W.meteors };   // 순간 효과는 저장하지 않는다
  W.parts = []; W.bolts = []; W.meteors = [];
  let root; try { root = enc({ W, V, uid }); } finally { Object.assign(W, keep); }
  return { v: 1, root, table };
}
function unpackState(d) {
  const T = { Uint8Array, Float32Array, Int32Array, Uint16Array, Float64Array };
  const objs = d.table.map(o => Array.isArray(o) ? [] : {});
  const dec = v => {
    if (v === null || typeof v !== 'object') return v;
    if (v.$r !== undefined) return objs[v.$r];
    if (v.$t) { const u = b64dec(v.b); return new T[v.$t](u.buffer, u.byteOffset, u.byteLength / T[v.$t].BYTES_PER_ELEMENT); }
    if (v.$n) return Number(v.$n);
    return v;
  };
  d.table.forEach((o, i) => { const t = objs[i]; if (Array.isArray(o)) o.forEach((x, k) => { t[k] = dec(x); }); else for (const k of Object.keys(o)) t[k] = dec(o[k]); });
  return dec(d.root);
}
function saveInfo() {
  try { const m = JSON.parse(localStorage.getItem(SAVE_KEY + '_meta') || 'null'); return m && localStorage.getItem(SAVE_KEY) ? m : null; } catch (e) { return null; }
}
function saveGame() {
  try {
    const json = JSON.stringify(packState());
    localStorage.setItem(SAVE_KEY, json);
    localStorage.setItem(SAVE_KEY + '_meta', JSON.stringify({ name: V.name, day: W.dayNum, pop: W.people.filter(p => !p.gone).length, at: Date.now() }));
    return true;
  } catch (e) { console.error(e); return false; }
}
function loadGame() {
  const d = JSON.parse(localStorage.getItem(SAVE_KEY));
  const s = unpackState(d);
  W = s.W; V = s.V; uid = s.uid;
  W.parts = W.parts || []; W.bolts = W.bolts || []; W.meteors = W.meteors || [];
  W.dirty = true; W.hDirty = true; W.redrawT = 0;
  if (W.clock >= W.limit) { W.limit = W.clock + GAME_LEN; W.extended++; }   // 끝 카드에서 저장했다면 5분 더
  ended = false; C3.ready = false; camTween = null;
  initTerrainCanvas(); build3D(); layout(); renderTerrain(); logEl.innerHTML = '';
  selectTool('hand', true);
}
// 저장하고 허브로 나가기
function saveAndExit() {
  if (!started || !W) return;
  if (!saveGame()) { toast('저장이 안 돼요 🥲<small>이 화면에서는 저장을 쓸 수 없어요</small>', 2600); return; }
  toast('💾 저장했어요<small>다음에 "이어하기"로 돌아와요</small>', 1400);
  setTimeout(() => { location.href = '/'; }, 900);
}

/* 탁자위의 마을 3D — 불 · 이동 · 낙하 · 죽음 · 사람/동물 AI · 건물 · 마을 계획 */
'use strict';

/* ───────── 불 ───────── */
function ignite(i, amt = .5) {
  if (i < 0 || W.type[i] === 2 || W.type[i] === 1) return false;
  if (W.fuel[i] < .15 && W.fire[i] === 0) return false;
  if (W.fire[i] < amt) { W.fire[i] = amt; W.dirty = true; }
  return true;
}
function fireTick(dt) {
  const { GW, n, fire, fuel, moist, type, burnt, base } = W; let cnt = 0;
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  for (let i = 0; i < n; i++) {
    const f = fire[i];
    if (f > 0) {
      cnt++;
      fuel[i] -= .07; moist[i] = Math.max(0, moist[i] - .02);
      if (fuel[i] <= 0) { fuel[i] = 0; fire[i] = Math.max(0, f - .22); if (fire[i] === 0) { burnt[i] = 1; W.dirty = true; } }
      else fire[i] = Math.min(1, f + .15);
      if (f > .35) {
        const x = i % GW, y = (i / GW) | 0;
        for (let k = 0; k < 8; k++) {
          const j = idx(x + nb[k][0], y + nb[k][1]);
          if (j < 0 || fire[j] > 0 || fuel[j] < .25 || type[j] === 2 || type[j] === 1) continue;
          const p = (k < 4 ? .072 : .032) * Math.pow(1 - moist[j], 1.75);
          if (R() < p) { fire[j] = .12; W.dirty = true; }
        }
      }
    } else {
      if (burnt[i] > 0) {
        const b0 = burnt[i];
        burnt[i] = Math.max(0, b0 - dt * (.01 + moist[i] * .035));
        if (burnt[i] < .5) fuel[i] = Math.min(1, fuel[i] + dt * .03);
        if ((b0 * 10 | 0) !== (burnt[i] * 10 | 0)) W.dirty = true;
      } else if (type[i] === 0 || type[i] === 4) fuel[i] = Math.min(1, fuel[i] + dt * .05);
      if (type[i] !== 2) {
        const m0 = moist[i]; moist[i] += (base[i] - m0) * dt * .012;
        if (Math.abs(m0 - moist[i]) > .0005 && R() < .02) W.dirty = true;
      }
    }
  }
  W.fireCount = cnt;
}

/* ───────── 이동 ───────── */
function moveTo(e, tx, ty, speed, dt) {
  const dx = tx - e.x, dy = ty - e.y, d = hyp(dx, dy);
  if (d < 2) { e.moving = false; return true; }
  let sp = speed; if (e.swim) sp *= .45;
  if (isNight() && e.kind === 'wolf') sp *= 1.15;
  const s = Math.min(d, sp * dt);
  e.x += dx / d * s; e.y += dy / d * s;
  if (Math.abs(dx) > .5) e.face = dx < 0 ? -1 : 1;
  e.walk += s * .55; e.moving = true;
  return d < 3;
}
function randGround(cx, cy, r, tries = 12) {
  for (let k = 0; k < tries; k++) {
    const a = rand(0, TAU), rr = rand(0, r), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (onBoard(x, y, 8) && groundOk(x, y)) return { x, y };
  }
  return { x: clamp(cx, 10, W.BW - 10), y: clamp(cy, 10, W.BH - 10) };
}
function dangerFor(e) {
  const tx = Math.floor(e.x / TS), ty = Math.floor(e.y / TS);
  let best = null, bd = 1e9;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const i = idx(tx + dx, ty + dy);
    if (i >= 0 && W.fire[i] > .15) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = { x: (tx + dx + .5) * TS, y: (ty + dy + .5) * TS, k: 'fire' }; } }
  }
  for (const m of W.meteors) if (hyp(m.tx - e.x, m.ty - e.y) < 100) return { x: m.tx, y: m.ty, k: 'meteor' };
  return best;
}
function fleeFrom(e, src, dt, speed = 33) {
  let dx = e.x - src.x, dy = e.y - src.y, d = hyp(dx, dy) || 1;
  let tx = e.x + dx / d * 40, ty = e.y + dy / d * 40;
  tx = clamp(tx, 8, W.BW - 8); ty = clamp(ty, 8, W.BH - 8);
  moveTo(e, tx, ty, speed, dt);
}

/* ───────── 공중/낙하 ───────── */
function airPhysics(e, dt) {
  e.vz -= GRAV * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
  e.zmax = Math.max(e.zmax || 0, e.z);
  if (W.clock % .05 < dt && Math.hypot(e.vx, e.vy) > 200) part('dust', e.x, e.y, { z: e.z, max: .4, s: 1.5, c: 'rgba(255,255,255,.5)' });
  const inMug = hyp(e.x - W.mug.x, e.y - W.mug.y) < W.mug.r - 3, fl = inMug ? 37 : 0;
  if (e.z <= fl) { e.z = 0; land(e); }
}
function land(e) {
  const impact = hyp(e.vx, e.vy, e.vz);
  const soft = e.soft; e.soft = false;
  if (!onTable(e.x, e.y)) { e.air = false; e.falling = true; e.fallT = 0; SFX.fall(); if (e.kind === 'p') say(e, '으아아아…', 1.5, true); return; }
  const m = W.mug;
  if (hyp(e.x - m.x, e.y - m.y) < m.r - 3) {
    e.air = false; burst(m.x, m.y, 18, 'debris', () => ({ z: 37, vx: rand(-60, 60), vy: rand(-60, 60), vz: rand(60, 160), g: 500, c: '#5a3520', s: rand(1.5, 3), max: 1 }));
    SFX.splash(); W.st.coffee++; discover('coffee');
    if (e.kind === 'p') { kill(e, 'coffee'); } else { e.gone = true; log(`${e.kind === 'wolf' ? '늑대' : '양'} 한 마리가 커피에 빠졌다.`); }
    return;
  }
  if (!e.bounced && Math.abs(e.vz) > 170 && !soft) {
    e.bounced = true; e.impact = impact; e.vz = -e.vz * .3; e.vx *= .45; e.vy *= .45; e.z = .1;
    SFX.thud(); burst(e.x, e.y, 6, 'dust', () => ({ vx: rand(-30, 30), vy: rand(-15, 15), vz: rand(10, 30), max: .6, s: 2, c: 'rgba(220,200,160,.7)' }));
    return;
  }
  const imp = e.impact || impact; e.impact = 0;
  e.air = false; e.vx = e.vy = e.vz = 0; e.bounced = false;
  const i = tileAt(e.x, e.y);
  if (i >= 0 && W.type[i] === 2) { SFX.splash(); burst(e.x, e.y, 10, 'drop', () => ({ vx: rand(-30, 30), vy: rand(-20, 20), vz: rand(40, 110), g: 400, max: .7, c: '#bfe6f5' })); }
  if (soft) return;
  if (e.kind === 'p') {
    if (imp > 560) {
      if (R() < .22) { e.daze = 4; e.fear = Math.min(1, e.fear + .5); say(e, '살…았다?', 2.5, true); discover('cannon'); log(`<b>${e.name}</b>${batchim(e.name) ? '이' : '가'} 하늘을 날고도 살아남았다. 전설이 되었다.`, 'gold'); }
      else kill(e, 'impact');
    } else if (imp > 250) { e.daze = 2.4; e.fear = Math.min(1, e.fear + .25); say(e, pick(L.landHard), 2, true); }
    else say(e, pick(L.landOk), 1.8, true);
  } else {
    if (imp > 600) { e.gone = true; burst(e.x, e.y, 8, 'ghost', () => ({ vz: 20, max: 1.5, c: '#fff' })); }
    else if (imp > 250) e.daze = 2;
    if (e.kind === 'sheep' && !e.gone) { say(e, '메…', 1.2); }
  }
}
function updFalling(e, dt) {
  e.fallT += dt; e.x += e.vx * dt * .4; e.y += e.vy * dt * .4;
  if (e.fallT > 1.3) {
    e.gone = true; W.st.offtable++; discover('offtable');
    if (e.kind === 'p') kill(e, 'offtable', true);
    else log(`${e.kind === 'wolf' ? '늑대' : '양'} 한 마리가 탁자 밑으로 떨어졌다.`, '', 'falla', 6);
  }
}

/* ───────── 죽음 ───────── */
const DEATH = {
  fire: n => `<b>${n}</b>${batchim(n) ? '이' : '가'} 불길에 휩싸였다.`,
  lightning: n => `<b>${n}</b>${batchim(n) ? '이' : '가'} 번개에 맞았다.`,
  meteor: n => `<b>${n}</b>${batchim(n) ? '은' : '는'} 하늘에서 떨어진 돌을 피하지 못했다.`,
  wolf: n => `<b>${n}</b>${batchim(n) ? '이' : '가'} 늑대에게 당했다.`,
  starve: n => `<b>${n}</b>${batchim(n) ? '이' : '가'} 굶주림으로 세상을 떠났다.`,
  offtable: n => `<b>${n}</b>${batchim(n) ? '이' : '가'} 탁자 밑으로 떨어졌다. 다시는 돌아오지 않았다.`,
  coffee: n => `<b>${n}</b>${batchim(n) ? '이' : '가'} 커피에 빠졌다. 아직 따뜻했다.`,
  impact: n => `<b>${n}</b>${batchim(n) ? '은' : '는'} 너무 높이 날았다.`,
};
function kill(p, cause, silent) {
  if (p.gone && !silent) return;
  p.gone = true; p.dead = true; releaseTask(p);
  W.st.deaths++; W.st.cause[cause] = (W.st.cause[cause] || 0) + 1;
  if (['lightning', 'meteor', 'offtable', 'coffee', 'impact'].includes(cause)) W.st.kills++;
  log(DEATH[cause](p.name), 'big');
  if (!['offtable', 'coffee'].includes(cause)) {
    W.graves.push({ x: p.x, y: p.y, t: 0 });
    part('ghost', p.x, p.y, { z: 8, vz: 14, max: 2.2, c: '#fff' });
  }
  SFX.sad();
  for (const o of W.people) if (!o.gone && o !== p && hyp(o.x - p.x, o.y - p.y) < 90) {
    if (['lightning', 'meteor', 'impact', 'offtable', 'coffee'].includes(cause)) o.fear = Math.min(1, o.fear + .2);
    if (R() < .5) say(o, pick([`${p.name}!!`, '안 돼!', '세상에…']), 2);
  }
  const alive = W.people.filter(q => !q.gone).length;
  if (alive === 0) { setTimeout(() => { if (W.people.filter(q => !q.gone).length === 0) { log('마을에 아무도 남지 않았다…', 'big'); tip('🧑 사람을 빚어서 다시 시작할 수 있어요', 6000); } }, 1500); }
}

/* ───────── 사람 AI ───────── */
function releaseTask(p) { if (p.task && p.task.t && p.task.t.res === p) p.task.t.res = null; p.task = null; }
function setTask(p, type, t, extra) { releaseTask(p); p.task = Object.assign({ type, t, ph: 0, w: 0 }, extra || {}); if (t && typeof t === 'object') t.res = p; }
const freeRes = (o, p) => !o.res || o.res === p || o.res.gone || !o.res.task || o.res.task.t !== o;
function nearest(arr, p, ok) { let b = null, bd = 1e9; for (const o of arr) { if (!ok(o)) continue; const d = hyp(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; b = o; } } return b; }
function findFood(p) {
  const f = nearest(W.fields, p, o => o.built && o.growth >= 1 && freeRes(o, p));
  if (f) return ['harvest', f];
  const b = nearest(W.bushes, p, o => o.berries >= 1 && freeRes(o, p) && hyp(o.x - V.cx, o.y - V.cy) < 340);
  if (b) return ['forage', b];
  const s = nearest(W.animals, p, o => o.kind === 'sheep' && !o.held && !o.air && !o.falling && !o.gone && freeRes(o, p));
  if (s && hyp(s.x - p.x, s.y - p.y) < 380) return ['hunt', s];
  return null;
}
function chooseTask(p) {
  if (p.age < 1) { const c = p.home && p.home.built ? p.home : { x: V.cx, y: V.cy }; const g = randGround(c.x, c.y, 50); setTask(p, 'play', null, { x: g.x, y: g.y, wait: rand(1, 3) }); return; }
  const pop = W.people.filter(q => !q.gone).length;
  const foodNeed = V.food < pop * 2 + 3;
  const site = V.sites.filter(s => !s.gone && !s.ask && (s.woodIn >= s.woodNeed || V.wood > 0) && W.people.filter(q => q.task && q.task.t === s).length < 2)
    .sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y))[0];
  const woodNeed = V.wood < 4 || V.sites.some(s => s.woodIn + V.wood < s.woodNeed);
  const r = R();
  if (site && r < (foodNeed && V.food < pop ? .4 : .8)) return setTask(p, 'build', site);
  if (foodNeed && R() < .75) { const f = findFood(p); if (f) return setTask(p, f[0], f[1]); }
  if (woodNeed || R() < .3) { const t = nearest(W.trees, p, o => o.growth > .7 && !o.burning && !o.charred && freeRes(o, p)); if (t && hyp(t.x - p.x, t.y - p.y) < 420) return setTask(p, 'chop', t); }
  if (R() < .3) { const f = findFood(p); if (f) return setTask(p, f[0], f[1]); }
  if (V.well && V.well.built && !V.well.gone && R() < .12) {
    const a = rand(0, TAU); return setTask(p, 'water', V.well, { ox: Math.cos(a) * rand(9, 13), oy: Math.sin(a) * rand(6, 9) + 5, wait: rand(2, 4) });
  }
  if (V.shrine && V.shrine.built && R() < .2 + p.fear * .6 + p.love * .4) {
    const a = rand(0, TAU); return setTask(p, 'pray', V.shrine, { ox: Math.cos(a) * rand(14, 22), oy: Math.sin(a) * rand(9, 14) + 6, wait: rand(4, 7) });
  }
  const g = randGround(V.cx, V.cy, 80);
  setTask(p, 'wander', null, { x: g.x, y: g.y, wait: rand(1, 4) });
}
function runTask(p, dt) {
  const k = p.task; if (!k) return;
  const ret = () => { // 모닥불(식량은 창고가 있으면 창고)로 돌아가 내려놓기
    const st = p.carry === 'food' && V.storage && V.storage.built && !V.storage.gone ? V.storage : null;
    if (st ? moveTo(p, st.x + 4 * p.face, st.y + 12, 24, dt) : moveTo(p, V.cx + 8 * p.face, V.cy + 6, 24, dt)) {
      if (st) part('dust', st.x, st.y + 10, { z: 6, vz: 15, vx: rand(-8, 8), max: .6, s: 2, c: 'rgba(230,210,170,.8)' });
      if (p.carry === 'wood') V.wood += k.amt || 2;
      if (p.carry === 'food') V.food += k.amt || 2;
      p.carry = null; releaseTask(p);
    }
  };
  switch (k.type) {
    case 'wander': case 'play':
      if (k.ph === 0) { if (moveTo(p, k.x, k.y, k.type === 'play' ? 22 : 15, dt)) k.ph = 1; }
      else { p.moving = false; k.wait -= dt; if (k.wait <= 0) releaseTask(p); }
      break;
    case 'chop': {
      const t = k.t;
      if (k.ph === 0) {
        if (!W.trees.includes(t) || t.burning || t.charred) return releaseTask(p);
        if (moveTo(p, t.x - 6 * (p.x < t.x ? 1 : -1), t.y + 1, 24, dt)) { k.ph = 1; p.face = p.x < t.x ? 1 : -1; }
      } else if (k.ph === 1) {
        if (!W.trees.includes(t) || t.burning) return releaseTask(p);
        p.moving = false; k.w += dt; t.shake = .15;
        if ((k.w * 3 | 0) !== ((k.w - dt) * 3 | 0)) { SFX.chop(); part('chip', t.x, t.y, { z: 5, vx: rand(-30, 30), vy: rand(-10, 10), vz: rand(30, 70), g: 300, max: .6, c: '#c8955a', s: 1.4 }); }
        if (k.w > 2.8) {
          W.trees.splice(W.trees.indexOf(t), 1);
          burst(t.x, t.y, 8, 'leaf', () => ({ z: 14, vx: rand(-25, 25), vy: rand(-15, 15), vz: rand(10, 40), g: 60, max: 1.3, c: pick(['#58a048', '#3f7f3a', '#7cbf57']), s: 1.6 }));
          p.carry = 'wood'; k.amt = t.growth > .9 ? 3 : 2; k.ph = 2;
        }
      } else ret();
      break;
    }
    case 'forage': {
      const b = k.t;
      if (k.ph === 0) { if (!W.bushes.includes(b) || b.berries < 1) return releaseTask(p); if (moveTo(p, b.x - 5, b.y + 2, 24, dt)) k.ph = 1; }
      else if (k.ph === 1) { p.moving = false; k.w += dt; if (k.w > 1.4) { b.berries--; b.t = 0; p.carry = 'food'; k.amt = 2; k.ph = 2; SFX.pop(); } }
      else ret();
      break;
    }
    case 'harvest': {
      const f = k.t;
      if (k.ph === 0) { if (!W.fields.includes(f) || f.growth < 1) return releaseTask(p); if (moveTo(p, f.x + rand(-2, 2), f.y + 2, 24, dt)) k.ph = 1; }
      else if (k.ph === 1) { p.moving = false; k.w += dt; if (k.w > 2) { f.growth = 0; p.carry = 'food'; k.amt = V.storage && V.storage.built ? 8 : 6; k.ph = 2; SFX.pop(); } }
      else ret();
      break;
    }
    case 'hunt': {
      const s = k.t;
      if (k.ph === 0) {
        if (s.gone || s.held || s.air || s.falling) return releaseTask(p);
        moveTo(p, s.x, s.y, 27, dt);
        if (hyp(s.x - p.x, s.y - p.y) < 7) {
          s.gone = true; burst(s.x, s.y, 10, 'dust', () => ({ vx: rand(-40, 40), vy: rand(-20, 20), vz: rand(20, 60), max: .7, s: 2.5, c: 'rgba(255,255,255,.9)' }));
          p.carry = 'food'; k.amt = 6; k.ph = 2; say(p, '오늘 저녁은 고기다!', 2);
        }
      } else ret();
      break;
    }
    case 'build': {
      const s = k.t;
      if (s.gone || s.built || s.ask) return releaseTask(p);
      if (s.woodIn < s.woodNeed && !p.carry) { // 나무 가지러
        if (V.wood <= 0) return releaseTask(p);
        if (moveTo(p, V.cx - 8, V.cy + 6, 24, dt)) { const take = Math.min(3, V.wood, s.woodNeed - s.woodIn); V.wood -= take; k.amt = take; p.carry = 'wood'; }
      } else if (p.carry === 'wood') {
        if (moveTo(p, s.x + rand(-6, 6), s.y + 3, 24, dt)) { s.woodIn += k.amt || 1; p.carry = null; }
      } else {
        if (moveTo(p, s.x + (p.id % 2 ? -9 : 9), s.y + 4, 24, dt)) {
          p.moving = false; p.face = p.x < s.x ? 1 : -1;
          s.progress += dt / s.buildTime;
          if (R() < dt * 4) { SFX.tick(); part('chip', s.x + rand(-6, 6), s.y, { z: 6, vz: 40, vx: rand(-20, 20), g: 200, max: .5, c: '#d6a868', s: 1.2 }); }
          if (s.progress >= 1) completeSite(s);
        }
      }
      break;
    }
    case 'water': {
      const s = k.t;
      if (!s.built || s.gone) return releaseTask(p);
      if (k.ph === 0) { if (moveTo(p, s.x + k.ox, s.y + k.oy, 20, dt)) k.ph = 1; }
      else {
        p.moving = false; p.face = p.x < s.x ? 1 : -1; k.wait -= dt;
        if (R() < dt * 3) part('drop', s.x + rand(-2, 2), s.y, { z: 8, vz: rand(20, 40), vx: rand(-6, 6), g: 160, max: .7, c: '#7fc4ee', s: 1.4 });
        if (k.wait <= 0) { p.love = Math.min(1, p.love + .01); p.hunger = Math.max(0, p.hunger - .03); releaseTask(p); }
      }
      break;
    }
    case 'pray': {
      const s = k.t;
      if (!s.built || s.gone) return releaseTask(p);
      if (k.ph === 0) { if (moveTo(p, s.x + k.ox, s.y + k.oy, 20, dt)) k.ph = 1; }
      else {
        p.moving = false; p.face = p.x < s.x ? 1 : -1; k.wait -= dt; p.praying = true;
        if (R() < dt * 1.5) part('mote', p.x, p.y, { z: 12, vz: 30, vx: rand(-4, 4), max: 1.6, c: '#ffd34a', s: 1.6 });
        if (k.wait <= 0) { p.praying = false; p.love = Math.min(1, p.love + .05); releaseTask(p); }
      }
      break;
    }
  }
}
function updatePerson(p, dt) {
  if (p.bubble) { p.bubble.t -= dt; if (p.bubble.t <= 0) p.bubble = null; }
  if (p.char > 0) p.char -= dt;
  if (p.cheer > 0) p.cheer -= dt;
  p.praying = p.task && p.task.type === 'pray' && p.task.ph === 1;
  p.drawing = !!(p.task && p.task.type === 'water' && p.task.ph === 1);
  if (p.held) { p.walk += dt * 25; p.moving = true; return; }
  if (p.falling) return updFalling(p, dt);
  if (p.air) { airPhysics(p, dt); return; }
  const ti = tileAt(p.x, p.y);
  p.swim = ti >= 0 && W.type[ti] === 2;
  if (!p.inside && ti >= 0 && W.fire[ti] > .35) { p.burn += dt; if (p.burn > .8) { kill(p, 'fire'); return; } } else p.burn = Math.max(0, p.burn - dt);
  // 배고픔
  p.hunger += dt / (p.age < 1 ? 75 : 50);
  if (p.hunger > .55 && V.food >= 1) { V.food -= 1; p.hunger = Math.max(0, p.hunger - .55); }
  if (p.hunger >= 1) { p.hunger = 1; p.hp -= dt / 25; if (p.hp <= 0) { kill(p, 'starve'); return; } if (R() < dt * .15) say(p, pick(L.hungry)); }
  else p.hp = Math.min(1, p.hp + dt * .05);
  if (p.age < 1) { p.age = Math.min(1, p.age + dt / 45); }
  p.love = Math.max(.05, p.love - dt * .003); p.fear = Math.max(.03, p.fear - dt * .004);
  if (p.kneel > 0) { p.kneel -= dt; p.moving = false; return; }
  if (p.daze > 0) { p.daze -= dt; p.moving = false; return; }
  if (p.inside) {
    if (!isNight() || !p.home || !p.home.built || p.home.gone) { p.inside = false; if (p.home) { p.x = p.home.x; p.y = p.home.y + 5; } if (!isNight() && R() < .3) say(p, pick(['잘 잤다!', '아함~', '좋은 아침!'])); }
    return;
  }
  // 탁자 위로 떨어졌으면 판으로 돌아가기
  if (!onBoard(p.x, p.y)) { releaseTask(p); if (R() < dt * .4) say(p, pick(['여긴 어디지…', '거대한 나무 평원이다…', '집에 가야 해'])); moveTo(p, clamp(p.x, 12, W.BW - 12), clamp(p.y, 12, W.BH - 12), 22, dt); return; }
  // 위험
  const dg = dangerFor(p);
  if (dg) {
    if (p.fleeT <= 0) { say(p, dg.k === 'meteor' ? '하늘이 무너진다!' : pick(L.fire), 1.8); p.fleeT = 3; }
    p.fleeT -= dt; releaseTask(p); p.task = { type: 'flee' }; fleeFrom(p, dg, dt); return;
  }
  p.fleeT = Math.max(0, p.fleeT - dt);
  // 늑대
  const wolf = nearest(W.animals, p, a => a.kind === 'wolf' && !a.gone && !a.held && !a.air && !a.falling && hyp(a.x - p.x, a.y - p.y) < 80);
  if (wolf) {
    const fighters = W.people.filter(q => !q.gone && !q.inside && q.age >= 1 && !q.air && !q.held && hyp(q.x - wolf.x, q.y - wolf.y) < 90).length;
    if (fighters >= 3 && p.age >= 1) {
      if (!p.task || p.task.type !== 'fight') { releaseTask(p); p.task = { type: 'fight' }; say(p, pick(['덤벼라!', '다 같이!', '물러가라!']), 1.5); }
      if (hyp(wolf.x - p.x, wolf.y - p.y) > 8) moveTo(p, wolf.x, wolf.y, 30, dt);
      else { p.moving = false; wolf.hp -= dt * .22; wolf.daze = Math.max(wolf.daze, .1); if (R() < dt * 4) part('star', wolf.x, wolf.y, { z: 8, vz: 30, vx: rand(-20, 20), max: .4, c: '#fff', s: 1.5 }); }
      return;
    }
    if (!p.task || p.task.type !== 'flee') say(p, pick(['늑대다!!', '으악 늑대!']), 1.6);
    releaseTask(p); p.task = { type: 'flee' }; fleeFrom(p, wolf, dt, 31); return;
  }
  if (p.task && (p.task.type === 'flee' || p.task.type === 'fight')) p.task = null;
  // 밤
  if (isNight()) {
    if (p.carry) { runTask(p, dt); return; }
    if (p.home && p.home.built && !p.home.burning && !p.home.gone) {
      releaseTask(p); p.task = { type: 'home' };
      if (moveTo(p, p.home.x, p.home.y + 3, 24, dt)) { p.inside = true; p.task = null; }
      return;
    }
    releaseTask(p); p.task = { type: 'sleep' };
    if (!p.sleepSpot || hyp(p.sleepSpot.x - V.cx, p.sleepSpot.y - V.cy) > 40) { const a = rand(0, TAU); p.sleepSpot = { x: V.cx + Math.cos(a) * rand(14, 26), y: V.cy + Math.sin(a) * rand(10, 18) }; }
    if (moveTo(p, p.sleepSpot.x, p.sleepSpot.y, 20, dt)) { p.moving = false; if (R() < dt * .25) say(p, 'zzz', 1.5); }
    return;
  }
  if (p.task && (p.task.type === 'home' || p.task.type === 'sleep')) p.task = null;
  if (!p.task) chooseTask(p);
  runTask(p, dt);
  // 잡담
  p.speak -= dt;
  if (p.speak <= 0) {
    p.speak = rand(9, 22);
    if (R() < .55) {
      let pool = L.day;
      if (p.age < 1) pool = L.kid;
      else if (p.hunger > .7) pool = L.hungry;
      else if (p.fear > .5) pool = L.fear;
      else if (p.love > .45) pool = L.love;
      say(p, pick(pool));
    }
  }
}

/* ───────── 동물 AI ───────── */
function updateAnimal(a, dt) {
  if (a.bubble) { a.bubble.t -= dt; if (a.bubble.t <= 0) a.bubble = null; }
  if (a.held) { a.walk += dt * 20; return; }
  if (a.falling) return updFalling(a, dt);
  if (a.air) { airPhysics(a, dt); return; }
  const ti = tileAt(a.x, a.y);
  a.swim = ti >= 0 && W.type[ti] === 2;
  if (ti >= 0 && W.fire[ti] > .35) { a.burn = (a.burn || 0) + dt; if (a.burn > .8) { a.gone = true; part('ghost', a.x, a.y, { z: 6, vz: 14, max: 1.6, c: '#fff' }); if (a.kind === 'wolf') log('늑대가 불길 속에 사라졌다.', '', 'wfire', 5); return; } }
  if (a.daze > 0) { a.daze -= dt; a.moving = false; if (a.kind !== 'wolf' || a.hp > 0) return; }
  if (!onBoard(a.x, a.y) && a.kind !== 'wolf') { moveTo(a, clamp(a.x, 12, W.BW - 12), clamp(a.y, 12, W.BH - 12), 18, dt); return; }
  const dg = dangerFor(a);
  if (a.kind === 'sheep') {
    if (dg) { fleeFrom(a, dg, dt, 30); return; }
    const wolf = nearest(W.animals, a, o => o.kind === 'wolf' && !o.gone && !o.air && hyp(o.x - a.x, o.y - a.y) < 70);
    if (wolf) { fleeFrom(a, wolf, dt, 27); if (R() < dt) say(a, '메에!!', 1); return; }
    a.t -= dt;
    if (a.t <= 0) { const g = randGround(a.x, a.y, 40); a.tx = g.x; a.ty = g.y; a.t = rand(3, 7); if (R() < .15) { say(a, '메에~', 1.2); if (R() < .3) SFX.baa(); } }
    if (a.t > 1.5) moveTo(a, a.tx, a.ty, 9, dt); else a.moving = false;
    return;
  }
  // 늑대
  if (a.hp <= 0) {
    a.gone = true; W.st.wolfslain = (W.st.wolfslain || 0) + 1; discover('wolfslain');
    burst(a.x, a.y, 10, 'dust', () => ({ vx: rand(-40, 40), vy: rand(-20, 20), vz: rand(20, 60), max: .8, s: 2.5, c: 'rgba(120,120,130,.8)' }));
    log('마을 사람들이 힘을 합쳐 늑대를 물리쳤다!', 'good');
    for (const p of W.people) if (!p.gone && hyp(p.x - a.x, p.y - a.y) < 100) { say(p, pick(['해냈다!', '만세!', '우리가 이겼다!']), 2); p.fear = Math.max(0, p.fear - .2); }
    V.food += 4; return;
  }
  if (dg) { fleeFrom(a, dg, dt, 34); return; }
  a.life -= dt;
  if (a.life <= 0) { // 떠나기
    const ex = a.x < W.BW / 2 ? -W.M - 30 : W.BW + W.M + 30;
    moveTo(a, ex, a.y, 30, dt);
    if (!onTable(a.x, a.y)) { a.gone = true; log('늑대가 탁자 밖으로 사라졌다.', '', 'wleave', 5); }
    return;
  }
  if (!onBoard(a.x, a.y)) { moveTo(a, clamp(a.x, 12, W.BW - 12), clamp(a.y, 12, W.BH - 12), 26, dt); return; }
  if (a.eat > 0) { a.eat -= dt; a.moving = false; return; }
  const tg = a.target;
  if (!tg || tg.gone || tg.inside || tg.held || tg.air || hyp(tg.x - a.x, tg.y - a.y) > 300) {
    a.target = nearest(W.animals, a, o => o.kind === 'sheep' && !o.gone && !o.held && !o.air && hyp(o.x - a.x, o.y - a.y) < 230)
      || nearest(W.people, a, o => !o.gone && !o.inside && !o.held && !o.air && !o.falling && hyp(o.x - a.x, o.y - a.y) < 280);
  }
  if (a.target) {
    const t = a.target;
    moveTo(a, t.x, t.y, 31, dt);
    if (hyp(t.x - a.x, t.y - a.y) < 7) {
      a.atk += dt;
      if (a.atk > .7) {
        a.atk = 0; a.eat = 4; a.target = null;
        if (t.kind === 'p') kill(t, 'wolf'); else { t.gone = true; burst(t.x, t.y, 8, 'dust', () => ({ vx: rand(-30, 30), vy: rand(-15, 15), vz: rand(10, 40), max: .7, s: 2.5, c: 'rgba(255,255,255,.9)' })); }
        if (R() < .5) SFX.howl();
      }
    } else a.atk = 0;
  } else {
    a.t -= dt; if (a.t <= 0) { const g = randGround(a.x, a.y, 80); a.tx = g.x; a.ty = g.y; a.t = rand(2, 4); }
    moveTo(a, a.tx, a.ty, 16, dt);
  }
}

/* ───────── 건물/식물 ───────── */
function okArea(x, y, r) {
  for (let dy = -r; dy <= r; dy += 6) for (let dx = -r; dx <= r; dx += 6) { if (!groundOk(x + dx, y + dy)) return false; }
  return true;
}
function placeSite(kind) {
  if (V.cool[kind] && V.cool[kind] > W.time) return null;
  const need = { house: 5, field: 2, shrine: 10, well: 6, storage: 8 }[kind];
  const big = kind === 'storage' ? 14 : 11, single = ['shrine', 'well', 'storage'];
  for (let k = 0; k < 90; k++) {
    const r = (kind === 'shrine' || kind === 'well' ? 34 : 40) + k * 2 + rand(0, 22), a = rand(0, TAU);
    const x = V.cx + Math.cos(a) * r, y = V.cy + Math.sin(a) * r * .85;
    if (x < 22 || y < 30 || x > W.BW - 22 || y > W.BH - 14) continue;
    if (!okArea(x, y, kind === 'field' ? 15 : big)) continue;
    if (hyp(x - V.cx, y - V.cy) < 30) continue;
    const near = (arr, d) => arr.some(o => !o.gone && hyp(o.x - x, o.y - y) < d);
    if (near(W.houses, 27) || near(W.fields, kind === 'field' ? 36 : 30) || near(single.map(n => V[n]).filter(Boolean), 32)) continue;
    if (W.trees.some(t => t.growth > .5 && hyp(t.x - x, t.y - y) < (kind === 'field' ? 18 : 12))) continue;
    if (near(W.bushes, 13) || near(W.rocks, 12)) continue;
    W.trees = W.trees.filter(t => hyp(t.x - x, t.y - y) > (kind === 'field' ? 18 : 12));
    const s = { kind, x, y, progress: 0, woodIn: 0, woodNeed: need, built: false, buildTime: { house: 9, field: 5, shrine: 16, well: 10, storage: 13 }[kind], gone: false, res: null };
    if (kind === 'house') { s.roof = pick(ROOFS); s.hp = 1; s.burning = false; W.houses.push(s); }
    if (kind === 'field') { s.growth = 0; W.fields.push(s); }
    if (single.includes(kind)) V[kind] = s;
    V.sites.push(s);
    if (V.known[kind] && kind !== 'field') askPermit(s);   // 이미 아는 건물은 영주님 허락을 받고 짓는다 (처음 한 번은 스스로 발견)
    return s;
  }
  return null;
}
function placeUpgrade(h) {
  const s = { kind: 'upgrade', house: h, x: h.x, y: h.y, progress: 0, woodIn: 0, woodNeed: 3, built: false, buildTime: 7, gone: false, res: null };
  h.upg = s; V.sites.push(s);
  if (V.known.upgrade) askPermit(s);
  return s;
}
const KIND = {
  house: ['🏠', '집', '여기에 집을 지어도 될까요?', '집 짓는 일'],
  field: ['🌾', '밭', '이 땅을 밭으로 일궈도 될까요?', '밭 일구는 일'],
  shrine: ['🚩', '영주님 깃발', '여기에 영주님 깃발을 세워도 될까요?', '깃발 세우는 일'],
  well: ['🪣', '우물', '여기에 우물을 파도 될까요?', '우물 파는 일'],
  storage: ['📦', '창고', '여기에 창고를 지어도 될까요?', '창고 짓는 일'],
  upgrade: ['🏘', '2층', '이 집을 2층으로 올려도 될까요?', '집 2층 올리는 일'],
};
function askPermit(s) {
  s.ask = true; s.askT = 0;
  const p = nearest(W.people, s, o => !o.gone && !o.falling && !o.held && !o.inside && o.age >= 1);
  if (p) say(p, '영주님, ' + KIND[s.kind][2], 4.5, true);
  log(`사람들이 영주님께 ${KIND[s.kind][3]}의 허락을 구한다.`, '', 'ask' + s.kind, 6);
  SFX.tick(); updPermit();
}
const pendingAsks = () => V.sites.filter(s => s.ask && !s.gone);
function updPermit() {
  const q = pendingAsks(), el = $('#permit');
  if (!q.length || !started || ended) { el.classList.add('hide'); document.body.classList.remove('permitOn'); return; }
  const s = q[0], k = KIND[s.kind];
  $('#pq').innerHTML = `${k[0]} <b>영주님, ${k[2]}</b><small>${q.length > 1 ? `대기 중 ${q.length}건 · ` : ''}눌러서 위치 보기 📍</small>`;
  el.classList.remove('hide'); document.body.classList.add('permitOn');
}
function focusAsk() {
  const s = pendingAsks()[0]; if (!s) return;
  camTween = { t: 0, from: { ...C3 }, to: { tx: s.x, ty: s.y + 6, dist: Math.min(C3.dist, C3.fitD * .42), pitch: C3.pitch, yaw: C3.yaw }, dur: .7 };
}
function approve(s) {
  s.ask = false; W.lastAct = W.clock; W.idleWarned = false; W.st.permits = (W.st.permits || 0) + 1;
  log(`영주님이 ${KIND[s.kind][3]}을 허락하셨다.`, 'good');
  W.faith = Math.min(maxFaith(), W.faith + 4);
  celebrate(s, L.thanks); SFX.chime(); updPermit();
}
function deny(s) {
  s.gone = true; V.sites = V.sites.filter(o => o !== s); W.lastAct = W.clock; W.idleWarned = false; W.st.denies = (W.st.denies || 0) + 1;
  if (s.kind === 'house') W.houses = W.houses.filter(o => o !== s);
  if (s.kind === 'field') W.fields = W.fields.filter(o => o !== s);
  if (s.kind === 'upgrade' && s.house) s.house.upg = null;
  if (['shrine', 'well', 'storage'].includes(s.kind) && V[s.kind] === s) V[s.kind] = null;
  V.cool[s.kind] = W.time + 90;
  log(`영주님이 ${KIND[s.kind][3]}을 허락하지 않으셨다.`, '');
  for (const p of W.people) if (!p.gone && hyp(p.x - s.x, p.y - s.y) < 120 && R() < .5) say(p, pick(L.denied), 2.4);
  updPermit();
}
function completeSite(s) {
  s.built = true; s.progress = 1; V.sites = V.sites.filter(o => o !== s); V.known[s.kind] = true;
  burst(s.x, s.y, 12, 'dust', () => ({ vx: rand(-40, 40), vy: rand(-15, 15), vz: rand(10, 40), max: .9, s: 2.5, c: 'rgba(230,210,170,.8)' }));
  for (const p of W.people) if (p.task && p.task.t === s) releaseTask(p);
  if (s.kind === 'house') {
    W.st.houses++; const n = W.houses.filter(h => h.built).length;
    log(n === 1 ? '마을에 첫 번째 집이 지어졌다.' : `${n}번째 집이 지어졌다.`, 'good', n === 1 ? null : 'house', 8);
    SFX.pop();
  } else if (s.kind === 'field') { log('밭을 일구었다.', '', 'field', 20); }
  else if (s.kind === 'shrine') {
    log('사람들이 <b>영주님 깃발</b>을 세웠다!', 'gold'); discover('shrine'); SFX.chime();
    burst(s.x, s.y, 20, 'mote', () => ({ z: rand(0, 20), vz: rand(20, 50), vx: rand(-20, 20), max: 2, c: '#ffd34a', s: 2 }));
    celebrate(s);
  } else if (s.kind === 'well') {
    log('마을에 <b>우물</b>이 생겼다!', 'gold'); discover('well'); SFX.chime();
    burst(s.x, s.y, 14, 'drop', () => ({ z: rand(2, 10), vz: rand(30, 60), vx: rand(-16, 16), g: 200, max: 1, c: '#7fc4ee', s: 1.6 }));
    celebrate(s);
  } else if (s.kind === 'storage') {
    log('<b>창고</b>가 완성됐다!', 'gold'); discover('storage'); SFX.chime();
    celebrate(s);
    V.twoFloor = true;   // 2층 짓는 법을 알게 됨 → 이후 집을 하나씩 올림
  } else if (s.kind === 'upgrade') {
    s.house.floors = 2; s.house.upg = null; discover('floor2');
    log('집 한 채가 <b>2층</b>으로 올라갔다!', 'good', 'floor2', 6); SFX.pop(); celebrate(s);
  }
}
// 건물이 완성되면 사람들이 기뻐함 (팔 번쩍 + 만세)
function celebrate(s, lines = L.cheer) {
  for (const p of W.people) if (!p.gone && !p.falling && !p.held) {
    p.cheer = rand(3, 5); p.love = Math.min(1, p.love + .1);
    if (R() < .45) say(p, pick(lines), 2.4);
  }
  burst(s.x, s.y, 14, 'heart', () => ({ z: rand(10, 30), vz: rand(15, 35), vx: rand(-14, 14), max: 1.6, s: 2.2, c: '#ff6b8a' }));
}
function destroyHouse(h, cause) {
  h.gone = true; W.houses = W.houses.filter(o => o !== h); V.sites = V.sites.filter(o => o !== h);
  if (h.upg) { h.upg.gone = true; V.sites = V.sites.filter(o => o !== h.upg); h.upg = null; updPermit(); }
  for (const p of W.people) {
    if (p.home === h) { if (p.inside && !p.gone) { p.inside = false; kill(p, cause === 'meteor' ? 'meteor' : 'fire'); } p.home = null; }
  }
  if (h.built) { log(cause === 'meteor' ? '집 한 채가 운석에 부서졌다.' : '집 한 채가 불타 무너졌다.', 'big'); }
  burst(h.x, h.y, 14, 'smoke', () => ({ z: rand(0, 10), vz: rand(10, 25), vx: rand(-10, 10), max: rand(1.5, 3), s: rand(3, 5), c: '#555' }));
}
function updWorldObjs(dt) {
  // 나무
  for (const t of W.trees) {
    if (t.shake > 0) t.shake -= dt;
    const i = tileAt(t.x, t.y);
    if (t.burning > 0) {
      t.burning += dt;
      if (i >= 0) { W.fire[i] = Math.max(W.fire[i], .9); W.fuel[i] = Math.max(W.fuel[i], .4); }
      if (R() < dt * 9) part('flame', t.x + rand(-5, 5), t.y, { z: rand(8, 20) * t.growth, vz: rand(12, 30), max: rand(.4, .8), s: rand(1.5, 3) });
      if (R() < dt * 3) part('smoke', t.x, t.y, { z: 22, vz: 18, max: 2.5, s: 3, c: '#4a4440' });
      if (t.burning > 5) { t.burning = 0; t.charred = true; }
      continue;
    }
    if (t.charred) { t.charT += dt; if (t.charT > 40) t.gone = true; continue; }
    if (i >= 0 && W.fire[i] > .3) { t.burning = .01; continue; }
    if (t.growth < 1 && i >= 0) t.growth = Math.min(1, t.growth + dt * (.006 + W.moist[i] * .022));
  }
  W.trees = W.trees.filter(t => !t.gone);
  for (const b of W.bushes) {
    const i = tileAt(b.x, b.y);
    if (i >= 0 && W.fire[i] > .3) { b.gone = true; continue; }
    if (b.berries < 3) { b.t += dt * (.6 + (i >= 0 ? W.moist[i] : .4)); if (b.t > 16) { b.berries++; b.t = 0; } }
  }
  W.bushes = W.bushes.filter(b => !b.gone);
  for (const f of W.fields) {
    const i = tileAt(f.x, f.y);
    if (i >= 0 && W.fire[i] > .3) { f.growth = 0; if (!f.built) f.progress *= .5; }
    if (f.built && f.growth < 1) f.growth = Math.min(1, f.growth + dt * (.012 + (i >= 0 ? W.moist[i] : .3) * .04) * (V.well && V.well.built ? 1.6 : 1));
  }
  for (const h of W.houses.slice()) {
    const i = tileAt(h.x, h.y);
    if (!h.burning && i >= 0 && (W.fire[i] > .4 || W.fire[tileAt(h.x - 10, h.y)] > .5 || W.fire[tileAt(h.x + 10, h.y)] > .5)) {
      if (h.built) { h.burning = true; log('집에 불이 붙었다!', 'big', 'hfire', 6); }
      else { h.progress *= .5; }
    }
    if (h.burning) {
      h.hp -= dt / 10;
      if (i >= 0) { W.fire[i] = Math.max(W.fire[i], .7); W.fuel[i] = Math.max(W.fuel[i], .5); }
      if (R() < dt * 10) part('flame', h.x + rand(-10, 10), h.y, { z: rand(6, 20), vz: rand(15, 35), max: rand(.4, .8), s: rand(2, 3.5) });
      if (R() < dt * 4) part('smoke', h.x, h.y, { z: 22, vz: 20, max: 3, s: 3.5, c: '#3a3533' });
      if (h.hp <= 0) destroyHouse(h, 'fire');
    } else if (h.built && R() < dt * (isNight() ? .9 : .35)) part('smoke', h.x + 6.5, h.y, { z: 23, vz: 12, vx: 3, max: 2.4, s: 1.6, c: 'rgba(230,230,230,.6)' });
  }
  for (const g of W.graves) g.t += dt;
  W.graves = W.graves.filter(g => g.t < 50);
}

/* ───────── 마을 계획 ───────── */
let planT = 0, birthT = 0, breedT = 0, spreadT = 0, sampleT = 0;
function planner() {
  for (const s of pendingAsks()) { s.askT += 1.5; if (s.askT > 40) { s.askT = 0; const p = nearest(W.people, s, o => !o.gone && !o.falling && !o.held && !o.inside && o.age >= 1); if (p) say(p, pick(['영주님…? 허락해 주세요!', '영주님~ 저희 기다리고 있어요', '여기 지어도 되죠, 영주님?']), 3); } }
  const alive = W.people.filter(p => !p.gone && !p.falling);
  const pop = alive.length, cap = capacity();
  const builtH = W.houses.filter(h => h.built);
  const pendH = V.sites.filter(s => s.kind === 'house').length;
  if (pop >= 1 && pop >= cap + pendH * 3 - 1 && pendH < (pop > 10 ? 2 : 1)) placeSite('house');
  const fields = W.fields.length, pendF = V.sites.filter(s => s.kind === 'field').length;
  if (builtH.length >= 1 && fields < Math.min(9, Math.ceil(builtH.length * .8) + 1) && pendF === 0) placeSite('field');
  // 마을 단계: 날짜 + 인구 + 집 수가 차면 올라간다 (한 번 오르면 유지)
  if (V.stage === 1 && W.dayNum >= 5 && pop >= 10 && builtH.length >= 3) {
    V.stage = 2;
  }
  if (V.stage === 2 && W.dayNum >= 10 && pop >= 20 && builtH.length >= 6) {
    V.stage = 3;
  }
  if (V.stage >= 2 && !V.shrine && placeSite('shrine')) log('사람들이 긴 나무 기둥을 세우기 시작했다.', '', 'shrineStart', 999);
  if (V.stage >= 2 && !V.well) placeSite('well');
  if (V.twoFloor && !V.sites.some(s => s.kind === 'upgrade' && !s.gone) && !(V.cool.upgrade > W.time)) {
    const hs = builtH.filter(h => !h.burning && h.floors !== 2); if (hs.length) placeUpgrade(pick(hs));
  }
  if (V.stage >= 3 && !V.storage) placeSite('storage');
  // 집 배정
  const cnt = new Map(); for (const h of builtH) cnt.set(h, 0);
  for (const p of alive) if (p.home && cnt.has(p.home)) cnt.set(p.home, cnt.get(p.home) + 1); else p.home = null;
  for (const p of alive) if (!p.home) { for (const h of builtH) if (cnt.get(h) < hcap(h)) { p.home = h; cnt.set(h, cnt.get(h) + 1); break; } }
}
function births() {
  const alive = W.people.filter(p => !p.gone && !p.falling);
  const adults = alive.filter(p => p.age >= 1).length;
  if (alive.length < capacity() && V.food >= 4 && adults >= 2 && R() < .16) {
    const hs = W.houses.filter(h => h.built && !h.burning);
    const h = hs.length ? pick(hs) : null;
    const x = h ? h.x : V.cx + rand(-10, 10), y = h ? h.y + 6 : V.cy + 10;
    const b = newPerson(x, y, true); b.home = h; W.people.push(b);
    V.food -= 2; W.st.births++;
    log(`아기 <b>${b.name}</b>${batchim(b.name) ? '이' : '가'} 태어났다.`, 'good', null);
    discover('baby'); SFX.chime();
    burst(x, y, 6, 'heart', () => ({ z: 10, vz: rand(15, 30), vx: rand(-10, 10), max: 1.4, s: 2.2, c: '#ff6b8a' }));
  }
}

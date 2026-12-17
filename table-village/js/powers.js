/* 탁자위의 마을 3D — 명령 · 비 · 매 프레임 업데이트 */
'use strict';

/* ───────── 명령 ───────── */
function grab(e) {
  e.held = true; e.air = false; e.daze = 0; e.kneel = 0; e.inside = false; releaseTask(e);
  e.z = 22; SFX.grab();
  if (e.kind === 'p') {
    say(e, pick(L.held), 2, true); if (R() < .5) SFX.scream();
    e.fear = Math.min(1, e.fear + .1);
    for (const o of W.people) if (o !== e && !o.gone && hyp(o.x - e.x, o.y - e.y) < 70 && R() < .5) say(o, pick([`${e.name}!!`, '저, 저기!', `${J(e.name, '이/가')} 하늘로!`]), 1.8);
  } else if (e.kind === 'sheep') { say(e, pick(L.sheepHeld), 1.5, true); SFX.baa(); }
  else { say(e, '크르릉', 1.5, true); }
}
function poke(w) {
  part('ring', w.x, w.y, { max: .6, s: 4, c: 'rgba(255,255,255,.8)' }); SFX.tick();
  for (const p of W.people) if (!p.gone && !p.inside && hyp(p.x - w.x, p.y - w.y) < 55) { say(p, pick(L.poke), 1.5); p.fear = Math.min(1, p.fear + .02); }
}
function plantSeed(x, y) {
  if (!onBoard(x, y, 6) || !groundOk(x, y)) return;
  if (W.trees.some(t => hyp(t.x - x, t.y - y) < 10) || W.houses.some(h => hyp(h.x - x, h.y - y) < 16) || W.fields.some(f => Math.abs(f.x - x) < 18 && Math.abs(f.y - y) < 13) || hyp(x - V.cx, y - V.cy) < 24) return;
  if (W.faith < 1) { toast('👑 충성심이 부족해요'); return; }
  W.faith -= 1; W.st.seeds++;
  if (R() < .14 && !W.bushes.some(b => hyp(b.x - x, b.y - y) < 14)) W.bushes.push({ x, y, berries: 1, t: 0 });
  else W.trees.push(newTree(x, y, .08, R() < .3));
  const i = tileAt(x, y); if (i >= 0) { W.moist[i] = Math.min(1, W.moist[i] + .05); }
  burst(x, y, 4, 'leaf', () => ({ z: 3, vz: rand(20, 40), vx: rand(-15, 15), g: 120, max: .7, c: '#7cbf57', s: 1.4 }));
  if (R() < .5) tone(rand(900, 1300), .05, 'sine', .05);
}
function doPower(id, w) {
  W.lastAct = W.clock; W.idleWarned = false;
  if (id === 'bless') return bless(w.x, w.y);
  if (id === 'bolt') return lightning(w.x, w.y);
  if (id === 'meteor') { W.meteors.push({ tx: w.x, ty: w.y, x: w.x + 260, y: w.y - 140, z: 520, t: 0, dur: 1.5 }); SFX.whistle(); W.st.meteors++; for (const p of W.people) if (!p.gone && !p.inside) { if (hyp(p.x - w.x, p.y - w.y) < 200 && R() < .5) say(p, pick(['저게 뭐야?!', '하늘이 무너진다!', '도망쳐!!']), 1.6); } return; }
  const x = clamp(w.x, 14, W.BW - 14), y = clamp(w.y, 14, W.BH - 14);
  if (id === 'sheep') {
    for (let k = 0; k < 2; k++) { const a = newAnimal('sheep', x + rand(-10, 10), y + rand(-6, 6)); a.z = 90 + k * 20; a.air = true; a.soft = true; W.animals.push(a); }
    W.st.sheep += 2; SFX.baa(); log('하늘에서 양이 내려왔다.', '', 'sheepDrop', 30);
  } else if (id === 'wolf') {
    const a = newAnimal('wolf', x, y); a.z = 100; a.air = true; a.soft = true; W.animals.push(a); W.st.wolves++;
    setTimeout(() => SFX.howl(), 500);
    log('어디선가 늑대 울음소리가 들린다…', 'big', 'wolfDrop', 15);
    for (const p of W.people) if (!p.gone && hyp(p.x - x, p.y - y) < 150) p.fear = Math.min(1, p.fear + .15);
  } else if (id === 'human') {
    W.st.humans++; SFX.clay();
    burst(x, y, 16, 'debris', () => ({ vx: rand(-20, 20), vy: rand(-10, 10), vz: rand(30, 90), g: 200, max: .9, c: '#9a6f45', s: rand(1.5, 2.5) }));
    setTimeout(() => {
      if (ended) return;
      const p = newPerson(x, y, false); p.love = .45; W.people.push(p);
      say(p, pick(['부르셨습니까, 영주님?', '분부만 내리십시오!', '소집에 응했습니다!', '…제가 왜 여기에?']), 2.5, true);
      log(`<b>${p.name}</b>${batchim(p.name) ? '이' : '가'} 영주님의 명으로 소집되었다.`, 'good');
      burst(x, y, 10, 'mote', () => ({ z: rand(0, 12), vz: rand(10, 30), vx: rand(-15, 15), max: 1.2, c: '#ffe7a0', s: 1.8 }));
    }, 650);
  }
}
function bless(x, y) {
  const r = 62; W.st.blesses++; SFX.bless();
  part('ring', x, y, { max: 1.1, s: r, c: 'rgba(255,220,110,.9)', grow: true });
  burst(x, y, 36, 'mote', () => { const a = rand(0, TAU), rr = rand(0, r); return { x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr, z: rand(0, 10), vz: rand(20, 50), max: rand(1, 2), c: '#ffd34a', s: rand(1.4, 2.4) }; });
  W.lightFx = { x, y, r: 120, t: 1.2 };
  let n = 0;
  for (const p of W.people) if (!p.gone && hyp(p.x - x, p.y - y) < r) {
    n++; p.hp = 1; p.hunger = Math.max(0, p.hunger - .5); p.love = Math.min(1, p.love + .45); p.fear = Math.max(0, p.fear - .15); p.daze = 0; p.char = 0;
    if (R() < .7) say(p, pick(['따뜻하다…', '영주님 감사합니다!', '몸이 가벼워!', '❤']), 2.2, R() < .4);
    part('heart', p.x, p.y, { z: 14, vz: 25, max: 1.4, s: 2.2, c: '#ff6b8a' });
  }
  for (const t of W.trees) if (hyp(t.x - x, t.y - y) < r) { t.growth = 1; if (t.burning) { t.burning = 0; } }
  for (const f of W.fields) if (hyp(f.x - x, f.y - y) < r && f.built) f.growth = 1;
  for (const b of W.bushes) if (hyp(b.x - x, b.y - y) < r) b.berries = 3;
  for (const h of W.houses) if (hyp(h.x - x, h.y - y) < r) { h.burning = false; h.hp = 1; }
  forTiles(x, y, r, (i, d) => { if (W.fire[i] > 0) { W.fire[i] = 0; W.burnt[i] = .6; } W.burnt[i] *= .3; W.moist[i] = Math.min(1, W.moist[i] + .25 * (1 - d / r)); });
  W.dirty = true;
  log(n ? '하늘에서 따스한 빛이 내렸다.' : '빈 들판에 따스한 빛이 내렸다.', 'gold', 'bless', 25);
}
function forTiles(x, y, r, fn) {
  const t0x = Math.floor((x - r) / TS), t1x = Math.floor((x + r) / TS), t0y = Math.floor((y - r) / TS), t1y = Math.floor((y + r) / TS);
  for (let ty = t0y; ty <= t1y; ty++) for (let tx = t0x; tx <= t1x; tx++) {
    const i = idx(tx, ty); if (i < 0) continue;
    const d = hyp((tx + .5) * TS - x, (ty + .5) * TS - y); if (d <= r) fn(i, d);
  }
}
function lightning(x, y) {
  // 높은 것에 떨어진다
  let tx = x, ty = y, hitTree = null, hitHouse = null;
  const tr = nearest(W.trees, { x, y }, t => t.growth > .6 && !t.charred && hyp(t.x - x, t.y - y) < 16);
  const hs = nearest(W.houses, { x, y }, h => h.built && hyp(h.x - x, h.y - y) < 14);
  if (hs) { hitHouse = hs; tx = hs.x; ty = hs.y - 10; }
  else if (tr) { hitTree = tr; tx = tr.x; ty = tr.y - 14 * tr.growth; }
  W.st.bolts++;
  // 번개 모양
  const pts = []; let px = tx + rand(-40, 40), py = ty - 520; pts.push([px, py]);
  const segs = 14; for (let k = 1; k <= segs; k++) { const f = k / segs; px = lerp(pts[0][0], tx, f) + (k < segs ? rand(-14, 14) : 0); py = lerp(pts[0][1], ty, f); pts.push([px, py]); }
  const br = []; for (let k = 3; k < segs - 2; k += 4) { const [bx, by] = pts[k]; br.push([[bx, by], [bx + rand(-30, 30), by + rand(20, 50)], [bx + rand(-40, 40), by + rand(50, 80)]]); }
  W.bolts.push({ pts, br, t: 0, max: .45 });
  W.flash = .7; W.shake = Math.max(W.shake, 6); SFX.thunder();
  W.lightFx = { x: tx, y: ty, r: 200, t: .5 };
  burst(tx, ty, 14, 'spark', () => ({ vx: rand(-80, 80), vy: rand(-50, 50), vz: rand(30, 120), g: 300, max: .6, c: '#fff6a0', s: 1.5 }));
  const night = isNight();
  if (hitTree) { hitTree.burning = .01; }
  if (hitHouse) { hitHouse.burning = true; log('번개가 집을 내리쳤다!', 'big'); }
  const gx = hitHouse ? hitHouse.x : tx, gy = hitHouse ? hitHouse.y : (hitTree ? hitTree.y : ty);
  Object.assign(W.bolts[W.bolts.length - 1], { x: gx, y: gy, h: hitHouse ? 20 : hitTree ? 24 * hitTree.growth : 0 });
  const i = tileAt(gx, gy); if (i >= 0 && W.moist[i] < .78) ignite(i, .7);
  let killed = 0;
  for (const p of W.people) if (!p.gone && !p.inside && !p.held && hyp(p.x - gx, p.y - gy) < 10) {
    if (R() < .13) { p.char = 25; p.daze = 3; say(p, '찌릿…', 2.5, true); discover('survivor'); log(`<b>${p.name}</b>${batchim(p.name) ? '이' : '가'} 번개를 맞고도 살아남았다. 머리가 좀 탔다.`, 'gold'); }
    else { kill(p, 'lightning'); killed++; }
  }
  for (const a of W.animals) if (!a.gone && !a.held && hyp(a.x - gx, a.y - gy) < 10) { a.gone = true; part('ghost', a.x, a.y, { z: 6, vz: 14, max: 1.6, c: '#fff' }); if (a.kind === 'wolf') log('번개가 늑대를 쓰러뜨렸다.', 'good', 'wbolt', 5); }
  for (const p of W.people) if (!p.gone && !p.inside && hyp(p.x - gx, p.y - gy) < 150) {
    p.fear = Math.min(1, p.fear + .35);
    if (R() < .6) { p.kneel = rand(1.2, 2.2); releaseTask(p); say(p, pick(['영주님이 노하셨다!', '잘못했어요!', '히익!', '무, 무서워…']), 2); }
  }
  if (!killed) log(night ? '어두운 밤하늘이 갈라졌다.' : '맑은 하늘에 번개가 쳤다.', '', 'bolt', 25);
}
function meteorImpact(m) {
  const x = m.tx, y = m.ty, r = 44;
  W.shake = 22; W.flash = .9; SFX.boom();
  W.lightFx = { x, y, r: 260, t: 1 };
  part('ring', x, y, { max: .8, s: r * 2.6, c: 'rgba(255,240,200,.9)', grow: true });
  burst(x, y, 50, 'debris', () => { const a = rand(0, TAU), v = rand(60, 220); return { vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7, vz: rand(80, 280), g: 520, max: rand(1, 2), c: pick(['#6b4a2e', '#8a6a48', '#4a3a30', '#ff9a3a']), s: rand(1.5, 3.5) }; });
  burst(x, y, 24, 'smoke', () => ({ x: x + rand(-r, r) * .6, y: y + rand(-r, r) * .5, z: rand(0, 20), vz: rand(10, 30), max: rand(2, 4), s: rand(5, 9), c: '#5a524c' }));
  log('하늘에서 <b>불타는 돌</b>이 떨어졌다.', 'big');
  // 지형
  forTiles(x, y, r, (i, d) => {
    if (W.type[i] !== 2) { W.type[i] = 3; W.crater[i] = Math.max(W.crater[i], 1 - d / r); W.cw[i] = 0; }
    W.fuel[i] = 0; W.fire[i] = 0; W.burnt[i] = 0; W.moist[i] = .2;
  });
  forTiles(x, y, r + 30, (i, d) => { if (d > r && W.moist[i] < .8 && R() < .55) ignite(i, .6); });
  W.dirty = true; W.hDirty = true;
  const inR = o => hyp(o.x - x, o.y - y) < r;
  W.trees = W.trees.filter(t => !inR(t));
  for (const t of W.trees) if (hyp(t.x - x, t.y - y) < r + 25 && R() < .6) t.burning = .01;
  W.bushes = W.bushes.filter(b => !inR(b));
  W.rocks = W.rocks.filter(b => !inR(b));
  W.graves = W.graves.filter(b => !inR(b));
  for (const h of W.houses.slice()) if (inR(h)) destroyHouse(h, 'meteor');
  W.fields = W.fields.filter(f => { if (inR(f)) { f.gone = true; return false; } return true; });
  V.sites = V.sites.filter(s => !s.gone);
  for (const k of ['well', 'storage']) if (V[k] && inR(V[k])) { const nm = k === 'well' ? '우물' : '창고'; V[k].gone = true; if (V[k].built) log(`${nm}이 운석에 부서졌다.`, 'big'); V.sites = V.sites.filter(s => s !== V[k]); V[k] = null; }
  if (V.shrine && inR(V.shrine)) { V.shrine.gone = true; if (V.shrine.built) log('영주님 깃발이 쓰러졌다. 다들 못 본 척했다.', 'big'); V.sites = V.sites.filter(s => s !== V.shrine); V.shrine = null; }
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + rand(-.3, .3); W.rocks.push(newRock(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4) * .8)); }
  // 모닥불
  if (hyp(V.cx - x, V.cy - y) < r + 10) {
    const a = Math.atan2(V.cy - y, V.cx - x) || 0;
    let nx = x + Math.cos(a) * (r + 26), ny = y + Math.sin(a) * (r + 26);
    if (!onBoard(nx, ny, 20)) { nx = x - Math.cos(a) * (r + 26); ny = y - Math.sin(a) * (r + 26); }
    V.cx = clamp(nx, 20, W.BW - 20); V.cy = clamp(ny, 20, W.BH - 20); V.wood = Math.floor(V.wood / 2); V.food = Math.floor(V.food / 2);
    log('마을의 모닥불이 날아갔다. 사람들은 조금 옆에 다시 불을 피웠다.', '');
  }
  for (const e of [...W.people, ...W.animals]) {
    if (e.gone || e.falling) continue;
    const d = hyp(e.x - x, e.y - y);
    if (d < r * .8 && !e.held) { if (e.kind === 'p') { if (e.inside) e.inside = false; kill(e, 'meteor'); } else e.gone = true; }
    else if (d < r * 2.4 && !e.held && !e.inside) {
      const dx = (e.x - x) / (d || 1), dy = (e.y - y) / (d || 1), f = 1 - d / (r * 2.4);
      e.air = true; e.vx = dx * (120 + 260 * f); e.vy = dy * (100 + 200 * f); e.vz = 140 + 160 * f; e.z = .1; e.bounced = false; releaseTask(e); e.daze = 0;
      if (e.kind === 'p') say(e, pick(['으아아아!', '날아간다!!', '엄마아!']), 1.8, true);
    }
  }
  for (const p of W.people) if (!p.gone) p.fear = Math.min(1, p.fear + .6);
}
function updMeteors(dt) {
  for (const m of W.meteors) {
    m.t += dt;
    const f = Math.min(1, m.t / m.dur), e = f * f;
    m.x = lerp(m.tx + 260, m.tx, e); m.y = lerp(m.ty - 140, m.ty, e); m.z = lerp(520, 0, e);
    if (R() < .9) part('flame', m.x + rand(-3, 3), m.y + rand(-3, 3), { z: m.z, max: rand(.3, .6), s: rand(2, 4.5), vx: rand(-15, 15), vy: rand(-15, 15) });
    if (R() < .5) part('smoke', m.x, m.y, { z: m.z, max: 1.6, s: 4, c: '#6a6460' });
    if (m.t >= m.dur) { m.done = true; meteorImpact(m); }
  }
  W.meteors = W.meteors.filter(m => !m.done);
  for (const b of W.bolts) b.t += dt;
  W.bolts = W.bolts.filter(b => b.t < b.max);
}

/* ───────── 비 ───────── */
function updCloud(dt) {
  const c = W.cloud;
  if (c.on) {
    if (W.faith < 6 * dt) { c.on = false; toast('👑 충성심이 부족해서 비가 그쳤어요'); }
    else { W.faith -= 6 * dt; W.st.rain += dt; W.lastAct = W.clock; W.idleWarned = false; }
  }
  c.a = clamp(c.a + (c.on ? 2.5 : -1.2) * dt, 0, 1);
  c.x = lerp(c.x, c.tx, Math.min(1, dt * 5)); c.y = lerp(c.y, c.ty, Math.min(1, dt * 5));
  if (AU.rain) AU.rain.gain.value = c.a * .22;
  if (c.a <= .05) return;
  const r = 48, str = c.a;
  for (let k = 0; k < 8 * str; k++) { const a = rand(0, TAU), rr = Math.sqrt(R()) * r; part('drop', c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * .8, { z: 70, vz: -260, max: .27, c: 'rgba(200,225,255,.75)' }); }
  let ext = 0;
  forTiles(c.x, c.y, r, i => {
    W.moist[i] = Math.min(1, W.moist[i] + dt * .45 * str);
    if (W.fire[i] > 0) { W.fire[i] = Math.max(0, W.fire[i] - dt * 3 * str); if (W.fire[i] === 0) { W.burnt[i] = Math.max(W.burnt[i], .7); ext++; } }
    if (W.burnt[i] > 0) W.burnt[i] = Math.max(0, W.burnt[i] - dt * .08);
    if (W.type[i] === 3 && W.crater[i] > .05) {
      W.cw[i] += dt * .28 * str;
      if (W.cw[i] >= 1) { W.type[i] = 2; W.hgt[i] = W.wT - .02 - W.crater[i] * .08; W.lakeTiles++; W.hDirty = true; W.moist[i] = 1; W.base[i] = .9;
        if (W.lakeTiles >= 4 && !(W.found && W.found.lake)) { discover('lake'); log('운석 구덩이에 물이 고여 <b>호수</b>가 되었다.', 'good'); } }
    }
  });
  W.dirty = true;
  if (ext) { W.st.ext += ext; if (W.st.ext >= 10) { if (!(W.found && W.found.fireman)) log('비가 불길을 잠재웠다.', 'good'); discover('fireman'); } }
  for (const t of W.trees) if (hyp(t.x - c.x, t.y - c.y) < r) { if (t.burning > 0 && R() < dt * 2) t.burning = 0; if (t.growth < 1) t.growth = Math.min(1, t.growth + dt * .12 * str); }
  for (const f of W.fields) if (f.built && hyp(f.x - c.x, f.y - c.y) < r + 10) f.growth = Math.min(1, f.growth + dt * .09 * str);
  for (const h of W.houses) if (h.burning && hyp(h.x - c.x, h.y - c.y) < r + 6 && R() < dt * 2.5) { h.burning = false; log('비가 집의 불을 껐다.', 'good', 'hext', 8); }
  for (const p of W.people) if (!p.gone && !p.inside && hyp(p.x - c.x, p.y - c.y) < r && R() < dt * .5) { say(p, pick(L.rain), 1.6); p.love = Math.min(1, p.love + .03); }
}

/* ───────── 업데이트 ───────── */
let fireAcc = 0, birdT = 3;
function update(dt) {
  W.time += dt; W.clock += dt;
  const dn = Math.floor((W.time - DAY * .06) / DAY) + 1;
  if (dn > W.dayNum) { W.dayNum = dn; log(pick(['아침이 밝았다.', '새 아침이 밝았다.', '해가 떴다.']), '', null); }
  W.flash = Math.max(0, W.flash - dt * 2.2); W.shake = Math.max(0, W.shake - dt * 30);
  if (W.lightFx) { W.lightFx.t -= dt; if (W.lightFx.t <= 0) W.lightFx = null; }
  updCloud(dt);
  fireAcc += dt; while (fireAcc >= .1) { fireTick(.1); fireAcc -= .1; }
  if (AU.fire) AU.fire.gain.value = Math.min(.35, W.fireCount * .012);
  if (W.fireCount && R() < Math.min(.5, W.fireCount * .02)) SFX.crackle();
  updWorldObjs(dt);
  for (const p of W.people) if (!p.gone) updatePerson(p, dt);
  for (const a of W.animals) if (!a.gone) updateAnimal(a, dt);
  W.people = W.people.filter(p => !p.gone);
  W.animals = W.animals.filter(a => !a.gone);
  planT -= dt; if (planT <= 0) { planT = 1.5; planner(); }
  birthT -= dt; if (birthT <= 0) { birthT = 1; births(); }
  breedT -= dt; if (breedT <= 0) {
    breedT = 9; const sh = W.animals.filter(a => a.kind === 'sheep' && !a.air && !a.held);
    if (sh.length >= 2 && sh.length < 20 && R() < .35) { const s = pick(sh); if (groundOk(s.x, s.y)) { const l = newAnimal('sheep', s.x + rand(-6, 6), s.y + rand(-4, 4)); l.lamb = 1; W.animals.push(l); } }
  }
  for (const a of W.animals) if (a.lamb) a.lamb = Math.max(0, a.lamb - dt / 40);
  spreadT -= dt; if (spreadT <= 0) {
    spreadT = 2.5;
    if (W.trees.length < W.n * .085) {
      const m = W.trees.filter(t => t.growth > .9 && !t.burning && !t.charred);
      if (m.length) { const t = pick(m), a = rand(0, TAU), r = rand(12, 30), x = t.x + Math.cos(a) * r, y = t.y + Math.sin(a) * r, i = tileAt(x, y);
        if (i >= 0 && W.moist[i] > .48 && groundOk(x, y) && (W.type[i] === 0 || W.type[i] === 4) && W.burnt[i] < .2 && hyp(x - V.cx, y - V.cy) > 60
          && !W.trees.some(o => hyp(o.x - x, o.y - y) < 10) && !W.houses.some(h => hyp(h.x - x, h.y - y) < 18) && !W.fields.some(f => hyp(f.x - x, f.y - y) < 22) && !W.bushes.some(b => hyp(b.x - x, b.y - y) < 10))
          W.trees.push(newTree(x, y, .05, t.pine)); }
    }
  }
  updMeteors(dt); updParts(dt);
  // 충성심
  let gain = 1.1, pr = 0;
  for (const p of W.people) { gain += .1 + .22 * (p.love + p.fear); if (p.praying) pr++; }
  gain += pr * .7;
  W.faith = Math.min(maxFaith(), W.faith + gain * dt);
  const pop = W.people.filter(p => !p.falling).length;
  W.st.maxPop = Math.max(W.st.maxPop, pop);
  if (pop >= 20) discover('pop20');
  sampleT -= dt; if (sampleT <= 0) { sampleT = 5; W.popHist.push(pop); }
  // 방관
  if (!W.idleWarned && W.clock - W.lastAct > 45 && pop > 0 && !W.cloud.on) {
    W.idleWarned = true; discover('idle');
    log('사람들이 영주님이 계시긴 한지 의심하기 시작했다.', '');
    for (const p of W.people) { p.love *= .6; p.fear *= .6; if (R() < .4) say(p, pick(['영주님은 어디 계시지?', '요즘 조용하네', '영주 같은 건 없나 봐']), 2.4); }
  }
  for (const s of W.shadows) { s.x += s.v * dt; if (s.x - s.r > W.BW + W.M) { s.x = -W.M - s.r; s.y = rand(0, W.BH); } }
  // 소리
  birdT -= dt;
  if (birdT <= 0) { birdT = rand(2, 6); if (isNight()) { if (R() < .7) SFX.cricket(); } else if (R() < .6) SFX.bird(); }
  W.redrawT -= dt;
  if (W.dirty && W.redrawT <= 0) { renderTerrain(); W.redrawT = .2; }
  if (W.clock >= W.limit && !ended) endGame();
}

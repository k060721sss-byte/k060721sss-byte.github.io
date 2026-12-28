// 페이지 안에서 도는 손: 길을 찾아 방향판을 밀고, 단추를 누른다. 게임이 주는 조작만 쓴다
module.exports = () => {
  const g = 0.07,
    X0 = -0.1,
    Z0 = -8.2,
    W = 194,
    H = 120,
    key = (i, j) => j * W + i;
  const blocked = (x, z) => {
    const r = 0.185;
    for (const s of house.solids)
      if (!s.off && s.y0 < 0.1 && s.y1 > 0.024 && x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) {
        const dx = Math.max(s.x0 - x, 0, x - s.x1),
          dz = Math.max(s.z0 - z, 0, z - s.z1);
        if (Math.hypot(dx, dz) < r) return true;
      }
    for (const c of house.circles)
      if (
        !c.off &&
        !/mom|dad|kid/.test(c.tag || '') &&
        c.y0 < 0.1 &&
        Math.hypot(x - c.x, z - c.z) < c.r + (c.r < 0.04 ? 0.166 : r)
      )
        return true;
    const k = house.kd.a,
      ex = Math.sin(k),
      ez = Math.cos(k),
      t = Math.max(0, Math.min(0.79, (x - 3.84) * ex + (z + 3.24) * ez));
    return Math.hypot(x - 3.84 - ex * t, z + 3.24 - ez * t) < 0.2;
  };
  const path = (tx, tz) => {
    const C = {},
      ok = (i, j) => i >= 0 && j >= 0 && i < W && j < H && (C[key(i, j)] ??= !blocked(X0 + i * g, Z0 + j * g)),
      si = Math.round((rob.x - X0) / g),
      sj = Math.round((rob.z - Z0) / g),
      ti = Math.round((tx - X0) / g),
      tj = Math.round((tz - Z0) / g);
    const from = { [key(si, sj)]: -1 };
    let q = [[si, sj]],
      best = [si, sj],
      bd = 1e9;
    while (q.length) {
      const n = [];
      for (const [i, j] of q) {
        const d = Math.hypot(i - ti, j - tj);
        if (d < bd) {
          bd = d;
          best = [i, j];
        }
        if (!d) {
          n.length = 0;
          break;
        }
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ]) {
          const k = key(i + a, j + b);
          if (from[k] !== undefined || !ok(i + a, j + b) || (a && b && !(ok(i + a, j) && ok(i, j + b)))) continue;
          from[k] = key(i, j);
          n.push([i + a, j + b]);
        }
      }
      if (!bd) break;
      q = n;
    }
    const P = [];
    let k = key(...best);
    while (k !== -1) {
      P.unshift([X0 + (k % W) * g, Z0 + Math.floor(k / W) * g]);
      k = from[k];
    }
    return P;
  };
  const push = (x, z, m = 1) => {
      const h = Math.atan2(x - rob.x, z - rob.z) - cam.yaw;
      G.input.y = Math.cos(h) * m;
      G.input.x = -Math.sin(h) * m;
    },
    stop = () => {
      G.input.x = G.input.y = 0;
    };
  // near만큼 다가가면 끝. 몇 초 안에 못 가면 false
  window.nav = async (x, z, near = 0.12, max = 40, quit) => {
    const t0 = G.t;
    let P = [],
      tp = -9;
    while (G.t - t0 < max) {
      if (Math.hypot(rob.x - x, rob.z - z) < near) {
        stop();
        return true;
      }
      if (quit && quit()) {
        stop();
        return true;
      }
      if (!G.control) {
        stop();
        await run(3);
        continue;
      }
      if (G.t - tp > 1.2) {
        P = path(x, z);
        tp = G.t;
      }
      while (P.length > 1 && Math.hypot(P[0][0] - rob.x, P[0][1] - rob.z) < 0.13) P.shift();
      const q = P[0] || [x, z];
      push(q[0], q[1], Math.hypot(rob.x - x, rob.z - z) < 0.4 ? 0.5 : 1);
      await run(2);
    }
    stop();
    return false;
  };
  window.said = t => UI.heard.some(h => h.text === t);
  window.heardN = () => UI.heard.length;
  window.till = async (f, max = 60) => {
    const t = G.t;
    while (G.t - t < max) {
      if (f()) return true;
      await run(5);
    }
    return false;
  };
  // 삼킨 부스러기는 한 칸에 모인다
  window.slotOf = i => play.th.slot.findIndex(q => q && (q === i || (q.pack || []).includes(i)));
  window.eat = async i => {
    for (let k = 0; k < 6 && !i.in; k++) {
      if (!play.th.slot.includes(null) && !(i.type === 'crumb' && play.th.has('crumb'))) {
        const n = play.th.slot.findIndex(q => q.type !== 'card' && q.type !== 'mouse');
        play.spit(n);
        await run(12);
      }
      await nav(i.x, i.z, 0.33, 25, () => i.in);
      push(i.x, i.z, 0.25);
      await run(6);
      stop();
      if (!i.in) play.gulp();
      await run(8);
    }
    return i.in;
  };
  window.out = async (i, x, z, near = 0.2) => {
    const r = await nav(x, z, near, 40);
    for (let k = 0; k < 9 && i.in; k++) {
      play.spit(slotOf(i));
      await run(8);
    }
    return r && !i.in;
  };
  const T = () => play.th,
    near = t =>
      T()
        .out(t)
        .sort((a, b) => Math.hypot(a.x - rob.x, a.z - rob.z) - Math.hypot(b.x - rob.x, b.z - rob.z))[0];
  window.nearest = near;
  // 가르치는 단추가 깜빡이면 누른다
  window.taught = () => {
    const n = play.teach.now;
    if (n === 's1') play.beep(0);
    if (n === 's2') play.beep(1);
    if (n === 'spit') play.spit();
  };
  const go = {
    async s1() {
      if (play.lego.in && T().slot.includes(play.lego)) return void play.spit(T().slot.indexOf(play.lego));
      const c = near('crumb');
      if (c && !c.busy && !T().slot.includes(play.lego)) await eat(c);
    },
    async s2() {
      if (!play.teach.on.s1) await nav(5.3, -1.6, 0.15, 6, () => play.teach.on.s1);
    },
    async s3() {
      await nav(9.75, -5.3, 0.25, 9);
    },
    async s4() {
      if (!play.eye) await nav(9.6, -5.5, 0.25, 6, () => play.eye);
      if (play.eye) await nav(10.76, -5.42, 0.07, 6, () => !play.eye);
    },
    async s5() {
      await nav(5.95, -3.6, 0.2, 9);
      if (said('응. 로봇.')) await nav(7.9, -6.1, 0.4, 9);
    },
    async s6() {
      await nav(11.1, -5.6, 0.2, 9);
      if (G.control) push(12.3, -6.3, 0.3);
      await run(3);
      stop();
    },
    async s7() {
      if (play.den.g.visible) await nav(6.25, -5.9, 0.12, 12);
    },
    async s8(L, how) {
      const Z = play.Z;
      if (!play.onGive || !Z) return;
      if (play.gate.off && door.a > 0.5 && /cat|crunch|in/.test(Z.st)) {
        await nav(10.9, -4.0, 0.2, 14);
        L('안방에 들어감 ' + (rob.z > -4.8));
        return void (await till(() => play.stage !== 's8' || door.a < 0.1, 30));
      }
      if (Z.st !== 'in') return;
      if (how === 'crumb') {
        if (!Z.crumbAt()) {
          let c = T().slot.find(i => i && i.type === 'crumb');
          if (!c) await eat((c = near('crumb')));
          await out(c, 10.55, -5.72, 0.12);
          L('부스러기를 문 앞에 뱉음 ' + !!Z.crumbAt());
        }
      } else {
        const m = play.cats.mouse;
        if (play.cats.doorAt(m.x, m.z) !== 'bed' || m.in) {
          if (!m.in) await eat(m);
          if (m.in) await out(m, 10.6, -5.6, 0.12);
          L('방울 쥐를 문 앞에 뱉음 ' + play.cats.doorAt(m.x, m.z));
        }
      }
      await nav(11.5, -5.75, 0.15, 9);
      await till(() => play.gate.off && door.a > 0.5 && /cat|crunch/.test(Z.st), 50);
      L('문이 열림 ' + Z.st + ' ' + door.a.toFixed(1));
    },
    async s9(L) {
      const c = play.card;
      if (!c.in) return void L('조각 삼킴 ' + (await eat(c)));
      if (door.a < 0.5) await nav(10.65, -4.7, 0.25, 9, () => door.a > 0.5);
    },
    async s10(L) {
      const c = play.card;
      if (play.onGive) {
        if (!c.in && c.g.visible && !c.busy) await eat(c);
        await nav(6.3, -5.9, 0.12, 30);
        if (T().slot.includes(c)) {
          play.spit(T().slot.indexOf(c));
          L('조각을 건우에게');
        }
      } else if (said('……쟤가 웬일이래.') && !said('아이야.')) await nav(12.2, -6.0, 0.3, 9);
      else if (said('아이야.')) await nav(6.6, -2.8, 0.4, 9);
    },
    async s11() {
      if (play.night > 0.9) await nav(12.3, -5.95, 0.2, 9, () => !G.control);
    },
    async push() {
      await nav(2.7, -2.6, 0.2, 20, () => play.stage !== 'push' || G.mode !== 'play');
    },
  };
  // 지금 상태에서 끝까지. how: mouse 또는 crumb
  window.finish = async (log, how = 'mouse', max = 900) => {
    const L = s => log.push(G.t.toFixed(0) + '초 ' + s),
      t0 = G.t;
    let last = '';
    while (play.stage !== 'end' && G.t - t0 < max) {
      if (play.stage !== last) L('── ' + (last = play.stage));
      taught();
      if (G.control && go[play.stage]) await go[play.stage](L, how);
      await run(10);
    }
    stop();
    await run(5);
    return {
      stage: play.stage,
      mode: G.mode,
      t: +G.t.toFixed(0),
      x: +rob.x.toFixed(2),
      z: +rob.z.toFixed(2),
      left: play.th.slot.map(i => i && i.type),
    };
  };
};

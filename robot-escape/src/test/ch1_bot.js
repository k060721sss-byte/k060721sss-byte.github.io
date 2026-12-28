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
        !/mom|kid/.test(c.tag || '') &&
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
  window.eat = async i => {
    for (let k = 0; k < 6 && !i.in; k++) {
      if (play.stuck) unstuck();
      if (!play.th.slot.includes(null)) {
        play.spit(0);
        await run(12);
      }
      await nav(i.x, i.z, 0.33, 30);
      push(i.x, i.z, 0.25);
      await run(6);
      stop();
      play.gulp();
      await run(8);
    }
    return i.in;
  };
  window.unstuck = () => {
    const k = play.th.slot.findIndex(i => i && i.type === 'sock');
    if (k >= 0) play.spit(k);
  };
  window.out = async (i, x, z, near = 0.2) => {
    const r = await nav(x, z, near, 40);
    play.spit(play.th.slot.indexOf(i));
    await run(10);
    return r && !i.in;
  };
  // 지금 상태에서 끝까지. 어디에 있든 푼다
  window.finish = async log => {
    const L = s => log.push(G.t.toFixed(0) + '초 ' + s),
      t0 = G.t;
    while (play.stage !== 'end' && G.t - t0 < 900) {
      const T = play.th,
        w = play.wrap;
      unstuck();
      if (play.stage === 'dawn' || play.stage === 'eve' || play.stage === 'give' || play.stage === 'title') {
        if (G.control) await nav(12.6, -5.85, 0.3, 6, () => !G.control);
        else await run(20);
        continue;
      }
      if (play.stage === 'den') {
        if (play.onBeep) {
          play.beep(1);
          L('▲');
        }
        await run(30);
        continue;
      }
      if (play.stage === 'follow') {
        await nav(9.9, -5.85, 0.3, 20, () => play.stage !== 'follow' || !G.control);
        await run(20);
        continue;
      }
      if (!play.met) {
        await nav(6.3, -5.9, 0.15, 30, () => play.stage !== 'free');
        L('이불 밑 ' + play.met);
        await run(5);
        continue;
      }
      if (!play.free.solved) {
        if (!play.free.stepOn()) {
          let c = T.slot.find(i => i && i.type === 'crumb');
          if (!c) {
            c = T.out('crumb').sort(
              (a, b) => Math.hypot(a.x - rob.x, a.z - rob.z) - Math.hypot(b.x - rob.x, b.z - rob.z),
            )[0];
            L('부스러기 삼킴 ' + (await eat(c)));
          }
          if (c.in) {
            await nav(10.6, -5.78, 0.12, 40);
            const a = [0, 1, 2];
            push(10.6, -5.2, 0.3);
            await run(8);
            stop();
            await out(c, 10.6, -5.75, 0.4);
            L('문 앞에 뱉음 ' + play.free.stepOn());
          }
          await nav(9.6, -5.9, 0.2, 20);
        }
        await till(() => play.free.solved, 60);
        L('엄마가 밟음 ' + play.free.solved);
        continue;
      }
      if (!w.in) {
        const r = await eat(w);
        L('포장 조각 삼킴 ' + r);
        if (!r) await run(30);
        continue;
      }
      await nav(6.35, -5.9, 0.12, 40);
      play.spit(T.slot.indexOf(w));
      await run(10);
      L('건우에게 뱉음 ' + play.stage);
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

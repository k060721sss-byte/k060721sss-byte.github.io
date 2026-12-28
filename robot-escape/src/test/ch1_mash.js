// 마구 누르기: 아무 데나 밀고 아무 단추나 누른 뒤에도 끝까지 갈 수 있는지
// 인자: 씨앗 몇 개, 한 번에 누르는 시간(초)
(async () => {
  const seeds = (process.argv[2] || '1,2,3').split(',').map(Number),
    secs = +process.argv[3] || 220,
    t = await require('./ch1_base.js')({ w: 360, h: 640 });
  let bad = 0;
  for (const s of seeds) {
    await t.p.evaluate(require('./ch1_bot.js'));
    const r = await t.p.evaluate(
      async ([s, secs]) => {
        let q = s * 7919 + 13;
        const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
        const log = [],
          n = {};
        play.run();
        let far = 0,
          still = 0,
          lx = 0,
          lz = 0,
          long = 0;
        const I = G.input;
        while (G.t < secs && G.mode !== 'end') {
          const m = R();
          if (m < 0.45) {
            const a = R() * 6.28,
              k = R() < 0.8 ? 1 : R();
            I.x = Math.cos(a) * k;
            I.y = Math.sin(a) * k;
          } else if (m < 0.5) I.x = I.y = 0;
          else if (m < 0.58) I.boost = true;
          else if (m < 0.72) {
            play.gulp();
            n.gulp = (n.gulp || 0) + 1;
          } else if (m < 0.84) {
            play.spit(R() < 0.5 ? undefined : (R() * 3) | 0);
            n.spit = (n.spit || 0) + 1;
          } else if (m < 0.94) {
            play.beep(R() < 0.5 ? 0 : 1);
          } else if (m < 0.97) play.tap();
          else {
            I.x = -I.x;
            I.y = -I.y;
            cam.off += R() * 3 - 1.5;
          }
          if (R() < 0.06 && G.control && play.stage === 'free') {
            const P = [
              [10.6, -5.7],
              [6.4, -5.9],
              [5.2, -1.2],
              [2, -2],
              [7.5, -6.9],
              [12, -5.8],
              [12.3, -2.4],
              [5.3, -5.9],
            ];
            const p = P[(R() * P.length) | 0];
            await nav(p[0], p[1], 0.3, 9);
          }
          await run((1 + R() * 26) | 0);
          if (!isFinite(rob.x + rob.z)) {
            log.push('자리가 숫자가 아니다');
            break;
          }
          const x = rob.x,
            z = rob.z,
            inh =
              (x > -0.05 && x < 3.95 && z > -3.75 && z < 0.1) ||
              (x > 3.7 && x < 9.75 && z > -8.05 && z < 0.1) ||
              (x > 9.5 && x < 13.35 && z > -6.55 && z < -1.2);
          if (!inh) far++;
        }
        const mid = {
          stage: play.stage,
          t: +G.t.toFixed(0),
          x: +rob.x.toFixed(2),
          z: +rob.z.toFixed(2),
          slot: play.th.slot.map(i => i && i.type),
          n,
        };
        const r = await finish(log);
        return { mid, r, log, far, lines: new Set(UI.heard.map(h => h.text)).size };
      },
      [s, secs],
    );
    const ok = r.r.stage === 'end' && r.r.mode === 'end' && !r.far && !t.errs.length;
    if (!ok) bad++;
    console.log(
      (ok ? '통과' : '실패') + ' 씨앗 ' + s,
      JSON.stringify(r.mid),
      '→',
      JSON.stringify(r.r),
      '집 밖',
      r.far,
      '들은 말',
      r.lines,
    );
    if (!ok) console.log(r.log.slice(-14).join('\n'));
    if (s !== seeds[seeds.length - 1]) {
      await t.p.reload();
      await t.p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
      await t.p.evaluate(() => {
        Object.assign(window, GAME, { door: GAME.play.door });
        window.run = async (n, f) => {
          for (let i = 0; i < n; i++) {
            if (f && f(i)) return i;
            step(1 / 30);
            for (let j = 0; j < 8; j++) await null;
            if (i % 30 === 0) await new Promise(r => setTimeout(r));
          }
          return n;
        };
      });
    }
  }
  await t.end();
  process.exit(bad ? 1 : 0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

// 마구 누르기: 아무 데나 밀고 아무 단추나 누른 뒤에도 끝까지 갈 수 있는지
// 인자: 씨앗, 몇 번째 장면부터, 누르는 시간(초), 푸는 법(mouse|crumb)
const [s, from, secs, how] = [
  +process.argv[2] || 1,
  +process.argv[3] || 1,
  +process.argv[4] || 90,
  process.argv[5] || 'mouse',
];
(async () => {
  const t = await require('./ch1_base.js')({ w: 360, h: 640 });
  await t.p.evaluate(require('./ch1_bot.js'));
  const r = await t.p.evaluate(
    async ([s, from, secs, how]) => {
      let q = s * 7919 + 13;
      const R = () => (q = (q * 16807) % 2147483647) / 2147483647,
        log = [],
        n = {},
        I = G.input;
      let far = 0;
      const did = k => (n[k] = (n[k] || 0) + 1);
      play.run(from);
      while (G.t < secs && G.mode !== 'end') {
        const m = R();
        if (m < 0.42) {
          const a = R() * 6.28,
            k = R() < 0.8 ? 1 : R();
          I.x = Math.cos(a) * k;
          I.y = Math.sin(a) * k;
        } else if (m < 0.47) I.x = I.y = 0;
        else if (m < 0.55) play.boost();
        else if (m < 0.7) play.gulp() && did('gulp');
        else if (m < 0.82) play.spit(R() < 0.5 ? undefined : (R() * 3) | 0) && did('spit');
        else if (m < 0.94) (play.beep(R() < 0.5 ? 0 : 1), did('beep'));
        else {
          I.x = -I.x;
          I.y = -I.y;
          cam.off += R() * 3 - 1.5;
        }
        if (R() < 0.08 && G.control) {
          const P = [
              [10.6, -5.7],
              [6.4, -5.9],
              [5.3, -1.5],
              [4.4, -2.9],
              [7.5, -6.9],
              [12.3, -5.9],
              [12.3, -7.2],
              [12.7, -2.4],
              [5.9, -3.6],
              [10.7, -4.4],
            ],
            p = P[(R() * P.length) | 0];
          await nav(p[0], p[1], 0.3, 7);
        }
        await run((1 + R() * 24) | 0);
        if (!isFinite(rob.x + rob.z)) {
          log.push('자리가 숫자가 아니다');
          break;
        }
        const x = rob.x,
          z = rob.z;
        const inh =
          (x > -0.05 && x < 3.95 && z > -3.75 && z < 0.1) ||
          (x > 3.7 && x < 9.75 && z > -8.05 && z < 0.1) ||
          (x > 9.5 && x < 13.35 && z > -8.1 && z < -1.2);
        if (!inh) far++;
      }
      const mid = { stage: play.stage, t: +G.t.toFixed(0), x: +rob.x.toFixed(2), z: +rob.z.toFixed(2) };
      const r = await finish(log, how, 800);
      return { mid, n, r, log, far };
    },
    [s, from, secs, how],
  );
  const ok = r.r.stage === 'end' && r.r.mode === 'end' && !r.far && !t.errs.length;
  console.log(
    `${ok ? '통과' : '실패'} 씨앗 ${s} 장면 ${from}`,
    JSON.stringify(r.mid),
    JSON.stringify(r.n),
    '→',
    JSON.stringify(r.r),
    '집 밖',
    r.far,
  );
  if (!ok) console.log(r.log.slice(-16).join('\n'), t.errs);
  await t.end();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

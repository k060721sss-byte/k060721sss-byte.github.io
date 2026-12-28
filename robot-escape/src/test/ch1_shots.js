// 장면 캡처. 인자: 장면 번호(1~12), 몇 초마다(기본 4), 몇 초 동안(기본 60). 크기는 W, H
// 자동으로 놀리면서 찍어 OUT에 s번호_순서.png로 남긴다
const n = +process.argv[2] || 1,
  gap = +process.argv[3] || 4,
  len = +process.argv[4] || 60,
  how = process.argv[5] || 'mouse';
(async () => {
  const t = await require('./ch1_base.js')({
      w: +process.env.W || 390,
      h: +process.env.H || 844,
      dpr: +process.env.DPR || 1,
      q: process.env.Q || 'mid',
    }),
    p = t.p;
  await p.evaluate(require('./ch1_bot.js'));
  await p.evaluate(
    ([n, how]) => {
      play.run(n);
      window.S0 = G.t;
      window.PAUSE = 0;
      // 찍을 때가 되면 놀리는 손을 멈춘다
      const r0 = run;
      window.run = async (k, f) => {
        for (let i = 0; i < k; i++) {
          while (G.t >= window.PAUSE) await new Promise(r => setTimeout(r, 4));
          if (f && f(i)) return i;
          await r0(1);
        }
        return k;
      };
      finish([], how);
    },
    [n, how],
  );
  const names = [];
  for (let k = 0; k * gap < len; k++) {
    await p.evaluate(
      async at => {
        window.PAUSE = at;
        const t = Date.now();
        while (G.t < at && G.mode !== 'end' && Date.now() - t < 60000) await new Promise(r => setTimeout(r, 5));
      },
      k * gap + 0.4,
    );
    const name = 's' + n + '_' + String(k).padStart(2, '0');
    names.push(name);
    await t.shot(name);
    if (await p.evaluate(() => G.mode === 'end')) break;
  }
  if (t.errs.length) console.log('오류', t.errs);
  console.log(names.length, await p.evaluate(() => play.stage));
  await t.b.close();
  process.exit(0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

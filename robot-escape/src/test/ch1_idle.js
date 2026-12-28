// 아무것도 안 하기: 몇 초 동안 손을 대지 않은 뒤에도 끝까지 갈 수 있는지
// 인자: 몇 번째 장면부터, 몇 초
const [from, secs] = [+process.argv[2] || 1, +process.argv[3] || 240];
(async () => {
  const t = await require('./ch1_base.js')();
  await t.p.evaluate(require('./ch1_bot.js'));
  const r = await t.p.evaluate(
    async ([from, secs]) => {
      const log = [],
        at = [];
      let last = '';
      play.run(from);
      while (G.t < secs && G.mode !== 'end') {
        await run(15);
        if (play.stage !== last) at.push((last = play.stage) + '@' + G.t.toFixed(0));
      }
      at.push(
        `(${rob.x.toFixed(1)}, ${rob.z.toFixed(1)}) 쥐 ${play.cats.mouse ? play.cats.mouse.x.toFixed(1) : '-'}`,
      );
      const r = await finish(log, 'mouse', 800);
      return { at, r, log, heard: UI.heard.length };
    },
    [from, secs],
  );
  const ok = r.r.stage === 'end' && r.r.mode === 'end' && !t.errs.length;
  console.log(`${ok ? '통과' : '실패'} 가만히 ${secs}초, 장면 ${from}:`, r.at.join(' '), '→', JSON.stringify(r.r));
  if (!ok) console.log(r.log.slice(-12).join('\n'), t.errs);
  await t.end();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

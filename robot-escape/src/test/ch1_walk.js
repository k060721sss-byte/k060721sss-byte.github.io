// 자동 완주: 처음부터 끝 장면까지. SHOTS=1이면 도중 화면을 남긴다
(async () => {
  const t = await require('./ch1_base.js')();
  await t.p.evaluate(require('./ch1_bot.js'));
  const r = await t.p.evaluate(async () => {
    const log = [];
    play.run();
    const r = await finish(log);
    return { r, log, heard: UI.heard.map(h => (h.who || '·') + ' ' + h.text) };
  });
  console.log(r.log.join('\n'));
  console.log(JSON.stringify(r.r));
  require('fs').writeFileSync(t.OUT + '/heard.txt', r.heard.join('\n'));
  const ok = r.r.stage === 'end' && r.r.mode === 'end' && !t.errs.length;
  console.log(ok ? '완주 성공' : '완주 실패', '오류', t.errs.length);
  await t.end();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

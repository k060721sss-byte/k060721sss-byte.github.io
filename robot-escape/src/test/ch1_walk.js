// 자동 완주: 처음부터 끝 장면까지. 인자: mouse(방울 쥐) 또는 crumb(부스러기), 몇 번째 장면부터
// 대본의 큰 줄기 대사가 실제로 들렸는지, 화면이 까매진 적이 없는지도 본다
const how = process.argv[2] || 'mouse',
  from = +process.argv[3] || 1;
(async () => {
  const t = await require('./ch1_base.js')();
  await t.p.evaluate(require('./ch1_bot.js'));
  const r = await t.p.evaluate(
    async ([how, from]) => {
      const log = [];
      DARK = 0;
      play.run(from);
      const r = await finish(log, how);
      return { r, log, dark: DARK, heard: UI.heard.map(h => (h.who || '·') + ' ' + h.text) };
    },
    [how, from],
  );
  console.log(r.log.join('\n'));
  console.log(JSON.stringify(r.r), '까만 화면', (r.dark / 30).toFixed(1) + '초');
  require('fs').writeFileSync(t.OUT + '/heard_' + how + '.txt', r.heard.join('\n'));
  const { main, all } = await import('./ch1_script.mjs').then(m => m.lines()),
    H = new Set(r.heard.map(h => h.replace(/^\S+ /, ''))),
    miss = main.filter(l => !H.has(l));
  console.log(
    '들린 대사',
    all.filter(l => H.has(l)).length + '/' + all.length,
    '줄기에서 안 들린 것',
    from > 1 ? '(중간부터)' : miss,
  );
  const ok = r.r.stage === 'end' && r.r.mode === 'end' && !t.errs.length && r.dark < 30 && (from > 1 || !miss.length);
  console.log(ok ? '완주 성공' : '완주 실패', how, '오류', t.errs.length);
  await t.end();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

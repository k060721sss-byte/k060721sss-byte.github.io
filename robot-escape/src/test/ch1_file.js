// 묶은 파일 하나를 인터넷 없이 열어 단추를 손가락으로 누르며 시작하고, 끝 장면까지 간다. 인자: 파일
(async () => {
  const t = await require('./ch1_base.js')({
      url: 'file://' + require('path').resolve(process.argv[2]),
      w: 360,
      h: 640,
    }),
    p = t.p;
  await p.context().setOffline(true);
  const net = [];
  p.on('request', r => {
    if (!/^(blob|data|file):/.test(r.url())) net.push(r.url());
  });
  await t.shot('file_title');
  await p.tap('#start');
  await p.evaluate(() => run(60));
  await t.shot('file_dawn');
  const c = await p.context().newCDPSession(p),
    T = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] });
  const x0 = await p.evaluate(() => rob.x);
  await T('touchStart', 90, 480);
  await T('touchMove', 90, 420);
  await p.evaluate(() => run(45));
  const x1 = await p.evaluate(() => rob.x);
  await T('touchEnd');
  const y = await p.evaluate(() => G.input.y);
  await p.evaluate(require('./ch1_bot.js'));
  const m = await p.evaluate(async () => {
    await till(() => play.stage === 'free', 120);
    play.met = false;
    const i = play.th.out('band')[0];
    await nav(i.x, i.z, 0.32, 30);
    return play.th.slot.filter(Boolean).length;
  });
  await p.tap('#bEat');
  const e = await p.evaluate(async () => {
    await run(10);
    return play.th.slot.filter(Boolean).length;
  });
  await p.tap('#bin button:nth-child(1)');
  const f = await p.evaluate(async () => {
    await run(10);
    return play.th.slot.filter(Boolean).length;
  });
  await p.tap('#bLog');
  const g = await p.evaluate(() => [G.paused, document.querySelectorAll('#logL p').length]);
  await t.shot('file_log');
  await p.tap('#logX');
  const r = await p.evaluate(() => finish([])),
    snd = await p.evaluate(() => [Object.keys(AU.A.buf).length, AU.A.ctx && AU.A.ctx.state]);
  await t.shot('file_end');
  console.log(
    '밀어서 움직임',
    (x1 - x0).toFixed(2),
    '떼면',
    y,
    '삼키기 단추',
    m,
    '→',
    e,
    '칸 눌러 뱉기',
    f,
    '들은 말',
    g,
    '소리',
    snd,
    '바깥 요청',
    net.length,
    JSON.stringify(r),
  );
  const ok =
    x1 - x0 > 0.1 && y === 0 && e === m + 1 && f === m && g[0] && !net.length && r.mode === 'end' && !t.errs.length;
  console.log(ok ? '통과' : '실패');
  await t.end();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

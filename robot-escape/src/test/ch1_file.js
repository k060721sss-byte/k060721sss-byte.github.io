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
  await t.shot('file_first');
  const c = await p.context().newCDPSession(p),
    T = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] }),
    at = () => p.evaluate(() => [rob.x, rob.z]);
  const x0 = await at();
  await T('touchStart', 90, 480);
  await T('touchMove', 90, 420);
  await p.evaluate(() => run(30));
  const x1 = await at();
  await T('touchEnd');
  const y = await p.evaluate(() => G.input.y),
    moved = Math.hypot(x1[0] - x0[0], x1[1] - x0[1]);
  await p.evaluate(require('./ch1_bot.js'));
  // 단추는 처음 필요할 때 나타난다. 나타나면 손가락으로 누른다
  const vis = q => p.evaluate(q => getComputedStyle(document.querySelector(q)).visibility === 'visible', q),
    hid = [await vis('#bEat'), await vis('#bSpit'), await vis('#bS1'), await vis('#bBoost'), await vis('#bLog')];
  await p.evaluate(async () => {
    const i = nearest('crumb');
    await nav(i.x, i.z, 0.32, 30);
    await run(5);
  });
  const m = await p.evaluate(() => play.teach.now);
  await p.tap('#bEat', { force: true }); // 깜빡이는 단추
  const e = await p.evaluate(async () => {
    await run(10);
    return play.th.slot.filter(Boolean).length;
  });
  await p.evaluate(async () => {
    while (!play.teach.on.log) {
      if (play.stage !== 's5') taught();
      await run(5);
      if (play.stage === 's1' && nearest('crumb')) await eat(nearest('crumb'));
      if (play.lego.in) play.spit(play.th.slot.indexOf(play.lego));
      if (play.stage === 's2' && !play.teach.on.s1) await nav(5.3, -1.6, 0.15, 3, () => play.teach.on.s1);
    }
    play.th.slot = [null, null, null];
    const i = nearest('rice');
    await eat(i);
  });
  const f0 = await p.evaluate(() => play.th.slot.filter(Boolean).length);
  await p.tap('#bin button:nth-child(1)');
  const f = await p.evaluate(async () => {
    await run(10);
    return play.th.slot.filter(Boolean).length;
  });
  await p.tap('#bLog', { force: true });
  const g = await p.evaluate(() => [G.paused, document.querySelectorAll('#logL p').length]);
  await t.shot('file_log');
  await p.tap('#logX');
  const r = await p.evaluate(() => finish([])),
    snd = await p.evaluate(() => [Object.keys(AU.A.buf).length, AU.A.ctx && AU.A.ctx.state]);
  await t.shot('file_end');
  console.log(
    '밀어서 움직임',
    moved.toFixed(2),
    '떼면',
    y,
    '삼키기 단추',
    m,
    '→',
    e,
    '처음 보이는 단추',
    hid,
    '칸 눌러 뱉기',
    f0,
    '→',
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
    moved > 0.1 &&
    y === 0 &&
    !hid.includes(true) &&
    m === 'eat' &&
    e === 1 &&
    f0 === 1 &&
    f === 0 &&
    g[0] &&
    !net.length &&
    r.mode === 'end' &&
    !t.errs.length;
  console.log(ok ? '통과' : '실패');
  await t.end();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

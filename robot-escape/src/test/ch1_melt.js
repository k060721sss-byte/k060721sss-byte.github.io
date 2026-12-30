// 조작에서 이야기로, 다시 조작으로: 손가락을 누른 채로 넘어가 본다 (1-5 편지)
// 이야기 중에는 방향판과 단추가 숨고 먼지가 안 움직이며, 끝나면 누르던 방향이 이어진다. OUT에 melt_*.png
(async () => {
  const t = await require('./ch1_base.js')(),
    p = t.p,
    ok = [];
  await p.evaluate(async () => {
    window.MELT = 1;
    play.run(5);
    await run(20);
  });
  const c = await p.context().newCDPSession(p),
    touch = (type, y) =>
      c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 100, y, id: 1 }] });
  const see = () =>
    p.evaluate(() => ({
      mode: G.mode,
      control: G.control,
      y: +G.input.y.toFixed(2),
      pad: getComputedStyle(document.querySelector('#pad')).opacity,
      btns: getComputedStyle(document.querySelector('#btns')).display,
      bar: document.querySelector('#barT').getBoundingClientRect().height,
      black: play.R.u.fade.value,
      at: [rob.x, rob.z],
    }));
  await p.evaluate(() => run(1500, () => play.show.log.length === 0 && UI.heard.some(h => h.text === '밥 먹어.')));
  await touch('touchStart', 600);
  await touch('touchMove', 560);
  await p.waitForTimeout(400);
  const a = await see();
  await p.evaluate(() => run(900, () => G.mode === 'scene'));
  await t.shot('melt_in');
  await p.evaluate(() => run(45));
  const b = await see();
  await touch('touchMove', 556);
  await p.evaluate(() => run(60));
  await t.shot('melt_mid');
  const d = await see();
  await p.evaluate(() => run(900, () => G.mode === 'play'));
  const e = await see();
  await t.shot('melt_out');
  await p.evaluate(() => run(40));
  const f = await see();
  await touch('touchEnd');
  ok.push(['누르면 간다', a.mode === 'play' && a.y > 0.5 && +a.pad > 0.9]);
  ok.push(['이야기에서 단추와 방향판이 숨는다', b.mode === 'scene' && b.btns === 'none' && +b.pad === 0]);
  ok.push(['띠가 내려온다', b.bar > 60 && f.bar < 1]);
  ok.push(['이야기에서 먼지가 안 움직인다', Math.hypot(d.at[0] - b.at[0], d.at[1] - b.at[1]) < 0.05]);
  ok.push(['끝나면 누르던 방향이 이어진다', e.control && e.y > 0.5]);
  ok.push(['까만 화면이 없다', !a.black && !b.black && !e.black]);
  for (const [n, v] of ok) console.log(v ? '통과' : '실패', n);
  if (ok.some(o => !o[1])) console.log(JSON.stringify([a, b, d, e, f]));
  await t.end();
  process.exit(ok.every(o => o[1]) && !t.errs.length ? 0 : 1);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

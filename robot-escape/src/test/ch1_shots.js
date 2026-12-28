// 화면 캡처. 인자: 어느 묶음(eve, den, free, room, give). 크기는 W, H
const set = process.argv[2] || 'free',
  W = +process.env.W || 390,
  H = +process.env.H || 844;
(async () => {
  const t = await require('./ch1_base.js')({ w: W, h: H, dpr: +process.env.DPR || 1, q: process.env.Q || 'mid' }),
    p = t.p;
  await p.evaluate(require('./ch1_bot.js'));
  const names = [];
  const s = async n => {
      n = set + '_' + n;
      names.push(n);
      await t.shot(n);
    },
    ev = (f, a) => p.evaluate(f, a);
  const every = async (n, k, js) => {
    for (let i = 0; i < n; i++) {
      await ev(k => run(k), k);
      if (js) await ev(js);
      await s(String(i).padStart(2, '0'));
    }
  };
  if (set === 'eve') {
    await ev(() => {
      play.run('eve');
      return run(20);
    });
    await every(16, 60);
  }
  if (set === 'den') {
    await ev(async () => {
      play.run('free');
      await run(10);
      play.free.rid++;
      rob.place(7.4, -5.9, -1.57);
      await nav(6.4, -5.9, 0.1, 9, () => play.stage !== 'free');
    });
    await every(20, 60, () => {
      if (play.onBeep && G.t > 27) play.beep(1);
    });
  }
  if (set === 'free') {
    await ev(async () => {
      play.run('free');
      await run(20);
    });
    await s('start');
    await ev(() => nav(8.2, -5.9, 0.1, 30));
    await s('tent');
    await ev(async () => {
      play.met = true;
      await nav(6.25, -5.9, 0.1, 30);
      await run(25);
    });
    await s('in');
    await ev(async () => {
      play.beep(0);
      await run(75);
    });
    await s('freeze');
    await ev(async () => {
      await nav(5.55, -2.6, 0.1, 40);
      await nav(5.45, -2.0, 0.1, 40);
      await run(20);
    });
    await s('sofa');
    await ev(async () => {
      const i = play.th.near();
      play.gulp();
      await run(30);
      await nav(5.3, -1.5, 0.1, 9);
      play.gulp();
      await run(20);
      await eat(play.th.out('band')[0]);
      await run(20);
    });
    await s('bin');
    await ev(async () => {
      play.spit();
      await nav(10.6, -5.8, 0.1, 40);
      await till(() => play.free.st === 'in');
      G.input.y = 0;
      cam.yaw = 0;
      rob.h = 0;
      await run(20);
      play.beep(1);
      await run(65);
    });
    await s('door');
    await ev(async () => {
      await nav(9.6, -5.8, 0.1, 9);
      cam.yaw = 1.5;
      await till(() => play.free.st === 'out', 60);
      await run(12);
    });
    await s('mom');
    await ev(async () => {
      const m = play.th.out('mouse')[0];
      await nav(9.3, -5.7, 0.1, 9);
      await till(() => play.free.st === 'in', 90);
      play.th.move(m, 10.75, -5.7);
      await nav(9.7, -5.95, 0.1, 9);
      cam.yaw = 1.2;
      await till(() => said('사장님, 안 돼. 리본 물어.'), 40);
      await run(8);
    });
    await s('cat');
    await ev(() => {
      UI.showLog(true);
    });
    await s('log');
  }
  if (set === 'room') {
    await ev(async () => {
      play.run('free');
      await run(10);
      play.met = true;
      const c = play.th.out('crumb')[0];
      play.th.move(c, 10.6, -5.7);
      await nav(10.0, -5.8, 0.1, 20);
      cam.yaw = 1;
      await till(() => play.free.solved, 40);
      await run(20);
    });
    await s('solve');
    await ev(async () => {
      await till(() => play.free.st === 'room', 20);
      await nav(10.6, -5.6, 0.1, 9);
      await nav(10.6, -4.9, 0.1, 9);
      cam.yaw = 0.2;
      await run(30);
    });
    await s('enter');
    await ev(async () => {
      await nav(10.95, -3.2, 0.1, 9);
      await run(20);
    });
    await s('mid');
    await ev(async () => {
      await nav(11.1, -2.4, 0.08, 9);
      cam.yaw = 1.4;
      rob.h = 1.4;
      await run(30);
    });
    await s('wrap');
    await ev(async () => {
      await nav(11.95, -2.1, 0.1, 9);
      await run(20);
    });
    await s('under');
    await ev(async () => {
      await eat(play.wrap);
      await nav(10.9, -3.6, 0.1, 9);
      await nav(10.6, -4.6, 0.1, 9);
      await run(10);
    });
    await s('back');
  }
  if (set === 'give') {
    await ev(async () => {
      play.run('free');
      await run(10);
      play.met = true;
      play.free.solved = true;
      rob.place(6.35, -5.9, -1.57);
      cam.follow(true);
      cam.yaw = -1.57;
      const w = play.wrap;
      w.in = true;
      play.th.slot[0] = w;
      await run(5);
      play.spit();
    });
    await every(48, 60, () => {
      if (play.stage === 'follow' && G.control) {
        G.input.y = 1;
      }
    });
  }
  if (t.errs.length) console.log('오류', t.errs);
  console.log(names.join(' '));
  await t.end();
})().catch(e => {
  console.log(e);
  process.exit(1);
});

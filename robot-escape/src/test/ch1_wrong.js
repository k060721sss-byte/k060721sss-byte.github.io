// 인자 a: 문과 건우, b: 사장님과 부스러기 (나란히 돌리라고 나눴다)
// 틀린 시도: 대본에 적힌 반응이 다 나오는지, 물건을 엉뚱한 데 두고도 끝까지 가는지
(async () => {
  const t = await require('./ch1_base.js')();
  await t.p.evaluate(require('./ch1_bot.js'));
  const r = await t.p.evaluate(async part => {
    const T = [],
      ck = (n, v) => T.push((v ? '○ ' : '× ') + n),
      th = play.th,
      log = [],
      one = k => th.out(k)[0],
      home = () => till(() => play.free.st === 'in', 90),
      miss = {};
    play.run();
    await till(() => play.stage === 'free', 120);
    if (part === 'a') {
      await nav(10.6, -5.5, 0.12, 30);
      await home();
      await run(20);
      const bump = async () => {
        for (let k = 0; k < 6; k++) {
          G.input.y = Math.cos(-cam.yaw);
          G.input.x = -Math.sin(-cam.yaw);
          G.input.boost = true;
          await run(20);
          G.input.x = G.input.y = 0;
          await run(20);
        }
      };
      await bump();
      ck('안방 문 들이받기', await till(() => said('먼지야, 거기 아까 했잖아.'), 5));
      await nav(10.6, -5.62, 0.1, 9);
      await till(() => play.free.st === 'out', 60);
      for (let k = 0; k < 8 && !said('어어, 지금 말고.'); k++) await bump();
      ck('엄마 나올 때 끼어들기', said('어어, 지금 말고.'));
      ck('안방에는 못 들어감', rob.z < -5.2);
      await nav(6.3, -5.9, 0.15, 40, () => play.stage !== 'free');
      await run(10);
      await till(() => play.onBeep, 60);
      const c0 = UI.heard.length;
      ck('▲ 안 누르면 넘어짐', await till(() => said('야, 치사하게.'), 40));
      await till(() => play.stage === 'free', 60);
      play.beep(0);
      ck('얼음', await till(() => play.den.frozen, 5));
      play.beep(1);
      await run(60);
      ck('땡', !play.den.frozen && said('땡!'));
      play.beep(0);
      await till(() => play.den.frozen, 5);
      ck('오래 두면 풀림', await till(() => !play.den.frozen, 14));
      await run(90);
      for (const [k, line] of [
        ['sock', '이거 아빠 거야. 냄새나.'],
        ['lego', '어, 이거 찾고 있었는데. 근데 이거 말고.'],
        ['band', '상자에 머리끈이 들었어? 아니지?'],
      ]) {
        const i = one(k);
        if (k === 'sock') {
          await nav(i.x, i.z, 0.32, 40);
          play.gulp();
          await run(10);
          const x = rob.x,
            z = rob.z;
          G.input.y = 1;
          await run(40);
          G.input.y = 0;
          ck('양말 삼키면 멈춤', i.in && Math.hypot(rob.x - x, rob.z - z) < 0.03);
          play.spit();
          await run(10);
          const h = rob.x;
          G.input.y = -1;
          await run(40);
          G.input.y = 0;
          ck('뱉으면 움직임', Math.abs(rob.x - h) > 0.05 || Math.abs(rob.z - z) > 0.05);
          // 양말은 삼키면 못 움직이니 몸으로 밀어 넣는다 (틈 앞까지 옮기는 것만 시험이 대신한다)
          for (let q = 0; q < 6 && !said(line); q++) {
            await nav(7.6, -5.92, 0.06, 40);
            th.move(i, 7.3, -5.92);
            await nav(6.5, -5.92, 0.12, 9);
            await run(60);
          }
          await nav(7.6, -5.92, 0.1, 9);
        } else {
          await eat(i);
          if (k === 'lego') ck('레고 삼키면 엄마 말', await till(() => said('건우야, 또 먹는다! 핀셋 갖고 와!'), 6));
          await out(i, 6.4, -5.9, 0.15);
        }
        ck('건우에게 ' + k, await till(() => said(line), 9));
        await run(120);
      }
      const r0 = part === 'a' && (await finish(log));
      if (r0) {
        ck('끝 장면', r0.stage === 'end');
        return { T, r: r0, log };
      }
    }
    if (part === 'b') {
      await nav(6.3, -5.9, 0.15, 40, () => play.stage !== 'free');
      await till(() => play.onBeep, 60);
      play.beep(1);
      await till(() => play.stage === 'free', 60);
    }
    // 방울 쥐와 사장님
    const m = one('mouse');
    await eat(m);
    await nav(10.75, -5.75, 0.12, 40);
    await home();
    await out(m, 10.75, -5.72, 0.15);
    await nav(9.8, -5.85, 0.2, 10);
    ck('사장님이 문을 긁음', await till(() => said('사장님, 안 돼. 리본 물어.'), 60));
    ck('그래도 문은 안 열림', !play.free.solved);
    await eat(m);
    await out(m, 8.4, -3.2, 0.2);
    ck('사장님이 돌아감', await till(() => play.free.cs === 'sleep', 40));
    await nav(5.25, -1.2, 0.25, 40);
    play.beep(0);
    ck('아빠도 얼음', await till(() => said('아빠는 아까부터 얼음이었어.'), 9));
    await till(() => play.free.st === 'kit', 90);
    await nav(7.6, -6.95, 0.5, 20, () => Math.hypot(rob.x - play.M.x, rob.z - play.M.z) < 1.2);
    play.beep(0);
    ck('엄마는 설거지', await till(() => said('엄마 설거지하잖아. 이따가.'), 9));
    await nav(10.6, -5.62, 0.15, 30);
    await home();
    await run(30);
    await nav(10.6, -5.62, 0.15, 30);
    play.beep(0);
    ck('문 앞 ●', await till(() => said('거기 문이야, 문.'), 5));
    await run(60);
    // 부스러기를 엉뚱한 데 두기
    const c = [];
    for (let k = 0; k < 3; k++) {
      const i = one('crumb');
      if (i) {
        await eat(i);
        c.push(i);
      }
    }
    ck('엄마가 새 부스러기를 봄', await till(() => said('어머, 여기 또 흘렸네. 먼지야, 여기!'), 90));
    ck('세 칸', th.slot.every(Boolean));
    const n = th.near();
    await nav(5.4, -1.4, 0.3, 20);
    play.gulp();
    await run(5);
    ck('넷째는 안 들어감', th.slot.filter(Boolean).length === 3);
    await out(c[0], 1.2, -1.2, 0.3);
    await out(c[1], 7.2, -7.1, 0.4);
    await out(c[2], 4.5, -0.8, 0.4);
    // 오래 막히면
    ck('오래 막히면 과자를 새로 뜯음', await till(() => said('먼지야! 여기!'), 220));
    while (th.list.filter(i => i.type === 'crumb').length < 12) await run(300);
    const N = th.list.length;
    await run(2900);
    ck('부스러기가 끝없이 늘지 않음', th.list.filter(i => i.type === 'crumb').length < 16);
    // 포장 조각을 엉뚱한 데 두기
    const cc = one('crumb');
    await eat(cc);
    await out(cc, 10.6, -5.75, 0.35);
    await nav(9.7, -5.9, 0.2, 9);
    await till(() => play.free.solved, 60);
    ck('엄마가 밟음', play.free.solved);
    await till(() => play.free.st === 'room', 20);
    await eat(one('deer'));
    await eat(play.wrap);
    const d = th.slot.find(i => i && i.type === 'deer');
    await out(play.wrap, 0.7, -0.5, 0.5);
    await out(d, 6.4, -5.9, 0.15);
    await run(120);
    ck('사슴 조각만으로는 안 넘어감', play.stage === 'free');
    await eat(play.wrap);
    await out(play.wrap, 12.3, -2.6, 0.5);
    await run(30);
    const r = await finish(log);
    ck('엉뚱한 데 두고도 끝 장면', r.stage === 'end' && r.mode === 'end');
    return { T, r, log };
  }, process.argv[2] || 'a');
  console.log(r.T.join('\n'));
  console.log(JSON.stringify(r.r));
  const bad = r.T.filter(x => x[0] === '×').length + t.errs.length;
  if (bad) console.log(r.log.join('\n'));
  console.log(bad ? '실패 ' + bad : '모두 통과');
  await t.end();
  process.exit(bad ? 1 : 0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});

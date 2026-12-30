// 틀린 시도와 엉뚱한 데 두기. 인자 a: 문과 이불 밑, b: 사장님과 다른 문, c: 문이 열렸는데 안 들어가기, d: 조각을 흘리기, e: 얼음땡과 상자
const part = process.argv[2] || 'a';
(async () => {
  const t = await require('./ch1_base.js')();
  await t.p.evaluate(require('./ch1_bot.js'));
  const r = await t.p.evaluate(async part => {
    const T = [],
      ck = (n, v) => T.push((v ? '○ ' : '× ') + n),
      th = play.th,
      log = [],
      I = G.input,
      home = () => till(() => play.Z.st === 'in', 90);
    const ram = async (n, h) => {
      for (let k = 0; k < n; k++) {
        I.y = Math.cos(h - cam.yaw);
        I.x = -Math.sin(h - cam.yaw);
        play.boost();
        await run(18);
        I.x = I.y = 0;
        await run(22);
      }
    };
    play.run({ d: 9, e: 2 }[part] || 8);
    if (!/d|e/.test(part)) await till(() => play.onGive && play.tick, 60);
    if (part === 'e') {
      await nav(5.3, -1.6, 0.15, 9, () => play.teach.on.s1);
      await till(() => play.teach.on.s2, 30);
      await run(50);
      play.beep(0);
      ck('굳었는데 또 얼음', await till(() => said('이미 얼음이야!'), 6));
      ck('땡을 안 하면 스스로 풀린다', await till(() => said('다리 아파. 땡이야, 땡.'), 30));
      await till(() => play.stage === 's3' && dad.root.visible, 120);
      // 상자가 오는 것은 이야기로 보고, 안방으로 옮길 때 따라간다
      await nav(9.9, -5.5, 0.3, 9);
      await till(() => play.show.log.some(s => s.id === '상자' && s.t1), 60);
      await nav(10.6, -5.5, 0.12, 12, () => said('어어, 먼지야. 아빠 넘어져.'));
      for (let k = 0; k < 4 && !said('어어, 먼지야. 아빠 넘어져.'); k++) await ram(1, 0);
      ck('상자 든 아빠한테 걸리기', said('어어, 먼지야. 아빠 넘어져.'));
    }
    if (part === 'a') {
      await nav(10.6, -5.62, 0.12, 30);
      ck(
        '문 앞에서 통화 소리',
        await till(() => said('응, 언니. 잘 왔어. …아니, 건우는 아직 몰라. 알면 난리 나지.'), 9),
      );
      await home();
      await ram(3, 0);
      ck('안방 문 들이받기', await till(() => said('먼지야, 여기는 됐어. 거실 해.'), 5));
      for (let k = 0; k < 8 && !said('됐다니까아.'); k++) {
        await home();
        await nav(10.6, -5.62, 0.12, 9);
        await ram(3, 0);
      }
      ck('자꾸 들이받기', said('됐다니까아.'));
      await nav(10.75, -5.7, 0.1, 9);
      await till(() => play.Z.st === 'out', 60);
      for (let k = 0; k < 6 && !said('어어, 안 돼. 리본 밟아.'); k++) await ram(1, 0);
      ck('엄마 나올 때 끼어들기', said('어어, 안 돼. 리본 밟아.'));
      ck('못 들어감', rob.z < -5.1);
      await nav(6.9, -5.9, 0.15, 40);
      play.beep(0);
      ck('이불 밑에서 얼음', await till(() => said('얼음!'), 5));
      ck('건우 너 거기 있어', await till(() => said('건우 너 거기 있어?'), 6));
      for (const [k, line] of [
        ['sock', '이거 아빠 거야. 냄새나.'],
        ['lego', '이거 아까 그거잖아. 로봇은?'],
        ['mouse', '사장님 와! 빨리 갖고 나가!'],
      ]) {
        const i = nearest(k);
        await eat(i);
        await out(i, 6.4, -5.9, 0.15);
        ck('건우에게 ' + k, await till(() => said(line), 9));
        await run(120);
        if (k === 'mouse') ck('방울 쥐를 이불 밖으로 밀어낸다', i.x > 7.1 || i.in);
      }
    }
    if (part === 'b') {
      const m = play.cats.mouse;
      await eat(m);
      await out(m, 4.25, -2.75, 0.15);
      await nav(5.6, -2.7, 0.2, 9);
      ck('건우 방 문은 아빠가 연다', await till(() => said('아무도 없는데 왜.'), 60));
      ck('사장님을 안아 간다', await till(() => play.cats.st === 'held', 9));
      ck('방문은 도로 닫힌다', await till(() => play.kdTo === 0 && play.cats.st !== 'held', 40));
      await eat(m);
      await out(m, 12.3, -7.2, 0.2); // 화장실 안에 두고
      ck('화장실에 들어가면', said('야, 너는 거길 왜 들어가.'));
      const c = th.slot.find(i => i && i.type === 'crumb') || nearest('crumb');
      await eat(c);
      await out(c, 4.4, -0.9, 0.4); // 소파 밑에 두고
      const h = play.Z.hints;
      ck('오래 막히면 사장님이 쥐를 굴린다', await till(() => play.Z.hints > h, 150));
      await till(() => !m.busy, 40);
      ck(
        '건우 방 문 앞이나 안방 문 옆',
        Math.hypot(m.x - 4.2, m.z + 2.85) < 0.6 || Math.hypot(m.x - 11.6, m.z + 5.4) < 0.6,
      );
      const h2 = play.Z.hints;
      ck('한 번 더 굴린다', await till(() => play.Z.hints > h2, 160));
      await till(() => !m.busy, 40);
    }
    if (part === 'c') {
      const m = play.cats.mouse;
      await eat(m);
      await out(m, 10.6, -5.6, 0.12);
      await nav(12, -5.7, 0.2, 9);
      ck('사장님이 긁으면 엄마가 연다', await till(() => said('들어오면 리본 다 물어뜯을 거잖아, 너.'), 60));
      ck('안 들어가면 돌아와 닫는다', await till(() => play.Z.st === 'in' && door.a < 0.1, 60));
      ck('두 번째도 열린다', await till(() => play.Z.st === 'cat', 90));
      await till(() => play.Z.st === 'in', 60);
      await eat(m);
      await out(m, 5.3, -1.3, 0.3);
      const c = nearest('crumb');
      await eat(c);
      await out(c, 10.55, -5.72, 0.12);
      await nav(12, -5.7, 0.2, 9);
      ck('부스러기를 밟는다', await till(() => said('아, 진짜. 먼지야, 이리 와 봐. 여기.'), 60));
      ck('그래도 안 들어가면 닫는다', await till(() => play.Z.st === 'in' && door.a < 0.1, 60));
      const r = await finish(log, 'crumb');
      ck('부스러기로 끝 장면', r.stage === 'end');
      return { T, r, log };
    }
    if (part === 'd') {
      await run(60);
      await eat(nearest('deer'));
      await eat(nearest('ribbon'));
      await nav(10.65, -4.75, 0.2, 9);
      await run(90);
      ck('조각 없이는 문이 안 열린다', play.stage === 's9' && door.a < 0.1);
      await eat(play.card);
      await out(play.card, 10.3, -3.9, 0.3);
      await run(200);
      ck('방 안에 뱉으면 기다린다', play.stage === 's9');
      await eat(play.card);
      await till(() => !play.eye || play.stage === 's10', 1);
      await nav(10.65, -4.7, 0.25, 30, () => play.stage === 's10' || door.a > 0.5);
      await till(() => play.stage === 's10', 30);
      const rib = th.slot.find(i => i && i.type === 'ribbon'),
        deer = th.slot.find(i => i && i.type === 'deer');
      await out(play.card, 8.6, -2.9, 0.4); // 거실에 흘리고
      if (rib) await out(rib, 6.4, -5.9, 0.15);
      ck('리본만 갖다 주기', await till(() => said('이거는 리본이고. 로봇은?'), 9));
      await run(120);
      if (deer) await out(deer, 6.4, -5.9, 0.15);
      ck('포장지만 갖다 주기', await till(() => said('포장했네! 뭐를?'), 9));
      await run(200);
      ck('조각이 없으면 안 넘어간다', !!play.onGive);
    }
    const r = await finish(log);
    ck('엉뚱한 데 두고도 끝 장면', r.stage === 'end' && r.mode === 'end');
    return { T, r, log };
  }, part);
  console.log(part + '\n' + r.T.join('\n'));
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

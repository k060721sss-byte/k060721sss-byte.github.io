// 대본의 1장 대사가 코드에 글자 그대로 있는지. 말한 사람까지 본다
import fs from 'fs';
import { fileURLToPath } from 'url';
const d = new URL('../../', import.meta.url),
  s = fs.readFileSync(new URL('SCRIPT.md', d), 'utf8'),
  a = s.slice(s.indexOf('## 1장. 로봇처'), s.indexOf('## 2장.'));
// main: 어떻게 풀어도 들리는 대사, all: 1장의 모든 대사
export function lines() {
  const main = [],
    all = new Set();
  const puz = a.slice(a.indexOf('### 막힌 것: 안방 문'), a.indexOf('### 1-9.')),
    opt = /발 들었어|어마|^이거는 리본이고|^포장했네|^둘 다 혼난다/;
  for (const m of a.matchAll(/^> (엄마|아빠|건우|먼지) (?:\([^)]*\) )?"(.+)"$/gm)) {
    all.add(m[2]);
    if (!puz.includes(m[0]) && !opt.test(m[2])) main.push(m[2]);
  }
  for (const m of a.matchAll(/"([^"\n]+)"/g)) all.add(m[1]);
  return { main, all: [...all] };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const J = new URL('js/ch1/', d),
    code = fs
      .readdirSync(J)
      .map(f => fs.readFileSync(new URL(f, J), 'utf8'))
      .join('\n'),
    { all } = lines(),
    no = all.filter(t => !code.includes(`'${t}'`));
  const who = [...a.matchAll(/^> (엄마|아빠|건우) (?:\([^)]*\) )?"(.+)"$/gm)].filter(
    m => !new RegExp(`'${m[1]}',[^\\n]{0,40}'${m[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(code),
  );
  console.log('대본 대사', all.length, '빠진 것', no.length, no);
  console.log(
    '말한 사람을 눈으로 볼 것',
    who.map(m => m[1] + ' ' + m[2]),
  );
  process.exit(no.length ? 1 : 0);
}

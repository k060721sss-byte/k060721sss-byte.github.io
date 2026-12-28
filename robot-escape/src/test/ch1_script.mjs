// 대본의 1장 대사가 코드에 글자 그대로 있는지
import fs from 'fs';
const d = new URL('../../', import.meta.url),
  s = fs.readFileSync(new URL('SCRIPT.md', d), 'utf8'),
  a = s.slice(s.indexOf('## 1장.'), s.indexOf('## 2장.')).split('> **풀이')[0];
const code = ['scenes', 'den', 'deliver', 'cats', 'react', 'free', 'play']
    .map(f => fs.readFileSync(new URL(`js/ch1/${f}.js`, d), 'utf8'))
    .join('\n'),
  L = new Set([...a.matchAll(/^> \S+ (?:\([^)]*\) )?"(.+)"$/gm)].map(m => m[1]));
for (const m of a.matchAll(/"([^"\n]+)"/g)) L.add(m[1]);
const no = [...L].filter(t => !code.includes(`'${t}'`));
console.log('대본 대사', L.size, '빠진 것', no.length, no);
process.exit(no.length ? 1 : 0);

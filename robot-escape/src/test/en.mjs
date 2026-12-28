// 번역 빠진 글 찾기
import fs from 'fs'; const w = {}; global.window = w; eval(fs.readFileSync('js/en.js', 'utf8')); const EN = w.EN; const miss = new Set();
for (const f of ['js/street/play.js', 'js/street/crowd.js', 'js/street/world.js', 'js/story.js', 'js/monday.js', 'js/main.js', 'index.html']) { let s = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\/ .*$/gm, ''); for (const m of s.matchAll(/'((?:[^'\\\n]|\\.)*[가-힣▒](?:[^'\\\n]|\\.)*)'/g)) { if (f.includes('world') && !/say: $|n: $/.test(s.slice(m.index - 5, m.index))) continue; if (!(m[1] in EN)) miss.add(f + ' | ' + m[1]); } for (const m of s.matchAll(/data-t>([^<]*[가-힣][^<]*)</g)) if (!(m[1] in EN)) miss.add(f + ' | ' + m[1]); }
console.log([...miss].join('\n'));

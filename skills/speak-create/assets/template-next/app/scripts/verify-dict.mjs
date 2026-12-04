// Doc/Dictionary(dict-*.md) 단일 원본이 교재 단어를 덮는지 확인한다. 사용: node scripts/verify-dict.mjs [--strict]
// 어형 변화 규칙은 언어마다 달라 표제어와 정확히 일치하는 단어만 센다. 예외는 Doc/Dictionary/dict-exceptions.json의 exclude.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, DOC, course, readJson } from './course-config.mjs';

const strict = process.argv.includes('--strict');
const dir = join(DOC, 'Dictionary');
const norm = (text) => text.normalize('NFC').toLowerCase().replace(/[’‘]/g, "'").trim();
const heads = new Set();
if (existsSync(dir)) {
  for (const file of readdirSync(dir).filter((name) => /^dict-.+\.md$/.test(name))) {
    for (const line of readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n').split('\n')) {
      const m = line.match(/^###\s+(.+?)\s*$/);
      if (!m) continue;
      const bar = m[1].indexOf(' | ');
      heads.add(norm(bar >= 0 ? m[1].slice(0, bar) : m[1]));
    }
  }
}
const exclude = readJson(join(dir, 'dict-exceptions.json'), {}).exclude ?? {};
const terms = new Set();
for (let vol = 1; vol <= course.volumes.length; vol++) {
  for (const lesson of readJson(join(DATA, `lessons-vol${vol}.json`), [])) for (const word of lesson.vocab ?? []) terms.add(norm(word.term));
}
const missing = [...terms].filter((term) => !heads.has(term) && !exclude[term]);
console.log(`dict headwords=${heads.size} lesson terms=${terms.size} missing=${missing.length}`);
for (const term of missing.slice(0, 80)) console.log('  ' + term);
if (strict && missing.length) process.exitCode = 1;

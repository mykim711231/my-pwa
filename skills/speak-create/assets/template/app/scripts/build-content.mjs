import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { curriculum, parseLesson, validateCourse } from './content.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const doc = join(root, 'Doc');
const book = join(doc, 'Markdown');
const course = JSON.parse(readFileSync(join(doc, 'course.json'), 'utf8'));
const entries = validateCourse(course);
const lessons = {};
for (const volume of readdirSync(book, { withFileTypes: true }).filter((item) => item.isDirectory() && /^vol\d+$/.test(item.name))) {
  for (const name of readdirSync(join(book, volume.name))) {
    if (!name.endsWith('.md')) continue;
    const id = name.slice(0, -3);
    const entry = entries.get(id);
    if (!entry || volume.name !== `vol${entry.volume}` || lessons[id]) throw new Error(`잘못된 과 경로: ${volume.name}/${name}`);
    lessons[id] = parseLesson(readFileSync(join(book, volume.name, name), 'utf8'), entry);
  }
}
if (!Object.keys(lessons).length) throw new Error('출판할 원고가 없습니다.');
const curriculumPath = join(doc, 'curriculum.md');
const expected = curriculum(course, entries, new Set(Object.keys(lessons)));
if (process.argv.includes('--sync')) writeFileSync(curriculumPath, expected);
else if (readFileSync(curriculumPath, 'utf8').replace(/\r\n/g, '\n') !== expected) {
  throw new Error('편성표와 교재 원고가 다릅니다. npm run sync:curriculum을 실행하세요.');
}
if (!process.argv.includes('--verify')) {
  const folder = join(root, 'app', 'public', 'data');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'course.json'), JSON.stringify({
    course,
    entries: [...entries.values()],
    available: Object.keys(lessons),
  }));
  const byVolume = new Map();
  for (const [id, lesson] of Object.entries(lessons)) {
    const volume = entries.get(id).volume;
    if (!byVolume.has(volume)) byVolume.set(volume, {});
    byVolume.get(volume)[id] = lesson;
  }
  for (const [volume, rows] of byVolume) writeFileSync(join(folder, `lessons-vol${volume}.json`), JSON.stringify(rows));
  for (const name of readdirSync(folder)) {
    const match = /^lessons-vol(\d+)\.json$/.exec(name);
    if (match && !byVolume.has(Number(match[1]))) unlinkSync(join(folder, name));
  }
}
console.log(`교재 ${Object.keys(lessons).length}과 확인 · 편성 ${entries.size}과`);

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLesson, validateCourse } from './content.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const doc = join(root, 'Doc');
const book = join(doc, 'Markdown');
const course = JSON.parse(readFileSync(join(doc, 'course.json'), 'utf8'));
const entries = validateCourse(course);
const errors = [];
const warnings = [];
let words = 0;
let senses = 0;
let examples = 0;
let pendingAudio = 0;
const ids = new Set();

for (const volume of readdirSync(book, { withFileTypes: true }).filter((item) => item.isDirectory() && /^vol\d+$/.test(item.name))) {
  for (const name of readdirSync(join(book, volume.name))) {
    if (!name.endsWith('.md')) continue;
    const id = name.slice(0, -3);
    const entry = entries.get(id);
    if (!entry || volume.name !== `vol${entry.volume}`) {
      errors.push(`${volume.name}/${name}: 편성표에 없는 과`);
      continue;
    }
    let lesson;
    try {
      lesson = parseLesson(readFileSync(join(book, volume.name, name), 'utf8'), entry);
    } catch (error) {
      errors.push(`${id}: ${error.message}`);
      continue;
    }
    const rows = [...lesson.words, ...lesson.groups.flatMap((group) => group.words)];
    for (const word of rows) {
      words += 1;
      if (ids.has(word.id)) errors.push(`${id}: 중복 단어 ID ${word.id}`);
      ids.add(word.id);
      if (word.schemaVersion !== 2) errors.push(`${word.id}: schemaVersion 없음`);
      if (word.audioStatus !== 'ready') pendingAudio += 1;
      if (!word.reading) errors.push(`${word.id}: 읽기 없음`);
      if (!word.ko) errors.push(`${word.id}: 한글 뜻 없음`);
      if (!Array.isArray(word.senses) || word.senses.length === 0) errors.push(`${word.id}: 뜻 구조 없음`);
      if (!word.sources?.[0]?.lessonId) errors.push(`${word.id}: 출처 없음`);
      senses += word.senses?.length ?? 0;
      for (const sense of word.senses ?? []) {
        if (!sense.korean) errors.push(`${sense.id}: 한글 뜻 없음`);
        if (word.status === 'approved' && !sense.examples?.length) {
          errors.push(`${sense.id}: 공개 뜻에 예문 없음`);
        }
        for (const example of sense.examples ?? []) {
          examples += 1;
          if (!example.text || !example.ko) errors.push(`${example.id}: 예문 또는 번역 없음`);
            if (example.audioStatus !== 'ready') pendingAudio += 1;
        }
      }
      if (word.status === 'approved' && !word.example) {
        warnings.push(`${word.id}: 공개 단어의 대표 예문 없음`);
      }
    }
  }
}

console.log(`단어 ${words} · 뜻 ${senses} · 예문 ${examples} · 음성 대기 ${pendingAudio}`);
for (const warning of warnings) console.warn(`경고: ${warning}`);
if (errors.length) {
  for (const error of errors.slice(0, 30)) console.error(`오류: ${error}`);
  if (errors.length > 30) console.error(`… 외 ${errors.length - 30}건`);
  process.exitCode = 1;
} else {
  console.log('단어장 구조 확인 완료');
}

// 빌드 산출물(public/data)이 Doc 원본·course.json과 일치하는지 검사한다.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { toSearchLesson } from './adapter.mjs';
import { buildAudioCatalog } from './audio-catalog.mjs';
import { DATA, DOC, TTS_DIR, course, readJson } from './course-config.mjs';
import { validateCourse } from './content.mjs';
import { readCommonWords } from './dictionary.mjs';

const errors = [];
const entries = validateCourse(course);
const lessons = [];
const volumes = [];

for (let vol = 1; vol <= course.volumes.length; vol++) {
  const rows = readJson(join(DATA, `lessons-vol${vol}.json`), null);
  if (!rows) { errors.push(`vol${vol}: lessons-vol${vol}.json 없음`); volumes.push([]); continue; }
  volumes.push(rows);
  const planned = course.volumes[vol - 1].topics.length;
  if (rows.length !== planned) errors.push(`vol${vol}: ${rows.length}과 (course.json ${planned}과)`);
  const sources = readdirSync(join(DOC, 'Markdown', `vol${vol}`)).filter((name) => name.endsWith('.md'));
  for (const lesson of rows) {
    const entry = entries.get(lesson.id);
    if (!entry || lesson.vol !== entry.volume || lesson.no !== entry.number || lesson.level !== entry.level) errors.push(`${lesson.id}: 과 식별자·레벨이 course.json과 다름`);
    if (!sources.includes(`${lesson.id}.md`)) errors.push(`${lesson.id}: 원본 md 없음`);
    lessons.push(lesson);
  }
}

const meta = readJson(join(DATA, 'lessons-meta.json'), []);
const expectedMeta = lessons.map(({ id, vol, no, level, titleKo, titleTarget }) => ({ id, vol, no, level, titleKo, titleTarget }));
if (!isDeepStrictEqual(meta, expectedMeta)) errors.push('meta: 과 목록과 다름');

const words = readJson(join(DATA, 'word-index.json'), {});
const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
const indexed = new Set();
for (const [term, references] of Object.entries(words)) {
  for (const { lessonId, vocabIndex } of references) {
    const key = `${lessonId}:${vocabIndex}`;
    if (indexed.has(key) || byId.get(lessonId)?.vocab?.[vocabIndex]?.term !== term) errors.push(`word index: ${term} at ${key}`);
    indexed.add(key);
  }
}
const vocabCount = lessons.reduce((sum, lesson) => sum + (lesson.vocab?.length ?? 0), 0);
if (indexed.size !== vocabCount) errors.push(`word index: 단어 ${vocabCount}개 중 ${indexed.size}개만 색인`);

if (!isDeepStrictEqual(readJson(join(DATA, 'expression-index.json'), null), lessons.map(toSearchLesson))) errors.push('expression index: 생성된 과와 다름');
if (!isDeepStrictEqual(readJson(join(DATA, 'common-words.json'), null), readCommonWords(join(DOC, 'Dictionary')))) errors.push('common words: 사전 원본과 다름');
if (!isDeepStrictEqual(readJson(join(DATA, 'offline-audio.json'), null), buildAudioCatalog(volumes, DATA, TTS_DIR))) errors.push('offline audio: 실제 음원과 다름(build:content 재실행)');

// 단어장 표준: 공개 단어는 읽기·한글 뜻이 필수. 예문은 단어장 표시 대상이 아니다.
for (const lesson of lessons) {
  const at = lesson.id;
  if (!lesson.goals?.['말하기 목표']) errors.push(`${at}: 상황(말하기 목표) 없음`);
  for (const dialog of lesson.dialogs ?? []) {
    if (!dialog.turns?.length) errors.push(`${at}: ${dialog.kind} 대화 비어 있음`);
    dialog.turns.forEach((turn, i) => {
      if (!turn.tl || !turn.ko) errors.push(`${at}: ${dialog.kind} ${i + 1}번 문장 비어 있음`);
      const first = dialog.turns[0].speaker;
      if (turn.speaker !== (i % 2 === 0 ? first : first === 'A' ? 'B' : 'A')) errors.push(`${at}: ${dialog.kind} ${i + 1}번 화자 순서`);
    });
  }
  if (!lesson.vocab?.length) errors.push(`${at}: 주요 단어 없음`);
  for (const word of lesson.vocab ?? []) if (!word.term || !word.ipa || !word.meaning) errors.push(`${at}: 단어 불완전 ${word.term}`);
  for (const role of lesson.roleplays ?? []) if (!role.partner || !role.example) errors.push(`${at}: 연습 불완전`);
}

console.log(JSON.stringify({ lessons: lessons.length, volumes: volumes.map((rows) => rows.length), errors: errors.length, samples: errors.slice(0, 30) }, null, 2));
if (errors.length) process.exit(1);

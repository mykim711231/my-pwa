import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLesson, validateCourse } from './content.mjs';
import { readCommonWords } from './dictionary.mjs';
import { toGroups, toLesson, toSearchLesson } from './adapter.mjs';
import { buildAudioCatalog } from './audio-catalog.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const book = join(root, 'Doc', 'Markdown');
const out = join(root, 'app', 'public', 'data');
const course = JSON.parse(readFileSync(join(root, 'Doc', 'course.json'), 'utf8'));
const entries = validateCourse(course);

const byVolume = new Map();
const groups = {};
const words = {};
const search = [];
const meta = [];
for (const dir of readdirSync(book, { withFileTypes: true }).filter((d) => d.isDirectory() && /^vol\d+$/.test(d.name))) {
  for (const name of readdirSync(join(book, dir.name)).filter((n) => n.endsWith('.md')).sort()) {
    const id = name.slice(0, -3);
    const entry = entries.get(id);
    if (!entry || dir.name !== `vol${entry.volume}`) throw new Error(`잘못된 과 경로: ${dir.name}/${name}`);
    const parsed = parseLesson(readFileSync(join(book, dir.name, name), 'utf8'), entry);
    const lesson = toLesson(parsed);
    if (!byVolume.has(lesson.vol)) byVolume.set(lesson.vol, []);
    byVolume.get(lesson.vol).push(lesson);
    groups[id] = toGroups(parsed);
    lesson.vocab.forEach(({ term }, vocabIndex) => (words[term] ??= []).push({ lessonId: id, vocabIndex }));
    search.push(toSearchLesson(lesson));
    meta.push({ id, vol: lesson.vol, no: lesson.no, level: lesson.level, titleKo: lesson.titleKo, titleTarget: lesson.titleTarget });
  }
}
if (!meta.length) throw new Error('출판할 원고가 없습니다.');
const order = (a, b) => a.vol - b.vol || a.no - b.no;
meta.sort(order);
mkdirSync(out, { recursive: true });
for (const [vol, rows] of byVolume) writeFileSync(join(out, `lessons-vol${vol}.json`), JSON.stringify(rows.sort(order)));
writeFileSync(join(out, 'lessons-meta.json'), JSON.stringify(meta));
writeFileSync(join(out, 'vocabulary-groups.json'), JSON.stringify(groups));
writeFileSync(join(out, 'word-index.json'), JSON.stringify(words));
writeFileSync(join(out, 'expression-index.json'), JSON.stringify(search.sort(order)));
writeFileSync(join(out, 'course.json'), JSON.stringify({ course, entries: [...entries.values()] }));
writeFileSync(join(out, 'common-words.json'), JSON.stringify(readCommonWords(join(root, 'Doc', 'Dictionary'))));
// 전문가 검증 기록(Doc/review.json)을 화면에 전달한다. 없으면 초안(draft)으로 간주한다.
const reviewPath = join(root, 'Doc', 'review.json');
writeFileSync(join(out, 'review.json'), JSON.stringify(existsSync(reviewPath) ? JSON.parse(readFileSync(reviewPath, 'utf8')) : { status: 'draft' }));
// 뜻 보강·음성 목록은 전문가 검증 뒤에 채운다(AGENTS.md: 음성은 가장 마지막). 지금은 빈 값.
writeFileSync(join(out, 'ai-glosses.json'), JSON.stringify({ count: 0, entries: [] }));
// 음원 목록: 이미 만든 매니페스트는 덮어쓰지 않는다. 없으면 음성 생성 단계 전까지 빈 값(캐시 대상 파일이 있어야 자동 저장이 실패하지 않는다).
const langCode = String(course.locale).split('-')[0];
for (const name of [`${langCode}-tts-manifest.json`, `${langCode}-b-tts-manifest.json`]) if (!existsSync(join(out, name))) writeFileSync(join(out, name), '{}');
const ordered = [...byVolume.keys()].sort((a, b) => a - b).map((vol) => byVolume.get(vol).sort(order));
writeFileSync(join(out, 'offline-audio.json'), JSON.stringify(buildAudioCatalog(ordered, out, join(out, '..', 'tts'))));
console.log(`교재 ${meta.length}과 · ${byVolume.size}권 변환`);

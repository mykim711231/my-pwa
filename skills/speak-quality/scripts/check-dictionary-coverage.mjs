import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { exists, h3Blocks, markdownFiles, normalize, options, read, report } from './lib.mjs';

const args = options();
const root = args.root;
const dictDir = join(root, 'Doc', 'Dictionary');
const errors = [];
const warnings = [];
const details = {
  dialogueTerms: 0,
  dictionaryTerms: 0,
  missing: 0,
  duplicates: 0,
  extra: 0,
  multiSense: 0,
  draft: 0,
  approved: 0,
  files: 0,
};

function loadLocale() {
  const course = join(root, 'Doc', 'course.json');
  if (exists(course)) {
    try {
      const value = JSON.parse(read(course)).locale;
      if (typeof value === 'string' && value) return value;
    } catch {
      warnings.push('Doc/course.json을 읽지 못했습니다.');
    }
  }
  if (typeof args.locale === 'string') return args.locale;
  errors.push('locale을 찾지 못했습니다. Doc/course.json 또는 --locale을 확인하세요.');
  return 'es';
}

const locale = loadLocale();
const base = locale.split('-')[0].toLowerCase();
const cjk = ['zh', 'ja', 'th'].includes(base);
const segmenter = new Intl.Segmenter(locale, { granularity: 'word' });

function keyOf(term) {
  return cjk ? term.normalize('NFC') : term.normalize('NFC').toLocaleLowerCase(base);
}

function initialOf(term) {
  const first = term.normalize('NFD').replace(/[\u0300-\u036f]/g, '').charAt(0).toLowerCase();
  return /^[a-z]$/.test(first) ? first : '0';
}

function tokens(text) {
  const out = [];
  for (const part of segmenter.segment(text.normalize('NFC'))) {
    if (!part.isWordLike) continue;
    const term = part.segment.trim();
    if (!term || /^\d+$/.test(term)) continue;
    out.push(keyOf(term));
  }
  return out;
}

const dialogue = new Map();
for (const file of markdownFiles(root)) {
  const lesson = basename(file, '.md');
  let section = '';
  for (const line of read(file).split('\n')) {
    const h2 = line.match(/^##\s+(.+?)\s*$/);
    if (h2) { section = h2[1].trim(); continue; }
    if (section !== '기본 대화' && section !== '응용 대화') continue;
    const turn = line.match(/^- \*\*[AB]\*\*\s+(.+)$/);
    if (!turn) continue;
    for (const term of tokens(turn[1])) {
      const row = dialogue.get(term) ?? { lessons: new Set() };
      row.lessons.add(lesson);
      dialogue.set(term, row);
    }
  }
}

let dictFiles = [];
try {
  dictFiles = readdirSync(dictDir).filter((name) => /^dict-.*\.md$/.test(name)).sort();
} catch {
  errors.push(`사전 폴더를 읽을 수 없습니다: ${dictDir}`);
}
details.files = dictFiles.length;
if (!dictFiles.length) errors.push('Doc/Dictionary/dict-*.md 파일이 없습니다.');

const dictionary = new Map();
for (const name of dictFiles) {
  const path = join(dictDir, name);
  const expected = name.match(/^dict-([a-z0-9])\.md$/)?.[1];
  if (!expected) warnings.push(`${name}: 파일명은 dict-a.md~dict-z.md 또는 dict-0.md여야 합니다.`);
  for (const block of h3Blocks(read(path))) {
    const [rawTerm, rawReading] = block.title.split('|').map((part) => part.trim());
    const term = normalize(rawTerm);
    const reading = normalize(rawReading);
    if (!term) continue;
    const key = keyOf(term);
    details.dictionaryTerms++;
    if (dictionary.has(key)) {
      details.duplicates++;
      errors.push(`사전 표제어 중복: ${term} (${basename(dictionary.get(key).file)} / ${name})`);
      continue;
    }
    if (!reading) errors.push(`${name}: '${term}'에 읽기가 없습니다.`);
    if (expected && initialOf(term) !== expected) {
      warnings.push(`${name}: '${term}'의 첫 글자와 파일명이 다릅니다.`);
    }
    const body = block.body;
    if (!/^- 품사:\s*\S+/m.test(body)) errors.push(`${name}: '${term}'에 품사가 없습니다.`);
    if (!/^- 뜻:/m.test(body)) errors.push(`${name}: '${term}'에 뜻이 없습니다.`);
    const senses = [...body.matchAll(/^  \d+\.\s+\S+/gm)];
    if (!senses.length) errors.push(`${name}: '${term}'에 번호가 붙은 뜻이 없습니다.`);
    if (senses.length > 1) details.multiSense++;
    if (/^- 예문:/m.test(body)) errors.push(`${name}: '${term}'에 예문을 넣지 않습니다.`);
    const status = (body.match(/^- 상태:\s*(\S+)\s*$/m) ?? [])[1];
    if (status !== 'draft' && status !== 'approved') {
      errors.push(`${name}: '${term}'의 상태는 draft 또는 approved여야 합니다.`);
    } else if (status === 'draft') details.draft++;
    else details.approved++;
    const sourceHeader = body.match(/^- 출처:\s*(\d+)곳\s*$/m);
    if (!sourceHeader) {
      errors.push(`${name}: '${term}'에 '- 출처: N곳'이 없습니다.`);
    } else {
      const sourceLines = [...body.matchAll(/^  - (.+)$/gm)].map((match) => match[1].trim());
      if (Number(sourceHeader[1]) !== sourceLines.length) {
        errors.push(`${name}: '${term}'의 출처 개수와 목록 수가 다릅니다.`);
      }
      for (const source of sourceLines) {
        if (!/^vol\d+-\d+ \/ (기본 대화|응용 대화) \d+$/.test(source)) {
          errors.push(`${name}: '${term}'의 출처는 기본·응용 대화만 허용합니다: ${source}`);
        }
      }
    }
    dictionary.set(key, { file: path });
  }
}

const letter = typeof args.letter === 'string' ? args.letter : '';
if (letter && !dictFiles.includes(`dict-${letter}.md`)) {
  errors.push(`dict-${letter}.md 파일이 없습니다.`);
}

const exceptions = new Set();
const exceptionPath = join(dictDir, 'dict-exceptions.json');
if (exists(exceptionPath)) {
  try {
    const data = JSON.parse(read(exceptionPath));
    const values = Array.isArray(data) ? data : Array.isArray(data.terms) ? data.terms : Object.keys(data);
    for (const value of values) {
      if (typeof value === 'string') exceptions.add(keyOf(value));
      else if (value && typeof value.term === 'string') exceptions.add(keyOf(value.term));
    }
  } catch {
    warnings.push('dict-exceptions.json을 읽지 못했습니다.');
  }
}

for (const [term, row] of dialogue) {
  if (letter && initialOf(term) !== letter) continue;
  details.dialogueTerms++;
  if (!dictionary.has(term) && !exceptions.has(term)) {
    details.missing++;
    errors.push(`${[...row.lessons][0]}: 대화에 나온 단어 '${term}'가 사전에 없습니다.`);
  }
}
if (details.dialogueTerms === 0 && markdownFiles(root).length) {
  errors.push('기본·응용 대화에서 단어를 하나도 추출하지 못했습니다. Markdown 형식을 확인하세요.');
}

for (const term of dictionary.keys()) {
  if (letter && initialOf(term) !== letter) continue;
  if (!dialogue.has(term) && !exceptions.has(term)) {
    details.extra++;
    warnings.push(`사전에만 있고 기본·응용 대화에는 없는 단어: ${term}`);
  }
}

report('본문 전체 단어장 검증', errors, warnings, details);

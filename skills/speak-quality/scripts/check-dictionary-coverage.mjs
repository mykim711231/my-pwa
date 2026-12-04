import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { exists, h3Blocks, markdownFiles, normalize, options, read, report, section } from './lib.mjs';

const args = options();
const root = args.root;
const dictDir = join(root, 'Doc', 'Dictionary');
const letters = 'abcdefghijklmnopqrstuvwxyz0';
const letter = typeof args.letter === 'string' ? args.letter : '';
const errors = [];
const warnings = [];
const details = {
  dialogueTerms: 0,
  cardTerms: 0,
  expectedTerms: 0,
  excludedTokens: 0,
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
  const normalized = normalize(term).normalize('NFC');
  return cjk ? normalized : normalized.toLocaleLowerCase(base);
}

function initialOf(term) {
  const first = term.normalize('NFD').replace(/\p{M}/gu, '').charAt(0).toLowerCase();
  return /^[a-z]$/.test(first) ? first : '0';
}

function tokens(text) {
  const out = [];
  for (const part of segmenter.segment(text.normalize('NFC'))) {
    if (!part.isWordLike) continue;
    const term = part.segment.trim();
    if (term && !/^\p{Nd}+$/u.test(term)) out.push(term);
  }
  return out;
}

function blockBodies(body) {
  const blocks = h3Blocks(body);
  return blocks.length ? blocks.map((block) => block.body) : [body];
}

function dialogueTurns(body) {
  return [...body.matchAll(/^\s*(?:-\s+\*\*[AB]\*\*\s+(.+)|\|\s*[AB]\s*\|\s*([^|\r\n]+)\|)/gm)]
    .map((match) => (match[1] ?? match[2]).replaceAll('&#124;', '|'));
}

function cardHeadword(title) {
  return title.trim().replaceAll('&#124;', '|');
}

function cardRows(body) {
  const terms = [];
  let bulletTable = false;
  for (const line of body.split('\n')) {
    const row = line.trim();
    const markdownTable = row.startsWith('|') && row.endsWith('|');
    const bullet = row.startsWith('- ');
    if (!markdownTable && !bullet) {
      bulletTable = false;
      continue;
    }
    const cells = (markdownTable ? row.slice(1, -1) : row.slice(2)).split('|');
    const term = cardHeadword(cells[0]);
    if (cells.length >= 4 && ['단어', '표제어'].includes(term)) {
      bulletTable = bullet;
      continue;
    }
    if (cells.length >= 4 && (markdownTable || bulletTable)) {
      if (term && !/^:?-{3,}:?$/.test(term)) terms.push(term);
    } else {
      bulletTable = false;
    }
  }
  return terms;
}

const expectedSources = new Map();
const dialogue = new Set();
const cards = new Set();
const lessonIds = new Set();

function addTerms(terms, source, kind) {
  for (const term of terms) {
    const key = keyOf(term);
    if (!key) continue;
    kind.add(key);
    if (!expectedSources.has(key)) expectedSources.set(key, new Set());
    expectedSources.get(key).add(source);
  }
}

if (args.letter !== undefined && !/^[a-z0]$/.test(letter)) errors.push('--letter에는 a~z 또는 0을 지정하세요.');

for (const file of markdownFiles(root)) {
  const lesson = /^vol(\d+)[_-](\d+)(?:_.+)?$/.exec(basename(file, '.md'));
  if (!lesson) {
    errors.push(`${file}: 원고 파일명에서 과 ID를 확인할 수 없습니다.`);
    continue;
  }
  const id = `vol${lesson[1]}-${lesson[2].padStart(2, '0')}`;
  if (lessonIds.has(id)) errors.push(`${file}: 과 ID가 중복됩니다: ${id}`);
  lessonIds.add(id);
  const source = read(file);
  for (const name of ['기본 대화', '응용 대화']) {
    const bodies = blockBodies(section(source, name));
    for (const [index, body] of bodies.entries()) {
      const location = `${id} / ${name} ${index + 1}`;
      const terms = dialogueTurns(body).flatMap(tokens);
      if (!terms.length) errors.push(`${location}: 대화 단어를 추출하지 못했습니다.`);
      addTerms(terms, location, dialogue);
    }
  }
  const main = section(source, '주요 단어');
  const mainTerms = [...h3Blocks(main).map(({ title }) => cardHeadword(title.split('|')[0])), ...cardRows(main)];
  if (!mainTerms.length) errors.push(`${id} / 주요 단어: 표제어를 추출하지 못했습니다.`);
  addTerms(mainTerms, `${id} / 주요 단어`, cards);
  for (const [index, body] of blockBodies(section(source, '묶음 단어')).entries()) {
    const location = `${id} / 묶음 단어 ${index + 1}`;
    const terms = cardRows(body);
    if (!terms.length) errors.push(`${location}: 표제어를 추출하지 못했습니다.`);
    addTerms(terms, location, cards);
  }
}
if (!dialogue.size) errors.push('기본·응용 대화에서 단어를 하나도 추출하지 못했습니다.');

let dictFiles = [];
try {
  dictFiles = readdirSync(dictDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^dict-.*\.md$/.test(entry.name))
    .map((entry) => entry.name).sort();
} catch {
  errors.push(`사전 폴더를 읽을 수 없습니다: ${dictDir}`);
}
details.files = dictFiles.length;
for (const required of letter || letters) {
  const name = `dict-${required}.md`;
  if (!dictFiles.includes(name)) errors.push(`${name} 파일이 없습니다.`);
}

const dictionary = new Map();
for (const name of dictFiles) {
  const path = join(dictDir, name);
  const expected = name.match(/^dict-([a-z0])\.md$/)?.[1];
  if (!expected) {
    errors.push(`${name}: 파일명은 dict-a.md~dict-z.md 또는 dict-0.md여야 합니다.`);
    continue;
  }
  if (letter && expected !== letter) continue;
  for (const block of h3Blocks(read(path))) {
    const [rawTerm, rawReading] = block.title.split('|').map((part) => part.trim());
    const term = cardHeadword(rawTerm);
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
    if (initialOf(term) !== expected) {
      errors.push(`${name}: '${term}'의 첫 글자와 파일명이 다릅니다.`);
    }
    const body = block.body;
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
    const sourceHeader = body.match(/^- 출처:[ \t]*(\d+)곳[ \t]*$/m);
    const sourceLines = [...body.matchAll(/^  - (.+)$/gm)].map((match) => match[1].trim());
    const sources = new Set(sourceLines);
    if (!sourceHeader) {
      errors.push(`${name}: '${term}'에 '- 출처: N곳'이 없습니다.`);
    } else {
      if (!sourceLines.length || Number(sourceHeader[1]) !== sourceLines.length) {
        errors.push(`${name}: '${term}'의 출처 개수와 목록 수가 다릅니다.`);
      }
      if (sources.size !== sourceLines.length) errors.push(`${name}: '${term}'의 출처가 중복됩니다.`);
    }
    dictionary.set(key, { file: path, sources });
  }
}

const exceptions = new Set();
const exceptionPath = join(dictDir, 'dict-exceptions.json');
if (exists(exceptionPath)) {
  try {
    const data = JSON.parse(read(exceptionPath));
    const excluded = data?.exclude;
    if (!excluded || typeof excluded !== 'object' || Array.isArray(excluded)) {
      errors.push('dict-exceptions.json의 exclude에 표제어와 사유를 지정하세요.');
    } else {
      for (const [term, reason] of Object.entries(excluded)) {
        if (typeof reason === 'string' && reason.trim()) exceptions.add(keyOf(term));
        else errors.push(`사전 분절 예외 사유가 없습니다: ${term}`);
      }
    }
  } catch {
    errors.push('dict-exceptions.json을 읽지 못했습니다.');
  }
}

for (const [term, sources] of expectedSources) {
  if (letter && initialOf(term) !== letter) continue;
  if (dialogue.has(term)) details.dialogueTerms++;
  if (cards.has(term)) details.cardTerms++;
  const found = dictionary.get(term);
  if (!found && exceptions.has(term) && !cards.has(term)) {
    details.excludedTokens++;
    continue;
  }
  details.expectedTerms++;
  if (!found) {
    details.missing++;
    errors.push(`${[...sources].join(', ')}: '${term}'가 사전에 없습니다.`);
    continue;
  }
  for (const source of sources) {
    if (!found.sources.has(source)) errors.push(`${term}: 사전 출처 누락: ${source}`);
  }
}

for (const [term, found] of dictionary) {
  const sources = expectedSources.get(term);
  if (!sources) {
    details.extra++;
    errors.push(`사전에만 있고 교재에는 없는 표제어: ${term}`);
    continue;
  }
  for (const source of found.sources) {
    if (!sources.has(source)) errors.push(`${term}: 교재에서 확인할 수 없는 사전 출처: ${source}`);
  }
}

report('교재 전체 단어장 검증', errors, warnings, details);

import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { exists, h3Blocks, markdownFiles, normalize, options, read, report, section } from './lib.mjs';

const args = options();
const dictDir = join(args.root, 'Doc', 'Dictionary');
const errors = [];
const warnings = [];
const details = { markdownTerms: 0, dictionaryTerms: 0, missing: 0, duplicates: 0 };

function headingTerm(title) {
  return normalize(title.split('|')[0]);
}

function mainTerms(text) {
  const terms = [];
  for (const block of h3Blocks(section(text, '주요 단어'))) terms.push(headingTerm(block.title));
  for (const group of h3Blocks(section(text, '묶음 단어'))) {
    for (const line of group.body.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('- ') || !trimmed.includes('|')) continue;
      const term = normalize(trimmed.slice(2).split('|')[0]);
      if (term && term !== '표제어' && !/^-+$/.test(term)) terms.push(term);
    }
  }
  return [...new Set(terms.filter(Boolean))];
}

const dictionary = new Map();
let dictFiles = [];
try {
  dictFiles = readdirSync(dictDir).filter((name) => /^dict-.*\.md$/.test(name)).sort();
} catch {
  errors.push(`사전 폴더를 읽을 수 없습니다: ${dictDir}`);
}
if (!dictFiles.length) errors.push('Doc/Dictionary/dict-*.md 파일이 없습니다.');

for (const name of dictFiles) {
  const path = join(dictDir, name);
  const text = read(path);
  const blocks = h3Blocks(text);
  for (const block of blocks) {
    const term = headingTerm(block.title);
    if (!term) continue;
    details.dictionaryTerms++;
    if (dictionary.has(term)) {
      details.duplicates++;
      errors.push(`사전 표제어 중복: ${term} (${basename(dictionary.get(term).file)} / ${name})`);
      continue;
    }
    const reading = normalize(block.title.split('|')[1] ?? '');
    const body = block.body;
    if (!reading) warnings.push(`${name}: '${term}'에 읽기가 없습니다.`);
    if (!/^-?\s*(뜻|의미)\s*:/m.test(body) && !/^\s*\d+\.\s+/m.test(body)) errors.push(`${name}: '${term}'에 뜻이 없습니다.`);
    if (!/^-?\s*출처\s*:/m.test(body)) errors.push(`${name}: '${term}'에 출처가 없습니다.`);
    if (/^-?\s*상태\s*:/m.test(body) && !/^-?\s*상태\s*:\s*approved\s*$/m.test(body)) errors.push(`${name}: '${term}'가 approved가 아닙니다.`);
    dictionary.set(term, { file: path });
  }
}

const exceptions = new Set();
const exceptionPath = join(dictDir, 'dict-exceptions.json');
if (exists(exceptionPath)) {
  try {
    const data = JSON.parse(read(exceptionPath));
    const values = Array.isArray(data) ? data : Array.isArray(data.terms) ? data.terms : Object.keys(data);
    for (const value of values) {
      if (typeof value === 'string') exceptions.add(normalize(value));
      else if (value && typeof value.term === 'string') exceptions.add(normalize(value.term));
    }
  } catch {
    warnings.push('dict-exceptions.json을 읽지 못했습니다.');
  }
}

for (const file of markdownFiles(args.root)) {
  for (const term of mainTerms(read(file))) {
    details.markdownTerms++;
    if (!dictionary.has(term) && !exceptions.has(term)) {
      details.missing++;
      errors.push(`${basename(file)}: 사전에 없는 단어 '${term}'`);
    }
  }
}

report('사전 커버리지 검증', errors, warnings, details);

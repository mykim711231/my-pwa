import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { exists, normalize, options, read, report } from './lib.mjs';

const args = options();
const dataDir = args.data ? join(args.root, args.data) : join(args.root, 'app', 'public', 'data');
const ttsDir = args.tts ? join(args.root, args.tts) : join(args.root, 'app', 'public', 'tts');
const errors = [];
const warnings = [];
const details = { lessons: 0, aTexts: 0, bTexts: 0, aMissing: 0, bMissing: 0, files: 0 };

function filesMatching(pattern) {
  try {
    return readdirSync(dataDir).filter((name) => pattern.test(name)).sort();
  } catch {
    return [];
  }
}

function loadManifest(name) {
  const path = join(dataDir, name);
  if (!exists(path)) return {};
  try {
    const raw = JSON.parse(read(path));
    return Object.fromEntries(Object.entries(raw).map(([text, file]) => [normalize(text), file]));
  } catch {
    warnings.push(`매니페스트를 읽지 못했습니다: ${name}`);
    return {};
  }
}

function mergeManifests(names) {
  return Object.assign({}, ...names.map(loadManifest));
}

const aNames = args.manifest ? [args.manifest] : filesMatching(/^(?!.*-b-).*tts-manifest\.json$/);
const bNames = args['b-manifest'] ? [args['b-manifest']] : filesMatching(/-b-tts-manifest\.json$/);
if (!aNames.length) errors.push('A TTS 매니페스트를 찾지 못했습니다.');
if (!bNames.length) errors.push('B TTS 매니페스트를 찾지 못했습니다.');
const aManifest = mergeManifests(aNames);
const bManifest = mergeManifests(bNames);

function lessons() {
  const out = [];
  for (const name of filesMatching(/^lessons-vol\d+\.json$/)) {
    try {
      const raw = JSON.parse(read(join(dataDir, name)));
      if (Array.isArray(raw)) out.push(...raw);
      else if (raw && typeof raw === 'object' && raw.lessons) out.push(...Object.values(raw.lessons));
      else if (raw && typeof raw === 'object') out.push(raw);
    } catch {
      warnings.push(`레슨 데이터를 읽지 못했습니다: ${name}`);
    }
  }
  return out;
}

const all = lessons();
if (!all.length) errors.push('lessons-vol*.json에서 레슨을 찾지 못했습니다.');

function add(set, value) {
  const text = normalize(value);
  if (text) set.add(text);
}

const aTexts = new Set();
const bTexts = new Set();
for (const lesson of all) {
  details.lessons++;
  const groups = Array.isArray(lesson.dialogs)
    ? ['basic', 'applied'].map((kind) => ({ kind, sections: lesson.dialogs.filter((dialog) => dialog.kind === kind) }))
    : [{ kind: 'basic', sections: lesson.basic ?? [] }, { kind: 'applied', sections: lesson.applied ?? [] }];
  for (const group of groups) {
    for (const section of group.sections) {
      for (const turn of section.turns ?? []) {
        const text = turn.text ?? turn.en ?? turn.zh;
        if (!text) continue;
        add(aTexts, text);
        if (turn.speaker === 'B') add(bTexts, text);
      }
    }
  }
  for (const word of lesson.vocab ?? []) {
    add(aTexts, word.term ?? word.text ?? word.zh);
    add(aTexts, word.example);
  }
  for (const group of lesson.memoryGroups ?? lesson.groups ?? []) {
    for (const word of group.words ?? []) {
      add(aTexts, word.term ?? word.text ?? word.zh);
      add(aTexts, word.example);
    }
  }
}

function check(set, manifest, label) {
  let missing = 0;
  for (const text of set) {
    const file = manifest[text];
    if (!file) {
      missing++;
      errors.push(`${label} 매니페스트 누락: ${text}`);
      continue;
    }
    const path = join(ttsDir, file);
    try {
      if (!statSync(path).isFile() || statSync(path).size === 0) {
        missing++;
        errors.push(`${label} 오디오 파일 없음/빈 파일: ${file}`);
      } else {
        details.files++;
      }
    } catch {
      missing++;
      errors.push(`${label} 오디오 파일 접근 실패: ${file}`);
    }
  }
  return missing;
}

details.aTexts = aTexts.size;
details.bTexts = bTexts.size;
details.aMissing = check(aTexts, aManifest, 'A');
details.bMissing = check(bTexts, bManifest, 'B');

for (const text of Object.keys(bManifest)) {
  if (!bTexts.has(text)) warnings.push(`B 매니페스트에 B 발화가 아닌 텍스트가 있습니다: ${text}`);
}

report('TTS A/B 커버리지 검증', errors, warnings, details);

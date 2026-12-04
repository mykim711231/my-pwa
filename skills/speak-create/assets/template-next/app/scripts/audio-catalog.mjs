import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LANG_CODE, readJson } from './course-config.mjs';

export const normalizeAudioText = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
// 음성·포맷이 바뀌면 이 값을 올린다. 파일명이 바뀌므로 오프라인/서비스워커 캐시가 자동 무효화된다.
const AUDIO_REVISION = 'a-1';
export const B_AUDIO_REVISION = 'b-1';
const name = (revision, text) => `${createHash('sha1').update(`${revision}:${normalizeAudioText(text)}`).digest('hex').slice(0, 12)}.mp3`;
export const audioFilename = (text) => name(AUDIO_REVISION, text);
export const bAudioFilename = (text) => name(B_AUDIO_REVISION, text);

export function selectAudioVolumes(dataDirectory, options, positionals) {
  if (positionals.length > 1 || (options.vol && positionals.length) || (options.all && (options.vol || positionals.length))) {
    throw new Error('--all 또는 권 번호 하나만 지정하세요.');
  }
  const available = readdirSync(dataDirectory).flatMap((file) => {
    const match = /^lessons-vol([1-9]\d*)\.json$/.exec(file);
    return match ? [Number(match[1])] : [];
  }).sort((a, b) => a - b);
  if (!available.length) throw new Error('음성 준비 전에 build:content로 교재 데이터를 만드세요.');
  if (options.all) return available;
  const volume = Number(options.vol ?? positionals[0] ?? 1);
  if (!available.includes(volume)) throw new Error(`없는 권: ${volume}`);
  return [volume];
}

export function bDialogueTexts(lessons) {
  const texts = new Set();
  for (const lesson of lessons) for (const dialog of lesson.dialogs) for (const turn of dialog.turns) {
    if (turn.speaker !== 'B') continue;
    const text = normalizeAudioText(turn.tl);
    if (text) texts.add(text);
  }
  return texts;
}

export function loadGroupTexts(dataDirectory, lessonIds) {
  const path = join(dataDirectory, 'vocabulary-groups.json');
  if (!existsSync(path)) return {};
  try {
    const groups = JSON.parse(readFileSync(path, 'utf8'));
    return Object.fromEntries(Object.entries(groups).filter(([id]) => lessonIds.has(id)));
  } catch {
    return {};
  }
}

export function audioTexts(lessons, groups = {}) {
  const texts = new Set();
  const add = (text) => { const value = normalizeAudioText(text); if (value) texts.add(value); };
  for (const lesson of lessons) {
    for (const group of groups[lesson.id] ?? []) for (const word of group.words ?? []) { add(word.term); add(word.example); }
    for (const dialog of lesson.dialogs) for (const turn of dialog.turns) add(turn.tl);
    for (const line of [...lesson.core.required, ...lesson.core.expanded]) add(line.text);
    for (const word of lesson.vocab) { add(word.term); add(word.example); }
    for (const role of lesson.roleplays) { add(role.partner); add(role.example); }
  }
  return texts;
}

export function buildAudioCatalog(volumes, dataDirectory, audioDirectory) {
  const manifest = readJson(join(dataDirectory, `${LANG_CODE}-tts-manifest.json`), {});
  const bManifest = readJson(join(dataDirectory, `${LANG_CODE}-b-tts-manifest.json`), {});
  const sizes = new Map();
  return volumes.map((lessons, index) => {
    const groups = loadGroupTexts(dataDirectory, new Set(lessons.map((lesson) => lesson.id)));
    const texts = audioTexts(lessons, groups);
    const bTexts = bDialogueTexts(lessons);
    const files = new Set();
    const addFile = (file) => {
      if (typeof file !== 'string' || !/^[a-f0-9]+\.mp3$/.test(file) || files.has(file)) return;
      if (!sizes.has(file)) {
        const stats = statSync(join(audioDirectory, file), { throwIfNoEntry: false });
        sizes.set(file, stats?.isFile() ? stats.size : 0);
      }
      if (sizes.get(file)) files.add(file);
    };
    for (const text of texts) addFile(manifest[text]);
    for (const text of bTexts) addFile(bManifest[text]);
    return { vol: index + 1, total: texts.size + bTexts.size, available: files.size, files: [...files], bytes: [...files].reduce((sum, file) => sum + sizes.get(file), 0) };
  });
}

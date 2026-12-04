import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import {
  audioFilename,
  audioTexts,
  bAudioFilename,
  bDialogueTexts,
  loadGroupTexts,
  normalizeAudioText,
  selectAudioVolumes,
} from './audio-catalog.mjs';
import { B_MANIFEST, B_VOICE, DATA, MANIFEST, TTS_DIR, VOICE } from './course-config.mjs';

// 음성 생성은 전문가 검증이 끝난 뒤 가장 마지막에 한다(AGENTS.md). 검증 전 일괄 생성 금지.
if (!VOICE) throw new Error('Doc/course.json에 ttsVoice가 없습니다. 검증 완료 후 음성을 지정하세요.');

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  all: { type: 'boolean' }, vol: { type: 'string' }, limit: { type: 'string' }, jobs: { type: 'string' }, manifest: { type: 'string' },
  b: { type: 'boolean' }, 'b-manifest': { type: 'string' },
} });
const volumes = selectAudioVolumes(DATA, values, positionals);
const b = Boolean(values.b);
const voice = b ? B_VOICE : VOICE;
const jobs = Number(values.jobs ?? (b ? 4 : 1));
const limit = values.limit === undefined ? Infinity : Number(values.limit);
if (!Number.isInteger(jobs) || jobs < 1 || jobs > 6) throw new Error('--jobs must be between 1 and 6.');
if (values.limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0)) throw new Error('--limit must be a non-negative integer.');

mkdirSync(TTS_DIR, { recursive: true });
const manifestPath = b
  ? (values['b-manifest'] ? join(DATA, values['b-manifest']) : B_MANIFEST)
  : (values.manifest ? join(DATA, values.manifest) : MANIFEST);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
const texts = new Set();
for (const volume of volumes) {
  const lessons = JSON.parse(readFileSync(join(DATA, `lessons-vol${volume}.json`), 'utf8'));
  const groups = loadGroupTexts(DATA, new Set(lessons.map((lesson) => lesson.id)));
  const volumeTexts = b ? bDialogueTexts(lessons) : audioTexts(lessons, groups);
  console.log(`vol${volume}: ${volumeTexts.size} ${b ? 'B dialogue ' : ''}audio texts`);
  for (const text of volumeTexts) texts.add(text);
}

const pending = [];
const files = new Map();
const filename = b ? bAudioFilename : audioFilename;
for (const text of texts) {
  const file = filename(text);
  if (files.has(file)) throw new Error(`Audio filename collision for ${text} and ${files.get(file)}.`);
  files.set(file, text);
  const existing = statSync(join(TTS_DIR, file), { throwIfNoEntry: false });
  if (existing?.isFile() && existing.size > 0) manifest[text] = file;
  else {
    delete manifest[text];
    pending.push({ text, file });
  }
}
const queue = pending.slice(0, limit);
console.log(`unique=${texts.size} missing=${pending.length} queued=${queue.length} jobs=${jobs}`);

function saveManifest() {
  const temporary = `${manifestPath}.${process.pid}.tmp`;
  const ordered = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  writeFileSync(temporary, JSON.stringify(ordered));
  renameSync(temporary, manifestPath);
}

async function synth(tts, text) {
  const spokenText = normalizeAudioText(text.replace(/\s*\/\s*/g, ' '));
  // The provider inserts its input into SSML. Lesson text must reach it as text content.
  const escaped = spokenText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const { audioStream } = tts.toStream(escaped);
  const chunks = [];
  for await (const chunk of audioStream) chunks.push(chunk);
  const data = Buffer.concat(chunks);
  if (!data.length) throw new Error('Empty audio.');
  return data;
}

let next = 0;
let completed = 0;
let succeeded = 0;
const failures = [];

async function worker() {
  let tts;
  try {
    while (next < queue.length) {
      const { text, file } = queue[next++];
      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          if (!tts) {
            tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 20000 });
            await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
          }
          const path = join(TTS_DIR, file);
          const temporary = `${path}.${process.pid}.tmp`;
          writeFileSync(temporary, await synth(tts, text));
          renameSync(temporary, path);
          manifest[text] = file;
          succeeded++;
          break;
        } catch (error) {
          tts?.close();
          tts = undefined;
          console.warn(`Audio attempt ${attempt} failed for ${file}: ${error.message}`);
          if (attempt === 4) failures.push(text);
          else await delay(350 * 2 ** (attempt - 1));
        }
      }
      completed++;
      if (completed % 50 === 0) {
        saveManifest();
        console.log(`${completed}/${queue.length} processed, ${failures.length} failed`);
      }
    }
  } finally {
    tts?.close();
  }
}

await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, () => worker()));
saveManifest();
const bytes = [...files.keys()].reduce((sum, file) => sum + (statSync(join(TTS_DIR, file), { throwIfNoEntry: false })?.size ?? 0), 0);
console.log(`synthesized=${succeeded} failed=${failures.length} missing=${pending.length - succeeded} sizeMiB=${(bytes / 1024 / 1024).toFixed(2)}`);
if (failures.length) process.exitCode = 1;

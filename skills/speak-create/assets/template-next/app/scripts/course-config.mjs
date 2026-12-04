// 음성·검증 스크립트가 공유하는 경로와 코스 설정. 언어·음성은 Doc/course.json에서만 읽는다.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const APP = join(ROOT, 'app');
export const DOC = join(ROOT, 'Doc');
export const DATA = join(APP, 'public', 'data');
export const TTS_DIR = join(APP, 'public', 'tts');

export const course = JSON.parse(readFileSync(join(DOC, 'course.json'), 'utf8'));
export const LANG_CODE = String(course.locale).split('-')[0];
export const MANIFEST = join(DATA, `${LANG_CODE}-tts-manifest.json`);
export const B_MANIFEST = join(DATA, `${LANG_CODE}-b-tts-manifest.json`);
/** course.json의 ttsVoice(화자 A·단어), ttsVoiceB(화자 B). 값이 없으면 음성 생성을 거부한다. */
export const VOICE = course.ttsVoice;
export const B_VOICE = course.ttsVoiceB ?? course.ttsVoice;
export const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback);

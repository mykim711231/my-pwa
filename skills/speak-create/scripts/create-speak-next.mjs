#!/usr/bin/env node
/**
 * create-speak-next — Speak 앱(app/)을 template-next에서 만든다.
 *
 *   node create-speak-next.mjs <Speak 폴더> [--force]
 *
 * 입력은 <Speak 폴더>/Doc/course.json뿐이다. 언어별 표시 값은 lang-presets.json에서 로캘 언어 코드로 찾는다.
 * 하는 일: template-next/app 복사 → lang-plugins/<code> 덮어쓰기 → @@TOKEN@@ 치환 → 아이콘·QR 생성(make-icons.py) → AGENTS.md.
 * 교재 데이터(public/data)와 음원(public/tts)은 만들지 않는다. `npm run build:content`가 Doc에서 만든다.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const templateRoot = join(here, '..', 'assets', 'template-next');
const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith('--'));
const force = args.includes('--force');
if (!target) { console.error('사용법: node create-speak-next.mjs <Speak 폴더> [--force]'); process.exit(2); }

const root = resolve(target);
const course = JSON.parse(readFileSync(join(root, 'Doc', 'course.json'), 'utf8'));
const code = String(course.locale).split('-')[0];
const presets = JSON.parse(readFileSync(join(here, 'lang-presets.json'), 'utf8'));
const preset = presets[code];
if (!preset) { console.error(`lang-presets.json에 '${code}' 언어가 없습니다.`); process.exit(2); }
if (!/^Speak[A-Za-z0-9]+$/.test(course.name)) { console.error(`앱 이름 형식 오류: ${course.name}`); process.exit(2); }

const appDir = join(root, 'app');
if (existsSync(appDir) && !force) { console.error(`${appDir}가 이미 있습니다. 덮어쓰려면 --force`); process.exit(1); }

// 브랜드 색에서 파생 색을 만든다(밝은 틴트·어두운 변형·다크 모드용). 앱마다 teal 고정이던 값을 브랜드 색 기준으로 맞춘다.
const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, other, ratio) => { const a = hexRgb(hex); const b = hexRgb(other); return '#' + a.map((v, i) => Math.round(v * ratio + b[i] * (1 - ratio)).toString(16).padStart(2, '0')).join(''); };
const brand = course.color;

const topics = course.volumes.map((v) => v.topics.length);
const tokens = {
  APP_NAME: course.name,
  APP_ID: course.name.toLowerCase(),
  LANG_KO: course.language,
  LANG_CODE: code,
  LANG_EN: preset.en,
  LOCALE: course.locale,
  VOLUMES: String(course.volumes.length),
  LESSONS_PER_VOLUME: String(Math.max(...topics)),
  LESSONS: String(topics.reduce((a, b) => a + b, 0)),
  // 레벨은 권과 다르다(course.json volumes[].level). 레벨 이름은 그 레벨 첫 권의 제목을 쓴다.
  LEVEL_NAMES_JSON: JSON.stringify(Object.fromEntries(course.volumes.filter((v, i, all) => all.findIndex((w) => w.level === v.level) === i).map((v) => [String(v.level), v.title]))),
  BRAND_COLOR: brand,
  BRAND_50: mix(brand, '#ffffff', 0.08),
  BRAND_100: mix(brand, '#ffffff', 0.16),
  BRAND_200: mix(brand, '#ffffff', 0.32),
  BRAND_700: mix(brand, '#000000', 0.7),
  BRAND_DARK_BG: mix(brand, '#0f172a', 0.22),
  BRAND_DARK_TEXT: mix(brand, '#ffffff', 0.45),
  FONT_TARGET: preset.fontTarget,
  READING_STYLE: preset.readingStyle,
  READING_LABEL: preset.readingLabel,
  RUBY_MODE: preset.rubyMode,
  DIALOGUE_READING: String(preset.dialogueReading !== false),
  WORD_BREAK: preset.wordBreak,
  RTL: String(Boolean(preset.rtl)),
  // 녹음 음성 A·B가 같은 목소리인지(ttsVoiceB가 없으면 A와 같다). 설정 화면 문구에 쓴다.
  RECORDED_SINGLE_VOICE: String((course.ttsVoiceB ?? course.ttsVoice) === course.ttsVoice),
};

const skip = new Set(['node_modules', 'dist']);
cpSync(join(templateRoot, 'app'), appDir, { recursive: true, force: true, filter: (src) => !skip.has(src.split(/[\\/]/).pop()) });

const plugin = join(templateRoot, 'lang-plugins', code);
if (existsSync(plugin)) {
  // 플러그인 파일은 app/src/lang/에 덮어쓴다. 같은 이름의 types는 코어에 이미 있다.
  for (const name of readdirSync(plugin)) cpSync(join(plugin, name), join(appDir, 'src', 'lang', name), { force: true });
}

const used = new Set();
const missing = new Set();
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { walk(path); continue; }
    if (!/\.(tsx?|mjs|json|html|css|md|svg|cjs)$/.test(name)) continue;
    if (name === 'verify-parity.mjs' || name === 'parity.json') continue; // 설명문에 토큰 표기가 들어 있다
    const text = readFileSync(path, 'utf8');
    const next = text.replace(/@@([A-Z0-9_]+)@@/g, (whole, key) => {
      if (!(key in tokens)) { missing.add(`${key} (${path})`); return whole; }
      used.add(key);
      return tokens[key];
    });
    if (next !== text) writeFileSync(path, next);
  }
};
walk(appDir);
if (missing.size) { console.error(`알 수 없는 토큰: ${[...missing].join(', ')}`); process.exit(1); }

const owner = course.githubOwner;
const url = `https://${owner}.github.io/${course.name}/`;
const icons = spawnSync('python', [join(here, 'make-icons.py'), join(appDir, 'public', 'icons'), course.name, preset.en, course.color, url], { encoding: 'utf8' });
if (icons.status !== 0) { console.error(`아이콘 생성 실패(Python Pillow·qrcode 필요):\n${icons.stderr}`); process.exit(1); }

const agents = join(root, 'AGENTS.md');
if (!existsSync(agents)) {
  writeFileSync(agents, `# ${course.name} 작업 안내\n\n- [PWA 공통 기준](Doc/PWA_STANDARD.md), [시리즈 공통 기준](Doc/SPEAK_SERIES.md), [설계서](Doc/_design.md)를 먼저 확인합니다.\n- 교재 원본은 Doc/Markdown, 사전 원본은 Doc/Dictionary/dict-*.md입니다. 레슨 ID를 유지하고 \`app/public/data\`는 \`npm run build:content\`로 만듭니다.\n- 앱 코드는 speak-create 템플릿에서 생성됩니다. 공통 화면은 템플릿에서 고치고, 이 앱에는 언어 값(\`app/src/lang/\`)만 둡니다.\n- 단어장 표준(읽기·한글 뜻·단어 음성)을 지키고, 전문가 검증 전 상태는 화면에 "원어민 및 전문가 미검증"으로 표시합니다.\n- GitHub 작업 계정은 ${owner}입니다. 상위 AGENTS.md가 있으면 함께 따릅니다.\n`);
}
// 전문가 검증 기록. verified로 바꾸고 reviewer·date·scope를 채우면 미검증 표시가 사라진다(verify:release는 막지 않는다).
const review = join(root, 'Doc', 'review.json');
if (!existsSync(review)) writeFileSync(review, JSON.stringify({ status: 'draft', reviewer: '', date: '', scope: '', notes: '' }, null, 2) + '\n');
mkdirSync(join(appDir, 'public', 'data'), { recursive: true });
console.log(`✔ ${course.name} 생성: ${appDir}`);
console.log(`  토큰 ${used.size}종 치환 · 주소 ${url}`);
console.log('  다음: cd app && npm install && npm run build:content && npm run verify:content && npm run verify:parity -- --generated --built');

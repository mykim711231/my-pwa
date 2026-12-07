#!/usr/bin/env node
/**
 * verify:parity — Speak 앱이 기준 앱(EngSpeak·JapanSpeak)과 같은 화면·설정·스크립트를 갖췄는지 대조한다.
 *
 *   node scripts/verify-parity.mjs                    필수 목록(parity.json) 대조
 *   node scripts/verify-parity.mjs --built            + 빌드 산출물(public/data) 확인
 *   node scripts/verify-parity.mjs --generated        + 치환되지 않은 @@TOKEN@@ 0건 확인
 *   node scripts/verify-parity.mjs --reference <앱 app 폴더>   기준 앱의 라우트·페이지·설정 섹션과 비교
 *
 * 종료 코드 0 = 불일치 없음, 1 = 불일치 있음.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const refIndex = args.indexOf('--reference');
const refRoot = refIndex >= 0 ? resolve(args[refIndex + 1] ?? '') : null;

const manifest = JSON.parse(readFileSync(join(here, 'parity.json'), 'utf8'));
const read = (base, rel) => (existsSync(join(base, rel)) ? readFileSync(join(base, rel), 'utf8') : '');

const problems = [];
const notes = [];
const fail = (group, message) => problems.push({ group, message });

const routesOf = (base) => new Set([...read(base, 'src/App.tsx').matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1]).filter((p) => p !== '*'));
const sectionsOf = (base) => new Set([...read(base, 'src/pages/SettingsPage.tsx').matchAll(/<SectionHeader[^>]*?title="([^"]+)"/g)].map((m) => m[1]));
const pagesOf = (base) => (existsSync(join(base, 'src/pages')) ? readdirSync(join(base, 'src/pages')).filter((f) => f.endsWith('.tsx')) : []);

// 1. 필수 라우트
const routes = routesOf(root);
for (const route of manifest.routes) if (!routes.has(route)) fail('route', `필수 라우트 없음: ${route}`);

// 2. 필수 파일
for (const file of manifest.files) if (!existsSync(join(root, file))) fail('file', `필수 파일 없음: ${file}`);

// 3. 설정 섹션(순서 포함)
const sections = [...sectionsOf(root)];
for (const title of manifest.settingsSections) if (!sections.includes(title)) fail('settings', `설정 섹션 없음: ${title}`);
const order = manifest.settingsSections.map((title) => sections.indexOf(title)).filter((i) => i >= 0);
if (order.some((value, i) => i > 0 && value < order[i - 1])) fail('settings', '설정 섹션 순서가 기준과 다름');

// 4. package.json 스크립트와 실행 대상 파일
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
for (const name of manifest.scripts) {
  const command = pkg.scripts?.[name];
  if (!command) { fail('script', `package.json 스크립트 없음: ${name}`); continue; }
  for (const [, target] of command.matchAll(/(?:node|tsx)\s+(scripts\/[\w.\-]+)/g)) {
    if (!existsSync(join(root, target))) fail('script', `${name}: 실행 파일 없음 ${target}`);
  }
}

// 5. 핵심 코드에 언어·앱 값이 직접 박히지 않았는지
const CORE_DIRS = ['src/pages', 'src/components', 'src/lib', 'src/stores', 'src/hooks'];
const leaks = manifest.coreForbidden.map((word) => new RegExp(word));
// 현재 앱 자신의 이름·ID·문자 체계는 누출이 아니다(시리즈 공통 템플릿의 자기 참조 허용).
const cfgText = read(root, 'src/lang/config.ts');
const ownName = (cfgText.match(/appName:\s*'([^']+)'/) ?? [])[1] ?? '';
const ownId = (cfgText.match(/appId:\s*'([^']+)'/) ?? [])[1] ?? '';
const ownCode = (cfgText.match(/code:\s*'([a-z-]+)'/) ?? [])[1] ?? '';
const ownCjkScript = ownCode === 'zh' || ownCode === 'ja';
const isCjkChar = (s) => /[぀-ヿ一-鿿]/.test(s);
const lineHasLeak = (line) => {
  for (const re of leaks) {
    const global = new RegExp(re.source, 'g');
    for (const match of line.matchAll(global)) {
      const token = match[0];
      if (ownName && token === ownName) continue;
      if (ownId && token === ownId) continue;
      if (ownCjkScript && isCjkChar(token)) continue;
      return true;
    }
  }
  return false;
};
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const full = join(dir, name);
  return statSync(full).isDirectory() ? walk(full) : /\.(tsx?|css)$/.test(name) ? [full] : [];
});
for (const dir of flag('--generated') ? [] : CORE_DIRS) { // 생성본에는 앱 이름이 정상적으로 들어간다
  if (!existsSync(join(root, dir))) continue;
  for (const file of walk(join(root, dir))) {
    if ((manifest.coreAllow ?? []).includes(relative(root, file).replaceAll('\\', '/'))) continue;
    const text = readFileSync(file, 'utf8').split('\n');
    text.forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      if (lineHasLeak(line)) fail('core', `${relative(root, file)}:${i + 1} 언어·앱 값 직접 사용: ${line.trim().slice(0, 70)}`);
    });
  }
}

// 6. 생성본 점검
if (flag('--generated')) {
  for (const dir of ['src', 'scripts', '.']) {
    const base = join(root, dir);
    if (!existsSync(base)) continue;
    const files = dir === '.' ? readdirSync(base).filter((f) => /\.(json|html|ts|mjs)$/.test(f)).map((f) => join(base, f)) : walk(base);
    for (const file of files) {
      if (file.endsWith('verify-parity.mjs') || file.endsWith('parity.json') || file.endsWith('config.ts')) continue;
      if (/@@[A-Z_]+@@/.test(readFileSync(file, 'utf8'))) fail('generated', `치환되지 않은 토큰: ${relative(root, file)}`);
    }
  }
  const config = read(root, 'src/lang/config.ts');
  if (/'@@[A-Z_]+@@'/.test(config)) fail('generated', 'src/lang/config.ts에 치환되지 않은 토큰');
}

// 7. 빌드 산출물
if (flag('--built')) {
  for (const file of manifest.builtData) {
    const name = file.replace('{code}', (read(root, 'src/lang/config.ts').match(/code:\s*'([a-z-]+)'/) ?? [])[1] ?? '');
    if (!existsSync(join(root, 'public/data', name))) fail('built', `빌드 산출물 없음: public/data/${name}`);
  }
  const appId = (read(root, 'src/lang/config.ts').match(/appId:\s*'([^']+)'/) ?? [])[1] ?? '';
  for (const file of manifest.builtIcons ?? []) {
    const name = file.replace('{appId}', appId);
    if (!existsSync(join(root, 'public/icons', name))) fail('built', `아이콘 없음: public/icons/${name} (생성기가 만든다)`);
  }
}

// 8. 기준 앱 대조(드리프트 감지). 면제 목록은 언어 고유 항목이다.
if (refRoot) {
  const exempt = manifest.referenceExempt;
  const diff = (label, reference, target, ignore = []) => {
    for (const item of reference) if (!target.has(item) && !ignore.includes(item)) fail('reference', `${label}: 기준 앱에 있고 여기 없음 → ${item}`);
  };
  diff('라우트', routesOf(refRoot), routes, exempt.routes);
  diff('페이지', new Set(pagesOf(refRoot)), new Set(pagesOf(root)), exempt.pages);
  diff('설정 섹션', sectionsOf(refRoot), new Set(sections), exempt.settingsSections);
  notes.push(`기준 앱: ${refRoot}`);
}

const groups = [...new Set(problems.map((p) => p.group))];
console.log(`verify:parity — 라우트 ${manifest.routes.length} · 파일 ${manifest.files.length} · 설정 섹션 ${manifest.settingsSections.length} · 스크립트 ${manifest.scripts.length}`);
for (const note of notes) console.log(`  ${note}`);
if (problems.length === 0) {
  console.log('✔ 불일치 0건');
} else {
  for (const group of groups) {
    console.log(`\n■ ${group} (${problems.filter((p) => p.group === group).length})`);
    for (const p of problems.filter((item) => item.group === group)) console.log(`  - ${p.message}`);
  }
  console.log(`\n⚠ 불일치 ${problems.length}건`);
}
process.exit(problems.length ? 1 : 0);

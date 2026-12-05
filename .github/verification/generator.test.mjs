import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { validateCourse, parseLesson } from '../../skills/speak-create/assets/template/app/scripts/content.mjs';
import { appConfig } from '../../skills/pwa-create/scripts/scaffold.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const generator = join(root, 'skills/speak-create/scripts/create-speak.mjs');
const profile = join(root, 'skills/speak-create/examples/german/profile.json');
const command = (script, args, cwd = root) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });

test('portable and compatibility manifests expose both creation skills', () => {
  const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
  const base = read('plugin.json');
  for (const file of ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json']) {
    const overlay = read(file);
    assert.equal(overlay.name, base.name);
    assert.equal(overlay.version, base.version);
  }
  assert.ok(existsSync(join(root, 'assets', 'icon.png')));
  for (const skill of ['pwa-create', 'speak-create']) {
    assert.ok(readFileSync(join(root, 'skills', skill, 'SKILL.md'), 'utf8').startsWith('---\nname: ' + skill + '\n'));
    assert.ok(readFileSync(join(root, 'skills', skill, 'agents/openai.yaml'), 'utf8').includes('$' + skill));
  }
});

test('plan is read-only, creation builds the planned course and never overwrites', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'my-pwa-unit-'));
  try {
    const out = join(tmp, 'GermanSpeak');
    const args = ['--profile', profile, '--out', out];
    const plan = command(generator, [...args, '--plan']);
    assert.equal(plan.status, 0, plan.stderr);
    assert.equal(existsSync(out), false);
    const result = command(generator, args);
    assert.equal(result.status, 0, result.stderr);
    const manifest = JSON.parse(result.stdout);
    assert.equal(manifest.lessons, 2);
    assert.equal(manifest.planned, 8);
    assert.deepEqual(JSON.parse(plan.stdout).files, manifest.files);
    assert.ok(manifest.files.every((path) => existsSync(join(out, path))));
    const again = command(generator, args);
    assert.equal(again.status, 1);
    assert.match(again.stderr, /이미 존재하는 경로/);
    assert.equal(command(join(out, 'app/scripts/build-content.mjs'), []).status, 0);
    const dataDir = join(out, 'app/public/data');
    const data = JSON.parse(readFileSync(join(dataDir, 'course.json'), 'utf8'));
    // 과 본문은 course.json이 아니라 권별 lessons-vol*.json에 {과ID: 과} 형태로 나뉘어 저장된다.
    const lessons = Object.assign({}, ...readdirSync(dataDir)
      .filter((name) => /^lessons-vol\d+\.json$/.test(name))
      .map((name) => JSON.parse(readFileSync(join(dataDir, name), 'utf8'))));
    assert.equal(data.available.length, 2);
    assert.deepEqual(Object.keys(lessons).sort(), [...data.available].sort());
    assert.equal(lessons['vol4-01'].level, 4);
    writeFileSync(join(out, 'Doc/curriculum.md'), 'changed');
    assert.equal(command(join(out, 'app/scripts/build-content.mjs'), ['--verify']).status, 1);
    assert.equal(command(join(out, 'app/scripts/build-content.mjs'), ['--sync']).status, 0);
    assert.equal(command(join(out, 'app/scripts/build-content.mjs'), ['--verify']).status, 0);
  } finally {
    if (dirname(tmp) === tmpdir()) rmSync(tmp, { recursive: true, force: true });
  }
});

test('rejects unmatched manuscript titles and missing subtitles', () => {
  const input = JSON.parse(readFileSync(profile, 'utf8'));
  const entries = validateCourse(input);
  const sample = readFileSync(join(dirname(profile), input.lessons[0].file), 'utf8');
  assert.throws(() => parseLesson(sample.replace('# 카페에서 주문하기', '# 다른 과'), entries.get('vol1-01')), /편성표/);
  assert.throws(() => parseLesson(sample.replace('## 복습', '## 다른 항목'), entries.get('vol1-01')), /구역/);
  assert.throws(() => validateCourse({ ...input, name: '../WrongSpeak' }), /앱 이름/);
});

test('both generators run from the skills folder alone and share the PWA files', () => {
  const temp = mkdtempSync(join(tmpdir(), 'my-pwa-basic-unit-'));
  try {
    const skills = join(temp, 'skills');
    cpSync(join(root, 'skills'), skills, { recursive: true });
    const basic = join(temp, 'basic');
    const speak = join(temp, 'speak');
    const args = ['--profile', join(skills, 'pwa-create/examples/profile.json'), '--out', basic];
    const script = join(skills, 'pwa-create/scripts/create-pwa.mjs');
    assert.equal(command(script, [...args, '--plan'], temp).status, 0);
    assert.equal(existsSync(basic), false);
    const result = command(script, args, temp);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(command(script, args, temp).status, 1);
    const speakScript = join(skills, 'speak-create/scripts/create-speak.mjs');
    const speakProfile = join(skills, 'speak-create/examples/german/profile.json');
    const course = command(speakScript, ['--profile', speakProfile, '--out', speak], temp);
    assert.equal(course.status, 0, course.stderr);
    assert.equal(existsSync(join(temp, 'node_modules')), false);
    for (const file of ['src/pwa/runtime.ts', 'src/pwa/settings.tsx', 'src/pwa/style.css', 'vite.config.ts', 'scripts/verify-pwa.mjs']) {
      assert.deepEqual(readFileSync(join(basic, 'app', file)), readFileSync(join(speak, 'app', file)), file);
    }
    assert.equal(existsSync(join(basic, 'Doc/course.json')), false);
    assert.equal(existsSync(join(basic, '.github/workflows/pages.yml')), false);
    assert.equal(existsSync(join(speak, '.github/workflows/pages.yml')), true);
    for (const variant of [basic, speak]) {
      const manifest = JSON.parse(readFileSync(join(variant, 'app/package.json')));
      const lock = JSON.parse(readFileSync(join(variant, 'app/package-lock.json')));
      for (const key of ['dependencies', 'devDependencies', 'name', 'version']) assert.deepEqual(lock.packages[''][key], manifest[key], key);
    }
  } finally {
    if (dirname(temp) === tmpdir()) rmSync(temp, { recursive: true, force: true });
  }
});

test('normalizes root and nested URLs, and rejects ambiguous installation addresses', () => {
  const input = { id: 'ReadingNotes', name: '독서 기록장' };
  const pages = appConfig({ ...input, githubOwner: 'mykim711231' });
  assert.equal(pages.publicUrl, 'https://mykim711231.github.io/ReadingNotes/');
  assert.equal(pages.basePath, '/ReadingNotes/');
  const root = appConfig({ ...input, publicUrl: 'https://example.com' });
  assert.equal(root.publicUrl, 'https://example.com/');
  assert.equal(root.basePath, '/');
  assert.equal(appConfig({ ...input, publicUrl: 'https://example.com/apps/reading' }).basePath, '/apps/reading/');
  for (const bad of ['http://example.com', 'https://example.com/?', 'https://example.com/#settings', 'https://me@example.com/', 'https://example.com/../app', 'https://example.com//app']) {
    assert.throws(() => appConfig({ ...input, publicUrl: bad }), /배포 주소/, bad);
  }
});

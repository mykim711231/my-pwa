import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { validateCourse, parseLesson } from '../templates/speak/app/scripts/content.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const generator = join(root, 'scripts', 'create-speak.mjs');
const profile = join(root, 'examples', 'german', 'profile.json');
const command = (script, args, cwd = root) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });

test('portable and compatibility manifests expose the same skill', () => {
  const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
  const base = read('plugin.json');
  for (const file of ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json']) {
    const overlay = read(file);
    assert.equal(overlay.name, base.name);
    assert.equal(overlay.version, base.version);
  }
  assert.ok(existsSync(join(root, 'assets', 'icon.png')));
  assert.match(readFileSync(join(root, 'skills/speak-create/SKILL.md'), 'utf8'), /^---\nname: speak-create\n/);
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
    const data = JSON.parse(readFileSync(join(out, 'app/public/data/course.json'), 'utf8'));
    assert.equal(Object.keys(data.lessons).length, 2);
    assert.equal(data.lessons['vol4-01'].level, 4);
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

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const project = fileURLToPath(new URL('../../', import.meta.url));
const dist = join(project, 'app', 'dist');
const course = JSON.parse(readFileSync(join(project, 'Doc', 'course.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
const base = `/${course.name}/`;
for (const field of ['id', 'start_url', 'scope']) assert.equal(manifest[field], base, field);
assert.equal(manifest.name, course.name);
assert.equal(manifest.display, 'standalone');
for (const width of [192, 512]) {
  const icon = manifest.icons.find((icon) => icon.sizes === `${width}x${width}`);
  assert.ok(icon, `${width}px 앱 아이콘`);
  const bytes = readFileSync(join(dist, icon.src));
  assert.equal(bytes.readUInt32BE(16), width);
  assert.equal(bytes.readUInt32BE(20), width);
}
const worker = readFileSync(join(dist, 'sw.js'), 'utf8');
assert.match(worker, /data\/course\.json/, '교재의 오프라인 사전 저장');
assert.match(worker, /index\.html/, '앱 화면 오프라인 진입');
const { lessons } = JSON.parse(readFileSync(join(dist, 'data', 'course.json'), 'utf8'));
assert.ok(Object.values(lessons).length > 0);
console.log(`${course.name} 앱 식별자 · 설치 아이콘 · 오프라인 교재 확인`);

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL(file, import.meta.url));
const { name, basePath: base, publicUrl, offlineFiles = [] } = JSON.parse(read('../pwa.json'));
const manifest = JSON.parse(read('../dist/manifest.webmanifest'));
assert.equal(new URL(publicUrl).pathname, base, 'QR 주소와 앱 경로');
for (const field of ['id', 'start_url', 'scope']) assert.equal(manifest[field], base, field);
assert.equal(manifest.name, name);
assert.equal(manifest.display, 'standalone');
const checkIcon = (path, width) => {
  const bytes = read('../dist/' + path);
  assert.equal(bytes.readUInt32BE(16), width);
  assert.equal(bytes.readUInt32BE(20), width);
};
for (const width of [192, 512]) {
  const icon = manifest.icons.find((icon) => icon.sizes === `${width}x${width}`);
  assert.ok(icon, `${width}px 앱 아이콘`);
  checkIcon(icon.src, width);
}
checkIcon('icons/apple-touch-icon.png', 180);
assert.ok(read('../dist/index.html').toString('utf8').includes('boot-splash'), '부트 스플래시');
const worker = read('../dist/sw.js').toString('utf8');
for (const file of ['index.html', ...offlineFiles]) {
  assert.ok(read('../dist/' + file).length, file + ' 빌드');
  assert.ok(worker.includes(JSON.stringify(file)), file + ' 오프라인 사전 저장');
}
console.log(name + ' 앱 주소 · 설치 아이콘 · 오프라인 파일 확인');

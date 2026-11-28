import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'my-pwa-browser-'));
const out = join(tmp, 'GermanSpeak');
const project = join(out, 'app');
const dist = join(project, 'dist');
const base = '/GermanSpeak/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

let publicDir = dist;
let browser;
let server;
const run = (args, cwd = root) => execFileSync(process.execPath, args, { cwd, stdio: 'inherit' });
const npm = (...args) => run([process.env.npm_execpath, ...args], project);

try {
  if (!process.env.npm_execpath) throw new Error('npm run test:browser로 실행하세요.');
  run(['scripts/create-speak.mjs', '--profile', 'examples/german/profile.json', '--out', out]);
  npm('ci', '--no-fund', '--no-audit');
  npm('run', 'verify:content');
  npm('run', 'build');
  npm('run', 'verify:pwa');
  const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
  for (const key of ['id', 'start_url', 'scope']) assert.equal(manifest[key], base);
  assert.match(readFileSync(join(dist, 'sw.js'), 'utf8'), /data\/course\.json/);
  const content = JSON.parse(readFileSync(join(dist, 'data/course.json'), 'utf8'));
  const lesson = content.lessons['vol1-01'];

  server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const folder = resolve(publicDir);
    const path = resolve(folder, url.pathname.slice(base.length) || 'index.html');
    if (!url.pathname.startsWith(base) || !path.startsWith(folder + sep)) { response.writeHead(404).end(); return; }
    try {
      response.setHeader('Content-Type', types[extname(path)] ?? 'application/octet-stream');
      response.setHeader('Cache-Control', 'no-cache');
      response.end(readFileSync(path));
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}${base}`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  browser = await chromium.launch(executablePath ? { executablePath } : {});
  const inApp = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36 SamsungBrowser/25.0',
    serviceWorkers: 'block',
  });
  const android = await inApp.newPage();
  await android.goto(url);
  const chrome = android.getByRole('link', { name: 'Chrome으로 열기' });
  await chrome.waitFor();
  assert.match(await chrome.getAttribute('href'), /^intent:\/\/.*;package=com\.android\.chrome;/);
  await inApp.close();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    const now = Date.now.bind(Date);
    window.__spoken = [];
    window.__offset = 0;
    Date.now = () => now() + window.__offset;
    const voices = ['de-DE', 'ko-KR'].map((lang) => ({ name: lang, lang, voiceURI: lang, localService: true }));
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => voices,
      addEventListener() {},
      removeEventListener() {},
      cancel() {},
      speak(item) { window.__spoken.push({ text: item.text, lang: item.lang }); setTimeout(() => item.onend?.(), 55); },
    } });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.goto(url);
  await page.getByRole('heading', { name: '대화로 배우는 독일어' }).waitFor();
  assert.deepEqual(await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('link').allTextContents(), ['홈', '경로', '검색', '학습', '설정']);

  // Drive the browser event without installing an app on the runner.
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, { prompt: async () => { window.__installClicked = true; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'Chrome 앱 설치' }).click();
  await page.waitForFunction(() => window.__installClicked === true);
  await page.getByRole('button', { name: 'QR 코드', exact: true }).click();
  await page.getByRole('dialog', { name: 'QR 코드로 공유하기' }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: '학습 경로', exact: true }).click();
  await page.getByRole('button', { name: 'Lv.4' }).click();
  await page.getByRole('link', { name: /회의 일정 조율하기/ }).waitFor();
  await page.getByText('원고 준비 중', { exact: true }).waitFor();
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('link', { name: '홈' }).click();
  console.log('PASS · Chrome 설치 이벤트 · Android Chrome 링크 · QR · 레벨 학습 경로');

  await page.getByRole('link', { name: '이어서 학습' }).click();
  const tabs = page.getByRole('group', { name: '레슨 탭' });
  await tabs.waitFor();
  assert.deepEqual(await tabs.getByRole('button').allTextContents(), ['기본 대화', '응용 대화', '핵심 문장', '주요 단어', '묶음 단어', '회화 노트']);
  await page.getByRole('button', { name: 'Kaffee', exact: true }).click();
  await page.getByRole('dialog', { name: '단어장' }).getByText('ˈkafeː').waitFor();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: '기본 대화 전체 듣기' }).click();
  await page.waitForFunction(() => window.__spoken.length >= 8);
  const spoken = await page.evaluate(() => window.__spoken.slice(0, 8));
  assert.deepEqual(spoken.map((row) => row.text), lesson.basic.flatMap((line) => [line.text, line.ko]));
  assert.deepEqual(spoken.map((row) => row.lang), Array.from({ length: 4 }, () => ['de-DE', 'ko-KR']).flat());

  await page.getByRole('button', { name: '4단계 학습 듣기' }).click();
  await page.getByRole('status').getByText(/소리만 듣기/).waitFor();
  await page.getByRole('button', { name: '멈추기', exact: true }).click();

  await tabs.getByRole('button', { name: '묶음 단어', exact: true }).click();
  await page.getByRole('heading', { name: '음료와 주문 옵션 (2)', exact: true }).waitFor();
  assert.deepEqual(await page.getByRole('heading', { level: 3 }).allTextContents(), ['음료와 주문 옵션 (2)', '보충 표현 (1)']);
  await page.evaluate(() => { window.__spoken = []; });
  await page.getByRole('button', { name: '묶음 단어 전체 듣기' }).click();
  await page.waitForFunction(() => window.__spoken.length >= 6);
  assert.deepEqual(await page.evaluate(() => window.__spoken.filter((row) => row.lang === 'de-DE').map((row) => row.text)),
    lesson.groups.flatMap((group) => group.words.map((word) => word.text)));
  await page.getByRole('button', { name: '학습 완료', exact: true }).click();
  await page.setViewportSize({ width: 320, height: 700 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  console.log('PASS · 레슨 탭 · 단어장 · 전체·학습 듣기 · 묶음 단어 순서 · 320px 화면');

  await page.getByRole('link', { name: '10분 데일리', exact: true }).click();
  const targets = page.getByRole('group', { name: '학습 대상' });
  await targets.waitFor();
  assert.equal(await targets.getByRole('button').count(), 4);
  await targets.getByRole('button', { name: '핵심 문장', exact: true }).click();
  await page.getByRole('button', { name: '10분 데일리 시작' }).click();
  await page.getByRole('status').getByText(/1\/6/).waitFor();
  await page.evaluate(() => { window.__offset = 65000; });
  await page.getByRole('status').getByText(/2\/6 · 소리만 듣기/).waitFor();
  await page.getByRole('button', { name: '일시 정지' }).click();
  await page.getByRole('button', { name: '이어서 듣기' }).waitFor();
  await page.evaluate(() => { window.__offset = 0; });
  await page.goto(url + '#/study/mastery?id=vol1-01');
  await page.getByRole('button', { name: '문장 듣기' }).click();
  const answer = page.getByRole('region', { name: '심화 학습 문제' });
  await answer.getByRole('button', { name: lesson.basic[1].ko, exact: true }).click();
  await answer.getByRole('button', { name: '다음 문장' }).click();
  await page.goto(url + '#/study/review');
  await page.getByText(lesson.basic[0].ko, { exact: true }).waitFor();
  await page.goto(url + '#/study/cards?id=vol4-01');
  await page.getByRole('button', { name: '뜻 보기', exact: true }).click();
  await page.getByRole('button', { name: '알았어요', exact: true }).click();
  await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('germanspeak-study-v1')).state.cards).length === 1);
  console.log('PASS · 데일리 타이머 · 심화 오답 복습 · 플래시카드 저장');

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: '플래시카드', exact: true }).waitFor();
  await page.goto(url + '#/lesson/vol4-01');
  await page.getByRole('heading', { name: /회의 일정 조율하기/ }).waitFor();
  await context.setOffline(false);
  console.log('PASS · 설치된 서비스 워커에서 업무 과 오프라인 열기');

  // Serve a second build on the same app path. Keep the active lesson open.
  const old = join(tmp, 'previous-build');
  cpSync(dist, old, { recursive: true });
  publicDir = old;
  const html = join(project, 'index.html');
  const initial = readFileSync(html, 'utf8');
  writeFileSync(html, initial.replace('</head>', '<meta name="test-release" content="2"></head>'));
  npm('run', 'build');
  publicDir = dist;
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update().then(() => true));
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
  assert.equal(await page.locator('meta[name=test-release]').count(), 0);
  await page.getByRole('navigation', { name: '하단 메뉴' }).getByRole('link', { name: '홈' }).click();
  await page.waitForFunction(() => document.querySelector('meta[name=test-release]')?.getAttribute('content') === '2');
  assert.ok((await page.evaluate(() => JSON.parse(localStorage.getItem('germanspeak-study-v1')).state.completed)).includes('vol1-01'));
  assert.deepEqual(errors, []);
  console.log('PASS · 실제 서비스 워커 업데이트를 홈에서 적용 · 기존 진도 유지');
} finally {
  await browser?.close();
  await new Promise((resolve) => server ? server.close(resolve) : resolve());
  if (dirname(tmp) === tmpdir()) rmSync(tmp, { recursive: true, force: true });
}

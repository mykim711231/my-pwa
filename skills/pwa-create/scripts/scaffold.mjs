import { lstatSync, mkdirSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { makeIcon } from './icon.mjs';

const skillRoot = fileURLToPath(new URL('../', import.meta.url));
export const json = (value) => JSON.stringify(value, null, 2) + '\n';
export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));

function copyTemplate(files, folder, prefix = '') {
  for (const item of readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (['node_modules', 'dist'].includes(item.name)) continue;
    const path = join(folder, item.name);
    const name = prefix + item.name;
    if (item.isDirectory()) copyTemplate(files, path, name + '/');
    else if (item.isFile()) files.set(name, readFileSync(path));
  }
}

export function appConfig({ id, name, description = '', color = '#145c68', githubOwner, publicUrl }, offlineFiles = []) {
  if (typeof id !== 'string' || !/^[a-z][a-z\d-]{0,62}$/i.test(id)) throw new Error('앱 ID는 영문자로 시작하고 영문·숫자·하이픈만 사용하세요.');
  if (typeof name !== 'string' || !name.trim() || name.length > 64 || /[\r\n\t]/.test(name)) throw new Error('64자 이내의 앱 이름을 입력하세요.');
  if (typeof description !== 'string' || description.length > 200 || /[\r\n]/.test(description)) throw new Error('앱 설명은 한 줄로 200자 이내로 입력하세요.');
  if (typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)) throw new Error('기본색은 #145c68과 같은 형식으로 입력하세요.');
  if (githubOwner !== undefined && (typeof githubOwner !== 'string' || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(githubOwner))) {
    throw new Error('GitHub 계정 이름을 확인하세요.');
  }
  const address = publicUrl ?? (githubOwner ? `https://${githubOwner}.github.io/${id}/` : '');
  const url = typeof address === 'string' && /^https:\/\//i.test(address) ? URL.parse(address) : null;
  if (!url || url.username || url.password || /[?#\\\s]/.test(address) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(address) || !/^\/(?:[a-z\d_-]+\/)*[a-z\d_-]*$/i.test(url.pathname)) {
    throw new Error('배포 주소에는 쿼리나 해시 없이 HTTPS 앱 주소를 입력하세요.');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return { id, name: name.trim(), description, color, publicUrl: url.href, basePath: url.pathname, offlineFiles, ...(githubOwner && { githubOwner }) };
}

export function scaffold(config, speakTemplate) {
  const files = new Map();
  copyTemplate(files, join(skillRoot, 'assets', 'template'));
  const manifest = JSON.parse(files.get('app/package.json').toString('utf8'));
  if (speakTemplate) {
    copyTemplate(files, speakTemplate);
    const additions = JSON.parse(files.get('app/package.speak.json').toString('utf8'));
    for (const field of ['scripts', 'dependencies']) Object.assign(manifest[field], additions[field]);
    files.delete('app/package.speak.json');
  }
  if (!config.githubOwner) files.delete('.github/workflows/pages.yml');
  const lock = JSON.parse(files.get('app/package-lock.json').toString('utf8'));
  manifest.name = lock.name = lock.packages[''].name = config.id.toLowerCase();
  files.set('app/package.json', json(manifest));
  files.set('app/package-lock.json', json(lock));
  files.set('app/pwa.json', json(config));
  files.set('app/public/icons/icon-192.png', makeIcon(192, config.color));
  files.set('app/public/icons/icon-512.png', makeIcon(512, config.color));
  files.set('app/public/icons/apple-touch-icon.png', makeIcon(180, config.color));
  files.set('Doc/PWA_STANDARD.md', readFileSync(join(skillRoot, 'references', 'pwa-standard.md')));
  return files;
}

function ensureNew(path) {
  try {
    lstatSync(path);
    throw new Error(`이미 존재하는 경로입니다: ${path}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function create(path, files) {
  mkdirSync(path);
  const written = [];
  const dirs = new Set([path]);
  function prepare(dir) {
    if (dirs.has(dir)) return;
    prepare(dirname(dir));
    mkdirSync(dir);
    dirs.add(dir);
  }
  try {
    for (const [name, body] of files) {
      const target = join(path, name);
      prepare(dirname(target));
      writeFileSync(target, body, { flag: 'wx' });
      written.push(target);
    }
  } catch (error) {
    for (const file of written.reverse()) try { unlinkSync(file); } catch { /* retain externally modified paths */ }
    for (const dir of [...dirs].reverse()) try { rmdirSync(dir); } catch { /* retain nonempty directories */ }
    throw error;
  }
}

export function runGenerator(command, planProject) {
  try {
    const { values } = parseArgs({ options: {
      profile: { type: 'string' }, out: { type: 'string' }, plan: { type: 'boolean' }, help: { type: 'boolean' },
    } });
    if (values.help) {
      console.log(`node <스킬>/scripts/${command}.mjs --profile profile.json --out ../App [--plan]`);
      return;
    }
    if (!values.profile || !values.out) throw new Error('--profile과 --out을 지정하세요.');
    const out = resolve(values.out);
    ensureNew(out);
    const { files, details } = planProject(resolve(values.profile));
    if (!values.plan) create(out, files);
    console.log(json({ mode: values.plan ? 'plan' : 'create', out, ...details, files: [...files.keys()] }).trimEnd());
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

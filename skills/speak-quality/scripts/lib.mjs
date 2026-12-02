import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

export function options(argv = process.argv.slice(2)) {
  const values = { root: process.cwd(), json: false };
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--json') {
      values.json = true;
      continue;
    }
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[index + 1];
      if (next && !next.startsWith('--')) {
        values[key] = next;
        index++;
      } else {
        values[key] = true;
      }
    }
  }
  values.root = resolve(values.root);
  return values;
}

export function walk(dir) {
  const out = [];
  if (!dir) return out;
  let items;
  try {
    items = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const item of items.sort((a, b) => a.name.localeCompare(b.name))) {
    if (['node_modules', 'dist', '.git'].includes(item.name)) continue;
    const path = join(dir, item.name);
    if (item.isDirectory()) out.push(...walk(path));
    else if (item.isFile()) out.push(path);
  }
  return out;
}

export function read(path) {
  return readFileSync(path, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

export function exists(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function normalize(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function section(text, title) {
  const pattern = new RegExp(`^##\\s+${escapeRegExp(title)}\\s*$`, 'm');
  const match = pattern.exec(text);
  if (!match) return '';
  const start = match.index + match[0].length;
  const rest = text.slice(start);
  const next = /^##\s+/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

export function h2s(text) {
  return [...text.matchAll(/^##\s+(.+?)\s*$/gm)].map((match) => match[1].trim());
}

export function h3Blocks(body) {
  const parts = body.split(/^###\s+/m).slice(1);
  return parts.map((part) => {
    const newline = part.indexOf('\n');
    if (newline < 0) return { title: part.trim(), body: '' };
    return { title: part.slice(0, newline).trim(), body: part.slice(newline + 1) };
  });
}

export function report(title, errors, warnings, details = {}) {
  const output = { title, ok: errors.length === 0, errors, warnings, ...details };
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(output, null, 2));
  } else {
    console.log(`\n${title}`);
    console.log(`- errors: ${errors.length}`);
    console.log(`- warnings: ${warnings.length}`);
    for (const line of errors) console.log(`  ERROR ${line}`);
    for (const line of warnings) console.log(`  WARN  ${line}`);
    for (const [key, value] of Object.entries(details)) console.log(`- ${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`);
  }
  if (errors.length) process.exitCode = 1;
}

export function markdownFiles(root) {
  return walk(join(root, 'Doc', 'Markdown')).filter((path) => path.endsWith('.md') && !basename(path).startsWith('_'));
}

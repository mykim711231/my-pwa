import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Doc/Dictionary/dict-*.md → 표제어별 공통 사전(코어 Vocab 형태). 예문은 쓰지 않는다. */
export function readCommonWords(dir) {
  const groups = new Map();
  for (const file of readdirSync(dir).filter((name) => /^dict-.+\.md$/.test(name)).sort()) {
    let current = null;
    for (const line of readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n').split('\n')) {
      const heading = line.match(/^###\s+(.+?)\s*$/);
      if (heading) {
        const body = heading[1].trim();
        const bar = body.indexOf(' | ');
        const term = bar >= 0 ? body.slice(0, bar).trim() : body;
        const reading = bar >= 0 ? body.slice(bar + 3).trim().replace(/^\/(.*)\/$/, '$1') : '';
        current = groups.get(term) ?? { term, reading, pos: '', etymologies: [], senses: [] };
        if (!current.reading && reading) current.reading = reading;
        groups.set(term, current);
        continue;
      }
      if (!current) continue;
      const pos = line.match(/^-\s*품사\s*[:：]\s*(.+)$/);
      if (pos && !current.pos) current.pos = pos[1].trim();
      const etymology = line.match(/^-\s*어원\s*[:：]\s*(.+)$/);
      if (etymology) current.etymologies.push(etymology[1].trim());
      const sense = line.match(/^\s*\d+\.\s+(.+)$/);
      if (sense) {
        const value = sense[1].replace(/^\[[^\]]+\]\s*/, '').trim();
        if (value && !current.senses.includes(value)) current.senses.push(value);
      }
    }
  }
  const out = {};
  for (const entry of groups.values()) {
    if (!entry.senses.length) continue;
    out[entry.term] = entry.senses.map((meaning) => ({
      term: entry.term,
      ipa: entry.reading,
      ...(entry.pos && { pos: entry.pos }),
      meaning,
      example: '',
      translation: '',
      ...(entry.etymologies[0] && { etymology: entry.etymologies[0] }),
    }));
  }
  if (!Object.keys(out).length) throw new Error(`사전 항목이 없습니다: ${dir}`);
  return out;
}

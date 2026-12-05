import { h2s, h3Blocks, markdownFiles, options, read, report, section } from './lib.mjs';

const args = options();
const allowed = ['상황', '기본 대화', '응용 대화', '주요 단어', '묶음 단어'];
const excluded = ['학습 목표', '핵심 문장', '문장 구조와 바꿔 말하기', '발음 포인트', '복습', '듣고 답하기', '회화 노트'];
const errors = [];
const warnings = [];
const details = { files: 0, lessons: 0, basic: 0, applied: 0, mainWords: 0, groups: 0 };

function hasField(body, names) {
  return names.some((name) => new RegExp(`^\\s*-\\s*${name}\\s*:`, 'm').test(body));
}

// 단어 표 열(표준). 품사·어원은 확실하지 않으면 비워 둔다.
const WORD_COLUMNS = ['단어', '발음', '품사', '뜻', '어원', '예문', '예문 발음', '예문 뜻'];
const REQUIRED_COLUMNS = ['단어', '발음', '뜻', '예문', '예문 뜻'];

function tableRows(body) {
  const lines = body.split('\n').map((line) => line.trim()).filter((line) => line.startsWith('|'));
  const cells = lines.map((line) => line.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim()));
  if (!cells.length) return { header: null, rows: [] };
  return { header: cells[0], rows: cells.slice(1).filter((row) => !row.every((cell) => /^:?-+:?$/.test(cell))) };
}

function checkWordRows(file, label, rows) {
  if (!rows.length) errors.push(`${file}: ${label} 항목이 없습니다.`);
  for (const row of rows) {
    if (row.length !== WORD_COLUMNS.length) { errors.push(`${file}: ${label} '${row[0]}' 열 수가 ${row.length}개입니다.`); continue; }
    for (const name of REQUIRED_COLUMNS) {
      if (!row[WORD_COLUMNS.indexOf(name)]) errors.push(`${file}: ${label} '${row[0]}'에 ${name}이 비어 있습니다.`);
    }
  }
}

function turnsOf(body) {
  const lines = body.split('\n');
  const turns = [];
  for (let index = 0; index < lines.length; index++) {
    const match = /^-\s+\*\*([AB])\*\*\s+(.+)$/.exec(lines[index].trim());
    if (!match) continue;
    const block = [];
    let next = index + 1;
    while (next < lines.length && !/^-\s+\*\*[AB]\*\*/.test(lines[next].trim()) && !/^###\s+/.test(lines[next].trim())) {
      block.push(lines[next]);
      next++;
    }
    turns.push({ speaker: match[1], text: match[2].trim(), block: block.join('\n') });
    index = next - 1;
  }
  return turns;
}

function dialogueBlocks(body, label, file) {
  const blocks = h3Blocks(body);
  if (!blocks.length) {
    const turns = turnsOf(body);
    if (turns.length) {
      warnings.push(`${file}: ${label}에 ### 서브 상황 제목이 없습니다.`);
      return [{ title: label, body, turns }];
    }
    return [];
  }
  return blocks.map((block) => ({ ...block, turns: turnsOf(block.body) }));
}

for (const file of markdownFiles(args.root)) {
  details.files++;
  const text = read(file);
  const names = h2s(text);
  if (!/^#\s+\S+/m.test(text)) errors.push(`${file}: H1 제목이 없습니다.`);
  for (const name of names) {
    if (!allowed.includes(name)) {
      if (excluded.includes(name)) errors.push(`${file}: 제외 대상 H2가 있습니다: ${name}`);
      else errors.push(`${file}: 허용되지 않은 H2입니다: ${name}`);
    }
  }
  for (const name of allowed) {
    if (!names.includes(name)) errors.push(`${file}: 필수 H2가 없습니다: ${name}`);
  }

  const situation = section(text, '상황');
  if (!situation.replace(/\s+/g, '')) errors.push(`${file}: 상황 설명이 비어 있습니다.`);

  for (const tab of ['기본 대화', '응용 대화']) {
    const blocks = dialogueBlocks(section(text, tab), tab, file);
    if (blocks.length < 1 || blocks.length > 2) errors.push(`${file}: ${tab} 서브 상황은 1~2개여야 합니다. 현재 ${blocks.length}개`);
    for (const block of blocks) {
      if (!block.title) errors.push(`${file}: ${tab} 서브 상황 제목이 없습니다.`);
      for (const field of ['관계', '채널·장소', '목표']) {
        if (!hasField(block.body, [field])) errors.push(`${file}: ${tab} '${block.title}'에 '${field}'가 없습니다.`);
      }
      if (block.turns.length < 6 || block.turns.length > 8) errors.push(`${file}: ${tab} '${block.title}' 발화는 6~8개여야 합니다. 현재 ${block.turns.length}개`);
      const speakers = new Set(block.turns.map((turn) => turn.speaker));
      if (!speakers.has('A') || !speakers.has('B')) errors.push(`${file}: ${tab} '${block.title}'에 A와 B가 모두 있어야 합니다.`);
      for (const turn of block.turns) {
        if (!hasField(turn.block, ['발음', '읽기'])) errors.push(`${file}: ${tab} '${block.title}' ${turn.speaker} 발화에 발음·읽기가 없습니다.`);
        if (!hasField(turn.block, ['한국어'])) errors.push(`${file}: ${tab} '${block.title}' ${turn.speaker} 발화에 한국어가 없습니다.`);
      }
    }
    if (tab === '기본 대화') details.basic += blocks.length;
    else details.applied += blocks.length;
  }

  const main = tableRows(section(text, '주요 단어'));
  if (!main.header) errors.push(`${file}: 주요 단어 표가 없습니다.`);
  else if (main.header.join('|') !== WORD_COLUMNS.join('|')) errors.push(`${file}: 주요 단어 표 열이 표준과 다릅니다: ${main.header.join('|')}`);
  checkWordRows(file, '주요 단어', main.rows);
  details.mainWords += main.rows.length;

  const groupBlocks = h3Blocks(section(text, '묶음 단어'));
  if (!groupBlocks.length) errors.push(`${file}: 묶음 단어 그룹이 없습니다.`);
  for (const group of groupBlocks) {
    const table = tableRows(group.body);
    if (!table.header) errors.push(`${file}: 묶음 단어 '${group.title}'에 표가 없습니다.`);
    else if (table.header.join('|') !== WORD_COLUMNS.join('|')) errors.push(`${file}: 묶음 단어 '${group.title}' 표 열이 표준과 다릅니다.`);
    if (table.rows.length < 2 || table.rows.length > 8) errors.push(`${file}: 묶음 단어 '${group.title}'은 2~8개여야 합니다. 현재 ${table.rows.length}개`);
    checkWordRows(file, `묶음 단어 '${group.title}'`, table.rows);
  }
  details.groups += groupBlocks.length;
  details.lessons++;
}

report('Markdown 구조 검증', errors, warnings, details);

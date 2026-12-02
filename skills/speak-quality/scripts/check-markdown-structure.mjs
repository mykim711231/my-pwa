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
  for (const field of ['관계', '목표', '격식', '검색어', '학습 결과']) {
    if (!hasField(situation, [field])) errors.push(`${file}: 상황에 '${field}'가 없습니다.`);
  }
  if (!hasField(situation, ['채널·장소', '채널']) || !hasField(situation, ['채널·장소', '장소'])) {
    errors.push(`${file}: 상황에 '채널·장소'가 없습니다.`);
  }

  for (const tab of ['기본 대화', '응용 대화']) {
    const blocks = dialogueBlocks(section(text, tab), tab, file);
    if (blocks.length < 1 || blocks.length > 2) errors.push(`${file}: ${tab} 서브 상황은 1~2개여야 합니다. 현재 ${blocks.length}개`);
    for (const block of blocks) {
      if (!block.title) errors.push(`${file}: ${tab} 서브 상황 제목이 없습니다.`);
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

  const main = section(text, '주요 단어');
  const words = h3Blocks(main);
  if (!words.length) errors.push(`${file}: 주요 단어 항목이 없습니다.`);
  for (const word of words) {
    if (!hasField(word.body, ['읽기·발음', '읽기', '발음'])) errors.push(`${file}: 주요 단어 '${word.title}'에 읽기·발음이 없습니다.`);
    if (!hasField(word.body, ['품사'])) errors.push(`${file}: 주요 단어 '${word.title}'에 품사가 없습니다.`);
    if (!hasField(word.body, ['문맥상 뜻', '뜻'])) errors.push(`${file}: 주요 단어 '${word.title}'에 뜻이 없습니다.`);
    if (!hasField(word.body, ['예문'])) errors.push(`${file}: 주요 단어 '${word.title}'에 예문이 없습니다.`);
    if (!hasField(word.body, ['번역'])) errors.push(`${file}: 주요 단어 '${word.title}'에 번역이 없습니다.`);
    if (!hasField(word.body, ['출처'])) errors.push(`${file}: 주요 단어 '${word.title}'에 출처가 없습니다.`);
  }
  details.mainWords += words.length;

  const groups = section(text, '묶음 단어');
  const groupBlocks = h3Blocks(groups);
  if (!groupBlocks.length) errors.push(`${file}: 묶음 단어 그룹이 없습니다.`);
  for (const group of groupBlocks) {
    if (!hasField(group.body, ['설명'])) errors.push(`${file}: 묶음 단어 '${group.title}'에 설명이 없습니다.`);
    const rows = group.body.split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('- ') && line.includes('|'))
      .map((line) => line.slice(2).split('|').map((cell) => cell.trim()))
      .filter((cells) => cells[0] && cells[0] !== '표제어' && !/^-+$/.test(cells[0]));
    if (rows.length < 2 || rows.length > 6) errors.push(`${file}: 묶음 단어 '${group.title}'은 2~6개여야 합니다. 현재 ${rows.length}개`);
  }
  details.groups += groupBlocks.length;
  details.lessons++;
}

report('Markdown 구조 검증', errors, warnings, details);

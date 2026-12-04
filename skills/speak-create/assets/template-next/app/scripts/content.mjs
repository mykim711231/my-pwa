const requiredSections = ['상황', '기본 대화', '응용 대화', '주요 단어', '묶음 단어'];
const optionalSections = ['핵심 문장', '회화 노트', '복습', '듣고 답하기'];
const sections = [...requiredSections, ...optionalSections];

const clean = (value) => typeof value === 'string' && value.trim().length > 0;

export function validateCourse(course) {
  if (!course || typeof course.name !== 'string' || !/^Speak[A-Z][A-Za-z0-9]{0,34}$/.test(course.name)) throw new Error('앱 이름은 SpeakGerman와 같은 형식이어야 합니다.');
  if (!clean(course.language) || !clean(course.pronunciation)) throw new Error('언어명과 발음 표기를 입력하세요.');
  if (typeof course.locale !== 'string' || !Intl.getCanonicalLocales(course.locale).length) throw new Error('음성 로케일을 입력하세요.');
  if (typeof course.githubOwner !== 'string' || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(course.githubOwner)) throw new Error('GitHub 계정 이름을 확인하세요.');
  if (typeof course.color !== 'string' || !/^#[a-f\d]{6}$/i.test(course.color)) throw new Error('강조색은 #6d28a8처럼 입력하세요.');
  if (!Array.isArray(course.volumes) || !course.volumes.length) throw new Error('권을 한 개 이상 정의하세요.');
  const ids = new Map();
  for (const [index, volume] of course.volumes.entries()) {
    if (!volume || ![1, 2, 3, 4].includes(volume.level) || !clean(volume.title)
      || !Array.isArray(volume.topics) || !volume.topics.length || volume.topics.some((topic) => !clean(topic))) {
      throw new Error(`${index + 1}권의 레벨, 제목, 과 편성을 확인하세요.`);
    }
    for (const [n, title] of volume.topics.entries()) {
      const id = `vol${index + 1}-${String(n + 1).padStart(2, '0')}`;
      ids.set(id, { id, title: title.trim(), volume: index + 1, number: n + 1, level: volume.level });
    }
  }
  return ids;
}

function table(text, columns, label, id) {
  const lines = text.trim().split('\n').filter((line) => line.trim());
  const cells = (line) => {
    if (!line.trim().startsWith('|') || !line.trim().endsWith('|')) throw new Error(`${id} ${label}의 표 형식을 확인하세요.`);
    return line.trim().slice(1, -1).split('|').map((part) => part.trim().replace(/&#124;/g, '|'));
  };
  if (lines.length < 3 || cells(lines[0]).join('|') !== columns.join('|')
    || cells(lines[1]).length !== columns.length || !cells(lines[1]).every((cell) => /^:?-{3,}:?$/.test(cell))) {
    throw new Error(`${id} ${label}에 표 제목, 구분행과 데이터가 필요합니다.`);
  }
  return lines.slice(2).map((line) => {
    const row = cells(line);
    if (row.length !== columns.length) throw new Error(`${id} ${label}의 표 열 수를 확인하세요.`);
    return row;
  });
}

function required(...values) {
  if (values.some((value) => !value)) throw new Error('표의 필수 칸이 비어 있습니다.');
}

const WORD_COLUMNS = ['단어', '발음', '품사', '뜻', '어원', '예문', '예문 발음', '예문 뜻'];
const LEGACY_WORD_COLUMNS = ['단어', '발음', '품사', '뜻', '예문', '예문 뜻'];

function tableCells(line, label, id) {
  if (!line.trim().startsWith('|') || !line.trim().endsWith('|')) {
    throw new Error(`${id} ${label}의 표 형식을 확인하세요.`);
  }
  return line.trim().slice(1, -1).split('|').map((part) => part.trim().replace(/&#124;/g, '|'));
}

function wordTable(data, label, id) {
  const lines = data.trim().split('\n').filter((line) => line.trim());
  if (lines.length < 3) throw new Error(`${id} ${label}에 표 제목, 구분행과 데이터가 필요합니다.`);
  const header = tableCells(lines[0], label, id);
  if (header.join('|') !== WORD_COLUMNS.join('|') && header.join('|') !== LEGACY_WORD_COLUMNS.join('|')) {
    throw new Error(`${id} ${label}의 단어 표 열을 확인하세요.`);
  }
  const divider = tableCells(lines[1], label, id);
  if (divider.length !== header.length || !divider.every((cell) => /^:?-{3,}:?$/.test(cell))) {
    throw new Error(`${id} ${label}의 구분행을 확인하세요.`);
  }
  const extended = header.length === WORD_COLUMNS.length;
  return lines.slice(2).map((line) => {
    const row = tableCells(line, label, id);
    if (row.length !== header.length) throw new Error(`${id} ${label}의 표 열 수를 확인하세요.`);
    return extended
      ? row
      : [row[0], row[1], row[2], row[3], '', row[4], '', row[5]];
  });
}

function wordId(lessonId, label, text, index) {
  return `${lessonId}:${label}:${text.normalize('NFC').toLowerCase()}:s${index + 1}`;
}

function normalizeWords(rows, label, entry) {
  const groups = new Map();
  for (const [text, reading, pos, ko, etymology, example, exampleReading, exampleKo] of rows) {
    required(text, reading, pos, ko);
    if (!!example !== !!exampleKo) throw new Error('예문과 예문 뜻을 함께 입력하세요.');
    const key = text.normalize('NFC').toLowerCase();
    const group = groups.get(key) ?? { text, reading, pos, ko, etymology, examples: [] };
    if (!groups.has(key)) groups.set(key, group);
    const senseIndex = group.examples.length;
    const exampleId = `${wordId(entry.id, label, text, 0)}:e${senseIndex + 1}`;
    group.examples.push({
      id: exampleId,
      korean: ko,
      audioStatus: 'pending',
      ...(example && {
        text: example,
        ...(exampleReading && { reading: exampleReading }),
        ko: exampleKo,
      }),
    });
  }
  return [...groups.values()].map((group, index) => {
    const id = wordId(entry.id, label, group.text, index);
    const senses = group.examples.map((item, senseIndex) => ({
      id: `${id}:m${senseIndex + 1}`,
      korean: item.korean,
      partOfSpeech: group.pos,
      reading: group.reading,
      ...(group.etymology && { etymology: group.etymology }),
      examples: item.text
        ? [{ id: item.id, text: item.text, ...(item.reading && { reading: item.reading }), ko: item.ko, audioStatus: item.audioStatus }]
        : [],
    }));
    const primary = senses[0];
    const example = primary?.examples[0];
    return {
      schemaVersion: 2,
      id,
      text: group.text,
      reading: group.reading,
      pos: group.pos,
      ko: primary?.korean ?? group.ko,
      etymology: group.etymology,
      example: example?.text ?? '',
      exampleReading: example?.reading,
      exampleKo: example?.ko ?? '',
      senses,
      sources: [{ lessonId: entry.id, volume: entry.volume, lessonNo: entry.number }],
      audioStatus: 'pending',
      status: example ? 'approved' : 'draft',
    };
  });
}

export function parseLesson(source, entry) {
  const [heading, ...parts] = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim().split(/^## (?!#)/m);
  const title = /^# ([^|\n]+)\|([^|\n]+)$/.exec(heading.trim());
  if (!title || title[1].trim() !== entry.title || !title[2].trim()) throw new Error(`${entry.id}의 제목이 편성표와 일치해야 합니다.`);
  const content = new Map();
  for (const part of parts) {
    const pos = part.indexOf('\n');
    const label = part.slice(0, pos).trim();
    if (pos < 0 || !sections.includes(label) || content.has(label)) throw new Error(`${entry.id}의 구역을 확인하세요: ${label}`);
    content.set(label, part.slice(pos + 1).trim());
  }
  if (requiredSections.some((name) => !content.get(name))) throw new Error(`${entry.id}에 빠진 구역이 있습니다.`);
  const rows = (name, columns) => table(content.get(name), columns, name, entry.id);
  const optionalRows = (name, columns) => content.get(name) ? rows(name, columns) : [];
  const dialogue = (name) => {
    const raw = content.get(name);
    const blocks = raw.split(/^### /m);
    const bodies = blocks.length > 1 ? blocks.slice(1).map((block) => block.slice(block.indexOf('\n') + 1)) : [raw];
    const parseBody = (body) => {
      const lines = body.split('\n');
      const bullet = lines.some((line) => /^-\s+\*\*[AB]\*\*/.test(line.trim()));
      if (!bullet) return table(body, ['화자', '원문', '발음', '한국어'], name, entry.id);
      const turns = [];
      for (let index = 0; index < lines.length; index++) {
        const match = /^-\s+\*\*([AB])\*\*\s+(.+)$/.exec(lines[index].trim());
        if (!match) continue;
        let reading = '';
        let ko = '';
        for (let next = index + 1; next < lines.length && !/^-\s+\*\*[AB]\*\*/.test(lines[next].trim()); next++) {
          const field = /^\s*-\s*(발음|읽기|한국어)\s*:\s*(.*)$/.exec(lines[next]);
          if (!field) continue;
          if (field[1] === '한국어') ko = field[2].trim();
          else reading = field[2].trim();
        }
        turns.push([match[1], match[2].trim(), reading, ko]);
      }
      return turns;
    };
    return bodies.flatMap(parseBody).map(([speaker, text, reading, ko]) => {
      required(speaker, text, ko);
      return { speaker, text, reading, ko };
    });
  };
  const wordRows = (data, label) => normalizeWords(wordTable(data, label, entry.id), label, entry);
  try {
    const groupParts = content.get('묶음 단어').split(/^### /m);
    const groupNames = new Set();
    if (groupParts.shift().trim() || !groupParts.length) throw new Error('묶음 단어에 소주제를 입력하세요.');
    const groups = groupParts.map((part) => {
      const pos = part.indexOf('\n');
      const name = part.slice(0, pos).trim();
      if (pos < 0 || !name || groupNames.has(name)) throw new Error('묶음 단어 소주제 제목을 확인하세요.');
      groupNames.add(name);
      return { name, words: wordRows(part.slice(pos + 1), name) };
    });
    return {
      ...entry, nativeTitle: title[2].trim(), situation: content.get('상황'),
      basic: dialogue('기본 대화'), applied: dialogue('응용 대화'),
      phrases: optionalRows('핵심 문장', ['원문', '발음', '한국어']).map(([text, reading, ko]) => {
        required(text, ko); return { text, reading, ko };
      }),
      words: wordRows(content.get('주요 단어'), '주요 단어'), groups, notes: content.get('회화 노트') ?? '',
      quizzes: optionalRows('복습', ['질문', '정답']).map(([question, answer]) => {
        required(question, answer); return { question, answer };
      }),
      practice: optionalRows('듣고 답하기', ['상대 대사', '힌트', '예시 답변', '예시 뜻']).map(([text, hint, answer, ko]) => {
        required(text, hint, answer, ko); return { text, hint, answer, ko };
      }),
    };
  } catch (error) {
    throw new Error(`${entry.id}: ${error.message}`);
  }
}

export function curriculum(course, entries, published) {
  const escape = (text) => text.replaceAll('|', '&#124;').replaceAll('\n', ' ');
  const rows = ['# 전체 편성표', '', '| 레벨 | 권 | 과 | 학습 주제 | 교재 |', '|---|---|---|---|---|'];
  for (const entry of entries.values()) {
    const volume = course.volumes[entry.volume - 1];
    const link = published.has(entry.id) ? `[원고](Markdown/vol${entry.volume}/${entry.id}.md)` : '준비 중';
    rows.push(`| Lv.${entry.level} | ${entry.volume}. ${escape(volume.title)} | ${entry.number} | ${escape(entry.title)} | ${link} |`);
  }
  return rows.join('\n') + '\n';
}

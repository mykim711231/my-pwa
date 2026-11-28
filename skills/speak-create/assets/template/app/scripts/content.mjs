const sections = [
  '상황', '기본 대화', '응용 대화', '핵심 문장', '주요 단어',
  '묶음 단어', '회화 노트', '복습', '듣고 답하기',
];

const clean = (value) => typeof value === 'string' && value.trim().length > 0;

export function validateCourse(course) {
  if (!course || typeof course.name !== 'string' || !/^[A-Z][A-Za-z0-9]{0,39}Speak$/.test(course.name)) throw new Error('앱 이름은 GermanSpeak와 같은 형식이어야 합니다.');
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
  if (sections.some((name) => !content.get(name))) throw new Error(`${entry.id}에 빠진 구역이 있습니다.`);
  const rows = (name, columns) => table(content.get(name), columns, name, entry.id);
  const dialogue = (name) => rows(name, ['화자', '원문', '발음', '한국어']).map(([speaker, text, reading, ko]) => {
    required(speaker, text, ko);
    return { speaker, text, reading, ko };
  });
  const wordRows = (data, label) => table(data, ['단어', '발음', '품사', '뜻', '예문', '예문 뜻'], label, entry.id)
    .map(([text, reading, pos, ko, example, exampleKo]) => {
      required(text, reading, pos, ko);
      if (!!example !== !!exampleKo) throw new Error('예문과 예문 뜻을 함께 입력하세요.');
      return { text, reading, pos, ko, example, exampleKo };
    });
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
      phrases: rows('핵심 문장', ['원문', '발음', '한국어']).map(([text, reading, ko]) => {
        required(text, ko); return { text, reading, ko };
      }),
      words: wordRows(content.get('주요 단어'), '주요 단어'), groups, notes: content.get('회화 노트'),
      quizzes: rows('복습', ['질문', '정답']).map(([question, answer]) => {
        required(question, answer); return { question, answer };
      }),
      practice: rows('듣고 답하기', ['상대 대사', '힌트', '예시 답변', '예시 뜻']).map(([text, hint, answer, ko]) => {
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

export const EXPRESSION_LABELS = {
  required: '필수 표현',
  expanded: '확장 표현',
  basic: '기본 대화',
  applied: '응용 대화',
  vocab: '단어',
} as const;

export type ExpressionKind = keyof typeof EXPRESSION_LABELS;
export type Expression = { kind: ExpressionKind; index: number; tl: string; ko: string };
type SearchLesson = {
  id: string;
  vol: number;
  no: number;
  titleKo: string;
  titleTarget: string;
  keywords: string;
  goal: string;
  expressions: (Expression | (Omit<Expression, 'kind'> & { kind: 'practice' }))[];
};

type PreparedText = { text: string; compact: string };
type PreparedExpression = { entry: Expression; target: PreparedText; korean: PreparedText };
type PreparedLesson = {
  lesson: SearchLesson;
  titles: PreparedText[];
  keywords: PreparedText[];
  goal: PreparedText;
  expressions: PreparedExpression[];
};
type ExpressionHit = { lesson: SearchLesson; entry: Expression; score: number };

const TOPICS = [
  {
    topics: ['되묻기', '다시 묻기', '다시 말하기', '다시 말해', '말을 다시 묻기'],
    phrases: ['say that again', 'say the street name again', "didn't catch", 'could you repeat', 'what did you say', "what'd you say"],
  },
  {
    topics: ['정중하게 거절하기', '정중히 거절하기', '정중한 거절', '초대 거절', '초대를 거절하기', '완곡한 거절', '부드러운 거절'],
    phrases: ["I'd love to, but", "I wish I could", "I can't make it", "Maybe next time", 'Thanks for inviting me'],
  },
  {
    topics: ['일정 재확인', '일정 확인', '새 일정 확인', '시간 재확인', '마감일 확인', '일정을 확인'],
    phrases: ['just to confirm', 'are we still', 'does that still work', 'is that still', 'just checking', 'when is it due'],
  },
];

const PRIORITY: Record<ExpressionKind, number> = { required: 4, expanded: 3, basic: 2, applied: 2, vocab: 3 };

function prepare(value: string): PreparedText {
  const normalized = value.normalize('NFKC').toLowerCase().replace(/[’ʼ]/gu, "'");
  const text = normalized.match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu)?.join(' ') ?? '';
  return { text, compact: text.replace(/ /g, '') };
}

function contains(value: PreparedText, phrase: PreparedText): boolean {
  if (!phrase.text) return false;
  if (/[가-힣]/u.test(phrase.text)) return value.compact.includes(phrase.compact);
  return ` ${value.text} `.includes(` ${phrase.text} `);
}

function naturalQuery(query: string) {
  const phrase = prepare(query);
  const parts = /[가-힣]/u.test(phrase.text) ? phrase.text.split(' ').map((text) => {
    const stem = text.replace(/(?:하게|하기|하는|하다|해요|하세요)$/u, '');
    return prepare(/[가-힣]/u.test(text) && stem.length >= 2 ? stem : text);
  }) : [];
  return { phrase, parts };
}

function score(value: PreparedText, query: ReturnType<typeof naturalQuery>): number {
  if (contains(value, query.phrase)) {
    return value.text === query.phrase.text ? 6 : 4;
  }
  return query.parts.length && query.parts.every((part) => contains(value, part)) ? 2 : 0;
}

export function prepareSearchIndex(lessons: SearchLesson[]): PreparedLesson[] {
  return lessons.map((lesson) => ({
    lesson,
    titles: [prepare(lesson.titleKo), prepare(lesson.titleTarget)],
    keywords: lesson.keywords.split(/[,、·]/u).map(prepare),
    goal: prepare(lesson.goal),
    expressions: lesson.expressions
      .filter((entry): entry is Expression => entry.kind !== 'practice')
      .map((entry) => ({ entry, target: prepare(entry.tl), korean: prepare(entry.ko) })),
  }));
}

export function searchExpressions(index: PreparedLesson[], raw: string) {
  const query = naturalQuery(raw);
  const related: { lesson: SearchLesson; score: number }[] = [];
  const expressions: ExpressionHit[] = [];
  if (!query.phrase.text) return { related, expressions };
  const topic = TOPICS.find(({ topics }) => topics.some((value) => prepare(value).compact === query.phrase.compact));
  const aliases = (topic?.topics ?? []).map(naturalQuery);
  const examples = (topic?.phrases ?? []).map(prepare);

  for (const row of index) {
    const titles = [...row.titles, ...row.keywords];
    let relevance = Math.max(0, ...titles.map((value) => score(value, query) * 2), score(row.goal, query));
    for (const alias of aliases) {
      relevance = Math.max(relevance, ...titles.map((value) => score(value, alias)));
    }
    if (relevance) related.push({ lesson: row.lesson, score: relevance });

    const distinct = new Map<string, ExpressionHit>();
    for (const match of row.expressions) {
      const direct = Math.max(score(match.target, query), score(match.korean, query));
      const example = examples.some((value) => contains(match.target, value));
      if (!direct && !example) continue;
      const rank = direct * 10 + PRIORITY[match.entry.kind] + (example && relevance ? 5 : 0);
      const previous = distinct.get(match.target.text);
      if (!previous || rank > previous.score) {
        distinct.set(match.target.text, { lesson: row.lesson, entry: match.entry, score: rank });
      }
    }
    expressions.push(...distinct.values());
  }
  related.sort((a, b) => b.score - a.score);
  expressions.sort((a, b) => b.score - a.score);
  return { related, expressions };
}

let indexRequest: Promise<PreparedLesson[]> | undefined;
export function loadExpressionIndex() {
  indexRequest ??= fetch(`${import.meta.env.BASE_URL}data/expression-index.json`)
    .then(async (response) => {
      if (!response.ok) throw new Error('표현 검색 자료를 불러올 수 없습니다.');
      const lessons: SearchLesson[] = await response.json();
      return prepareSearchIndex(lessons);
    })
    .catch((error) => {
      indexRequest = undefined;
      throw error;
    });
  return indexRequest;
}

// Speak Doc 파싱 결과(content.mjs parseLesson) → 코어가 읽는 Lesson 형태(src/types/lesson.ts)로 변환한다.
// 코어 UI(EngSpeak 파생)는 이 형태만 안다. Doc 형식이 바뀌어도 이 파일만 고친다.

/** Doc의 발음은 `[ … ]`로 감싸 있다. 표시 방식은 앱이 정하므로 바깥 괄호를 벗긴다. */
const bare = (r) => (r ? r.replace(/^\s*[\[［]\s*(.*?)\s*[\]］]\s*$/, '$1') : r);
const turn = ({ speaker, text, reading, ko }) => ({ speaker, tl: text, ko, chunks: [text], ...(reading && { reading: bare(reading) }) });

const vocab = (word) => ({
  term: word.text,
  ipa: bare(word.reading),
  pos: word.pos,
  meaning: word.ko,
  example: word.example,
  translation: word.exampleKo,
  ...(word.etymology && { etymology: word.etymology }),
  ...(word.exampleReading && { exampleReading: word.exampleReading }),
});

export function toLesson(p) {
  return {
    id: p.id,
    vol: p.volume,
    no: p.number,
    level: p.level,
    titleKo: p.title,
    titleTarget: p.nativeTitle,
    goals: { '상황 검색어': p.title, '말하기 목표': p.situation },
    dialogs: [
      { kind: 'basic', turns: p.basic.map(turn) },
      { kind: 'applied', turns: p.applied.map(turn) },
    ],
    core: {
      required: p.phrases.map(({ text, reading, ko }) => ({ tl: text, text, ko, chunks: [text], ...(reading && { reading: bare(reading) }) })),
      expanded: [],
    },
    structure: {},
    vocab: p.words.map(vocab),
    pronunciation: p.notes ?? '',
    review: {
      questions: p.quizzes.map(({ question }, i) => ({ no: i + 1, prompt: question, choices: [] })),
      answers: p.quizzes.map(({ answer }) => answer),
    },
    roleplays: p.practice.map(({ text, hint, answer, ko }, i) => ({ title: `상황 ${i + 1}`, partner: text, hint, example: answer, check: ko })),
  };
}

export const toGroups = (p) => p.groups.map((g) => ({ title: g.name, words: g.words.map(vocab), scope: 'lesson' }));

export function toSearchLesson(l) {
  const ex = [];
  l.core.required.forEach((line, index) => ex.push({ kind: 'required', index, tl: line.text, ko: line.ko }));
  for (const d of l.dialogs) d.turns.forEach((t, index) => ex.push({ kind: d.kind, index, tl: t.tl, ko: t.ko }));
  l.vocab.forEach((w, index) => ex.push({ kind: 'vocab', index, tl: w.term, ko: w.meaning }));
  return { id: l.id, vol: l.vol, no: l.no, titleKo: l.titleKo, titleTarget: l.titleTarget, keywords: l.goals['상황 검색어'], goal: l.goals['말하기 목표'], expressions: ex };
}

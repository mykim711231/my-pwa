export type Turn = { speaker: 'A' | 'B'; tl: string; ko: string; chunks: string[]; /** 발음 표기(가나·병음·IPA 등). Speak Doc의 발음 줄 */ reading?: string };
export type Dialog = { kind: 'basic' | 'applied'; title?: string; turns: Turn[]; context?: string; usage?: string };
export type CoreLine = { tl: string; text: string; ko: string; chunks: string[] };
export type RelatedWord = { entryId: string; relation: string; note?: string };
export type MemoryGroupKind = 'meaning' | 'nuance' | 'synonym' | 'antonym' | 'related' | 'confusable' | 'situation';
export type Vocab = {
  term: string;
  ipa: string;
  pos?: string;
  meaning: string;
  example: string;
  translation: string;
  etymology?: string;
  exampleReading?: string;
  related?: RelatedWord[];
  nuance?: string;
  relation?: string;
};
export type Question = { no: number; prompt: string; choices: { key: string; text: string }[] };
export type Review = { questions: Question[]; answers: string[] };
export type Roleplay = { title: string; partner: string; hint: string; example: string; check: string };
export type Structure = Record<string, string>;
export type StudyPractice = { model: string; answers: string[]; pronunciationTargets: string[] };

export type Lesson = {
  id: string;
  vol: number;
  no: number;
  level: number;
  titleKo: string;
  titleTarget: string;
  goals: Record<string, string>;
  dialogs: Dialog[];
  core: { required: CoreLine[]; expanded: CoreLine[] };
  structure: Structure;
  vocab: Vocab[];
  pronunciation: string;
  studyPractice?: StudyPractice;
  review: Review;
  roleplays: Roleplay[];
};

export type LessonMeta = Pick<Lesson, 'id' | 'vol' | 'no' | 'level' | 'titleKo' | 'titleTarget'>;

export type VocabularyGroup = {
  title: string;
  words: Vocab[];
  kind?: MemoryGroupKind;
  description?: string;
  sourceSubSituationId?: string;
  scope?: 'lesson' | 'series';
};

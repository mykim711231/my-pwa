/** 발음 연습 콘텐츠 타입. 언어 플러그인(pronunciation.ts)이 이 모양을 채운다. */
export type PronunciationRule = { title: string; body: string; examples: { text: string; ko: string }[] };
export type MinimalPair = { a: string; aKo: string; b: string; bKo: string };
export type CountWord = { word: string; count: number; ko: string };
export type PronunciationContent = {
  title: string;
  intro: string;
  rules: PronunciationRule[];
  pairs?: MinimalPair[];
  /** 박자 단위 세기(일본어 모라 등). unit은 "모라"처럼 쓴다. */
  counts?: { unit: string; choices: number[]; words: CountWord[] };
};

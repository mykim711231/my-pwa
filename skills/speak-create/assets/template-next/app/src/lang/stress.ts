/** 표제어 글자 위에 얹는 강세 표시. [start, end)는 표제어 문자열의 UTF-16 위치다. */
export type StressMark = { start: number; end: number; kind: 'short' | 'long' };

/** 강세 모음 표시(독일어 방식). 이 언어에 표기법이 없으면 null을 돌려준다. 언어 플러그인(lang-plugins/<code>/stress.ts)이 덮어쓴다. */
export const stressMarks = (_term: string, _ipa: string | undefined): StressMark[] | null => null;

/** 단어장 화면에 붙일 범례. 표기법이 없으면 null. */
export const STRESS_LEGEND: string | null = null;

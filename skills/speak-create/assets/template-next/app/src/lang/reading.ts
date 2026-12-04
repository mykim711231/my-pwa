import { LANG } from './config';

const strip = (reading: string) => reading.replace(/^[/[]+|[/\]]+$/g, '');

/**
 * 발음 표기를 언어 방식에 맞게 꾸민다.
 * - 'ipa': /…/ 한 번만 감싼다(원본에 슬래시가 있어도 겹치지 않는다).
 * - 'mixed'(러시아어): 문장 읽기는 "로마자 [IPA]" 혼합이라 그대로 두고, 단어 읽기(순수 IPA)만 […]로 감싸 문장 표기와 맞춘다.
 * - 'plain': 가나·병음 등을 그대로 보인다.
 */
export const formatReading = (reading: string, kind: 'sentence' | 'word' = 'sentence'): string => {
  if (LANG.readingStyle === 'ipa') return `/${strip(reading)}/`;
  if (LANG.readingStyle === 'mixed' && kind === 'word') return `[${strip(reading)}]`;
  return reading;
};

/** 읽기가 표제어와 같으면(가타카나 단어 등) 따로 보여 줄 필요가 없다. */
export const hasReading = (reading: string | undefined, term: string | undefined): reading is string => Boolean(reading && reading.trim() && reading.trim() !== (term ?? '').trim());

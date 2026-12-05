/**
 * 발음 연습 콘텐츠(언어 플러그인). 기본은 null이라 /pronunciation 화면은 안내만 보이고 홈 카드는 숨겨진다.
 * 언어별 내용은 이 파일을 교체한다. 예: 일본어는 가나 예외·최소대립쌍·모라 수.
 * 근거 없는 발음 규칙을 만들지 않는다. 출처를 두고 채우며, 검증 전에는 화면에 "원어민 및 전문가 미검증"으로 표시한다.
 */
import type { PronunciationContent } from './pronunciation-types';

export const PRONUNCIATION = null as PronunciationContent | null;

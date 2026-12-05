import type { ListeningTarget } from '../lib/listeningTargets';

/**
 * 듣기·데일리·심화 학습은 기본 대화와 응용 대화를 모두 사용한다.
 * 선택 버튼은 두지 않는다(예전 주소의 ?source= 값도 무시한다).
 */
export function useListeningTarget(): { target: ListeningTarget } {
  return { target: 'combined' };
}

# 단어장 표준 v2 — speak-create 적용 기준

이 문서는 `speak-create`가 생성하는 앱의 단어장 표준이다.
새 앱은 이 기준을 만족해야 하며, 문서만 추가한 상태를 “적용 완료”라고 부르지 않는다.

## 표시 순서

1. 단어 발음 버튼 + 표제어 + 읽기
2. 한글 뜻
3. 어원·한자 풀이 (값이 있을 때만)
4. 다른 뜻 N개 접힘
5. 뜻별 예문: 예문 발음 버튼 + 예문 + 예문 읽기 + 한글
6. 출처
7. 관련 어휘 (값이 있을 때만)

ChinWord는 이 표준의 대상이 아니며, 필순은 ChinWord 별도 트랙에만 둔다. 표준 대상 Speak 5개 앱에는 필순을 넣지 않는다.

## 필수 데이터

```ts
type WordEntry = {
  schemaVersion: 2;
  id: string;
  lang: string;
  headword: string;
  reading: { value: string; kind: 'ipa' | 'pinyin' | 'kana' | 'furigana' };
  audio: AudioRef;                 // 필수
  etymology?: Etymology;          // 선택
  senses: Sense[];                // 1개 이상
  related?: RelatedRef[];         // 선택
  sources: SourceRef[];           // 앱·교재·과·단어 위치
  status: 'draft' | 'approved';
};

type Sense = {
  id: string;
  order: number;
  korean: string;
  partOfSpeech?: string;
  reading?: Reading;
  audio?: AudioRef;               // 뜻별 발음이 다를 때 필수
  etymology?: Etymology;
  examples: Example[];            // 공개 뜻은 1개 이상
};

type Example = {
  id: string;
  text: string;
  reading?: string;
  korean: string;
  audio: AudioRef;                // 필수
};
```

- 공개 단어: 읽기·한글 뜻·단어 음성 필수
- 공개 뜻: 예문 1개 이상·예문 음성·한글 번역 필수
- 음성 생성은 콘텐츠 전문가 검증이 끝난 뒤 마지막에 수행한다.
- 음성이 없는 항목은 `draft`이며 공개하지 않는다.
- 출처 없는 뜻·어원·예문을 추정 생성하지 않는다.
- AI 초안은 사람 전문가 승인 전 `approved`로 바꾸지 않는다.

## 앱별 범위

- 중국어 사전은 앱 간 통합하지 않는다.
- ChinSpeak·ChinTalk·SMCB는 각자의 원본과 출처를 유지한다.
- ChinWord는 현재 표준화 범위에서 제외하고 별도 트랙으로 둔다.
- 공유 범위는 스키마·표시 순서·검증 규칙·음성 포맷이다.
- ID는 `chinspeak:...`, `chintalk:...`, `smcb:...`처럼 네임스페이스를 쓴다. ChinWord는 별도 트랙에서 `chinword:...`를 쓴다.

## 현재 speak-create 템플릿 상태

템플릿은 이제 `id`, `senses`, `source`, `etymology`, `exampleReading`, `status`를 생성하고 단어장 UI에서 순서대로 표시한다. `단어·발음·품사·뜻·예문·예문 뜻` 6열과 새 8열을 모두 읽는다.

아직 템플릿에 없는 것:

- 단어·예문 필수 음성의 실제 생성·검증
- `related`
- `draft`/`approved` 공개 게이트의 강제
- 음성 누락 검증
- 편집 후에도 안정적인 authored ID (현재 ID는 표제어에서 파생됨)

## 적용 완료 조건

아래가 모두 실제 코드에 반영되어야 한다.

- `assets/template/app/scripts/content.mjs`: 표준 필드 파싱·검증
- `assets/template/app/src/data.ts`: V2 타입과 ID
- `assets/template/app/src/App.tsx`: 표준 단어장 UI
- `references/lesson-template.md`: 표준 열과 예시
- `assets/template/app/scripts/build-content.mjs`: 표준 JSON 생성
- `package.speak.json`: `verify:wordbook` 검증
- 음성 생성·검증 경로 또는 명시적인 `draft` 처리

이 조건 전에는 생성된 앱이 표준을 만족한다고 보고하지 않는다.

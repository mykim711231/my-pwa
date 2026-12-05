# 단어장 표준 v2 — speak-create 적용 기준

이 문서는 `speak-create`가 생성하는 앱의 단어장 표준이다.
새 앱은 이 기준을 만족해야 하며, 문서만 추가한 상태를 “적용 완료”라고 부르지 않는다.

## 사전 원본

- 표제어·읽기·뜻·어원의 원본은 각 앱의 `Doc/Dictionary/dict-*.md`다.
- 앱은 빌드 시 md를 JSON으로 변환해 한 번에 로드한다. 런타임에 md를 직접 fetch하지 않는다.
- md 파일은 표제어(`### 표제어 읽기`)와 번호가 붙은 뜻으로 구성한다. 표제어에 공백이 있는 언어는 `### 표제어 | 읽기`를 쓴다.
- 중국어는 병음, 영어는 IPA, 일본어는 요미가나를 읽기로 쓴다.
- 출처(`sources`)에는 교재 과와 함께 참조한 `Doc/Dictionary/dict-*.md` 파일과 표제어 줄을 기록한다.

## 표시 순서

1. 단어 발음 버튼 + 표제어 + 읽기
2. 한글 뜻
3. 어원·한자 풀이 (값이 있을 때만)
4. 다른 뜻 N개 접힘
5. 출처
6. 관련 어휘 (값이 있을 때만)

예문 문장과 예문 음성은 단어장에 표시하지 않는다. ChinWord는 이 표준의 대상이 아니며, 필순은 ChinWord 별도 트랙에만 둔다. 표준 대상 Speak 5개 앱에는 필순을 넣지 않는다.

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
  sources: SourceRef[];           // 교재 과 + Doc/Dictionary 참조
};

type Sense = {
  id: string;
  order: number;
  korean: string;
  partOfSpeech?: string;
  reading?: Reading;
  audio?: AudioRef;               // 뜻별 발음이 다를 때 필수
  etymology?: Etymology;
};
```

- 공개 단어: 읽기·한글 뜻·단어 음성 필수
- 공개 뜻: 한글 뜻 1개 이상 필수
- 예문은 데이터·화면에서 다루지 않는다.
- 전문가 검증 전에도 음성을 생성·배포할 수 있다. 미검증이면 화면에 "원어민 및 전문가 미검증"을 표시한다.
- 단어 음성이 없는 항목은 공개하지 않는다.
- 출처 없는 뜻·어원을 추정 생성하지 않는다.

## 앱별 범위

- 중국어 사전은 앱 간 통합하지 않는다.
- ChinSpeak·ChinTalk·SMCB는 각자의 원본과 출처를 유지한다.
- ChinWord는 현재 표준화 범위에서 제외하고 별도 트랙으로 둔다.
- 공유 범위는 스키마·표시 순서·검증 규칙·음성 포맷이다.
- ID는 `chinspeak:...`, `chintalk:...`, `smcb:...`처럼 네임스페이스를 쓴다. ChinWord는 별도 트랙에서 `chinword:...`를 쓴다.

## 현재 template-next 상태

기준 템플릿은 `assets/template-next`다. 확인된 것:

- `scripts/dictionary.mjs`가 `Doc/Dictionary/dict-*.md`를 `common-words.json`으로 변환한다(예문 없음, 어원 선택).
- `scripts/verify-dict.mjs`가 사전 커버리지를 검사하고, `npm run build`는 `--strict`로 실행한다.
- `scripts/verify-tts.mjs`와 `build-tts.mjs`가 음성 생성·검증 경로다. 음성은 전문가 검증 전에도 만들 수 있고, 미검증 표시를 유지한다.
- `scripts/verify-release.mjs`가 전문가 검증 기록·`ttsVoice`·콘텐츠·사전·패리티·음원을 공개 게이트로 검사한다(전문가 검증 기록은 표시용이며 공개를 막지 않는다).

미확인 또는 아직 없는 것:

- `related` 필드의 데이터·표시
- 단어 음성 누락을 개별 단어 단위로 막는 검증(`verify-tts --all`이 어디까지 보는지 미확인)
- 편집 후에도 안정적인 authored ID (현재 ID는 표제어에서 파생됨)

## 적용 완료 조건

아래가 모두 실제 코드에 반영되어야 한다.

- `assets/template-next/app/scripts/dictionary.mjs`: `Doc/Dictionary` md 파싱
- `assets/template-next/app/scripts/verify-dict.mjs`: 사전 검증
- `assets/template-next/app/src/components/WordSheet.tsx`: 표준 단어 시트 UI (예문 표시 없음)
- `assets/template-next/app/scripts/build-content.mjs`: 표준 JSON 생성
- `assets/template-next/app/scripts/verify-tts.mjs`·`verify-release.mjs`: 음성 검증과 공개 게이트

이 조건 전에는 생성된 앱이 표준을 만족한다고 보고하지 않는다.

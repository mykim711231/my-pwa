# 단어장 형식 기준

`Doc/Dictionary`는 표제어·읽기·뜻·어원·출처·관련어·음성의 원본이다. 앱은 빌드 시 표준 JSON으로 변환하고 런타임에 Markdown을 읽지 않는다.

## Markdown

```text
### 표제어 | 읽기
- 품사: ...
- 뜻:
  1. ...
  2. ...
- 어원: ...
- 출처: vol1-01 / 기본 1
- 관련어: 표제어 | 관계 | 메모
- 상태: approved
```

규칙:

- 표제어와 읽기를 `|`로 구분한다.
- 읽기 종류는 언어별로 고정한다.
  - 중국어: pinyin
  - 일본어: furigana
  - 영어: ipa
- 뜻은 번호를 붙인다.
- 출처는 과 ID와 서브 상황까지 쓴다.
- 예문은 사전에 넣지 않는다.
- `approved`만 공개한다.

## 레코드

```ts
type DictionaryEntry = {
  schemaVersion: 2;
  id: string;
  lang: string;
  headword: string;
  reading: { value: string; kind: 'ipa' | 'pinyin' | 'kana' | 'furigana' };
  audio: { file: string; status: 'ready' };
  senses: Sense[];
  etymology?: { summary: string; kind?: string; source?: string };
  related?: RelatedRef[];
  sources: SourceRef[];
  status: 'approved';
};

type Sense = {
  id: string;
  order: number;
  korean: string;
  partOfSpeech?: string;
  reading?: { value: string; kind: 'ipa' | 'pinyin' | 'kana' | 'furigana' };
  audio?: { file: string; status: 'ready' };
};

type SourceRef = { lessonId: string; subSituationId: string };

type RelatedRef = {
  entryId?: string;
  term?: string;
  relation?: string;
  note?: string;
};
```

필수:

- 표제어
- 읽기
- 한글 뜻 1개 이상
- 단어 음성
- 출처 1개 이상
- approved

## 화면 소비

- 주요 단어 카드: Markdown 주요 단어 + dictionaryId
- 묶음 단어: 그룹 단어 + dictionaryId
- 단어 시트: 표제어·읽기·뜻·어원·출처·관련어
- 사전/단어장 화면: 선택
- 검색: 표제어·읽기·뜻

단어 시트에는 예문을 표시하지 않는다. 예문은 Markdown 주요 단어 카드에 둔다.

## 검증

- 주요 단어·묶음 단어·대화 핵심 단어 커버리지 100%
- 같은 표제어 중복 금지
- 뜻 순서·품사 일관성
- 출처·관련어 참조 유효
- 음성 없는 항목 비공개
- 화면에서 실제 조회
- 사전에만 있고 화면에 없는 항목 금지
- 예외는 `Doc/Dictionary/dict-exceptions.json`에 이유와 승인 기록
- `approved`가 아닌 항목은 공개하지 않음
- 표제어·읽기·뜻·출처·음성 중 하나라도 없으면 실패

명령:

```text
node scripts/check-dictionary-coverage.mjs --root <app>
```

# 단어장 형식 기준

`Doc/Dictionary`는 `Doc/Markdown`의 **기본·응용 대화 전체 단어**를 담는 원본이다.
생성 JSON은 빌드에서 만들고, 원본 Markdown을 직접 고치지 않는다.

## 범위

- 포함: `## 기본 대화`, `## 응용 대화`의 모든 A/B 발화 단어.
- 제외: 제목, `## 상황`, `## 주요 단어`, `## 묶음 단어`, 표 예문, 발음, 한국어 번역.
- 기능어도 포함한다.
- 활용형은 표면형 그대로 표제어로 등록하고 원형을 함께 적는다.

## 파일 분할

```text
Doc/Dictionary/
  dict-0.md      숫자·기호로 시작
  dict-a.md      a / á
  dict-b.md      b
  ...
  dict-z.md      z
  dict-exceptions.json
```

- 표제어 첫 글자의 악센트를 제거해 분할한다. `á→a`, `é→e`, `ñ→n`, `ü→u`.
- 구문은 첫 단어 기준으로 분할한다.
- 한 파일 안에서 표제어가 중복되면 실패한다.
- 예외는 `dict-exceptions.json`에 이유와 함께 기록한다.

## 항목 형식

```markdown
### palabra | /paˈlaβɾa/
- 품사: 명사
- 뜻:
  1. 단어
  2. 말
- 어원: 라틴어 *parabola*
- 출처: 3곳
  - vol1-02 / 기본 대화 1
  - vol1-02 / 응용 대화 1
  - vol3-04 / 기본 대화 2
- 원형: palabra
- 표면형: palabras
- 상태: draft
```

- `뜻:`은 번호 목록이다. 뜻이 여러 개면 모두 저장한다.
- `출처:`는 `volN-NN / 기본 대화 N` 또는 `응용 대화 N`만 허용한다.
- 표·예문·제목 출처를 넣지 않는다.
- 예문 문장을 사전에 넣지 않는다.
- `상태:`는 `draft` 또는 `approved`다.
- AI 초안은 `draft`, 원어민 검수 후에만 `approved`.
- `어원`, `원형`, `표면형`은 확인된 경우에만 넣는다.

## 화면 표시

- 뜻: 첫 번째 뜻만 보여 준다. 2개 이상이면 `뜻 N개` 접기/펼치기로 나머지를 표시한다.
- 출처: `출처 N곳`으로 접어 보여 준다. 펼치면 전체 출처를 표시한다.
- 예문은 단어장 화면에 표시하지 않는다.
- `draft` 항목은 `AI 초안 · 원어민 미검증` 배너 정책을 따른다.

## 검증

파일럿:

```text
node scripts/check-dictionary-coverage.mjs --root <app> --letter a
```

전체:

```text
node scripts/check-dictionary-coverage.mjs --root <app>
```

실패 조건:

- `dialogueTerms=0`
- `dict-*.md` 없음
- 기본·응용 대화 단어 누락
- 표·예문·제목 출처
- 예문 포함
- 읽기·품사·번호 뜻·출처·상태 누락
- 표제어 중복
- 출처 개수와 목록 수 불일치

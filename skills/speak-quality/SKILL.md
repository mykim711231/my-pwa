---
name: speak-quality
description: "Speak 시리즈의 교재와 사전을 생성하고 전수 검수·수정할 때 사용한다. Doc/Markdown 작성 → Doc/Dictionary 전체 단어장 생성 → 구조와 언어 품질 전수 검사·수정 순서를 적용하고, 화면·TTS를 검증한다."
---

# Speak 시리즈 품질 보증

새 Speak 시리즈의 콘텐츠와 화면이 기존 중국어·일본어·영어 시리즈와 같은 품질을 갖도록 강제한다. 앱 생성은 `speak-create`와 `pwa-create`를 사용하고, 이 스킬은 **콘텐츠 계약·화면 계약·사전·TTS·검수·검증**을 담당한다.

## 적용 범위

신규 시리즈의 레슨 콘텐츠는 다음 5개 블록만 사용한다.

1. 상황 1개
2. 기본 대화 탭 — 서브 상황 1~2개
3. 응용 대화 탭 — 서브 상황 1~2개
4. 주요 단어 탭
5. 묶음 단어 탭

다음 콘텐츠는 신규 시리즈에서 제외한다.

- 핵심 문장
- 문장 구조와 바꿔 말하기
- 발음 포인트
- 복습
- 듣고 답하기
- 회화 노트

복습 화면은 유지하되 심화 학습 오답에서 자동 생성한다. 듣고 답하기·역할 연습 화면과 학습 소스 선택 UI는 제거한다.

## 먼저 읽을 것

- `../speak-create/SKILL.md`
- `../speak-create/references/speak-series.md`
- `../speak-create/references/wordbook-standard.md`
- `../speak-create/references/voice-tts.md`
- `../pwa-create/references/pwa-standard.md`
- `references/quality-standard.md`
- `references/language-annotation.md`
- `references/pilot-languages.md`
- `references/multilingual-batch.md`
- `references/screen-parity.md`
- `references/wordbook-format.md`
- `references/all-word-dictionary.md`
- `references/tts-ab.md`
- `references/adversarial-review.md`
- `references/exhaustive-cross-review.md`
- 실제 앱의 `Doc/Markdown`, `Doc/Dictionary`, `app/src/pages`, `app/scripts`

## 절대 규칙

- `Doc/Markdown`이 교재와 수록 어휘의 기준이며 `Doc/Dictionary`는 사전 원본이다. 수정은 해당 Markdown에 반영한다. 생성 JSON·MP3는 직접 고치지 않는다.
- Markdown H2는 `상황`, `기본 대화`, `응용 대화`, `주요 단어`, `묶음 단어`만 허용한다.
- 레슨 탭 순서는 기본 대화 → 응용 대화 → 주요 단어 → 묶음 단어다.
- 기본·응용은 각각 서브 상황 1~2개, 서브 상황마다 A/B 6~8발화다.
- 기본·응용 대화의 모든 A/B 발화 단어와 주요·묶음 단어의 모든 표제어를 등록한다. 제목, 상황 설명, 발음, 번역, 예문은 추출에서 제외한다. 출처는 [단어장 형식 기준](references/wordbook-format.md)에 따라 실제 등장 위치를 기록한다.
- 사전에는 예문을 넣지 않는다. 뜻이 여러 개면 모두 번호로 저장하고, 화면은 첫 뜻만 보여 준 뒤 접기/펼치기로 나머지를 표시한다.
- 출처가 여러 곳이면 화면은 `출처 N곳`으로 접어 표시하고, 펼치면 전체 출처를 보여 준다.
- 활용형은 표면형 그대로 표제어로 등록하고 원형을 함께 적는다. 기능어도 모두 포함한다.
- AI 초안 사전은 `상태: draft`로 두고, 실제 전문가 검수와 공개 필수 조건을 충족한 뒤에만 `approved`로 바꾼다.
- 묶음 단어는 의미·뉘앙스·유의어·반의어·연관어·혼동어·상황 묶음을 포함할 수 있다.
- 제외한 6개 콘텐츠를 교재 Markdown과 학습자 화면에 다시 넣지 않는다. 호환 코드는 예외다.
- 기준은 현재 11개 Speak 앱이다. 스킬과 앱이 어긋나면 앱의 현재 동작을 기준으로 스킬을 고친다.
- 검증 없이 “품질 보장”이라고 보고하지 않는다.
- GitHub 작업 계정은 `mykim711231`을 사용한다.

## Gate 진행

각 Gate를 통과한 뒤 다음으로 넘어간다. 실패 항목은 `Doc/reports/quality-report.md`에 남긴다.

**기초 자료 순서는 모든 언어·권·과에 동일하게 적용한다.**

1. **교재 작성** — 대상 편성의 모든 `Doc/Markdown` 원고를 먼저 작성한다(Gate 2).
2. **전체 사전 생성** — 1단계 원고에서 어휘·출처를 추출해 `Doc/Dictionary/dict-a.md`~`dict-z.md`와 `dict-0.md`를 모두 생성하거나 갱신한다(Gate 3).
3. **전수 검사 및 수정** — 모든 대상 과와 그에 연결된 사전 항목을 검사해 근거가 확인된 오류를 직접 고친다. 원고를 고쳤으면 사전과 출처를 다시 맞추고 두 자동 검사와 수정 항목의 언어 검수를 반복한다(Gate 4).

언어별 발음·표기·격식은 사양에 맞추고, 검수 항목·증거·완료 기준은 공통으로 유지한다. 일부 권·과만 작업할 때는 언어 검수 범위를 보고서에 명시하고, 공용 사전의 누락과 출처는 앱의 전체 원고와 대조한다. 파일럿 결과와 전권 결과를 구분한다.

### Gate 0. 참조 감사

- 기존 앱의 Markdown·사전·화면·TTS를 읽고 `references/reference-audit.md`를 만든다.
- 신규 시리즈와의 의도적 차이를 기록한다.
- 참조 앱의 현재 기능과 제외 항목의 소비처를 확인한다.

### Gate 1. 프로필·언어 사양

- `assets/templates/language-spec.md`를 기준으로 `Doc/language-spec.md`에 문자·발음·강세·격식·문장부호·의미 단위를 확정한다.
- `references/pilot-languages.md`의 위험 항목을 확인한다.
- TTS A/B 화자와 성별을 정한다.
- 권·과 편성과 대상 레벨을 확정한다.

### Gate 2. Markdown

- 편성표에서 대상 과 ID와 파일 목록을 확정하고 `assets/templates/lesson.md`를 기준으로 작성한다. 기존 앱은 현행 파서가 지원하는 원고 형식과 기존 ID를 확인한다.
- H2 5개, 서브 상황 1~2개, A/B 6~8발화를 지킨다.
- 발화마다 `- 발음: [..]`·`- 한국어: ..` 줄을 둔다.
- 상황은 H2 아래 설명 문단이고, 관계·채널·장소·목표는 서브 상황(###)마다 `- 관계:`·`- 채널·장소:`·`- 목표:` 줄로 둔다.
- 주요 단어·묶음 단어(###그룹 2~8개)는 표 `단어|발음|품사|뜻|어원|예문|예문 발음|예문 뜻`이다. 품사·어원은 확실하지 않으면 비운다.
- 기본은 첫 성공, 응용은 조건 변경·문제·해결이다.
- 검증: `node scripts/check-markdown-structure.mjs --root <app>`

### Gate 3. 전체 단어장 생성

Gate 2의 원고를 바탕으로 [전체 단어장 생성 기준](references/all-word-dictionary.md)을 실행한다.

- 27개 파일의 이름과 내용, 중복 없는 표제어, 읽기·한국어 뜻·실제 출처를 [단어장 형식 기준](references/wordbook-format.md)에 맞춘다. 빈 분할 파일은 제목만 둔다.
- 기존 뜻·출처·상태는 교재와 대조하면서 고친다. 근거가 없는 뜻·어원·품사를 채워 넣거나, 확인 없이 기존 즐겨찾기·복습·검색 ID를 바꾸지 않는다.
- 검증(파일럿): `node scripts/check-dictionary-coverage.mjs --root <app> --letter a`
- 검증(전체): `node scripts/check-dictionary-coverage.mjs --root <app>`
- 전체 검사에서 원고 미검출, 필수 파일이나 표제어 누락, 중복, 출처 불일치가 있으면 원인을 고친 뒤 다시 실행한다.

### Gate 4. 전수 검사·수정

- 한국에서 가르치는 현지어 원어민 강사, 언어학자, 한국어↔현지어 전문 통역가의 관점으로 [검수 기준](references/adversarial-review.md)을 적용한다.
- 앱 하나씩 [전수·독립 교차 검수 절차](references/exhaustive-cross-review.md)에 따라 파일·항목 분모와 완료 장부를 먼저 고정한다. 샘플 검토나 작성 AI의 체크리스트를 독립 검수 증거로 대체하지 않는다.
- 모든 대상 과의 발화·발음·번역·단어 카드와 연결된 사전의 읽기·뜻·출처를 대조한다. 원고 구조·편성·사전 파일 목록은 자동 검사하고, 최신 실용회화·문법·뉘앙스·한국어 의미는 문맥과 실제 용례를 읽어 판정한다.
- 확인된 오류를 원본에 직접 반영하고, 변경한 문장의 발음·번역·관련 단어장과 같은 오류가 반복되는 위치까지 재검증한다.
- 대상 목록에 미검사 항목이 있거나 blocker·major 및 중요한 미확인 항목이 남으면 Gate 4를 완료 처리하지 않는다. 실제 검수자 참여 범위와 역할 기반 검토 범위를 각각 기록한다.

### Gate 5. TTS A/B

- 실제 전문가의 언어 검수가 끝난 뒤 최종 원고와 사전을 기준으로 음성을 생성한다.
- A 여성, B 남성을 기본으로 한다.
- A 매니페스트: 대화·주요 단어·묶음 단어.
- B 매니페스트: 대화의 B 발화만.
- 단어 음성은 A 화자로 생성한다.
- 검증: `node scripts/check-tts-coverage.mjs --root <app>`

### Gate 6. 기능 재매핑·빌드

- 검색·플래시카드·복습·TTS가 핵심 문장·패턴 콘텐츠 없이 동작하는지 확인한다.
- 역할 연습·학습 소스 선택·핵심 문장 카드가 학습자 화면에서 제거됐는지 확인한다. 호환 코드(`lesson.core`·`roleplays`·`studyPractice`·`PracticeRedirect`)는 허용한다.
- 검증:
  - `node scripts/check-screen-consumption.mjs --root <app>`
  - `node scripts/check-feature-remap.mjs --root <app>`
  - 앱의 `npm run build`, 타입 검사, 콘텐츠·단어장·PWA 검증

### Gate 7. 화면 패리티

- 홈·학습 경로·표현 검색·학습·설정·레슨·단어장의 순서와 상태를 확인한다.
- 학습은 10분 데일리·심화 학습·심화 학습 복습·편하게 듣기·플래시카드·한글 음성만 둔다.
- 설정은 9개 섹션 순서와 필수 Row를 확인한다(`parity.json` 기준, 음성 선택 셀마다 `들어보기` 포함).
- 레슨 본문에는 탭별 학습 듣기·전체 듣기가 모두 있어야 한다.
- `references/screen-parity.md`를 기준으로 한다.

### Gate 8. 기기 검증

- 콜드·웜 스타트, 오프라인, 업데이트, iPhone 홈 화면 PWA를 확인한다.
- A/B 음성, 단어 시트, 검색 딥링크, 화면 숨김 정지, 백업·복원을 확인한다.
- 결과를 품질 보고서에 남긴다.

## 산출물

- `Doc/language-spec.md`
- `Doc/Markdown/volN/volN_NN_topic.md`
- `Doc/Dictionary/dict-a.md`~`dict-z.md`
- `Doc/Dictionary/dict-0.md`
- `Doc/Dictionary/dict-exceptions.json`
- `Doc/reviews/quality-review.md`
- `Doc/reports/quality-report.md`
- `references/reference-audit.md`

## 보고

`assets/templates/quality-report.md` 형식으로 다음을 보고한다.

- 대상 앱·언어·권·과
- Gate별 통과·실패
- Markdown 구조와 서브 상황 수
- 주요 단어·묶음 단어와 본문 전체 사전 커버리지
- 전체/검수 완료 과·사전 항목 수, 미검사·미확인 건수, 사전 다의어 수, draft/approved 수, 출처 접기 UI 확인
- 검토 이슈와 해결 수
- TTS A/B 커버리지
- 제외 항목 부재 확인
- 빌드·타입·PWA·기기 검증
- 남은 위험과 미검증 항목

## 참고

`pwa-create`는 공통 PWA 전용으로 유지한다. Speak 전용 품질 규칙은 이 스킬과 `speak-create`에 둔다. `speak-create`와 중복되는 앱 생성 기능은 다시 만들지 않는다.

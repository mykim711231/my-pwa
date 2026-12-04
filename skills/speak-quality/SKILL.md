---
name: speak-quality
description: "Speak 시리즈 새 언어·권·과의 콘텐츠·화면·단어장·TTS 품질을 검증한다. 상황 1개, 기본·응용 서브 상황, 주요 단어, 묶음 단어의 5개 블록과 화면 계약, 기본·응용 대화 전체 단어의 dict-a~z/0 사전 커버리지, 다의어·출처 접기, A/B TTS, 제외 항목, 기능 재매핑을 게이트로 확인한다."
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
- 실제 앱의 `Doc/Markdown`, `Doc/Dictionary`, `app/src/pages`, `app/scripts`

## 절대 규칙

- `Doc/Markdown`의 기본·응용 대화와 `Doc/Dictionary`가 원본이다. 생성 JSON·MP3는 직접 고치지 않는다.
- Markdown H2는 `상황`, `기본 대화`, `응용 대화`, `주요 단어`, `묶음 단어`만 허용한다.
- 레슨 탭 순서는 기본 대화 → 응용 대화 → 주요 단어 → 묶음 단어다.
- 기본·응용은 각각 서브 상황 1~2개, 서브 상황마다 A/B 6~8발화다.
- 기본·응용 대화의 모든 A/B 발화에서 고유 단어를 추출해 `dict-a.md`~`dict-z.md`, `dict-0.md`에 등록한다. 제목·상황·주요 단어 표·묶음 단어 표·예문은 사전 추출 범위에서 제외한다.
- 사전 출처는 `volN-NN / 기본 대화 N` 또는 `volN-NN / 응용 대화 N`만 허용한다. 표·예문·제목 출처를 넣지 않는다.
- 사전에는 예문을 넣지 않는다. 뜻이 여러 개면 모두 번호로 저장하고, 화면은 첫 뜻만 보여 준 뒤 접기/펼치기로 나머지를 표시한다.
- 출처가 여러 곳이면 화면은 `출처 N곳`으로 접어 표시하고, 펼치면 전체 출처를 보여 준다.
- 활용형은 표면형 그대로 표제어로 등록하고 원형을 함께 적는다. 기능어도 모두 포함한다.
- AI 초안 사전은 `상태: draft`로 두고, 원어민 검수 후에만 `approved`로 바꾼다.
- 주요 단어·묶음 단어는 레슨 카드용 부분집합이며 사전의 대체 원본이 아니다.
- 묶음 단어는 의미·뉘앙스·유의어·반의어·연관어·혼동어·상황 묶음을 포함할 수 있다.
- 제외한 6개 콘텐츠를 템플릿·데이터·화면·검증에 다시 넣지 않는다.
- 검증 없이 “품질 보장”이라고 보고하지 않는다.
- GitHub 작업 계정은 `mykim711231`을 사용한다.

## Gate 진행

각 Gate를 통과한 뒤 다음으로 넘어간다. 실패 항목은 `Doc/reports/quality-report.md`에 남긴다.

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

- `assets/templates/lesson.md`를 기준으로 작성한다.
- H2 5개, 서브 상황 1~2개, A/B 6~8발화를 지킨다.
- 발화마다 발음·한국어·의미 단위를 둔다.
- 기본은 첫 성공, 응용은 조건 변경·문제·해결이다.
- 검증: `node scripts/check-markdown-structure.mjs --root <app>`

### Gate 3. 본문 전체 단어장

Markdown Gate 직후, 적대적 검토·TTS·빌드 전에 반드시 수행한다. 이 Gate를 건너뛰면 다음 Gate로 넘어가지 않는다.

- 범위: `## 기본 대화`와 `## 응용 대화`의 모든 A/B 발화.
- 제외: 제목, `## 상황`, `## 주요 단어`, `## 묶음 단어`, 표 예문, 발음, 한국어 번역.
- 파일: `Doc/Dictionary/dict-a.md`~`dict-z.md`, `dict-0.md`. 표제어 첫 글자의 악센트를 제거해 분할하고, 숫자·기호는 `dict-0.md`로 보낸다.
- 항목: `### 표제어 | 읽기`, `- 품사:`, `- 뜻:` 번호 목록, `- 어원:`(선택), `- 출처: N곳`과 대화 출처 목록, `- 원형:`/`- 표면형:`(선택), `- 상태: draft|approved`.
- 출처: `volN-NN / 기본 대화 N` 또는 `volN-NN / 응용 대화 N`만 허용한다. 표·예문·제목 출처는 금지한다.
- 예문: 사전에 넣지 않는다.
- 다의어: 모든 뜻을 번호로 저장한다. 화면은 첫 뜻만 보이고, 2개 이상이면 접기/펼치기로 나머지를 표시한다.
- 출처 다수: 화면은 `출처 N곳`으로 접어 표시하고, 펼치면 전체 목록을 보여 준다.
- AI 초안은 `draft`로 저장하고 원어민 검수 후에만 `approved`로 바꾼다.
- 검증(파일럿): `node scripts/check-dictionary-coverage.mjs --root <app> --letter a`
- 검증(전체): `node scripts/check-dictionary-coverage.mjs --root <app>`
- `dialogueTerms=0`, `dict-*.md` 없음, 대화 단어 누락, 금지 출처, 예문 포함은 실패다.

### Gate 4. 적대적 검토

- 원문 언어학자와 스타 강사 역할로 검토한다.
- `references/adversarial-review.md`의 이슈 표를 사용한다.
- blocker·major가 남아 있으면 다음 Gate로 넘어가지 않는다.

### Gate 5. TTS A/B

- A 여성, B 남성을 기본으로 한다.
- A 매니페스트: 대화·주요 단어·묶음 단어.
- B 매니페스트: 대화의 B 발화만.
- 단어 음성은 A 화자로 생성한다.
- 검증: `node scripts/check-tts-coverage.mjs --root <app>`

### Gate 6. 기능 재매핑·빌드

- 검색·플래시카드·복습·TTS가 core/pattern 없이 동작하는지 확인한다.
- 역할 연습·학습 소스 선택·핵심 문장 카드가 제거됐는지 확인한다.
- 검증:
  - `node scripts/check-screen-consumption.mjs --root <app>`
  - `node scripts/check-feature-remap.mjs --root <app>`
  - 앱의 `npm run build`, 타입 검사, 콘텐츠·단어장·PWA 검증

### Gate 7. 화면 패리티

- 홈·학습 경로·표현 검색·학습·설정·레슨·단어장의 순서와 상태를 확인한다.
- 학습은 10분 데일리·심화 학습·심화 학습 복습·편하게 듣기·플래시카드·한글 음성만 둔다.
- 설정은 10개 섹션 순서와 필수 Row를 확인한다.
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
- 사전 다의어 수, draft/approved 수, 출처 접기 UI 확인
- 검토 이슈와 해결 수
- TTS A/B 커버리지
- 제외 항목 부재 확인
- 빌드·타입·PWA·기기 검증
- 남은 위험과 미검증 항목

## 참고

`pwa-create`는 공통 PWA 전용으로 유지한다. Speak 전용 품질 규칙은 이 스킬과 `speak-create`에 둔다. `speak-create`와 중복되는 앱 생성 기능은 다시 만들지 않는다.

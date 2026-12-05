# template-next — Speak 앱 표준 템플릿

`scripts/create-speak-next.mjs`가 이 템플릿으로 앱을 만든다. 현재 11개 Speak 앱이 모두 이 템플릿에서 나왔고, 앱이 기준이다. 구 `assets/template`·`create-speak.mjs`는 폐기 대상이다. 아래 "단계" 항목은 이력이며, 현황은 `speak-create/SKILL.md`를 따른다.

EngSpeak `app/src`에서 추출한 언어 비종속 코어다.

- 언어·앱 값은 `src/lang/config.ts`와 `@@TOKEN@@` 자리표시자에만 있다. 생성기가 course.json으로 채운다.
  토큰: APP_NAME, APP_ID, LANG_KO, LANG_CODE, LANG_EN, LOCALE, VOLUMES, LESSONS, LESSONS_PER_VOLUME, LEVEL_NAMES_JSON, BRAND_COLOR, FONT_TARGET
- 데이터 필드 `en` → `tl`(학습 언어 문장), `titleEn` → `titleTarget`, CSS `font-en` → `font-target`.
- 검증: `tsc --noEmit` 통과(EngSpeak node_modules 정션 사용, 커밋 대상 아님). 코어 언어명 하드코딩 0건(주석 1곳 제외).
- (해결됨, 이력) 단계 2: 데이터 모델이 EngSpeak(12권, 학습 목표/핵심 문장 구조)라서 Speak Doc 형식(8권×20, 상황/기본 대화/응용 대화/주요 단어/묶음 단어)과 맞지 않는다. 어댑터 또는 build-content 재작성이 필요하다.
- (일부 해결, 이력) voiceList PREFERRED 음성 이름은 영어·일본어·중국어 중심, 언어 플러그인(ruby/RTL/폰트) 없음, scripts/·public/ 미이식.

## 단계 2 (어댑터 계층)
- `app/scripts/adapter.mjs`: Speak Doc 파싱 결과(`content.mjs` parseLesson) → 코어 `Lesson` 형태. Doc 형식 변경은 이 파일만 고친다.
- `app/scripts/build-content.mjs`: lessons-meta / lessons-vol{n} / vocabulary-groups / word-index / expression-index / course.json 출력.
- 검증: SpeakGerman Doc 160과(8권) 변환 성공, 출력 JSON이 `types/lesson.ts` 타입과 일치(tsc).
- 매핑: 기본/응용 대화 → dialogs, 핵심 문장 → core.required, 주요 단어 → vocab(발음=ipa 칸), 묶음 단어 → vocabulary-groups, 복습 → review, 듣고 답하기 → roleplays, 회화 노트 → pronunciation. 발음 줄은 `Turn.reading`에 보존(화면 표시는 단계 2b).
- 미완: common-words.json(Doc/Dictionary 변환), ai-glosses.json·offline-audio.json 빈 값 처리, `Turn.reading` 표시, 브라우저 실행 확인, structure/expanded는 빈 값.

## 사전·발음 (단계 2)
- `scripts/dictionary.mjs`: dict-*.md → common-words.json (예문 없음, 어원 선택).
- 새 토큰: `@@READING_STYLE@@`(ipa|plain), `@@READING_LABEL@@`(예: IPA, 가나, 병음). 생성기가 course.json에서 채워야 한다.
- `src/lang/reading.ts`의 `formatReading`이 표기 방식을 결정한다.

## 루비 (단계 2)
- 토큰 `@@RUBY_MODE@@`(none|pinyin|kana), `@@WORD_BREAK@@`(space|segmenter). 예: ja = plain/가나/kana/segmenter, zh = plain/병음/pinyin/segmenter, de = ipa/IPA/none/space.
- `src/lang/ruby.ts`: 발음 줄을 본문에 정렬. 실패 시 null → 별도 발음 줄 표시.

## 단어장·발음 화면 (단계 2b)
- `/dictionary`: `vocabulary-groups.json` 기반 과별 묶음 단어장.
- `/pronunciation`: `src/lang/pronunciation.ts`가 null이면 안내만 표시. 언어 플러그인은 `lang-plugins/<code>/pronunciation.ts`(예: ja)를 복사해 교체.

## verify:parity (단계 3)

`npm run verify:parity`는 `app/scripts/parity.json`의 필수 라우트·파일·설정 섹션·스크립트와 대조한다.
`--reference <기준 앱 app 폴더>`는 EngSpeak·JapanSpeak과 라우트·페이지·설정 섹션 드리프트를, `--generated`는 미치환 토큰을, `--built`는 `public/data` 산출물을 확인한다.
EngSpeak의 TTS·검증 스크립트는 언어 중립 `.mjs`로 이식했다(`course-config.mjs`가 course.json에서 locale·ttsVoice를 읽음). 아이콘 PNG·QR은 생성기가 만든다.

## verify:release — 공개 게이트 (단계 6)

`npm run verify:release`는 음성을 만들지 않고 **공개 가능 여부만** 검사한다. 7개가 모두 통과해야 exit 0이다.

1. 전문가 검증 기록: `Doc/review.json`을 확인한다. 미검증이어도 공개는 막지 않고 화면에 "원어민 및 전문가 미검증"을 표시한다.
2. `Doc/course.json`에 `ttsVoice`(필요하면 `ttsVoiceB`)가 있다.
3. `verify-content` 오류 0.  4. `verify-dict --strict` 누락 0.  5. `verify-parity --generated --built` 불일치 0.
6. `verify-tts --all`: 단어·대화(A/B) 음원이 전부 있다.
7. `npm test`(vitest): 동작 회귀 테스트. 재생 감시(`tts.ts`)·원문→한국어 순서·B 화자 음성, 루비(`ruby.ts`), 따라 말하기 `aria-current`·스크롤, 따라가기 훅, 읽기 표기. 언어 설정은 `src/test/fakeLang.ts`로 대체해 앱마다 같은 결과가 나온다. 실제 기기 동작은 검사하지 않는다.

순서: `ttsVoice` 지정 → `build:tts` → `verify:release`. 전문가 검증 전에도 음성을 만들고 배포할 수 있으며, 검증이 끝나면 `review.json`을 verified로 바꿔 미검증 표시를 없앤다.
`Doc/review.json`은 `build-content`가 `public/data/review.json`으로 복사하고, 화면의 "원어민 및 전문가 미검증" 배너(`DraftBanner`)는 verified일 때만 사라진다. 기록이 없으면 미검증으로 본다.

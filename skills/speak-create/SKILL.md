---
name: speak-create
description: "PWA Speak 생성, 새 Speak 시리즈 앱이나 언어별 회화 학습 PWA를 만드는 요청에 사용한다. Doc/course.json과 교재 Markdown을 준비하고 template-next로 앱을 생성한 뒤 콘텐츠·사전·패리티·공개 게이트로 검증한다."
---

# Speak 시리즈 생성

기준은 현재 11개 Speak 앱(Arabic·Chinese·English·French·German·Indonesian·Japanese·Russian·Spanish·Thai·Vietnamese)이다. 모두 `assets/template-next`와 `scripts/create-speak-next.mjs`로 만들었고, `Doc/course.json`으로 다시 생성하면 `app/`이 실제 앱과 같다(드리프트 0). 앱과 이 스킬이 어긋나면 앱의 현재 동작에 맞춰 스킬을 고친다.

구 `scripts/create-speak.mjs`와 `assets/template`(프로필 JSON·`--plan` 방식)은 **폐기 대상**이다. 새 앱에 쓰지 않는다.

## 절차

1. 프로젝트와 상위 폴더의 `AGENTS.md`를 읽는다. [Speak 공통 기준](references/speak-series.md)과 [단어장 표준 v2](references/wordbook-standard.md)를 함께 읽는다.
2. 새 폴더 `<Speak 폴더>/Doc/course.json`을 만든다(앱 이름 `Speak<Lang>`, `locale`, 브랜드 색 `color`, `volumes[].topics`, 필요하면 `ttsVoice`). 언어 표시 값은 `scripts/lang-presets.json`에서 로캘의 언어 코드로 찾는다. 없는 언어는 먼저 이 파일에 추가한다. 언어별 발음·루비·글꼴이 필요하면 `assets/template-next/lang-plugins/<code>/`를 둔다(현재 de·ja·vi만 있고 나머지는 코어 기본값).
3. 교재 `Doc/Markdown/volN/volN-NN.md`와 사전 `Doc/Dictionary/dict-*.md`를 작성한다. 형식은 `speak-quality`의 Markdown 계약(상황·기본 대화·응용 대화·주요 단어·묶음 단어)을 따른다. [레슨 템플릿](references/lesson-template.md) 참고.
4. 아이콘·QR은 Python Pillow·qrcode가 필요하다(`scripts/make-icons.py`). 없으면 생성이 중단되므로 먼저 설치한다.
5. 앱을 만든다.

```text
node <skills>/speak-create/scripts/create-speak-next.mjs <절대경로>/SpeakGerman [--force]
```

6. 생성된 `app`에서 아래 순서로 검증한다. 하나라도 실패하면 공개하지 않는다.

```text
npm ci
npm run build:content
npm run verify:content
npm run verify:dict
npm run verify:parity -- --generated --built
npm test
npm run build
npm run verify:release
```

`verify:release`는 전문가 검증 기록(`Doc/review.json`, 미검증이어도 막지 않고 화면에 "원어민 및 전문가 미검증" 표시), `ttsVoice`, 콘텐츠·사전·패리티, 음원, 동작 회귀 테스트 7개 게이트를 본다. `npm test`(vitest)는 기기 음성 재생 감시·원문→한국어 순서·B 화자 음성, 루비, 따라 말하기 하이라이트·스크롤, 플래시카드 읽기를 검사한다. 음성은 `npm run build:tts`로 만든다. 전문가 검증 전에도 만들고 배포할 수 있으며, 그때는 화면에 "원어민 및 전문가 미검증"을 표시한다.

7. 콘텐츠 품질은 `speak-quality`(Markdown·사전·TTS·화면 검사 스크립트)로 확인한다. 이 스킬의 `verify:*`는 데이터·파일·화면 구조를, `speak-quality`는 교재 언어 품질을 맡는다.
8. 기기 동작은 자동 검증이 없다. 백그라운드 전환 후 음성·타이머 정지, 콜드·웜 스타트, 오프라인, 업데이트 후 흰 화면 없음을 [기준](references/speak-series.md#학습-재생)에 따라 직접 확인하고 확인한 범위만 보고한다.
9. GitHub 저장소 생성·푸시·Pages 게시가 요청되면 대상 경로의 계정 지침(`mykim711231`)을 따른다.

## 화면 기준(요약)

- 라우트·설정 섹션·필수 파일·스크립트의 기준 원본은 `assets/template-next/app/scripts/parity.json`이다. 설정 섹션은 9개(화면·학습·음성 재생 방식·녹음 음원·오프라인 저장·권별 녹음 음원·음성(TTS)·한국어 뜻 읽기·앱 관리·정보)다.
- 음성 선택 셀(원문 A·대화 B·한국어)마다 같은 셀 안에 `들어보기` 버튼을 둔다.
- 화면을 바꾸면 템플릿을 고치고 `parity.json`·`speak-quality/references/screen-parity.md`를 함께 갱신한 뒤, 11앱에 다시 생성·동기화한다. 앱을 직접 고치지 않는다.

셸 실행 권한이 없는 채팅에서는 `course.json`과 원고 초안을 제공한다. 로컬 파일 생성과 검증 상태는 도구 실행 결과를 기준으로 보고한다.

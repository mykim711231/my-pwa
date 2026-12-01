---
name: speak-create
description: "PWA Speak 생성, 새 Speak 시리즈 앱이나 언어별 회화 학습 PWA를 만드는 요청에 사용한다. 교재 Markdown을 먼저 작성하고 JapanSpeak 기준 화면, 듣기, 묶음 단어, 플래시카드, 백업, PWA 빌드를 생성·검증한다."
---

# Speak 시리즈 생성

1. 프로젝트와 상위 폴더의 `AGENTS.md`를 읽는다. 같은 작업 폴더에 `SPEAK_SERIES.md`가 있으면 해당 규칙을 확인한다. JapanSpeak가 옆에 있으면 화면을 참조한다. [Speak 공통 기준](references/speak-series.md)과 [단어장 표준 v2](references/wordbook-standard.md)를 함께 읽는다.
2. 앱 이름, 언어와 BCP 47 음성 로케일, 발음 표기, GitHub 계정, 권·과 편성을 정한다. 정확한 발음과 번역을 담은 일상 회화 1과, 업무 회화 1과를 준비한다. [프로필 작성법](references/profile.md)과 [독일어 예시](examples/german/profile.json)를 참고한다.
3. 스킬에 포함된 스크립트를 절대 경로로 호출한다. `--plan`으로 예상 파일과 수록 범위를 확인한 뒤, `--plan`을 빼고 새 폴더에 생성한다. [기본 PWA](../pwa-create/references/pwa-standard.md)에 교재와 학습 기능을 추가한다.
4. 빌드나 게시까지 요청되면 생성된 `app`에서 `npm ci`, `npm run verify:content`, `npm run verify:wordbook`, `npm run build`, `npm run verify:pwa`를 실행한다. 초급·업무 과와 학습 기록을 확인한다. [학습 재생 기준](references/speak-series.md#학습-재생)에 따라 백그라운드 전환 뒤 현재 음성, 다음 문장, 타이머가 모두 멈추는지 확인한다. [시작 성능과 업데이트](references/speak-series.md#시작-성능과-업데이트)에 따라 콜드·웜 스타트, 오프라인, 이전 버전 업데이트 후 흰 화면이 없는지 확인하고 실제 검증 범위를 보고한다.
5. 단어장은 [단어장 표준 v2](references/wordbook-standard.md)를 따른다. 현재 템플릿은 V2 데이터·UI 일부를 반영했지만 필수 음성 파이프라인과 공개 게이트가 아직 없다. 그 전에는 생성 앱이 표준을 만족한다고 보고하지 않는다. 추가 변경 시 `content.mjs`, `data.ts`, `App.tsx`, `lesson-template.md`, 검증 스크립트를 함께 수정한다.
6. GitHub 저장소 생성, 푸시, Pages 게시가 요청되면 대상 경로의 계정 지침을 따른다.

```text
node <skills>/speak-create/scripts/create-speak.mjs --profile <절대경로>/profile.json --out <절대경로>/GermanSpeak --plan
```

셸 실행 권한이 없는 채팅에서는 프로필과 원고 초안을 제공한다. 로컬 파일 생성과 검증 상태는 도구 실행 결과를 기준으로 보고한다.

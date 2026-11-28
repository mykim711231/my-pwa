---
name: speak-create
description: "PWA Speak 생성, 새 Speak 시리즈 앱이나 언어별 회화 학습 PWA를 만드는 요청에 사용한다. 교재 Markdown을 먼저 작성하고 JapanSpeak 기준 화면, 듣기, 묶음 단어, 플래시카드, 백업, PWA 빌드를 생성·검증한다."
---

# Speak 시리즈 생성

1. 프로젝트와 상위 폴더의 `AGENTS.md`를 읽는다. 같은 작업 폴더에 `SPEAK_SERIES.md`가 있으면 해당 규칙을 확인한다. JapanSpeak가 옆에 있으면 화면을 참조한다. 플러그인에는 실행에 필요한 [공통 기준](../../docs/speak-series.md)이 포함되어 있다.
2. 앱 이름, 언어와 BCP 47 음성 로케일, 발음 표기, GitHub 계정, 권·과 편성을 정한다. 정확한 발음과 번역을 담은 일상 회화 1과, 업무 회화 1과를 준비한다. [프로필 작성법](../../docs/profile.md)과 [독일어 예시](../../examples/german/profile.json)를 참고한다. 추가 원고는 같은 형식으로 확장한다.
3. 스킬의 플러그인 루트에 있는 스크립트를 **절대 경로**로 호출한다. `--plan`은 예상 파일과 수록 범위를 출력한다. 생성 요청에서 명확한 입력은 그대로 사용하고, 가정이 필요한 일반 선택은 계획에 밝혀 둔다.
4. 계획을 확인한 뒤 `--plan`을 빼고 실행한다. 존재하는 경로에 덮어쓰지 않는다. 실행은 새 프로젝트 문서, 편성표, 두 견본 원고, PWA, GitHub Pages 워크플로를 만든다.
5. 생성된 프로젝트의 `app`에서 `npm ci`, `npm run verify:content`, `npm run build`, `npm run verify:pwa`를 실행한다. 앱 화면에서 초급·업무 과 열기, 듣기와 단어 팝업, 묶음 단어, 플래시카드, 진행 저장을 확인한다. [검증 방법](../../docs/verification.md)에 따라 Chrome 설치, 오프라인 열람과 기존 진도를 유지하는 업데이트도 확인한다. 실제 검증 범위를 보고한다.
6. GitHub 저장소 생성, 푸시, Pages 게시가 요청된 경우 대상 경로의 계정 지침에 맞춰 진행한다.

```text
node <플러그인>/scripts/create-speak.mjs --profile <절대경로>/profile.json --out <절대경로>/GermanSpeak --plan
```

셸 실행 권한이 없는 채팅에서는 프로필과 원고 초안을 제공한다. 로컬 파일 생성과 검증 상태는 도구 실행 결과를 기준으로 보고한다.

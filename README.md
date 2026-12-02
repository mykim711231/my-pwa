# My PWA

한국어 사용자를 위한 PWA 제작 플러그인입니다. 두 생성 스킬이 설치·QR·업데이트·오프라인·설정 템플릿을 공유합니다. Speak 앱의 콘텐츠와 화면은 별도의 품질 검증 스킬로 점검할 수 있습니다.

## 사용

| 스킬 | 요청 예시 | 하는 일 |
| --- | --- | --- |
| [기본 PWA 생성](skills/pwa-create/SKILL.md) | 기본 PWA 생성 독서 기록장 | 앱 홈과 설정, 설치·QR·업데이트·오프라인 |
| [Speak PWA 생성](skills/speak-create/SKILL.md) | PWA Speak 생성 독일어 | 기본 PWA에 JapanSpeak 흐름의 교재·학습·듣기·음성 설정 추가 |
| [Speak 품질 검증](skills/speak-quality/SKILL.md) | SpeakGerman의 1권 1과 품질 검증 | 교재 형식, 사전, A/B 음성, 화면, 빌드와 기기 동작 점검 |

공개 저장소를 클론한 뒤 사용하는 클라이언트에 로컬 마켓플레이스를 등록합니다. Claude Code에서는 `/my-pwa:pwa-create`, `/my-pwa:speak-create`, `/my-pwa:speak-quality`로 호출할 수 있습니다.

## 명령줄 예제

Node.js 22.12 이상에서 저장소 루트 기준으로 실행합니다.

생성 코드, 템플릿, 문서와 예제는 `skills/` 안에 있습니다. 생성 명령에는 Node.js만 필요합니다. 생성한 앱을 개발하거나 빌드할 때 각 앱의 `app` 폴더에서 `npm ci`를 실행합니다.

~~~powershell
node skills/pwa-create/scripts/create-pwa.mjs --profile skills/pwa-create/examples/profile.json --out ../ReadingNotes --plan
node skills/pwa-create/scripts/create-pwa.mjs --profile skills/pwa-create/examples/profile.json --out ../ReadingNotes
Set-Location ../ReadingNotes/app
npm ci
npm run build
npm run verify:pwa
~~~

기본 예제의 HTTPS 주소는 실제 배포 주소로 바꿉니다. Speak를 생성할 때는 저장소 루트에서 다음 명령을 실행합니다.

```powershell
node skills/speak-create/scripts/create-speak.mjs --profile skills/speak-create/examples/german/profile.json --out ../SpeakGerman --plan
node skills/speak-create/scripts/create-speak.mjs --profile skills/speak-create/examples/german/profile.json --out ../SpeakGerman
Set-Location ../SpeakGerman/app
npm ci
npm run verify:content
npm run verify:wordbook
npm run build
npm run verify:pwa
npm run dev
```

`--plan`은 생성 내용을 미리 보여 줍니다. 스크립트는 새 경로에만 생성하며, Git 초기화와 게시 여부는 별도로 정합니다.

## Speak 생성 범위

- `Doc`의 설계서, 편성표, 문법 목차, 과 템플릿, 일상·업무 견본 원고
- 반응형 React PWA, 앱별 진도·설정·복습·플래시카드 저장, 검색·듣기·단어 조회
- 한국어 뜻 읽기, 브라우저 음성, 오프라인 교재, 백업 및 GitHub Pages 워크플로

새 Speak 시리즈는 `SpeakGerman`처럼 `Speak`로 시작하는 앱·저장소 이름을 씁니다. 다국어 배치 기준에는 8개 언어의 이름과 로케일이 정의되어 있으며, 이 저장소는 바로 실행해 볼 수 있는 독일어 프로필과 일상·업무 견본 원고를 제공합니다. [다국어 배치 기준](skills/speak-quality/references/multilingual-batch.md)

과 원고는 상황, 기본 대화, 응용 대화, 주요 단어, 묶음 단어의 다섯 블록으로 구성합니다. 기본·응용 대화는 A/B 화자로 나뉘며 앱 설정에서 화자별 브라우저 음성을 선택할 수 있습니다. 초안 상태는 앱에서 `AI 초안 · 원어민 미검증`으로 표시할 수 있습니다. [과 원고 양식](skills/speak-create/references/lesson-template.md)

현재 템플릿은 단어장 v2의 데이터와 화면 일부를 구현합니다. 필수 음성 파이프라인과 공개 게이트는 아직 구현되지 않았으며, 원어민 감수와 사전 합성 음원은 프로젝트에서 별도로 준비합니다. [단어장 v2 기준](skills/speak-create/references/wordbook-standard.md)

시작 성능은 첫 페인트를 네트워크·무거운 JSON·음성 엔진 초기화에 묶지 않는 것을 기준으로 합니다. 스플래시를 먼저 그리고 콘텐츠는 비동기로 읽으며, 큰 TTS 매니페스트와 `speechSynthesis.getVoices()`는 부팅 경로에서 뺍니다. [시작 성능·부팅 번들 기준](skills/speak-create/references/speak-series.md#시작-성능과-업데이트)

[기본 PWA 프로필과 기준](skills/pwa-create/references/pwa-standard.md) · [Speak 프로필·원고 형식](skills/speak-create/references/profile.md) · [Speak 시리즈 생성 기준](skills/speak-create/references/speak-series.md)

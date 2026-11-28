# My PWA

한국어 사용자를 위한 PWA 제작 플러그인입니다. 두 생성 스킬이 설치·QR·업데이트·오프라인·설정 템플릿을 공유합니다.

## 사용

| 스킬 | 요청 예시 | 생성 범위 |
| --- | --- | --- |
| [기본 PWA 생성](skills/pwa-create/SKILL.md) | 기본 PWA 생성 독서 기록장 | 앱 홈과 설정, 설치·QR·업데이트·오프라인 |
| [Speak PWA 생성](skills/speak-create/SKILL.md) | PWA Speak 생성 독일어 | 기본 PWA에 JapanSpeak 흐름의 교재·학습·듣기·음성 설정 추가 |

공개 저장소를 클론한 뒤 사용하는 클라이언트에 로컬 마켓플레이스를 등록합니다. Claude Code에서는 `/my-pwa:pwa-create`와 `/my-pwa:speak-create` 두 명령을 사용할 수 있습니다.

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
node skills/speak-create/scripts/create-speak.mjs --profile skills/speak-create/examples/german/profile.json --out ../GermanSpeak --plan
node skills/speak-create/scripts/create-speak.mjs --profile skills/speak-create/examples/german/profile.json --out ../GermanSpeak
Set-Location ../GermanSpeak/app
npm ci
npm run verify:content
npm run build
npm run verify:pwa
npm run dev
```

`--plan`은 생성 내용을 미리 보여 줍니다. 스크립트는 새 경로에만 생성하며, Git 초기화와 게시 여부는 별도로 정합니다.

## Speak 생성 범위

- `Doc`의 설계서, 편성표, 문법 목차, 과 템플릿, 일상·업무 견본 원고
- 반응형 React PWA, 앱별 진도·설정·복습·플래시카드 저장, 검색·듣기·단어 조회
- 한국어 뜻 읽기, 브라우저 음성, 오프라인 교재, 백업 및 GitHub Pages 워크플로

포함된 독일어 프로필은 기능 검증용 교재 예시입니다. 편성표의 나머지 과는 원고 준비 상태로 표시됩니다. 원어민 감수와 사전 합성 음원은 프로젝트에서 별도로 준비합니다.

[기본 PWA 프로필과 기준](skills/pwa-create/references/pwa-standard.md) · [Speak 프로필·원고 형식](skills/speak-create/references/profile.md) · [Speak 시리즈 생성 기준](skills/speak-create/references/speak-series.md)

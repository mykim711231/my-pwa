# My PWA

한국어 사용자를 위한 PWA 제작 플러그인입니다. 첫 스킬 `speak-create`는 JapanSpeak의 화면 구성과 Speak 시리즈 학습 흐름을 따르는 회화 앱을 생성합니다.

## 사용

Codex의 스킬 목록이나 Claude Code의 `/my-pwa:speak-create`에서 스킬을 선택하고, 예를 들어 **PWA Speak 생성 독일어**라고 요청하세요. 로컬 실행이 가능한 클라이언트에서 교재와 앱 파일을 생성합니다.

소스에는 호환 클라이언트용 플러그인 및 마켓플레이스 매니페스트가 들어 있습니다. 저장소에 접근할 수 있는 계정으로 클론한 뒤 사용하는 클라이언트에 로컬 마켓플레이스를 등록할 수 있습니다.

## 명령줄 예제

Node.js 22.12 이상에서 저장소 루트 기준으로 실행합니다.

```powershell
node scripts/create-speak.mjs --profile examples/german/profile.json --out ../GermanSpeak --plan
node scripts/create-speak.mjs --profile examples/german/profile.json --out ../GermanSpeak
Set-Location ../GermanSpeak/app
npm ci
npm run verify:content
npm run build
npm run verify:pwa
npm run dev
```

프로필에는 앱·언어·학습 편성과 원고를 적습니다. `--plan`은 생성 내용을 미리 보여 줍니다. 스크립트는 새 경로에만 생성하며, Git 초기화와 GitHub 배포는 생성기와 별도로 실행합니다.

## 생성 범위

- `Doc`의 설계서, 편성표, 문법 목차, 과 템플릿, 일상·업무 견본 원고
- 반응형 React PWA, 앱별 진도·설정·복습·플래시카드 저장, 검색·듣기·단어 조회
- 한국어 뜻 읽기, 브라우저 음성, 오프라인 교재, 백업 및 GitHub Pages 워크플로

포함된 독일어 프로필은 기능 검증용 교재 예시입니다. 편성표의 나머지 과는 원고 준비 상태로 표시됩니다. 원어민 감수와 사전 합성 음원은 프로젝트에서 별도로 준비합니다.

[프로필·원고 형식](docs/profile.md) · [Speak 시리즈 생성 기준](docs/speak-series.md) · [품질 검증](docs/verification.md)

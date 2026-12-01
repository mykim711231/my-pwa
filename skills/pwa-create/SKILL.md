---
name: pwa-create
description: "기본 PWA 생성 요청에 사용한다. 일반 앱의 설치, QR 공유, 업데이트, 오프라인, 화면 표시 설정과 배포 검증을 준비한다. 언어별 Speak 회화 앱은 speak-create를 사용한다."
---

# 기본 PWA 생성

1. 대상 프로젝트의 적용 가능한 AGENTS.md를 확인한다. 앱 ID, 화면에 표시할 이름, 설명, 색상과 HTTPS 배포 주소를 정한다. GitHub Pages를 사용한다면 계정과 저장소 이름을 확인한다. [공통 기준과 프로필 형식](references/pwa-standard.md)을 참고한다.
2. [예제 프로필](examples/profile.json)을 바탕으로 JSON을 작성한다. 스킬에 포함된 생성 명령을 절대 경로로 호출한다. 먼저 --plan으로 출력 경로, 공개 URL, 생성 파일을 확인한다. --plan을 빼고 실행하면 새 폴더에 프로젝트를 생성한다.
3. 생성 자체에는 Node.js만 필요하다. 빌드나 게시가 범위에 포함되면 생성한 app에서 npm ci, npm run build, npm run verify:pwa를 실행한다. 공개 전에는 실제 배포 주소를 가리키는 QR, 설치 안내와 오프라인 화면을 브라우저에서 확인할 수 있다.
4. 시작 성능을 함께 확인한다. 부트 스플래시가 HTML에서 바로 보이는지, precache가 앱 셸과 `offlineFiles`로 제한되는지, 서비스 워커 등록이 첫 렌더를 막지 않는지 확인한다. 콜드·웜·오프라인·업데이트 후 실행을 [공통 기준](references/pwa-standard.md#시작-성능) 순서로 검증한다.
5. 사용자가 지정한 앱 기능은 생성된 홈에 추가한다. 화면·설치·업데이트를 공통 코드에서 가져오고, 작성 중인 폼이나 저장 작업에는 usePwaUpdateBlock을 연결한다. GitHub 게시가 요청되면 대상 경로의 계정 지침을 따른다.

~~~text
node <skills>/pwa-create/scripts/create-pwa.mjs --profile <절대경로>/profile.json --out <절대경로>/ReadingNotes --plan
~~~

셸을 사용할 수 없는 채팅에서는 앱 프로필과 구성안을 제공한다.

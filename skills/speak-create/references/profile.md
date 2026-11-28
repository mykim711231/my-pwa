# Speak 프로필과 원고

[독일어 프로필](../examples/german/profile.json)은 바로 실행할 수 있는 예입니다.

- `name`은 영문자로 시작하고 `Speak`로 끝나는 프로젝트 이름입니다. `language`에는 한국어 언어명, `locale`에는 브라우저 음성의 BCP 47 언어 태그, `pronunciation`에는 IPA·병음·요미가나처럼 실제 쓸 표기를 적습니다.
- `githubOwner`는 생성할 앱의 저장소 계정입니다. `color`는 화면 강조색인 6자리 16진수입니다. `publicUrl`을 생략하면 GitHub Pages 주소를 사용합니다. 별도 HTTPS 주소를 사용한다면 [배포 주소 형식](../../pwa-create/references/pwa-standard.md#앱-프로필)을 참고하세요.
- `volumes`는 배열 순서대로 1권부터 번호를 받습니다. 각 항목에 `level`(1~4), `title`, `topics` 배열을 넣습니다. 과 제목은 이 배열의 순서로 번호를 받습니다.
- `lessons`에는 `id`와 `file`을 적습니다. 예를 들어 `vol4-01`은 4권 1과입니다. 파일은 프로필이 있는 폴더 아래의 Markdown이어야 합니다. 일상·업무 견본으로 각각 한 과를 넣으세요.
- 제목 줄은 `# 한국어 제목 | 외국어 제목`입니다. 한국어 제목은 편성표와 일치해야 합니다. 구역과 테이블 열은 [예시 원고](../examples/german/lessons/cafe.md)와 같습니다. 발음이 없는 문장 칸과 예문이 없는 두 칸은 비워 둘 수 있습니다. 단어에는 읽기와 뜻이 필요합니다. 표 내부의 세로줄은 `&#124;`로 표현합니다.
- 앱 생성 후 새 원고를 `Doc/Markdown/volN/volN-NN.md`에 추가합니다. 편성은 `Doc/course.json`에서 유지하며 변경 후 `npm run sync:curriculum`으로 Markdown 편성표를 다시 만듭니다.

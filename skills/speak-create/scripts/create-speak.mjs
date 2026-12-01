import { readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { curriculum, parseLesson, validateCourse } from '../assets/template/app/scripts/content.mjs';
import { appConfig, json, readJson, runGenerator, scaffold } from '../../pwa-create/scripts/scaffold.mjs';
const lessonPath = ({ id, volume }) => `Doc/Markdown/vol${volume}/${id}.md`;

function readProfile(path) {
  const profilePath = realpathSync(path);
  const base = dirname(profilePath);
  const profile = readJson(profilePath);
  const { lessons: references, ...course } = profile;
  const entries = validateCourse(course);
  if (!Array.isArray(references) || references.length < 2) throw new Error('일상·업무 회화 견본을 입력하세요.');
  const manuscripts = new Map();
  for (const ref of references) {
    const entry = entries.get(ref?.id);
    if (!entry || manuscripts.has(entry.id) || typeof ref.file !== 'string' || !ref.file.endsWith('.md') || isAbsolute(ref.file)) {
      throw new Error('과 ID, 중복 또는 원고 경로를 확인하세요.');
    }
    const file = realpathSync(resolve(base, ref.file));
    const rel = relative(base, file);
    if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error('원고는 프로필 폴더 안에 있어야 합니다.');
    const body = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    parseLesson(body, entry);
    manuscripts.set(entry.id, body.endsWith('\n') ? body : body + '\n');
  }
  const levels = new Set([...manuscripts.keys()].map((id) => entries.get(id).level));
  if (!levels.has(1) || ![3, 4].some((level) => levels.has(level))) throw new Error('Lv.1 일상 회화와 Lv.3 또는 Lv.4 업무 회화 견본이 필요합니다.');
  return { course, entries, manuscripts };
}

function planFiles({ course, entries, manuscripts }) {
  const guide = readFileSync(new URL('../references/speak-series.md', import.meta.url), 'utf8');
  const { name: title, language, locale, pronunciation, githubOwner } = course;
  const config = appConfig({ ...course, id: title, description: language + ' 회화 PWA' }, ['data/course.json']);
  const { publicUrl, basePath } = config;
  const files = scaffold(config, fileURLToPath(new URL('../assets/template/', import.meta.url)));
  files.set('AGENTS.md', `# ${title} 작업 안내\n\n- [PWA 공통 기준](Doc/PWA_STANDARD.md), [시리즈 공통 기준](Doc/SPEAK_SERIES.md)과 [설계서](Doc/_design.md)를 먼저 확인합니다.\n- 교재 원본은 Doc/Markdown입니다. 과 ID를 유지하고 생성 데이터는 스크립트로 갱신합니다.\n- GitHub 작업 계정은 ${githubOwner}입니다. 상위 AGENTS.md가 있는 환경에서는 해당 지침도 따릅니다.\n`);
  files.set('Doc/SPEAK_SERIES.md', guide);
  files.set('Doc/course.json', json(course));
  files.set('Doc/curriculum.md', curriculum(course, entries, new Set(manuscripts.keys())));
  files.set('Doc/_design.md', `# ${title} 설계\n\n- 대상 언어는 ${language}이며 음성 로케일은 ${locale}입니다.\n- 발음 표기는 ${pronunciation}입니다.\n- 기본 학습 화면은 JapanSpeak 흐름을 따릅니다. 브라우저 원문 음성과 한국어 음성의 속도를 따로 설정합니다.\n- 배포 경로는 ${publicUrl} 입니다. 진도와 설정은 이 앱의 로컬 저장 키를 사용합니다.\n- 현재 교재는 견본 ${manuscripts.size}과이며 전체 편성은 ${entries.size}과입니다.\n\n[전체 편성표](curriculum.md) · [시리즈 공통 기준](SPEAK_SERIES.md)\n`);
  files.set('Doc/Grammar/README.md', '# 문법 목차\n\n| ID | 문형과 말하기 목표 | 관련 과 |\n|---|---|---|\n\n새 문형을 추가하면 과의 회화 노트에서 관련 문장을 연결하세요.\n');
  files.set('Doc/voice-tts.md', readFileSync(new URL('../references/voice-tts.md', import.meta.url), 'utf8'));
  files.set('Doc/Markdown/_template.md', readFileSync(new URL('../references/lesson-template.md', import.meta.url), 'utf8'));
  for (const [id, body] of manuscripts) files.set(lessonPath(entries.get(id)), body);
  files.set('README.md', `# ${title}\n\n${language} 회화 학습 PWA입니다. [편성표](Doc/curriculum.md)에 수록 범위가 있습니다.\n\nNode.js 22.12 이상에서 \`app\`으로 이동한 뒤 \`npm ci\`, \`npm run verify:content\`, \`npm run build\`, \`npm run verify:pwa\`를 실행합니다. 개발 서버는 \`npm run dev\`로 시작하고 주소의 ${basePath} 경로를 엽니다.\n\n새 원고를 추가할 때는 Doc/course.json의 과 제목과 [템플릿](Doc/Markdown/_template.md)을 맞춘 뒤 \`npm run sync:curriculum\`을 실행합니다.\n\nGitHub Pages에 게시하려면 저장소 이름을 ${title}로 정하고 Pages 소스로 GitHub Actions를 선택하세요. 별도 도메인을 입력했다면 Pages에도 같은 주소를 설정합니다. 생성된 워크플로는 main에서 빌드와 배포를 실행합니다. 교재 메타는 설치 시 저장되고 본문은 처음 연 뒤 런타임 캐시되므로, 오프라인 열람은 해당 과를 한 번 연 뒤 확인합니다. 음성 재생은 기기나 브라우저의 음성 지원에 따릅니다.\n`);
  return files;
}

runGenerator('create-speak', (profilePath) => {
  const profile = readProfile(profilePath);
  return {
    files: planFiles(profile),
    details: { name: profile.course.name, lessons: profile.manuscripts.size, planned: profile.entries.size },
  };
});

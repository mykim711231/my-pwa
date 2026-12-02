import { join } from 'node:path';
import { options, read, report, walk } from './lib.mjs';

const args = options();
const roots = [join(args.root, 'app', 'src'), join(args.root, 'app', 'scripts')];
const files = roots.flatMap((dir) => walk(dir)).filter((path) => /\.(ts|tsx|mts|cts|js|jsx|mjs)$/.test(path));
const text = files.map((path) => read(path)).join('\n');
const errors = [];
const warnings = [];
const details = { files: files.length, forbidden: 0, required: 0 };

const forbidden = [
  ['lesson.core', '핵심 문장 데이터'],
  ['lesson.patterns', '핵심 문장 패턴'],
  ['lesson.structure', '문장 구조'],
  ['lesson.pronunciation', '발음 포인트'],
  ['lesson.review', '저작 복습'],
  ['lesson.roleplays', '역할 연습'],
  ['lesson.studyPractice', '역할 연습'],
  ['lesson.notes', '회화 노트'],
  ['roleplays', '역할 연습'],
  ['studyPractice', '역할 연습'],
  ['PracticeRedirect', '역할 연습 라우트'],
  ['/practice', '역할 연습 라우트'],
  ['StudySourceSelector', '학습 소스 선택'],
  ['STUDY_SOURCES', '학습 소스 정의'],
];

for (const [token, label] of forbidden) {
  if (text.includes(token)) {
    details.forbidden++;
    errors.push(`${label} 의존성이 남아 있습니다: ${token}`);
  }
}

const study = join(args.root, 'app', 'src', 'pages', 'StudyPage.tsx');
if (files.includes(study)) {
  const page = read(study);
  for (const label of ['10분 데일리', '심화 학습', '심화 학습 복습', '편하게 듣기', '플래시카드', '한글 음성']) {
    if (page.includes(label)) details.required++;
    else errors.push(`학습 화면에 '${label}'이 없습니다.`);
  }
} else {
  warnings.push('StudyPage.tsx를 찾지 못했습니다.');
}

const settings = join(args.root, 'app', 'src', 'pages', 'SettingsPage.tsx');
if (files.includes(settings)) {
  const page = read(settings);
  for (const label of ['화면', '학습', '플래시카드', '음성', '한국어', '업데이트', '백업', '용량', '도움말']) {
    if (page.includes(label)) details.required++;
    else errors.push(`설정 화면에 '${label}' 섹션이 없습니다.`);
  }
} else {
  warnings.push('SettingsPage.tsx를 찾지 못했습니다.');
}

report('기능 재매핑 검증', errors, warnings, details);

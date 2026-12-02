import { join } from 'node:path';
import { exists, h2s, markdownFiles, options, read, report, walk } from './lib.mjs';

const args = options();
const srcDir = join(args.root, 'app', 'src');
const errors = [];
const warnings = [];
const details = { sourceFiles: 0, required: 0, forbidden: 0 };

const sourceFiles = walk(srcDir).filter((path) => /\.(ts|tsx|js|jsx)$/.test(path));
const text = sourceFiles.map((path) => read(path)).join('\n');
details.sourceFiles = sourceFiles.length;

const required = [
  ['기본 대화', '레슨 기본 대화'],
  ['응용 대화', '레슨 응용 대화'],
  ['주요 단어', '주요 단어 탭'],
  ['묶음 단어', '묶음 단어 탭'],
  ['10분 데일리', '학습 데일리'],
  ['심화 학습', '학습 심화'],
  ['심화 학습 복습', '학습 복습'],
  ['편하게 듣기', '학습 편하게 듣기'],
  ['플래시카드', '학습 플래시카드'],
  ['한글 음성', '한글 음성 토글'],
  ['화자 분리', 'A/B 화자 분리'],
  ['단일', 'A/B 단일 옵션'],
  ['기기 음성', '기기 음성 모드'],
  ['학습 경로', '경로 화면'],
  ['표현 검색', '검색 화면'],
  ['설정', '설정 화면'],
  ['업데이트', '업데이트 설정'],
  ['백업', '백업 설정'],
  ['도움말', '도움말'],
  ['학습 듣기', '탭별 학습 듣기'],
  ['전체 듣기', '탭별 전체 듣기'],
];

for (const [token, label] of required) {
  if (text.includes(token)) details.required++;
  else errors.push(`${label} 토큰이 앱 소스에 없습니다: ${token}`);
}

const forbidden = [
  ['핵심 문장', '핵심 문장 콘텐츠'],
  ['문장 구조', '문장 구조 콘텐츠'],
  ['발음 포인트', '발음 포인트 콘텐츠'],
  ['듣고 답하기', '듣고 답하기 콘텐츠'],
  ['회화 노트', '회화 노트 콘텐츠'],
  ['StudySourceSelector', '학습 소스 선택 UI'],
  ['roleplays', '역할 연습 데이터'],
  ['studyPractice', '역할 연습 데이터'],
  ['lesson.core', '핵심 문장 데이터 의존'],
  ['lesson.patterns', '핵심 문장 패턴 의존'],
  ['lesson.structure', '문장 구조 의존'],
  ['lesson.pronunciation', '발음 포인트 의존'],
  ['lesson.review', '저작 복습 의존'],
];

for (const [token, label] of forbidden) {
  if (text.includes(token)) {
    details.forbidden++;
    errors.push(`${label}가 앱 소스에 남아 있습니다: ${token}`);
  }
}

for (const file of markdownFiles(args.root)) {
  const names = h2s(read(file));
  for (const name of names) {
    if (forbidden.some(([token]) => name.includes(token))) errors.push(`${file}: 제외 대상 H2가 있습니다: ${name}`);
  }
}

const mapPath = join(args.root, 'Doc', 'screen-source-map.md');
if (!exists(mapPath)) {
  warnings.push('Doc/screen-source-map.md가 없습니다. 화면-소스 매핑을 남기세요.');
} else {
  const map = read(mapPath);
  for (const name of ['상황', '기본 대화', '응용 대화', '주요 단어', '묶음 단어']) {
    if (!map.includes(name)) errors.push(`screen-source-map.md에 '${name}' 매핑이 없습니다.`);
  }
}

report('화면 소비 검증', errors, warnings, details);

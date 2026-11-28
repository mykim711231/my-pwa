import { appConfig, readJson, runGenerator, scaffold } from './scaffold.mjs';

runGenerator('create-pwa', (profilePath) => {
  const input = readJson(profilePath);
  const config = appConfig(input);
  const { id, name, description, publicUrl, basePath, githubOwner } = config;
  const files = scaffold(config);
  files.set('AGENTS.md', `# ${name} 작업 안내\n\n- [PWA 공통 기준](Doc/PWA_STANDARD.md)을 확인합니다.\n- 배포 주소와 매니페스트 범위는 app/pwa.json에서 관리합니다.\n${githubOwner ? `- GitHub 작업 계정은 ${githubOwner}입니다. 상위 AGENTS.md 지침도 따릅니다.\n` : ''}`);
  files.set('README.md', `# ${name}\n\n${description ? description + '\n\n' : ''}배포 주소는 ${publicUrl}입니다.\n\nNode.js 22.12 이상에서 \`app\`으로 이동한 뒤 \`npm ci\`, \`npm run dev\`를 실행하고 주소의 \`${basePath}\` 경로를 엽니다. 배포 전에는 \`npm run build\`, \`npm run verify:pwa\`를 실행합니다.\n\n${githubOwner ? `GitHub Pages에 게시하려면 ${githubOwner}/${id} 저장소의 Pages 소스로 GitHub Actions를 선택합니다. 별도 도메인을 입력했다면 Pages에도 같은 주소를 설정합니다.\n` : `\`app/dist\`를 HTTPS 정적 호스팅의 \`${basePath}\` 경로에 게시합니다.\n`}\n[공통 기능과 검증 방법](Doc/PWA_STANDARD.md)\n`);
  return { files, details: { name, id, publicUrl } };
});

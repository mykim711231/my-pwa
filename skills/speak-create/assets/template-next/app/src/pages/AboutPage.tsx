import { Link } from 'react-router-dom';
import DraftBanner from '../components/DraftBanner';

export default function AboutPage() {
  return (
    <main className="p-4 pb-24 text-sm leading-relaxed">
      <DraftBanner className="mb-3" detail="원어민 검수 전 초안입니다." />
      <Link to="/settings" className="text-slate-500">← 설정</Link>
      <h1 className="my-2 text-xl font-bold">콘텐츠 출처 및 이용 안내</h1>
      <p>본 앱의 @@LANG_KO@@ 회화·어휘·발음 설명은 학습용으로 제공됩니다. 학습 목적의 무료 앱이며 앱 코드는 MIT 라이선스입니다.</p>
      <p className="mt-2">음성은 기기 음성과 브라우저가 제공하는 온라인 음성을 사용합니다. 오프라인에서 기기 음성을 쓰려면 운영체제에 @@LANG_KO@@ 음성팩이 설치되어 있어야 합니다.</p>
      <h2 className="mt-4 font-semibold">개인정보</h2>
      <p>학습 기록은 이 기기에만 저장되며 외부 서버로 전송하지 않습니다. 기기를 바꾸기 전에 설정에서 백업해 두세요.</p>
    </main>
  );
}

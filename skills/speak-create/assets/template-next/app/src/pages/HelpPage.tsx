import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { isIOS } from '../lib/inapp';
import { SERIES, isCurrentSeriesApp } from '../lib/series';

const L = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="text-brand font-semibold underline">{children}</Link>
);

function Section({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return (
    <section className="card space-y-2">
      <h2 className="font-bold inline-flex items-center gap-2"><Icon name={icon} size={18} className="text-brand" />{title}</h2>
      <div className="space-y-2 text-sm text-slate-700">{children}</div>
    </section>
  );
}

export default function HelpPage() {
  const me = SERIES.find(isCurrentSeriesApp);
  return (
    <main className="p-4 pb-24 space-y-3">
      <Link to="/" className="text-sm text-slate-500">← 홈</Link>
      <h1 className="text-xl font-bold">도움말</h1>

      <Section title="앱 설치" icon="download">
        <p>브라우저 메뉴에서 <b>홈 화면에 추가</b>를 선택하면 앱처럼 열 수 있어요.</p>
        <p>{isIOS() ? 'Safari 하단의 공유(↑) → 홈 화면에 추가를 선택하세요.' : 'Chrome 메뉴 → 홈 화면에 추가를 선택하세요.'}</p>
        <p className="text-xs text-slate-500">카카오톡·네이버 같은 앱 내부 브라우저에서는 설치와 음성 재생이 제한될 수 있어요.</p>
      </Section>

      <Section title="학습 방법" icon="book">
        <p>과를 열어 대화를 듣고, 주요 단어를 익힌 뒤 대사를 따라 말해 보세요.</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><L to="/path">학습 경로</L>에서 권·과를 고릅니다.</li>
          <li><L to="/study">학습</L>에서 10분 데일리·심화 학습·복습을 이어갑니다.</li>
          <li><L to="/flashcards">플래시카드</L>로 단어와 문장을 반복합니다.</li>
        </ul>
      </Section>

      <Section title="음성" icon="speaker">
        <p><L to="/settings">설정</L>에서 기기 음성과 녹음 음성을 고를 수 있어요.</p>
        <p><b>Google ... · 온라인</b> 음성은 브라우저가 제공하며 인터넷 연결이 필요해요. 오프라인에서는 기기에 설치된 음성팩만 사용할 수 있어요.</p>
        <p>음성이 들리지 않으면 기기 설정에서 @@LANG_KO@@ 음성팩을 설치한 뒤 앱을 다시 열어 주세요.</p>
        <p>iPhone은 웹에 언어당 음성 1개만 노출될 수 있어요. 설치한 다른 음성은 앱에 보이지 않을 수 있으니, 더 자연스러운 발음은 녹음 음성을 사용하세요.</p>
        <p>녹음 음성은 항상 준비된 A/B 음원을 서로 다른 목소리로 재생해요. 기기 음성은 <L to="/settings">설정</L>에서 화자 분리(권장)를 고르면 A와 다른 음성을 B에 배정하고, 단일 음성을 고르면 B도 A 음성으로 재생해요. 음성이 1개뿐이면 한 목소리로 재생됩니다. iPhone은 보통 한 목소리만 제공해요.</p>
        {me && (
          <details className="rounded-xl border border-slate-200 bg-white p-3">
            <summary className="cursor-pointer font-semibold">PC(Windows 11)에서 {me.langKo} 음성 추가</summary>
            <div className="mt-2 space-y-2 text-xs text-slate-600">
              <p><b>설정 → 시간 및 언어 → 언어 및 지역 → 기본 설정 언어 → 언어 추가</b>에서 <b>{me.windowsLang}</b>를 검색해 추가하세요.</p>
              <p>Windows와 Microsoft Store 앱을 한국어로 계속 쓰려면 한국어를 기본 설정 언어 맨 위에 두고, 추가하는 언어의 <b>Windows 표시 언어로 설정</b> 옵션은 해제하세요. 국가 또는 지역은 기존 설정을 유지하면 돼요.</p>
              <p>음성 로케일: <code>{me.windowsLocale}</code>. 설치 후 브라우저를 다시 열면 설정의 기기 음성 목록에 나타나요. 보이지 않으면 <L to="/settings">설정</L>에서 녹음 음성을 선택하세요.</p>
            </div>
          </details>
        )}
      </Section>

      <Section title="업데이트·저장" icon="settings">
        <p>새 버전은 자동으로 확인해요. 준비되면 화면 위에 업데이트 안내가 나타납니다.</p>
        <p>학습 기록은 이 기기에만 저장돼요. 기기를 바꾸기 전에 <L to="/settings">설정</L>에서 백업해 두세요.</p>
      </Section>
    </main>
  );
}

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import VoiceHelp from '../components/VoiceHelp';
import { isIOS, openInChromeUrl } from '../lib/inapp';
import { LANG } from '../lang/config';
import { SERIES, isCurrentSeriesApp } from '../lib/series';
import { feedbackUrl } from '../lib/feedback';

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

/** 도움말은 메뉴 설명이 아니라 "하고 싶은 일·막힌 일" 순서로 둔다. */
export default function HelpPage() {
  const me = SERIES.find(isCurrentSeriesApp);
  const lang = LANG.nameKo;
  const reportUrl = feedbackUrl('/help');
  return (
    <main className="p-4 pb-24 space-y-3">
      <Link to="/" className="text-sm text-slate-500">← 홈</Link>
      <h1 className="text-xl font-bold">도움말</h1>

      <Section title="처음 시작하기" icon="play">
        <p>홈의 큰 버튼 3개로 시작하세요.</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><b>이어서 배우기</b>: 마지막으로 공부한 과를 열어요. 그 과를 끝냈으면 다음 과를 열어요.</li>
          <li><b>교재 목차</b>: 권·과를 직접 골라요. <L to="/path">교재 목차 열기</L></li>
          <li><b>편하게 듣기</b>: 켜 두기만 하면 대화를 차례로 들려줘요.</li>
        </ul>
        <p>단어를 누르면 뜻과 발음을 볼 수 있어요. 문장 옆 이해도 표시를 해 두면 <L to="/study">학습</L>의 복습에서 다시 볼 수 있어요.</p>
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-2 text-amber-900"><b>원어민 및 전문가 미검증</b>: 이 교재는 원어민 검수 전 초안이에요. 표현·격식·문화 적절성은 아직 검증되지 않았어요.</p>
      </Section>

      <Section title="소리가 안 나요" icon="speaker">
        <ol className="list-decimal pl-5 space-y-1">
          <li>휴대폰 음량을 올리고 무음(매너) 모드를 꺼 주세요.</li>
          <li><L to="/settings">설정</L> → 소리 → 목소리 종류에서 <b>녹음 음성</b>을 골라 보세요. 기기에 {lang} 음성이 없어도 들을 수 있어요.</li>
          <li>녹음 음성인데도 안 나면 인터넷 연결을 확인하세요. 인터넷 없이 들으려면 설정의 <b>인터넷 없이 듣기</b>에서 음원을 미리 저장해 두세요.</li>
          <li>카카오톡·네이버 같은 앱 안에서 열었다면 {isIOS() ? 'Safari' : 'Chrome'}에서 다시 열어 주세요. 앱 안 브라우저는 소리가 제한될 수 있어요.</li>
        </ol>
      </Section>

      <Section title="편하게 듣기" icon="headphones">
        <p>마지막으로 들은 과부터 이어서 들려줘요. 한국어 뜻을 먼저 읽고 {lang} 문장을 읽어요. 한국어 뜻 읽기는 <L to="/settings">설정</L>에서 끌 수 있어요.</p>
        <p><b>화면 잠금</b>을 켜면 주머니 속에서 화면이 눌려도 재생이 바뀌지 않아요. 풀 때는 안내에 나온 버튼을 길게 누르세요.</p>
        <p>화면이 꺼지면 재생이 멈출 수 있어요. 화면을 켜 둔 상태로 들어 주세요.</p>
      </Section>

      <Section title="기기를 바꿀 때" icon="repeat">
        <p>학습 기록은 서버 없이 이 기기에만 저장돼요. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 <L to="/settings">설정</L> → <b>기록 백업</b>에서 백업 파일을 만들고, 새 기기에서 그 파일로 복원하세요.</p>
      </Section>

      <Section title="앱으로 설치하기" icon="download">
        <p>{isIOS() ? 'Safari 하단의 공유(↑) → 홈 화면에 추가를 고르세요.' : 'Chrome 메뉴(⋮) → 홈 화면에 추가(또는 앱 설치)를 고르세요.'} 그러면 홈 화면에서 앱처럼 열 수 있어요.</p>
        <p>새 버전은 자동으로 확인해요. 준비되면 화면 위에 업데이트 안내가 나와요.</p>
        <p className="text-xs text-slate-500">카카오톡·네이버 같은 앱 안 브라우저에서는 설치가 안 될 수 있어요.{!isIOS() && <> <a className="text-brand underline" href={openInChromeUrl(window.location.href)}>Chrome에서 열기</a></>}</p>
      </Section>

      <Section title="목소리 자세히" icon="settings">
        <p><b>녹음 음성</b>은 미리 만들어 둔 음원이라 어느 기기에서나 같은 목소리로 들리고, 대화의 두 사람을 서로 다른 목소리로 들려줘요.</p>
        <p><b>기기 음성</b>은 휴대폰·PC에 설치된 {lang} 음성으로 읽어요. 음성팩에 따라 인터넷이 필요할 수 있고, 목소리가 1개뿐이면 두 사람을 같은 목소리로 읽어요. iPhone은 웹에서 언어당 목소리 1개만 보여요.</p>
        <p>기기 음성을 쓰려면 아래 경로에서 {lang} 음성을 설치한 뒤 앱을 다시 열어 주세요.</p>
        <VoiceHelp />
        {me && (
          <details className="rounded-xl border border-slate-200 bg-white p-3">
            <summary className="cursor-pointer font-semibold">Windows에서 음성 목록에 {me.langKo}가 없을 때</summary>
            <div className="mt-2 space-y-2 text-xs text-slate-600">
              <p><b>설정 → 시간 및 언어 → 언어 및 지역 → 언어 추가</b>에서 <b>{me.windowsLang}</b>를 검색해 추가하세요.</p>
              <p>Windows를 한국어로 계속 쓰려면 추가하는 언어의 <b>Windows 표시 언어로 설정</b>은 해제하세요.</p>
              <p>음성 로케일: <code>{me.windowsLocale}</code>. 설치 후 브라우저를 다시 열면 기기 음성 목록에 나타나요.</p>
            </div>
          </details>
        )}
      </Section>

      {reportUrl && (
        <Section title="틀린 표현·오류 알려주기" icon="flag">
          <p>이 교재는 아직 검수 중이에요. 어색한 표현, 틀린 뜻·발음, 소리 문제를 알려 주시면 고쳐서 반영할게요.</p>
          <p>어느 권·과의 어떤 문장인지 함께 적어 주세요. 이름·연락처 같은 개인 정보는 적지 않아도 돼요.</p>
          <a href={reportUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-brand px-4 py-2 font-semibold text-brand">
            <Icon name="flag" size={16} /> 오류 알려주기(Google 폼)
          </a>
        </Section>
      )}
    </main>
  );
}

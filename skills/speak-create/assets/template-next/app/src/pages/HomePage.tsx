import { LANG } from '../lang/config';
import DraftBanner from '../components/DraftBanner';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PRONUNCIATION } from '../lang/pronunciation';
import Icon from '../components/Icon';
import InviteQrModal from '../components/InviteQrModal';
import VoiceSetupBanner from '../components/VoiceSetupBanner';
import { isInAppBrowser, isIOS, isStandalone } from '../lib/inapp';
import { LEVEL_NAMES, loadMeta } from '../lib/contentLoader';
import { streak, today, useProgressStore } from '../stores/useProgressStore';
import { useReviewStore } from '../stores/useReviewStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import type { LessonMeta } from '../types/lesson';

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';
const cardLink = `${card} flex items-center gap-3 p-4`;
const LEVEL_ICONS = ['book', 'map', 'target', 'mic'];

export default function HomePage() {
  const [meta, setMeta] = useState<LessonMeta[]>([]);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const appUrl = `${window.location.origin}${import.meta.env.BASE_URL}`;
  const inApp = isInAppBrowser();
  const progress = useProgressStore();
  const reviewCount = useReviewStore((state) => state.items.length);
  const preferredLevel = useSettingsStore((state) => state.level);
  useEffect(() => { void loadMeta().then(setMeta); }, []);

  const last = meta.find((lesson) => lesson.id === progress.last);
  const next = meta.find((lesson) => !progress.done[lesson.id]) ?? meta[0];
  const resume = last ?? next;
  const level = preferredLevel || resume?.level || 1;
  const levelRows = meta.filter((lesson) => lesson.level === level);
  const daily = levelRows.find((lesson) => !progress.done[lesson.id] && progress.dailyDone[lesson.id] !== today()) ?? levelRows[0] ?? resume;
  const done = levelRows.filter((lesson) => progress.done[lesson.id]).length;
  const completion = levelRows.length ? Math.round(done * 100 / levelRows.length) : 0;
  const streakDays = streak(progress.days);
  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* ignore */ }
  };
  const marks = Object.values(progress.sentenceMarks);
  const markGroups = [
    { name: '이해했어요', value: 'understood', color: 'bg-green-600' },
    { name: '헷갈려요', value: 'unsure', color: 'bg-yellow-500' },
    { name: '다시 볼래요', value: 'review', color: 'bg-red-600' },
  ].map((entry) => {
    const count = marks.filter((mark) => mark === entry.value).length;
    const percentage = marks.length ? count * 100 / marks.length : 0;
    return { ...entry, percentage };
  });

  return (
    <main className="space-y-4 p-4 pb-28">
      <DraftBanner detail="원어민 검수 전 초안입니다. 표현·격식·문화 적절성은 검증되지 않았습니다." />
      <VoiceSetupBanner locale={LANG.locale} languageLabel={LANG.nameKo} settingsTo="/settings" />      {inApp.kind && (
        <div role="alert" className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="inline-flex items-center gap-1.5 font-bold"><Icon name="help" size={16} /> {inApp.label} 안의 브라우저로 열렸어요</p>
          <p className="text-slate-700">음성 재생과 설치가 제한될 수 있어요. 주소를 복사해 Chrome 또는 Safari에서 열어 주세요.</p>
          <button type="button" onClick={() => void copyUrl()} className="rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white">
            {copied ? '복사했어요' : '주소 복사'}
          </button>
        </div>
      )}

      {!isStandalone() && !inApp.kind && (
        <button type="button" aria-haspopup="dialog" onClick={() => window.dispatchEvent(new Event('open-install-guide'))} className={`${card} flex w-full items-center gap-3 p-3 text-left text-sm`}>
          <Icon name="download" size={20} className="flex-none text-brand" />
          <span className="flex-1"><b>앱으로 설치하세요.</b>{' '}<span className="text-slate-500">{isIOS() ? 'Safari 공유 → 홈 화면에 추가' : '브라우저 메뉴 → 홈 화면에 추가'}</span></span>
          <Icon name="chevronRight" size={16} className="text-slate-400" />
        </button>
      )}

      <div className="flex items-center gap-2">
        <span aria-label={`연속 학습 ${streakDays}일`} className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-sm font-semibold text-brand">
          <Icon name="flame" size={16} /> 연속 학습 {streakDays}일
        </span>
      </div>

      <section className="rounded-2xl bg-brand p-5 text-white shadow-sm">
        <p className="text-xs opacity-80">현대 @@LANG_KO@@ 회화</p>
        <h1 className="mt-0.5 text-2xl font-extrabold">대화로 배우는 @@LANG_KO@@</h1>
        <p className="mt-1 text-sm opacity-90">실제 대화를 듣고, 핵심 문장과 단어를 익히고, 롤플레이로 말해 보세요.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={resume ? `/lesson/${resume.id}` : '/path'} className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand">
            <Icon name="speaker" size={16} /> 이어서 학습 <Icon name="arrowRight" size={14} />
          </Link>
          <Link to="/path" className="inline-flex items-center gap-1.5 rounded-full border border-white/60 px-4 py-2 text-sm font-semibold text-white">
            <Icon name="map" size={16} /> 학습 경로
          </Link>
          <button type="button" aria-haspopup="dialog" onClick={() => setShareOpen(true)} className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-sm font-semibold text-white sm:ml-auto">
            <Icon name="qr" size={16} /> QR 코드
          </button>
        </div>
      </section>

      <Link to={daily ? `/daily?id=${daily.id}` : '/daily'} className={cardLink}>
        <Icon name="timer" size={24} className="flex-none text-brand" />
        <span className="min-w-0 flex-1">
          <b className="block">오늘의 10분 데일리</b>
          <span className="block truncate text-sm text-slate-500">{daily ? `추천: Vol.${daily.vol} · ${daily.no}과 · ${daily.titleKo}` : '불러오는 중…'}</span>
        </span>
        <Icon name="chevronRight" size={16} className="text-slate-400" />
      </Link>

      {last && (
        <Link to={`/mastery?id=${last.id}`} className={cardLink}>
          <Icon name="target" size={24} className="flex-none text-brand" />
          <span className="min-w-0 flex-1">
            <b className="block">이어서 학습하기 (심화 학습)</b>
            <span className="block truncate text-sm text-slate-500">{last.no}. {last.titleKo} · {last.titleTarget}</span>
          </span>
          <Icon name="chevronRight" size={16} className="text-slate-400" />
        </Link>
      )}

      {reviewCount > 0 && (
        <Link to="/review" className={cardLink}>
          <Icon name="repeat" size={24} className="flex-none text-brand" />
          <span className="min-w-0 flex-1">
            <b className="block">심화 학습 복습 {reviewCount}장</b>
            <span className="block text-sm text-slate-500">심화 학습에서 못한 문장을 다시 확인해요.</span>
          </span>
          <Icon name="chevronRight" size={16} className="text-slate-400" />
        </Link>
      )}

      <section className={`${card} p-4`} aria-label="이해도 달성률">
        <h2 className="font-bold">이해도 달성률</h2>
        {marks.length ? (
          <>
            <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
              {markGroups.map((group) => <div key={group.value} className={group.color} style={{ width: `${group.percentage}%` }} />)}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {markGroups.map((group) => <li key={group.value}><span className={`mr-1 inline-block h-2.5 w-2.5 rounded-full ${group.color}`} />{group.name} {Math.round(group.percentage)}%</li>)}
            </ul>
          </>
        ) : <p className="mt-1 text-sm text-slate-500">대화 카드에서 이해도를 표시하면 여기에 모여요.</p>}
      </section>

      <section className={`${card} p-4`}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-bold">학습 진도</h2>
          <span className="text-sm text-slate-500">{done}/{levelRows.length || 60}과 ({completion}%)</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full bg-brand" style={{ width: `${completion}%` }} />
        </div>
        <p className="mt-2 text-sm text-slate-500">
          Lv.{level} {LEVEL_NAMES[level]}
          {last && <> · 최근: <Link to={`/lesson/${last.id}`} className="text-brand underline">{last.titleKo}</Link></>}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3" aria-label="레벨별 학습 경로">
        {[1, 2, 3, 4].map((number) => {
          const rows = meta.filter((lesson) => lesson.level === number);
          const completed = rows.filter((lesson) => progress.done[lesson.id]).length;
          return (
            <Link key={number} to={`/path?level=${number}`} className={`${card} px-3 py-4 text-center`}>
              <Icon name={LEVEL_ICONS[number - 1]} size={24} className="mx-auto mb-1 text-brand" />
              <div className="font-bold">Lv.{number}</div>
              <div className="text-xs leading-snug text-slate-500">{LEVEL_NAMES[number]}</div>
              <div className="mt-0.5 text-xs text-slate-400">{completed}/{rows.length || 60}과</div>
            </Link>
          );
        })}
      </div>

      <Link to="/dictionary" className={cardLink}>
        <Icon name="book" size={24} className="flex-none text-brand" />
        <span className="min-w-0 flex-1"><b className="block">단어장</b><span className="text-sm text-slate-500">과별 확장 단어 묶음</span></span>
        <Icon name="chevronRight" size={16} className="text-slate-400" />
      </Link>
      {PRONUNCIATION && (
        <Link to="/pronunciation" className={cardLink}>
          <Icon name="mic" size={24} className="flex-none text-brand" />
          <span className="min-w-0 flex-1"><b className="block">{PRONUNCIATION.title}</b><span className="text-sm text-slate-500">규칙·듣기·따라 말하기</span></span>
          <Icon name="chevronRight" size={16} className="text-slate-400" />
        </Link>
      )}
      <Link to="/passive" className={cardLink}>
        <Icon name="headphones" size={24} className="flex-none text-brand" />
        <span className="min-w-0 flex-1"><b className="block">편하게 듣기</b><span className="text-sm text-slate-500">바로 듣기 {meta.length || 240}과</span></span>
        <Icon name="chevronRight" size={16} className="text-slate-400" />
      </Link>
      <Link to="/series" className="block text-center text-sm text-slate-500 underline">다른 언어 Speak 앱 보기</Link>
      {shareOpen && <InviteQrModal url={appUrl} onClose={() => setShareOpen(false)} />}
    </main>
  );
}

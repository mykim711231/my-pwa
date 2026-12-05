import { LANG } from './lang/config';
import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import TopBar from './components/TopBar';
import BottomNav from './components/BottomNav';
import HomePage from './pages/HomePage';
import Footer from './components/Footer';
import InstallModal from './components/InstallModal';
import OfflineStatus from './components/OfflineStatus';
import { BasicModeNotice, BasicModeUnavailable } from './components/BasicMode';
import { isBasicMode } from './lib/compatibility';
import { useSettingsStore } from './stores/useSettingsStore';
import { markSeriesInstalled } from './lib/series';

const PathPage = lazy(() => import('./pages/PathPage'));
const LessonPage = lazy(() => import('./pages/LessonPage'));
const DailyPage = lazy(() => import('./pages/DailyPage'));
const MasteryPage = lazy(() => import('./pages/MasteryPage'));
const ReviewPage = lazy(() => import('./pages/ReviewPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const StudyPage = lazy(() => import('./pages/StudyPage'));
const FlashcardsPage = lazy(() => import('./pages/FlashcardsPage'));
const PassivePage = lazy(() => import('./pages/PassivePage'));
const DictionaryPage = lazy(() => import('./pages/DictionaryPage'));
const PronunciationPage = lazy(() => import('./pages/PronunciationPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const HelpPage = lazy(() => import('./pages/HelpPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const SeriesPage = lazy(() => import('./pages/SeriesPage'));

const routeFallback = <div className="p-6 text-sm text-slate-500">불러오는 중…</div>;

function PracticeRedirect() {
  const { id } = useParams();
  return <Navigate to={id ? '/study?id=' + encodeURIComponent(id) : '/study'} replace />;
}

export default function App() {
  const fontSize = useSettingsStore((s) => s.fontSize);
  const blueLight = useSettingsStore((s) => s.blueLight);
  const theme = useSettingsStore((s) => s.theme);
  const keepAwake = useSettingsStore((s) => s.keepAwake);
  const { pathname } = useLocation();
  const basic = isBasicMode();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.targetRtl = String(LANG.rtl);
    root.style.setProperty('--fs', fontSize === 'xl' ? '1.4' : fontSize === 'lg' ? '1.2' : '1');
    if (blueLight) root.dataset.bluelight = String(blueLight);
    else delete root.dataset.bluelight;
  }, [fontSize, blueLight]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme; };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    if (!keepAwake || typeof navigator === 'undefined') return;
    const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (!wakeLock) return;
    let lock: { release: () => Promise<void> } | null = null;
    let active = true;
    const request = async () => {
      if (!active || document.visibilityState !== 'visible') return;
      try { lock = await wakeLock.request('screen'); } catch { /* unsupported */ }
    };
    void request();
    const onVisibility = () => { if (document.visibilityState === 'visible') void request(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      void lock?.release().catch(() => undefined);
    };
  }, [keepAwake]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { markSeriesInstalled(); }, []);
  return (
    <div className="mx-auto max-w-xl min-h-screen min-h-[100dvh]">
      <TopBar />
      <OfflineStatus compact />
      {basic && <BasicModeNotice />}
      <Suspense fallback={routeFallback}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/onboarding" element={<Navigate to="/" replace />} />
          <Route path="/path" element={<PathPage />} />
          <Route path="/lesson/:id" element={<LessonPage />} />
          <Route path="/lesson/:id/practice" element={<PracticeRedirect />} />
          <Route path="/daily" element={basic ? <BasicModeUnavailable feature="10분 데일리" /> : <DailyPage />} />
          <Route path="/mastery" element={basic ? <BasicModeUnavailable feature="심화 학습" /> : <MasteryPage />} />
          <Route path="/lesson/:id/mastery" element={basic ? <BasicModeUnavailable feature="심화 학습" /> : <MasteryPage />} />
          <Route path="/review" element={basic ? <BasicModeUnavailable feature="심화 학습 복습" /> : <ReviewPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/flashcards" element={<FlashcardsPage />} />
          <Route path="/passive" element={<PassivePage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/dictionary" element={<DictionaryPage />} />
          <Route path="/pronunciation" element={<PronunciationPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/settings/about" element={<AboutPage />} />
          <Route path="/series" element={<SeriesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Footer />
      <BottomNav />
      <InstallModal />
    </div>
  );
}

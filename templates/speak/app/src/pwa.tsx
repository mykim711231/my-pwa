import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
type Snapshot = { install?: InstallPrompt; installed: boolean; ready: boolean; offline: boolean; applying: boolean };
let state: Snapshot = { installed: matchMedia('(display-mode: standalone)').matches, ready: false, offline: false, applying: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<Snapshot>) => { state = { ...state, ...patch }; listeners.forEach((listener) => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); set({ install: event as InstallPrompt }); });
window.addEventListener('appinstalled', () => set({ install: undefined, installed: true }));
const activate = registerSW({
  immediate: true,
  onNeedRefresh: () => set({ ready: true }),
  onOfflineReady: () => set({ offline: true }),
  onRegisteredSW: (_url, registration) => {
    if (!registration) return;
    const check = () => { if (navigator.onLine && document.visibilityState === 'visible') void registration.update().catch(() => {}); };
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
  },
});

export function usePwa() {
  const status = useSyncExternalStore(subscribe, () => state);
  const { pathname } = useLocation();
  useEffect(() => {
    if (status.ready && !status.applying && (pathname === '/' || pathname === '/settings' || pathname === '/path')) void applyUpdate();
  }, [status.ready, status.applying, pathname]);
  return status;
}
async function applyUpdate() {
  if (state.applying) return;
  set({ applying: true });
  try { await activate(true); }
  catch { set({ ready: false, applying: false }); }
}
async function install(prompt: InstallPrompt) {
  set({ install: undefined });
  try {
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === 'accepted') set({ installed: true });
  } catch { /* offer browser menu installation */ }
}

export function PwaControls({ details = false }: { details?: boolean }) {
  const status = usePwa();
  const android = /Android/i.test(navigator.userAgent);
  const chrome = /Chrome\//i.test(navigator.userAgent) && !/SamsungBrowser|EdgA|OPR|; wv/i.test(navigator.userAgent);
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const current = new URL(import.meta.env.BASE_URL, location.origin);
  const chromeLink = `intent://${current.host}${current.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(current.href)};end`;
  return (
    <section className="card stack" aria-label="설치와 업데이트">
      <b>앱 설치와 업데이트</b>
      {status.installed ? <p className="muted">앱이 설치되어 있어요.</p> : status.install ? (
        <button type="button" onClick={() => void install(status.install!)}>Chrome 앱 설치</button>
      ) : (
        <>
          {android && !chrome && <a className="button" href={chromeLink}>Chrome으로 열기</a>}
          <p className="muted">{ios ? 'Safari에서 공유 메뉴의 홈 화면에 추가를 선택하세요.' : 'Chrome 메뉴에서 앱 설치 또는 홈 화면에 추가를 선택하세요.'}</p>
        </>
      )}
      {status.ready || status.applying ? <p role="status">새 버전이 준비됐어요. 학습을 마치고 홈으로 돌아오면 적용돼요.</p>
        : details && <p className="muted">새 버전은 앱 시작 또는 다시 돌아올 때 확인해요.</p>}
      {(details || status.offline) && <p className="muted">앱과 교재는 첫 저장이 완료되면 오프라인에서도 열 수 있어요.</p>}
    </section>
  );
}

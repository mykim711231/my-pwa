import { LANG } from '../lang/config';
import { allAudioUrls, cachedCount, downloadAudioUrls, migrateAudioCache } from './offline';
import { useOfflineStore } from '../stores/useOfflineStore';
import { useSettingsStore } from '../stores/useSettingsStore';

const B = import.meta.env.BASE_URL;
const CORE_CACHE = '@@APP_ID@@-core-v1';
const AUDIO_RESUME_KEY = `${CORE_CACHE}:audio-resume`;
const CORE = ['index.html', 'data/lessons-meta.json', 'data/word-index.json', 'data/expression-index.json', 'data/vocabulary-groups.json', `data/${LANG.code}-tts-manifest.json`, `data/${LANG.code}-b-tts-manifest.json`,
  ...Array.from({ length: LANG.volumes }, (_, i) => `data/lessons-vol${i + 1}.json`)];
let registration: ServiceWorkerRegistration | undefined;
let running: Promise<void> | undefined;
let controller: AbortController | undefined;
let preparing: Promise<void> | undefined;
let started = false;
let lastCheck = 0;
let checking: Promise<void> | undefined;
let interacted = false;

function updateAvailable(): void {
  useOfflineStore.setState((s) => ({ updateReady: true, updateState: s.updateState === 'applying' ? 'applying' : 'ready' }));
}

function coreVersion(): string {
  return `${__APP_VERSION__}-${__APP_BUILD__}`;
}

function rememberAudioDownload(inProgress: boolean): void {
  try {
    if (inProgress) sessionStorage.setItem(AUDIO_RESUME_KEY, '1');
    else sessionStorage.removeItem(AUDIO_RESUME_KEY);
  } catch {
    // 세션 저장소를 사용할 수 없어도 음원 저장은 계속한다.
  }
}

function resumeInterruptedAudio(): void {
  const state = useOfflineStore.getState();
  if (state.audio === 'ready') {
    rememberAudioDownload(false);
    return;
  }
  const { voiceMode, autoDownload } = useSettingsStore.getState();
  if (interacted || manualHold || voiceMode !== 'recorded' || !autoDownload) return;
  try {
    if (sessionStorage.getItem(AUDIO_RESUME_KEY) !== '1') return;
  } catch {
    return;
  }
  // 다운로드 중 새로고침한 탭에서는 기존 자동 저장을 이어간다.
  interacted = true;
  if (state.core === 'ready') void resumeOfflineDownload();
  else void prepareOffline();
}

/** 부팅 중에는 로컬 교재 목록과 저장된 음원만 확인한다. */
async function refreshCoreStatus(): Promise<void> {
  let cache: Cache;
  try {
    cache = await caches.open(CORE_CACHE);
    const cachedVersion = await cache.match('core-version').then((r) => (r ? r.text() : null));
    if (cachedVersion !== coreVersion()) {
      useOfflineStore.setState({ core: 'idle' });
      return;
    }
    useOfflineStore.setState({ core: 'ready' });
  } catch {
    useOfflineStore.setState({ core: 'idle' });
    return;
  }

  if (running || manualHold || useOfflineStore.getState().audio !== 'idle'
    || useSettingsStore.getState().voiceMode !== 'recorded') return;
  try {
    const urls = await allAudioUrls(undefined, cache);
    if (!urls.length) return;
    const saved = await cachedCount(urls);
    if (running || manualHold || useOfflineStore.getState().audio !== 'idle') return;
    if (saved === urls.length) {
      rememberAudioDownload(false);
      useOfflineStore.setState({ audio: 'ready', done: saved, total: urls.length, failed: 0 });
    } else if (saved > 0 && !interacted && useSettingsStore.getState().autoDownload) {
      rememberAudioDownload(true);
    }
  } catch {
    // 캐시나 저장소를 읽을 수 없으면 기존 시작 흐름에서 확인한다.
  }
}

let manualHold = 0;

function shouldDownloadAudio(): boolean {
  const { voiceMode, autoDownload, wifiOnlyDownloads } = useSettingsStore.getState();
  const connection = (navigator as Navigator & { connection?: { type?: string } }).connection;
  if (wifiOnlyDownloads && connection?.type === 'cellular') return false;
  return manualHold === 0 && voiceMode === 'recorded' && autoDownload;
}

/** 권별·전체 수동 작업 동안 자동 저장을 멈춘다(같은 파일 중복 다운로드, 삭제 직후 재다운로드 방지). */
export async function holdOfflineDownload(): Promise<void> {
  manualHold++;
  controller?.abort();
  await running;
}

export function releaseOfflineDownload(): void {
  manualHold = Math.max(0, manualHold - 1);
  if (manualHold === 0 && shouldDownloadAudio()) void resumeOfflineDownload();
  else if (manualHold === 0) useOfflineStore.setState({ audio: navigator.onLine ? 'paused' : 'offline' });
}

export function resumeOfflineDownload(): Promise<void> {
  if (!shouldDownloadAudio() || useOfflineStore.getState().core !== 'ready') return Promise.resolve();
  if (running) return running;
  if (!navigator.onLine) {
    useOfflineStore.setState({ audio: 'offline' });
    return Promise.resolve();
  }
  const abort = new AbortController();
  controller = abort;
  running = (async () => {
    if (useOfflineStore.getState().audio !== 'ready') {
      useOfflineStore.setState({ audio: 'checking', done: 0, total: 0, failed: 0 });
    }
    try {
      const urls = await allAudioUrls(abort.signal);
      if (abort.signal.aborted) return;
      if (!urls.length) {
        rememberAudioDownload(false);
        useOfflineStore.setState({ audio: 'unavailable' });
        return;
      }
      const saved = await cachedCount(urls);
      if (abort.signal.aborted) return;
      useOfflineStore.setState({ done: saved, total: urls.length, audio: 'downloading' });
      if (saved === urls.length) {
        rememberAudioDownload(false);
        useOfflineStore.setState({ audio: 'ready' });
        return;
      }
      rememberAudioDownload(true);
      let lastProgress = 0;
      const result = await downloadAudioUrls(urls, (progress) => {
        if (Date.now() - lastProgress < 100 && progress.done + progress.failed < progress.total) return;
        lastProgress = Date.now();
        useOfflineStore.setState(progress);
      }, abort.signal);
      if (result.done === result.total) rememberAudioDownload(false);
      useOfflineStore.setState({ ...result, audio: abort.signal.aborted || !shouldDownloadAudio() ? 'paused'
        : result.done === result.total ? 'ready' : !navigator.onLine ? 'offline' : 'error' });
    } catch {
      useOfflineStore.setState({ audio: !navigator.onLine ? 'offline'
        : abort.signal.aborted ? 'paused' : 'error' });
    }
  })().finally(() => {
    controller = undefined;
    running = undefined;
    if (abort.signal.aborted && navigator.onLine && shouldDownloadAudio()) void resumeOfflineDownload();
  });
  return running;
}

export async function pauseOfflineDownload(): Promise<void> {
  controller?.abort();
  await running;
  if (!shouldDownloadAudio()) useOfflineStore.setState({ audio: navigator.onLine ? 'paused' : 'offline' });
}

function prepareOffline(force = false): Promise<void> {
  if (!force && !interacted) {
    useOfflineStore.setState({ core: 'idle' });
    return Promise.resolve();
  }
  if (preparing) return preparing;
  preparing = (async () => {
    try {
      const urls = CORE.map((file) => new URL(`${B}${file}`, location.origin).href);
      const cache = await caches.open(CORE_CACHE);
      const version = coreVersion();
      const cachedVersion = await cache.match('core-version').then((r) => (r ? r.text() : null)).catch(() => null);
      const stale = cachedVersion !== version;
      if (!navigator.onLine) {
        // 오프라인이면 캐시로만 검증한다.
        const missing = (await Promise.all(urls.map(async (url) => (await cache.match(url, { ignoreSearch: true })) ? null : url)))
          .filter((url): url is string => !!url);
        if (missing.length) throw new Error('offline');
      } else if (stale) {
        // 앱 버전이 바뀌었을 때만 네트워크로 코어를 갱신한다. 동일 버전 재실행은
        // 재다운로드·재기록을 생략해 부팅을 빠르게 한다.
        useOfflineStore.setState({ core: 'preparing' });
        // 앱의 교재·단어장 요청이 굶지 않도록 동시 연결 수를 제한한다.
        let next = 0;
        await Promise.all(Array.from({ length: Math.min(3, urls.length) }, async () => {
          while (next < urls.length) {
            const url = urls[next++];
            try {
              const response = await fetch(url, { cache: 'no-store' });
              if (!response.ok) throw new Error('download');
              await cache.put(url, response.clone());
            } catch (error) {
              if (!(await cache.match(url, { ignoreSearch: true }))) throw error;
            }
          }
        }));
        await cache.put('core-version', new Response(version));
      }
      await migrateAudioCache();
      useOfflineStore.setState({ core: 'ready' });
      // 녹음 음원 자동 다운로드는 부팅에서 분리한다(첫 사용자 상호작용 후 시작).
      if (useOfflineStore.getState().audio === 'idle') {
        useOfflineStore.setState({ audio: navigator.onLine ? 'paused' : 'offline' });
      }
      if (interacted && shouldDownloadAudio()) void resumeOfflineDownload();
    } catch { useOfflineStore.setState({ core: 'error' }); }
  })().finally(() => { preparing = undefined; });
  return preparing;
}

export function checkForUpdate(force = false): Promise<void> {
  if (!navigator.onLine) {
    if (force) useOfflineStore.setState({ updateState: 'offline' });
    return Promise.resolve();
  }
  if (checking) return checking;
  if (!force && (!registration || Date.now() - lastCheck < 60000)) return Promise.resolve();
  lastCheck = Date.now();
  checking = (async () => {
    useOfflineStore.setState({ updateState: 'checking' });
    try {
      if (!registration) await registerWorker();
      if (!registration) throw new Error('registration');
      if (registration.installing && !registration.active) {
        useOfflineStore.setState({ updateState: 'downloading' });
        return;
      }
      await registration.update();
      if (registration.waiting || useOfflineStore.getState().updateReady) updateAvailable();
      else useOfflineStore.setState({ updateState: registration.installing ? 'downloading' : 'current' });
    } catch { useOfflineStore.setState({ updateState: 'error' }); }
  })().finally(() => { checking = undefined; });
  return checking;
}

/** 사용자가 적용을 누르면 설치 시작 주소인 홈으로 다시 연다. 진도·설정·음원 캐시는 유지한다. */
export async function applyAppUpdate(): Promise<void> {
  if (!useOfflineStore.getState().updateReady || useOfflineStore.getState().updateState === 'applying') return;
  useOfflineStore.setState({ updateState: 'applying' });
  try {
    // 예전 skipWaiting=false 워커가 대기 중인 경우도 처리한다.
    const incoming = registration?.waiting ?? registration?.installing;
    if (incoming && navigator.serviceWorker.controller !== incoming) await new Promise<void>((resolve, reject) => {
      const finish = () => { clearTimeout(timeout); navigator.serviceWorker.removeEventListener('controllerchange', changed); resolve(); };
      const changed = () => finish();
      const timeout = window.setTimeout(() => {
        navigator.serviceWorker.removeEventListener('controllerchange', changed);
        reject(new Error('activation timeout'));
      }, 15000);
      navigator.serviceWorker.addEventListener('controllerchange', changed);
      incoming.postMessage({ type: 'SKIP_WAITING' });
      if (incoming.state === 'activated' && navigator.serviceWorker.controller === incoming) finish();
    });
    const entry = window.location.pathname === `${B}browser.html` ? `${B}browser.html` : B;
    window.location.replace(new URL(entry, window.location.origin).href);
  } catch { useOfflineStore.setState({ updateState: 'error' }); }
}

export async function retryOfflineSetup(): Promise<void> {
  if (!registration) await registerWorker();
  await prepareOffline(true);
}

async function registerWorker(): Promise<void> {
  try {
    registration = await navigator.serviceWorker.register(`${B}sw.js`, { scope: B, updateViaCache: 'none' });
    const watch = (worker: ServiceWorker) => {
      let activated = worker.state === 'activated';
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installing' && registration?.active) useOfflineStore.setState({ updateState: 'downloading' });
        if (worker.state === 'installed' && registration?.active) updateAvailable();
        if (worker.state === 'activated') {
          activated = true;
          if (!useOfflineStore.getState().updateReady) useOfflineStore.setState({ updateState: 'current' });
          void refreshCoreStatus().then(resumeInterruptedAudio);
        }
        // 이미 사용한 워커가 새 버전으로 교체되어 종료되는 것은 설치 실패가 아니다.
        if (worker.state === 'redundant' && !activated) {
          if (!registration?.active) useOfflineStore.setState({ core: 'error' });
          else useOfflineStore.setState({ updateState: 'error' });
        }
      });
    };
    registration.addEventListener('updatefound', () => {
      if (registration?.installing) {
        if (registration.active) useOfflineStore.setState({ updateState: 'downloading' });
        watch(registration.installing);
      }
    });
    if (registration.installing) watch(registration.installing);
    if (registration.waiting) updateAvailable();
    if (registration.active) {
      await refreshCoreStatus();
      resumeInterruptedAudio();
    }
    void checkForUpdate();
  } catch { useOfflineStore.setState({ core: 'error' }); }
}

/** 새 버전은 자동 준비한다. 실행 중 화면은 유지하고 다음 실행 또는 적용 버튼으로 전환한다. */
export function startOfflineFeatures(): void {
  if (started) return;
  started = true;
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !('caches' in window)) {
    useOfflineStore.setState({ core: 'unsupported' });
    return;
  }
  void Promise.resolve().then(() => navigator.storage?.persist?.()).catch(() => false);
  let previousController = navigator.serviceWorker.controller;
  const markInteracted = () => {
    interacted = true;
    // 교재·음원 자동 저장은 첫 사용자 상호작용 후에 시작한다(부팅 지연 방지).
    if (useOfflineStore.getState().core === 'ready') {
      if (shouldDownloadAudio()) void resumeOfflineDownload();
    } else void prepareOffline();
  };
  window.addEventListener('pointerdown', markInteracted, { capture: true, once: true, passive: true });
  window.addEventListener('touchstart', markInteracted, { capture: true, once: true, passive: true });
  window.addEventListener('keydown', markInteracted, { capture: true, once: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const current = navigator.serviceWorker.controller;
    if (previousController && current && current !== previousController) {
      updateAvailable();
    }
    previousController = current;
  });
  void registerWorker();
  useSettingsStore.subscribe((next, previous) => {
    if (next.autoDownload === previous.autoDownload && next.voiceMode === previous.voiceMode) return;
    if (next.voiceMode !== 'recorded' || !next.autoDownload) rememberAudioDownload(false);
    if (shouldDownloadAudio()) void resumeOfflineDownload();
    else void pauseOfflineDownload();
  });
  const resume = () => {
    void checkForUpdate();
    if (registration?.active) {
      if (interacted) void prepareOffline();
      else void refreshCoreStatus();
    } else if (!registration) void registerWorker();
  };
  window.addEventListener('online', resume);
  window.addEventListener('offline', () => { controller?.abort(); useOfflineStore.setState({ audio: 'offline' }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
  window.setInterval(() => { if (!document.hidden) void checkForUpdate(); }, 60 * 60 * 1000);
}

import { useLayoutEffect, useSyncExternalStore } from 'react';
import config from '../../pwa.json';

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
type CheckResult = 'offline' | 'unavailable' | 'current' | 'ready' | 'failed';
type Snapshot = {
  prompt?: InstallPrompt;
  installed: boolean;
  online: boolean;
  offlineReady: boolean;
  ready: boolean;
  applying: boolean;
  applyFailed: boolean;
  blocked: boolean;
};

const workerUrl = new URL(import.meta.env.BASE_URL + 'sw.js', location.origin);
const standalone = matchMedia('(display-mode: standalone)');
const serviceWorker = navigator.serviceWorker;
const controlledByApp = () => serviceWorker?.controller?.scriptURL === workerUrl.href;
let state: Snapshot = {
  installed: standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
  online: navigator.onLine,
  offlineReady: controlledByApp(),
  ready: false,
  applying: false,
  applyFailed: false,
  blocked: false,
};
let newController = false;
let reloadTimeout: ReturnType<typeof setTimeout> | undefined;
let registration: Promise<ServiceWorkerRegistration | undefined> | undefined;
let checking: Promise<CheckResult> | undefined;
const listeners = new Set<() => void>();
const updateBlocks = new Set<symbol>();

function set(patch: Partial<Snapshot>) {
  if (Object.entries(patch).every(([key, value]) => state[key as keyof Snapshot] === value)) return;
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function usePwa() {
  return useSyncExternalStore(subscribe, () => state);
}

export function usePwaUpdateBlock(blocked: boolean) {
  useLayoutEffect(() => {
    if (!blocked) return;
    const key = Symbol();
    updateBlocks.add(key);
    set({ blocked: true });
    return () => {
      updateBlocks.delete(key);
      set({ blocked: updateBlocks.size > 0 });
    };
  }, [blocked]);
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  set({ prompt: event as InstallPrompt });
});
window.addEventListener('appinstalled', () => set({ prompt: undefined, installed: true }));
standalone.addEventListener('change', (event) => {
  if (event.matches) set({ prompt: undefined, installed: true });
});

export async function installApp() {
  const prompt = state.prompt;
  if (!prompt) return;
  set({ prompt: undefined });
  try {
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === 'accepted') set({ installed: true });
  } catch { /* The installation instructions remain available. */ }
}

function refreshStatus(worker: ServiceWorkerRegistration) {
  const offlineReady = controlledByApp();
  set({ offlineReady, ready: newController || Boolean(offlineReady && worker.waiting) });
}

function watchInstallation(worker: ServiceWorkerRegistration) {
  worker.installing?.addEventListener('statechange', () => refreshStatus(worker));
}

function getRegistration() {
  if (!import.meta.env.PROD || !serviceWorker) return undefined;
  registration ??= serviceWorker.register(workerUrl, { scope: config.basePath, updateViaCache: 'none' }).then((worker) => {
    refreshStatus(worker);
    watchInstallation(worker);
    worker.addEventListener('updatefound', () => watchInstallation(worker));
    return worker;
  }).catch(() => {
    registration = undefined;
    return undefined;
  });
  return registration;
}

function afterFirstPaint(run: () => void) {
  const idle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(run, { timeout: 2000 });
  else window.setTimeout(run, 1200);
}

if (import.meta.env.PROD && serviceWorker) {
  serviceWorker.addEventListener('controllerchange', () => {
    if (!controlledByApp()) return;
    if (state.offlineReady) {
      newController = true;
      if (state.applying && !state.blocked) {
        clearTimeout(reloadTimeout);
        location.reload();
        return;
      }
    }
    clearTimeout(reloadTimeout);
    set({ offlineReady: true, ready: newController, applying: false });
  });
  afterFirstPaint(() => { void getRegistration(); });
}

function waitForInstallation(worker: ServiceWorker) {
  return new Promise<void>((resolve) => {
    function onChange() {
      if (worker.state === 'installing' || worker.state === 'parsed') return;
      worker.removeEventListener('statechange', onChange);
      resolve();
    }
    worker.addEventListener('statechange', onChange);
    onChange();
  });
}

export function checkForUpdate(): Promise<CheckResult> {
  if (checking) return checking;
  checking = (async () => {
    if (!navigator.onLine) return 'offline';
    if (!import.meta.env.PROD || !serviceWorker) return 'unavailable';
    const worker = await getRegistration();
    if (!worker) return 'failed';
    try {
      if (!worker.waiting && !worker.installing) await worker.update();
      const installing = worker.installing;
      if (installing) {
        await waitForInstallation(installing);
        if (installing.state === 'redundant') return 'failed';
      }
      refreshStatus(worker);
      return state.ready ? 'ready' : 'current';
    } catch {
      return 'failed';
    }
  })().finally(() => { checking = undefined; });
  return checking;
}

window.addEventListener('online', () => {
  set({ online: true });
  void checkForUpdate();
});
window.addEventListener('offline', () => set({ online: false }));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void checkForUpdate();
});

export async function applyUpdate() {
  if (state.blocked || !state.ready || state.applying) return;
  const worker = await getRegistration();
  if (state.blocked || state.applying) return;
  if (newController) {
    location.reload();
    return;
  }
  if (!worker?.waiting) return;
  set({ applying: true, applyFailed: false });
  reloadTimeout = setTimeout(() => {
    set({ applying: false, applyFailed: true });
    refreshStatus(worker);
  }, 10000);
  worker.waiting.postMessage({ type: 'SKIP_WAITING' });
}

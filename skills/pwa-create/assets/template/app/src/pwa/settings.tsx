import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import config from '../../pwa.json';
import { version } from '../../package.json';
import { applyUpdate, checkForUpdate, installApp, usePwa } from './runtime';

type Theme = 'system' | 'light' | 'dark';
type Appearance = { theme: Theme; size: 'normal' | 'large' | 'largest' };
const defaults: Appearance = { theme: 'system', size: 'normal' };
const appearanceKey = `my-pwa:${config.id}:${config.basePath}:appearance`;
const listeners = new Set<() => void>();

function readAppearance(): Appearance {
  try {
    const value = JSON.parse(localStorage.getItem(appearanceKey) ?? '{}');
    if (value && ['system', 'light', 'dark'].includes(value.theme) && ['normal', 'large', 'largest'].includes(value.size)) return value;
  } catch { /* A disabled or damaged store uses the defaults for this session. */ }
  return defaults;
}

let appearance = readAppearance();
function renderAppearance() {
  document.documentElement.dataset.theme = appearance.theme;
  document.documentElement.dataset.textSize = appearance.size;
}
renderAppearance();
window.addEventListener('storage', (event) => {
  if (event.key === appearanceKey || event.key === null) {
    appearance = readAppearance();
    renderAppearance();
    listeners.forEach((listener) => listener());
  }
});

const channel = (index: number) => {
  const value = Number.parseInt(config.color.slice(index, index + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
const luminance = channel(1) * 0.2126 + channel(3) * 0.7152 + channel(5) * 0.0722;
document.documentElement.style.setProperty('--brand', config.color);
document.documentElement.style.setProperty('--ink', luminance > 0.18 ? '#080d17' : '#fff');

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function changeAppearance(next: Appearance) {
  appearance = next;
  try { localStorage.setItem(appearanceKey, JSON.stringify(next)); } catch { /* Keep the current session usable. */ }
  renderAppearance();
  listeners.forEach((listener) => listener());
}

export function AppInstall() {
  const status = usePwa();
  if (status.installed) return <p className="muted">앱이 설치되어 있어요.</p>;
  if (status.prompt) return <button type="button" onClick={() => void installApp()}>앱 설치</button>;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const chrome = /Chrome\//i.test(ua) && !/SamsungBrowser|EdgA|OPR|; wv/i.test(ua);
  const address = new URL(config.publicUrl);
  const chromeHref = `intent://${address.host}${address.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(address.href)};end`;
  return <>
    {/Android/i.test(ua) && !chrome && <a className="button" href={chromeHref}>Chrome으로 열기</a>}
    <p className="muted">{ios ? 'Safari에서 공유 → 홈 화면에 추가를 선택하세요. 웹 앱으로 열기 옵션이 있으면 켜 주세요.'
      : '브라우저 메뉴에서 앱 설치 또는 홈 화면에 추가를 선택하세요.'}</p>
  </>;
}

export function ShareApp() {
  const labelId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  const url = config.publicUrl;
  return <>
    <button ref={trigger} type="button" onClick={() => { setMessage(''); dialog.current?.showModal(); }}>QR 코드</button>
    <dialog ref={dialog} aria-labelledby={labelId} onClose={() => trigger.current?.focus()}>
      <div className="stack">
        <div className="row"><h2 id={labelId}>QR 코드로 공유하기</h2><form method="dialog"><button type="submit">닫기</button></form></div>
        <div className="qr"><QRCodeSVG value={url} size={180} marginSize={4} title="앱 주소 QR 코드" /></div>
        <p>휴대폰으로 QR을 스캔해 앱을 열고 설치 안내를 따라가세요.</p>
        <a className="wrap" href={url}>{url}</a>
        <button type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(url); setMessage('앱 주소를 복사했어요.'); }
          catch { setMessage('위 주소를 직접 선택해 복사할 수 있어요.'); }
        }}>주소 복사</button>
        {message && <p role="status">{message}</p>}
      </div>
    </dialog>
  </>;
}

export function InstallCard() {
  return <section className="card stack" aria-label="설치 및 공유"><h2>설치 및 공유</h2><AppInstall /></section>;
}

export function AutoUpdate({ when }: { when: boolean }) {
  const status = usePwa();
  useEffect(() => {
    if (!when || status.ready) return;
    const idle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
    const cancel = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    let idleId: number | undefined;
    let timer: number | undefined;
    const run = () => { void checkForUpdate(); };
    if (idle) idleId = idle(run, { timeout: 2000 });
    else timer = window.setTimeout(run, 1200);
    return () => {
      if (idleId !== undefined) cancel?.(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [when, status.ready]);
  useEffect(() => {
    if (when && status.ready && !status.applying && !status.blocked && !status.applyFailed) void applyUpdate();
  }, [when, status.ready, status.applying, status.blocked, status.applyFailed]);
  return null;
}

export function StartupUpdate() {
  const status = usePwa();
  const startedAt = useRef(performance.now());
  const interacted = useRef(false);
  useEffect(() => {
    const mark = () => { interacted.current = true; };
    window.addEventListener('pointerdown', mark, { capture: true, once: true, passive: true });
    window.addEventListener('touchstart', mark, { capture: true, once: true, passive: true });
    window.addEventListener('keydown', mark, { capture: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', mark, true);
      window.removeEventListener('touchstart', mark, true);
      window.removeEventListener('keydown', mark, true);
    };
  }, []);
  useEffect(() => {
    if (status.ready || document.visibilityState !== 'visible') return;
    const idle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
    const supportsIdle = typeof idle === 'function';
    const run = () => { void checkForUpdate(); };
    const id = supportsIdle ? idle!(run, { timeout: 2000 }) : window.setTimeout(run, 1200);
    return () => {
      if (supportsIdle) (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id);
      else window.clearTimeout(id);
    };
  }, [status.ready]);
  useEffect(() => {
    if (!status.ready || status.blocked || status.applying || status.applyFailed) return;
    if (interacted.current || performance.now() - startedAt.current > 10_000) return;
    void applyUpdate();
  }, [status.ready, status.blocked, status.applying, status.applyFailed]);
  return null;
}

export function PendingUpdate({ onSafeScreen }: { onSafeScreen?: boolean }) {
  const status = usePwa();
  const [deferred, setDeferred] = useState(false);
  const needsSafeScreen = onSafeScreen === false;
  if (!status.ready || deferred) return null;
  return <section className="card stack" aria-label="새 버전">
    <p role="status">{status.applyFailed ? '업데이트를 아직 적용하지 못했어요.' : needsSafeScreen ? '새 버전이 준비됐어요. 학습을 마치면 적용돼요.' : '새 버전이 준비됐어요.'}</p>
    {!needsSafeScreen && <div className="buttons">
      <button type="button" disabled={status.applying || status.blocked} onClick={() => void applyUpdate()}>지금 적용</button>
      <button type="button" onClick={() => setDeferred(true)}>나중에</button>
    </div>}
    {status.blocked && <p className="muted">진행 중인 작업을 마친 뒤 적용할 수 있어요.</p>}
  </section>;
}

const checkMessages = {
  offline: '인터넷에 연결되면 다시 확인할 수 있어요.',
  unavailable: '배포된 앱에서 업데이트를 확인할 수 있어요.',
  current: '현재 최신 버전을 사용하고 있어요.',
  ready: '새 버전이 준비됐어요.',
  failed: '업데이트를 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
};

export function PwaSettings({ offlineDescription }: { offlineDescription: string }) {
  const status = usePwa();
  const themeId = useId();
  const textSizeId = useId();
  const display = useSyncExternalStore(subscribe, () => appearance);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  return <>
    <section className="card stack"><h2>설치 및 공유</h2><div className="buttons"><AppInstall /><ShareApp /></div></section>
    <section className="card stack"><h2>앱 버전 및 업데이트</h2>
      <p>현재 버전 <strong>{version}</strong></p>
      <div className="buttons">
        <button type="button" disabled={checking || status.applying} onClick={async () => {
          setChecking(true);
          const result = await checkForUpdate();
          setMessage(checkMessages[result]);
          setChecking(false);
        }}>{checking ? '확인 중…' : '업데이트 확인'}</button>
        {status.ready && <button type="button" disabled={status.applying || status.blocked} onClick={() => void applyUpdate()}>지금 적용</button>}
      </div>
      {status.applyFailed && <p role="status">업데이트를 아직 적용하지 못했어요. 다시 시도할 수 있어요.</p>}
      {status.ready && !status.applyFailed && <p role="status">{status.blocked ? '진행 중인 작업을 마친 뒤 적용할 수 있어요.' : '새 버전이 준비됐어요.'}</p>}
      {!status.ready && message && <p role="status">{message}</p>}
    </section>
    <section className="card stack"><h2>화면 표시</h2>
      <div className="pwa-field"><label htmlFor={themeId}>테마</label><select id={themeId} value={display.theme} onChange={(event) => changeAppearance({ ...display, theme: event.currentTarget.value as Theme })}>
        <option value="system">기기 설정 따르기</option><option value="light">밝게</option><option value="dark">어둡게</option>
      </select></div>
      <div className="pwa-field"><label htmlFor={textSizeId}>글자 크기</label><select id={textSizeId} value={display.size} onChange={(event) => changeAppearance({ ...display, size: event.currentTarget.value as Appearance['size'] })}>
        <option value="normal">기본</option><option value="large">크게</option><option value="largest">가장 크게</option>
      </select></div>
      <div><button type="button" onClick={() => changeAppearance(defaults)}>화면 표시 초기화</button></div>
    </section>
    <section className="card stack"><h2>오프라인 사용</h2>
      <p>{status.online ? '온라인' : '오프라인'} · {status.offlineReady ? '오프라인 사용 준비 완료' : '오프라인 사용 준비 전'}</p>
      <p className="muted">{offlineDescription}</p>
    </section>
  </>;
}

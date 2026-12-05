import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import InviteQrModal from '../components/InviteQrModal';
import { isAndroid, isInAppBrowser, isIOS, isStandalone, openInChromeUrl } from '../lib/inapp';
import { SERIES, isCurrentSeriesApp, seemsInstalled, seriesIconUrl, seriesQrUrl, seriesUrl, type SeriesApp } from '../lib/series';

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  return online;
}

function Row({ app, online, onQr }: { app: SeriesApp; online: boolean; onQr: () => void }) {
  const [iconFailed, setIconFailed] = useState(false);
  const current = isCurrentSeriesApp(app);
  const installed = seemsInstalled(app);
  const url = seriesUrl(app);
  // 설치한 흔적이 없는 Android는 Chrome으로 연다. 그 밖에는 일반 링크(설치형 앱에서는 새 창)다.
  const href = !installed && isAndroid() ? openInChromeUrl(url) : url;
  const newWindow = isStandalone() || installed;

  return (
    <li className="flex items-center gap-2 px-3 py-3">
      {iconFailed ? (
        <span aria-hidden className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-brand text-lg font-extrabold text-white">{app.langKo.slice(0, 1)}</span>
      ) : (
        <img src={seriesIconUrl(app)} alt="" width={48} height={48} className="h-12 w-12 flex-none rounded-xl" onError={() => setIconFailed(true)} />
      )}
      <div className="min-w-0 flex-1">
        <b className="block break-words">{app.name}</b>
        <span className="text-sm text-slate-500">{app.langKo} 회화</span>
      </div>
      {current ? (
        <span className="flex-none text-sm font-semibold text-slate-500">지금 사용 중</span>
      ) : (
        <div className="flex flex-none gap-1.5">
          {online ? (
            <a href={href} {...(newWindow ? { target: '_blank', rel: 'noopener' } : {})} aria-label={`${app.name} 열기`}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-3 text-sm font-semibold text-white">열기</a>
          ) : (
            <span className="inline-flex min-h-11 items-center rounded-full border border-slate-300 px-3 text-sm text-slate-400">열기</span>
          )}
          <button type="button" aria-haspopup="dialog" aria-label={`${app.name} QR 코드`} onClick={onQr}
            className="inline-flex min-h-11 items-center rounded-full border border-slate-300 px-3 text-sm font-semibold">QR</button>
        </div>
      )}
    </li>
  );
}

export default function SeriesPage() {
  const online = useOnline();
  const [qr, setQr] = useState<SeriesApp | null>(null);
  const inApp = isInAppBrowser();

  return (
    <main className="p-4 pb-28 space-y-4">
      <Link to="/settings" className="text-sm text-slate-500">← 설정</Link>
      <h1 className="text-xl font-bold">Speak 시리즈</h1>
      <p className="text-sm text-slate-600">한국어로 배우는 언어별 회화 앱이에요. 앱마다 따로 설치해서 써요. 열기를 누르면 해당 앱이 열리고, QR은 다른 기기로 공유할 때 써요.</p>
      {!online && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">인터넷에 연결돼 있지 않아요. 연결한 뒤 열 수 있어요.</p>}
      {inApp.kind && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {inApp.label} 안에서는 설치·음성이 제한돼요. {isIOS() ? 'Safari로 열어 주세요(공유 또는 ⋯ 메뉴의 Safari로 열기).' : '열기를 누르면 Chrome으로 열려요.'}
        </p>
      )}
      <ul className="card divide-y divide-slate-200 !p-0">
        {SERIES.map((app) => <Row key={app.id} app={app} online={online} onQr={() => setQr(app)} />)}
      </ul>
      <p className="text-xs text-slate-500">설치한 앱이 있으면 앱으로 열릴 수 있어요. 기기와 브라우저에 따라 새 창이나 브라우저로 열릴 수도 있어요.</p>
      <details className="card">
        <summary className="cursor-pointer font-semibold">언어별 음성 기준</summary>
        <p className="mt-2 text-xs text-slate-500">앱마다 기기 음성 로케일과 발음 표기가 달라요. PC(Windows)에서는 해당 언어를 추가해야 음성이 나와요.</p>
        <ul className="mt-2 divide-y divide-slate-200 text-sm">
          {SERIES.map((app) => (
            <li key={app.id} className="space-y-0.5 py-2">
              <p><b>{app.langKo}</b> <span className="text-slate-500">· {app.name}</span></p>
              <p className="text-slate-600">대표 표준: {app.standard}</p>
              <p className="text-slate-600">발음 표기: {app.reading}</p>
              <p className="text-slate-600">기기 음성: {app.ttsLocale}</p>
              <p className="text-slate-600">Windows 언어: {app.windowsLang}</p>
            </li>
          ))}
        </ul>
      </details>
      {qr && <InviteQrModal url={seriesUrl(qr)} name={qr.name} qrSrc={seriesQrUrl(qr)} onClose={() => setQr(null)} />}
    </main>
  );
}

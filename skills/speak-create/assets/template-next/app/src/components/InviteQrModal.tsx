import { useEffect, useState } from 'react';
import { openInChromeUrl } from '../lib/inapp';

/** 앱 주소 QR — 카메라가 인식해야 하므로 테마와 무관하게 흰 배경/검은 모듈 고정 */
export default function InviteQrModal({ url, onClose, name, qrSrc }: { url: string; onClose: () => void; name?: string; qrSrc?: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* ignore */ }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
      role="dialog" aria-modal="true" aria-labelledby="qr-title" onClick={onClose}
    >
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-paper p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 id="qr-title" className="text-xl font-bold">QR 코드로 공유하기</h3>
          <button type="button" onClick={onClose} aria-label="닫기" className="text-2xl leading-none text-slate-500">×</button>
        </div>
        <p className="font-semibold">휴대폰 카메라로 아래 그림을 비추면 앱이 열려요. QR은 휴대폰 기본 브라우저로 열립니다. 설치 화면에서 Chrome에서 설치를 눌러 주세요.</p>
        <div className="mt-4 flex justify-center">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <img src={qrSrc ?? `${import.meta.env.BASE_URL}icons/@@APP_ID@@-qr.svg`} width={224} height={224} alt={`${name ?? '@@APP_NAME@@'} 주소 QR 코드`} className="h-56 w-56 max-w-full" />
          </div>
        </div>
        <ol className="mt-5 space-y-2 text-sm">
          {['상대방 휴대폰의 카메라 앱을 켭니다.', 'QR 그림을 비춥니다.', '화면에 뜨는 링크를 누르면 열립니다. 열린 뒤 "홈 화면에 추가"로 설치하세요.'].map((text, index) => (
            <li key={text} className="flex gap-3">
              <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-brand text-xs font-bold text-white">{index + 1}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <div className="mt-4 border-t border-slate-200 pt-3">
          <p className="text-xs text-slate-500">QR이 잘 안 되면 이 주소를 알려 주세요</p>
          <p className="mt-1 select-all break-all text-sm font-medium">{url}</p>
          <button type="button" onClick={() => void copy()} className="mt-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold">
            {copied ? '복사했어요' : '주소 복사'}
          </button>
        </div>
        <a href={openInChromeUrl(url)} className="mt-4 block w-full rounded-full border border-brand px-3 py-2 text-center text-sm font-semibold text-brand">Chrome에서 열기</a>
        <p className="mt-2 text-xs text-slate-500">QR 스캔은 휴대폰 기본 브라우저로 열립니다. Chrome에서 설치하려면 위 버튼을 사용하세요.</p>
        <button type="button" onClick={onClose} className="mt-5 w-full rounded-full bg-brand py-3 font-semibold text-white">닫기</button>
      </div>
    </div>
  );
}

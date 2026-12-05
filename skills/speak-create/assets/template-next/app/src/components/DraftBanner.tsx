import { useEffect, useState } from 'react';

type Review = { status?: string };
let cached: Promise<Review> | null = null;
const loadReview = () => (cached ??= fetch(`${import.meta.env.BASE_URL}data/review.json`).then((r): Promise<Review> | Review => (r.ok ? r.json() : {})).catch((): Review => ({})));

/** 원어민·전문가 검증 전에는 이 표시를 유지한다. Doc/review.json이 verified일 때만 숨기고, 기록이 없거나 읽지 못하면 미검증으로 본다. */
export default function DraftBanner({ detail, className = '', onBrand = false }: { detail: string; className?: string; onBrand?: boolean }) {
  const [verified, setVerified] = useState(false);
  useEffect(() => { void loadReview().then((r) => setVerified(r.status === 'verified')); }, []);
  if (verified) return null;
  // onBrand: 홈 소개 영역(초록 바탕) 안에 구분선 아래로 넣는 모양
  if (onBrand) return (
    <div role="status" className={`border-t border-white/40 pt-3 text-sm text-white ${className}`}>
      <b>원어민 및 전문가 미검증</b>
      <span className="mt-0.5 block opacity-90">{detail}</span>
    </div>
  );
  return (
    <div role="status" className={`rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 ${className}`}>
      <b>원어민 및 전문가 미검증</b>
      <span className="mt-0.5 block text-xs">{detail}</span>
    </div>
  );
}

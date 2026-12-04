import { useEffect, useState } from 'react';

type Review = { status?: string };
let cached: Promise<Review> | null = null;
const loadReview = () => (cached ??= fetch(`${import.meta.env.BASE_URL}data/review.json`).then((r): Promise<Review> | Review => (r.ok ? r.json() : {})).catch((): Review => ({})));

/** Doc/review.json이 verified일 때만 숨긴다. 기록이 없거나 읽지 못하면 초안으로 보인다(안전한 쪽). */
export default function DraftBanner({ detail, className = '' }: { detail: string; className?: string }) {
  const [verified, setVerified] = useState(false);
  useEffect(() => { void loadReview().then((r) => setVerified(r.status === 'verified')); }, []);
  if (verified) return null;
  return (
    <div role="status" className={`rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 ${className}`}>
      <b>AI 초안 · 원어민 미검증</b>
      <span className="mt-0.5 block text-xs">{detail}</span>
    </div>
  );
}

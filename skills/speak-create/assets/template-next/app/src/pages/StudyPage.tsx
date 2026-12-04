import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { loadMeta } from '../lib/contentLoader';
import { useProgressStore } from '../stores/useProgressStore';
import { useReviewStore } from '../stores/useReviewStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import type { LessonMeta } from '../types/lesson';
import ListeningTargetSelector from '../components/ListeningTargetSelector';
import { useListeningTarget } from '../hooks/useListeningTarget';
import Icon from '../components/Icon';

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center gap-3 p-4';

export default function StudyPage() {
  const [params] = useSearchParams();
  const { target, setTarget } = useListeningTarget();
  const [meta, setMeta] = useState<LessonMeta[]>([]);
  const [pick, setPick] = useState<string | null>(params.get('id'));
  const prog = useProgressStore();
  const reviewCount = useReviewStore((s) => s.items.length);
  const readKorean = useSettingsStore((s) => s.readKoreanInPractice);
  const toggle = useSettingsStore((s) => s.toggle);
  useEffect(() => { void loadMeta().then(setMeta); }, []);
  const rec = useMemo(() => meta.find((m) => !prog.done[m.id]) ?? meta[0], [meta, prog.done]);
  const sel = pick ?? rec?.id ?? null;
  const done = Object.keys(prog.done).length;

  return (
    <main className="p-4 pb-28 space-y-3">
      <h1 className="text-xl font-bold">학습</h1>
      <p className="text-sm text-slate-600">학습할 과를 고르고 원하는 학습을 시작하세요.</p>

      <label className="block text-sm font-semibold">
        학습할 과
        <select value={sel ?? ''} onChange={(e) => setPick(e.target.value)} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal">
          {meta.map((m) => <option key={m.id} value={m.id}>Vol.{m.vol} · {m.no}과 · {m.titleKo}{m.id === rec?.id ? ' (추천)' : ''}</option>)}
        </select>
      </label>
      <ListeningTargetSelector value={target} onChange={setTarget} />

      <Link to={`/daily?source=${target}${sel ? `&id=${sel}` : ''}`} className={card}>
        <Icon name="timer" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">10분 데일리</b><span className="block text-xs text-slate-500">6단계 타이머로 듣고 따라 해요</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <Link to={`/mastery?source=${target}${sel ? `&id=${sel}` : ''}`} className={card}>
        <Icon name="target" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">심화 학습</b><span className="block text-xs text-slate-500">듣고 이해 → 떠올리기 → 따라 말하기</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <Link to="/review" className={card}>
        <Icon name="repeat" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">심화 학습 복습{reviewCount ? ` (${reviewCount})` : ''}</b><span className="block text-xs text-slate-500">심화 학습 오답과 이해도를 표시한 문장</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <Link to={`/passive?source=${target}${sel ? `&id=${sel}` : ''}`} className={card}>
        <Icon name="headphones" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">편하게 듣기</b><span className="block text-xs text-slate-500">모든 과의 대화를 반복·연속·랜덤으로 들어요</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <Link to={sel ? `/flashcards?id=${sel}` : '/flashcards'} className={card}>
        <Icon name="book" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">플래시카드</b><span className="block text-xs text-slate-500">기본·응용 대화와 주요·묶음 단어를 복습해요.</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <div className={card}>
        <span className="min-w-0 flex-1">
          <b className="block">한글 음성</b>
          <span className="block text-xs text-slate-500">데일리·편하게 듣기·심화 학습의 정답 듣기에서 한글 번역도 들려줘요.</span>
        </span>
        <button type="button" role="switch" aria-label="한글 음성" aria-checked={readKorean}
          onClick={() => toggle('readKoreanInPractice')} className={`relative h-6 w-11 shrink-0 rounded-full ${readKorean ? 'bg-brand' : 'bg-slate-300'}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white ${readKorean ? 'right-0.5' : 'left-0.5'}`} />
        </button>
      </div>

      <p className="text-center text-xs text-slate-400">완료 {done}/{meta.length}과</p>
    </main>
  );
}

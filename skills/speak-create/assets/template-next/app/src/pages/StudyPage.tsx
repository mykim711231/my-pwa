import { Link, useSearchParams } from 'react-router-dom';
import { useLessonMeta } from '../hooks/useLessonMeta';
import { useProgressStore } from '../stores/useProgressStore';
import { useReviewStore } from '../stores/useReviewStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import Icon from '../components/Icon';

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm flex items-center gap-3 p-4';

export default function StudyPage() {
  const [params] = useSearchParams();
  const { meta, retry } = useLessonMeta();
  const pick = params.get('id');
  const prog = useProgressStore();
  const reviewCount = useReviewStore((s) => s.items.length);
  const readKorean = useSettingsStore((s) => s.readKoreanInPractice);
  const toggle = useSettingsStore((s) => s.toggle);
  const rec = meta?.find((m) => !prog.done[m.id]) ?? meta?.[0];
  // 과 선택 칸은 두지 않는다. 주소의 과 → 최근 공부한 과(안 끝낸 경우) → 추천 과 순서로 정한다.
  const recent = meta?.find((m) => m.id === prog.last && !prog.done[m.id]);
  const sel = meta?.some((item) => item.id === pick) ? pick : (recent ?? rec)?.id;
  const selLesson = meta?.find((m) => m.id === sel);
  const done = Object.keys(prog.done).length;

  if (!meta?.length) return (
    <main className="p-4 pb-28 space-y-3">
      <h1 className="text-xl font-bold">학습</h1>
      {meta === null ? <p role="status" className="text-sm text-slate-600">학습할 과를 불러오는 중…</p> : <div className="card space-y-2">
          <p role="status" className="text-sm text-slate-600">교재 목록을 불러오지 못했어요.</p>
          <button type="button" onClick={retry} className="min-h-11 rounded-full border border-brand px-3 text-sm font-semibold text-brand">교재 다시 불러오기</button>
        </div>}
      {reviewCount > 0 && <Link to="/review" className={card}>심화 학습 복습 ({reviewCount})</Link>}
    </main>
  );

  return (
    <main className="p-4 pb-28 space-y-3">
      <h1 className="text-xl font-bold">학습</h1>
      {selLesson && <p className="text-sm text-slate-600"><b className="text-slate-800">{selLesson.vol}권 {selLesson.no}과 · {selLesson.titleKo}</b>로 학습해요. 다른 과는 <Link to="/path" className="text-brand underline">교재 목차</Link>에서 고르세요.</p>}

      <Link to={sel ? `/daily?id=${sel}` : '/daily'} className={card}>
        <Icon name="timer" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">10분 데일리</b><span className="block text-xs text-slate-500">6단계 타이머로 듣고 따라 해요</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <Link to={sel ? `/mastery?id=${sel}` : '/mastery'} className={card}>
        <Icon name="target" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">심화 학습</b><span className="block text-xs text-slate-500">듣고 이해 → 떠올리기 → 따라 말하기</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <Link to="/review" className={card}>
        <Icon name="repeat" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">심화 학습 복습{reviewCount ? ` (${reviewCount})` : ''}</b><span className="block text-xs text-slate-500">심화 학습 오답과 이해도를 표시한 문장</span></span>
        <Icon name="chevronRight" size={18} className="text-slate-400" />
      </Link>

      <Link to="/passive" className={card}>
        <Icon name="headphones" size={26} className="text-brand flex-none" />
        <span className="min-w-0 flex-1"><b className="block">편하게 듣기</b><span className="block text-xs text-slate-500">마지막으로 들은 과부터 이어 들어요</span></span>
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

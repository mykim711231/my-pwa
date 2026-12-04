import { LANG } from '../lang/config';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import ReviewSentenceMarks from '../components/ReviewSentenceMarks';
import { loadLesson, loadMeta } from '../lib/contentLoader';
import { targetLines } from '../lib/listeningTargets';
import { speak, stopSpeak } from '../lib/tts';
import { REVIEW_MODES, useReviewStore, type ReviewItem, type ReviewMode } from '../stores/useReviewStore';
import type { LessonMeta } from '../types/lesson';

const LABELS: Record<ReviewMode, string> = {
  'listen-ko': '듣고 이해 · 한글',
  'listen-target': '듣고 이해 · @@LANG_KO@@',
  'recall-ko': '떠올리기 · 한글',
  'recall-target': '떠올리기 · @@LANG_KO@@',
};

const keyOf = ({ lessonId, tl }: ReviewItem) => JSON.stringify([lessonId, tl]);
const button = 'rounded-xl border px-3 py-2 text-sm font-semibold';

export default function ReviewPage() {
  const items = useReviewStore((state) => state.items);
  const clear = useReviewStore((state) => state.clear);
  const [mode, setMode] = useState<ReviewMode>('listen-ko');
  const [lessonId, setLessonId] = useState('');
  const [meta, setMeta] = useState<LessonMeta[]>([]);
  useEffect(() => { void loadMeta().then(setMeta); }, []);
  const lessonIds = useMemo(() => new Set(items.map((item) => item.lessonId)), [items]);
  const selectedId = lessonIds.has(lessonId) ? lessonId : '';
  const filtered = items.filter((item) => !selectedId || item.lessonId === selectedId);

  return (
    <main className="space-y-4 p-4 pb-28">
      <Link to="/study" className="text-sm text-slate-500">← 학습</Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">심화 학습 복습</h1>
        {items.length > 0 && <button type="button" onClick={() => {
          if (window.confirm('심화 학습의 오답 목록을 지울까요?')) clear();
        }} className="text-xs text-slate-500 underline">오답 목록 지우기</button>}
      </div>
      {items.length > 0 && (
        <label className="block text-sm font-semibold">
          과 선택
          <select value={selectedId} onChange={(event) => setLessonId(event.target.value)}
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-white p-2 font-normal">
            <option value="">모든 과</option>
            {[...lessonIds].map((id) => <option key={id} value={id}>{meta.find((lesson) => lesson.id === id)?.titleKo ?? id}</option>)}
          </select>
        </label>
      )}
      <p className="text-xs text-slate-600">듣고 이해와 떠올리기를 @@LANG_KO@@·한글로 연습하세요. 네 가지 복습을 모두 통과하면 문장이 목록에서 빠져요.</p>
      {items.length === 0 ? (
        <p className="card text-sm text-slate-600">복습할 카드가 없어요. 심화 학습에서 못한 문장이 생기면 여기에 나타나요.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="복습 유형">
            {REVIEW_MODES.map((type) => (
              <button key={type} type="button" aria-pressed={type === mode} className={`${button} ${type === mode ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600'}`} onClick={() => setMode(type)}>
                {LABELS[type]} ({filtered.filter((item) => !item.passed?.[type]).length})
              </button>
            ))}
          </div>
          <ReviewRun key={`${selectedId}:${mode}`} mode={mode} items={filtered.filter((item) => !item.passed?.[mode])} />
        </>
      )}
      <ReviewSentenceMarks />
    </main>
  );
}

function ReviewRun({ mode, items }: { mode: ReviewMode; items: ReviewItem[] }) {
  const pass = useReviewStore((state) => state.pass);
  const [attempted, setAttempted] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [choices, setChoices] = useState<{ id: string; values: string[] } | null>(null);
  const current = items.find((item) => !attempted.includes(keyOf(item)));
  const id = current ? keyOf(current) : '';
  const listen = mode === 'listen-ko' || mode === 'listen-target';
  const targetAnswer = mode === 'listen-target' || mode === 'recall-ko';
  const answer = current ? (targetAnswer ? current.tl : current.ko) : '';

  useEffect(() => () => stopSpeak(), [id]);
  useEffect(() => {
    if (!listen || !current) return;
    let active = true;
    void loadLesson(current.lessonId).then((lesson) => {
      if (!active) return;
      const pool = lesson ? targetLines(lesson, 'combined') : items;
      const other = [...new Set(pool.map((line) => targetAnswer ? line.tl : line.ko))].filter((text) => text.trim() && text !== answer).slice(0, 3);
      const position = Math.floor(Math.random() * (other.length + 1));
      other.splice(position, 0, answer);
      setChoices({ id, values: other });
    });
    return () => { active = false; };
  }, [id, listen, targetAnswer, answer]);

  if (!current) return (
    <section className="card space-y-2 text-sm">
      <p>{items.length ? '이번 복습을 마쳤어요.' : '이 유형의 복습 대상이 없어요.'}</p>
      {items.length > 0 && <button type="button" onClick={() => setAttempted([])} className="font-semibold text-brand underline">다시 시작</button>}
    </section>
  );

  const next = (known: boolean) => {
    stopSpeak();
    setAttempted((previous) => [...previous, id]);
    setRevealed(false);
    setPicked(null);
    if (known) pass(current.lessonId, current.tl, mode);
  };
  const playback = (
    <button type="button" onClick={() => speak(current.tl)} className="inline-flex items-center gap-1.5 rounded-full border border-brand px-3 py-1.5 text-sm font-semibold text-brand">
      <Icon name="speaker" size={16} /> 원문 듣기
    </button>
  );

  return (
    <section className="card space-y-3" aria-label="복습 카드">
      {listen ? (
        <>
          {playback}
          <p className="text-sm text-slate-600">{targetAnswer ? '들리는 @@LANG_KO@@ 문장을 고르세요.' : '문장을 듣고 맞는 한국어 뜻을 고르세요.'}</p>
          {choices?.id === id && choices.values.length > 1 ? (
            <div className="space-y-2">
              {choices.values.map((option) => (
                <button key={option} type="button" disabled={picked !== null} lang={targetAnswer ? LANG.code : 'ko'}
                  className={`${button} block w-full text-left ${picked !== null && option === answer ? 'border-green-500 bg-green-50' : picked === option ? 'border-red-500 bg-red-50' : 'border-slate-200'}`}
                  onClick={() => setPicked(option)}>{option}</button>
              ))}
              {picked !== null && <>
                <p role="status" className="text-sm">{picked === answer ? '맞았어요.' : `정답은 ${answer}입니다.`}</p>
                <button type="button" onClick={() => next(picked === answer)} className={`${button} w-full border-brand bg-brand text-white`}>다음</button>
              </>}
            </div>
          ) : choices?.id === id && (
            <div className="space-y-2">
              {!revealed ? <button type="button" onClick={() => setRevealed(true)} className={button}>정답 확인</button>
                : <><p>{answer}</p><ReviewButtons next={next} /></>}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4 text-center">
          <p lang={targetAnswer ? 'ko' : LANG.code} className="text-lg font-semibold">{targetAnswer ? current.ko : current.tl}</p>
          {!revealed ? (
            <button type="button" onClick={() => setRevealed(true)} className={`${button} w-full border-brand bg-brand text-white`}>{targetAnswer ? '@@LANG_KO@@ 확인' : '한글 뜻 확인'}</button>
          ) : (
            <>
              <p lang={targetAnswer ? LANG.code : 'ko'} className="text-lg">{answer}</p>
              {playback}
              <ReviewButtons next={next} />
            </>
          )}
        </div>
      )}
    </section>
  );
}

function ReviewButtons({ next }: { next: (known: boolean) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={() => next(false)} className={`${button} border-slate-200`}>다시</button>
      <button type="button" onClick={() => next(true)} className={`${button} border-brand bg-brand text-white`}>알았어요</button>
    </div>
  );
}

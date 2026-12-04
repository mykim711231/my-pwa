import { LANG } from '../lang/config';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { loadLesson, loadMeta } from '../lib/contentLoader';
import { speak, speakAsync, speakDialogueB, stopSpeak } from '../lib/tts';
import { onPlaybackExit } from '../lib/playbackLifecycle';
import { useProgressStore } from '../stores/useProgressStore';
import { useReviewStore } from '../stores/useReviewStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import type { Lesson } from '../types/lesson';
import { useListeningTarget } from '../hooks/useListeningTarget';
import { LISTENING_TARGETS, targetLines, type ListeningItem, type ListeningTarget } from '../lib/listeningTargets';
import ListeningTargetSelector from '../components/ListeningTargetSelector';
import Icon from '../components/Icon';
import ShadowPractice from '../components/ShadowPractice';

type Stage = 0 | 1 | 2;
const STAGES = ['듣고 이해', '보고 떠올리기', '따라 말하기'] as const;
const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/** 선택한 대화의 모든 문장을 순서대로 재생한다. */
function usePlayAll(turns: ListeningItem[]) {
  const [playing, setPlaying] = useState(-1);
  const token = useRef(0);
  const stop = useCallback(() => { token.current++; stopSpeak(); setPlaying(-1); }, []);
  const play = useCallback(async () => {
    if (!turns.length) return;
    const my = ++token.current;
    for (let i = 0; i < turns.length; i++) {
      if (token.current !== my) return;
      setPlaying(i);
      const t = turns[i];
      if (t.speaker === 'B') await speakDialogueB(t.tl);
      else await speakAsync(t.tl);
      if (token.current !== my) return;
      await new Promise((r) => setTimeout(r, 400));
    }
    if (token.current === my) setPlaying(-1);
  }, [turns]);
  useEffect(() => () => { token.current++; stopSpeak(); }, []);
  return { playing, play, stop };
}

export default function MasteryPage() {
  const [params, setParams] = useSearchParams();
  const [meta, setMeta] = useState<Awaited<ReturnType<typeof loadMeta>>>([]);
  const id = params.get('id') ?? meta[0]?.id ?? '';
  const [lesson, setLesson] = useState<Lesson | null | undefined>(undefined);
  const { target, setTarget } = useListeningTarget();
  const [stage, setStage] = useState<Stage>(0);
  const [quiz, setQuiz] = useState<{ correct: number; total: number } | null>(null);
  const [recall, setRecall] = useState<{ correct: number; total: number } | null>(null);
  const [finished, setFinished] = useState(false);
  const [shadowDone, setShadowDone] = useState(false);
  const prog = useProgressStore();
  const review = useReviewStore();

  const reset = useCallback(() => {
    stopSpeak();
    setStage(0);
    setQuiz(null);
    setRecall(null);
    setFinished(false);
    setShadowDone(false);
  }, []);

  useEffect(() => { void loadMeta().then(setMeta); }, []);
  useEffect(() => {
    let active = true;
    reset();
    setLesson(undefined);
    if (id) void loadLesson(id).then((l) => { if (active) setLesson(l ?? null); });
    return () => { active = false; stopSpeak(); };
  }, [id, reset]);

  const turns = useMemo(() => lesson ? targetLines(lesson, target) : [], [lesson, target]);
  const targetLabel = LISTENING_TARGETS.find(([value]) => value === target)?.[1];
  const all = usePlayAll(turns);
  const showChunks = useSettingsStore((s) => s.showChunks);
  const toggle = useSettingsStore((s) => s.toggle);

  const changeTarget = (next: ListeningTarget) => {
    if (next === target) return;
    setTarget(next);
    reset();
  };

  const totalScore = quiz && recall
    ? Math.round(((quiz.correct / Math.max(1, quiz.total)) + (recall.correct / Math.max(1, recall.total))) * 50)
    : 0;
  const done = lesson ? prog.mastered[lesson.id] : undefined;

  const finish = () => {
    if (!lesson || !quiz || !recall) return;
    prog.markMastered(lesson.id, totalScore);
    setFinished(true);
  };

  if (lesson === undefined) return <main className="p-4">불러오는 중…</main>;
  if (lesson === null) return <main className="p-4">과를 찾을 수 없습니다. <Link to="/path" className="text-brand">목록으로</Link></main>;

  return (
    <main className="p-4 pb-28 space-y-4">
      <Link to={`/lesson/${lesson.id}`} className="text-sm text-slate-500">← {lesson.no}. {lesson.titleKo} 과 참고</Link>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">심화 학습</h1>
          <p className="text-sm text-slate-500">{lesson.titleKo} · {lesson.titleTarget}</p>
        </div>
        {done && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">{done.score}점</span>}
      </div>

      <div className="flex flex-wrap gap-2">
        <label className="text-sm font-semibold">
          과 선택
          <select value={lesson.id} onChange={(e) => setParams({ id: e.target.value, source: target }, { replace: true })} className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal">
            {meta.map((m) => <option key={m.id} value={m.id}>Vol.{m.vol} · {m.no}과 · {m.titleKo}</option>)}
          </select>
        </label>
      </div>

      <ListeningTargetSelector value={target} onChange={changeTarget} enabled={(value) => targetLines(lesson, value).length > 0} />
      <p className="text-xs text-slate-500">{targetLabel} · {turns.length}문장</p>

      <ol className="grid grid-cols-3 gap-1" aria-label="진행 단계">
        {STAGES.map((s, i) => (
          <li key={s}><button type="button" onClick={() => { if (stage !== i) { all.stop(); stopSpeak(); setStage(i as Stage); } }} aria-current={stage === i ? 'step' : undefined}
            className={`w-full rounded-lg border py-2 text-xs font-semibold ${stage === i ? 'border-brand bg-brand text-white' : i < stage ? 'border-brand-200 bg-brand-50 text-brand' : 'border-slate-200 bg-white text-slate-500'}`}>{i + 1}. {s}</button></li>
        ))}
      </ol>

      {stage === 2 && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={!turns.length} onClick={() => { if (all.playing >= 0) all.stop(); else void all.play(); }}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            <Icon name={all.playing >= 0 ? 'stop' : 'play'} size={16} /> {all.playing >= 0 ? '전체 듣기 멈추기' : `${targetLabel} 전체 듣기`}
          </button>
          <div className="flex items-center gap-2 text-sm">
            <span>의미단위 표시</span>
            <button type="button" role="switch" aria-checked={showChunks} onClick={() => toggle('showChunks')}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${showChunks ? 'bg-brand' : 'bg-slate-300'}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${showChunks ? 'right-0.5' : 'left-0.5'}`} />
            </button>
          </div>
          {all.playing >= 0 && <span role="status" className="text-xs text-slate-500">재생 중 {all.playing + 1}/{turns.length}문장</span>}
        </div>
      )}

      {stage === 0 && <Quiz key={`${lesson.id}:${target}:quiz`} turns={turns}
        onWrong={(t) => review.add({ lessonId: lesson.id, tl: t.tl, ko: t.ko })} onDone={(r) => setQuiz(r)} />}
      {stage === 1 && <Recall key={`${lesson.id}:${target}:recall`} turns={turns} onWrong={(t) => review.add({ lessonId: lesson.id, tl: t.tl, ko: t.ko })} onDone={(r) => setRecall(r)} />}
      <ShadowPractice key={`${lesson.id}:${target}:shadow`} turns={turns} active={stage === 2} done={shadowDone} onDone={() => setShadowDone(true)} />

      <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
        <p>듣고 이해 {quiz ? `${quiz.correct}/${quiz.total}` : '-'} · 떠올리기 {recall ? `${recall.correct}/${recall.total}` : '-'}</p>
        {quiz && recall && shadowDone && !finished && <button type="button" onClick={finish} className="mt-2 w-full rounded-full bg-brand py-2 font-semibold text-white">심화 학습 완료 · {totalScore}점</button>}
        {finished && <div className="mt-2 space-y-2"><p className="font-semibold text-brand">완료! {totalScore}점</p><Link to="/review" className="block text-center text-brand underline">틀린 문장 복습하기</Link></div>}
      </div>

      <nav className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm">
        <Link to={`/lesson/${lesson.id}`} className="text-slate-500">과로 돌아가기</Link>
        <Link to="/path" className="text-slate-500 underline">목차</Link>
      </nav>
    </main>
  );
}

function Quiz({ turns, onWrong, onDone }: { turns: ListeningItem[]; onWrong: (turn: ListeningItem) => void; onDone: (r: { correct: number; total: number }) => void }) {
  const rate = useSettingsStore((s) => s.rate);
  const voiceUri = useSettingsStore((s) => s.voiceUri);
  const questions = useMemo(() => {
    const pool = shuffle(turns).slice(0, Math.min(8, turns.length));
    return pool.map((t) => {
      const wrong = shuffle(turns.filter((x) => x.ko !== t.ko).map((x) => x.ko)).slice(0, 3);
      return { turn: t, options: shuffle([t.ko, ...wrong]) };
    });
  }, [turns]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const q = questions[i];

  useEffect(() => {
    if (!q) return;
    if (q.turn.speaker === 'B') void speakDialogueB(q.turn.tl, rate);
    else speak(q.turn.tl, rate, voiceUri);
  }, [q, rate, voiceUri]);
  if (!questions.length) return <p className="text-sm text-slate-500">문장이 없습니다.</p>;
  if (!q) return null;

  const choose = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    if (opt === q.turn.ko) setCorrect((n) => n + 1);
    else onWrong(q.turn);
  };
  const next = () => {
    if (i + 1 >= questions.length) onDone({ correct, total: questions.length });
    else { setI(i + 1); setPicked(null); }
  };

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-500"><span>{i + 1}/{questions.length}</span><span>듣고 뜻 고르기</span></div>
      <button type="button" onClick={() => { if (q.turn.speaker === 'B') void speakDialogueB(q.turn.tl, rate); else speak(q.turn.tl, rate, voiceUri); }} className="inline-flex items-center gap-1.5 rounded-full border border-brand px-3 py-1.5 text-sm font-semibold text-brand"><Icon name="speaker" size={14} /> 다시 듣기</button>
      <p className="text-sm text-slate-500">문장을 듣고 알맞은 뜻을 고르세요.</p>
      <ul className="space-y-2">
        {q.options.map((opt) => {
          const isPick = picked === opt;
          const isAnswer = opt === q.turn.ko;
          const cls = picked ? (isAnswer ? 'border-green-500 bg-green-50' : isPick ? 'border-red-400 bg-red-50' : 'border-slate-200') : 'border-slate-200';
          return <li key={opt}><button type="button" onClick={() => choose(opt)} className={`w-full rounded-xl border p-3 text-left text-sm ${cls}`}>{opt}</button></li>;
        })}
      </ul>
      {picked && <button type="button" onClick={next} className="w-full rounded-full bg-brand py-2 font-semibold text-white">{i + 1 >= questions.length ? '결과 보기' : '다음'}</button>}
    </section>
  );
}

function Recall({ turns, onWrong, onDone }: { turns: ListeningItem[]; onWrong: (t: ListeningItem) => void; onDone: (r: { correct: number; total: number }) => void }) {
  const cards = useMemo(() => shuffle(turns), [turns]);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [correct, setCorrect] = useState(0);
  const playback = useRef<AbortController | null>(null);
  const t = cards[i];
  const stopPlayback = useCallback(() => {
    if (!playback.current) return;
    playback.current.abort();
    playback.current = null;
    stopSpeak();
  }, []);
  useLayoutEffect(() => {
    const unsubscribe = onPlaybackExit(stopPlayback);
    return () => { unsubscribe(); stopPlayback(); };
  }, [stopPlayback]);

  if (!t) return <p className="text-sm text-slate-500">카드가 없습니다.</p>;
  const playAnswer = async () => {
    if (document.hidden) return;
    stopPlayback();
    const run = new AbortController();
    playback.current = run;
    if (t.speaker === 'B') await speakDialogueB(t.tl);
    else await speakAsync(t.tl);
    if (playback.current === run) playback.current = null;
  };
  const grade = (ok: boolean) => {
    stopPlayback();
    if (ok) setCorrect((n) => n + 1); else onWrong(t);
    if (i + 1 >= cards.length) onDone({ correct: ok ? correct + 1 : correct, total: cards.length });
    else { setI(i + 1); setFlipped(false); }
  };
  return (
    <section className="space-y-3">
      <div className="text-xs text-slate-500">카드 {i + 1}/{cards.length}</div>
      <div className="card min-h-40 grid place-items-center text-center">
        {!flipped ? <div><p className="text-lg font-semibold">{t.ko}</p><p className="mt-2 text-xs text-slate-500">@@LANG_KO@@로 말해 본 뒤 뒤집어 확인하세요.</p></div>
          : <div><p className="text-sm text-slate-500">{t.ko}</p><p lang={LANG.code} className="mt-2 font-target text-xl">{t.tl}</p><button type="button" aria-label="정답 듣기" onClick={() => void playAnswer()} className="mt-2 text-brand"><Icon name="speaker" size={16} /></button></div>}
      </div>
      {!flipped ? <button type="button" onClick={() => setFlipped(true)} className="w-full rounded-full bg-brand py-2 font-semibold text-white">뒤집기</button>
        : <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => grade(false)} className="rounded-xl border-2 border-red-300 bg-red-50 py-3 font-bold text-red-700">못함</button><button type="button" onClick={() => grade(true)} className="rounded-xl border-2 border-brand bg-brand-50 py-3 font-bold text-brand">맞음</button></div>}
    </section>
  );
}

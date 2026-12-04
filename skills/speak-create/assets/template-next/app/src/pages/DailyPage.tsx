import { LANG } from '../lang/config';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onPlaybackExit, playbackDelay } from '../lib/playbackLifecycle';
import { Link, useSearchParams } from 'react-router-dom';
import { loadLesson, loadMeta } from '../lib/contentLoader';
import { useListeningTarget } from '../hooks/useListeningTarget';
import { LISTENING_TARGETS, targetLines, type ListeningTarget } from '../lib/listeningTargets';
import ListeningTargetSelector from '../components/ListeningTargetSelector';
import { speakAsync, speakDialogueB, speakKorean, stopSpeak } from '../lib/tts';
import { today, useProgressStore } from '../stores/useProgressStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import type { Lesson, LessonMeta } from '../types/lesson';
import Icon from '../components/Icon';

const STEPS = [
  { sec: 60, name: '워밍업', desc: '음원 전체 듣기 (자막 없음)', mask: true },
  { sec: 60, name: '스크립트', desc: '스크립트 보며 다시 듣기', mask: false },
  { sec: 120, name: '표현 확인', desc: '모르는 표현을 확인하세요', mask: false },
  { sec: 120, name: '리듬 따라가기', desc: '의미 단위로 끊어 따라 읽기', mask: false },
  { sec: 120, name: '쉐도잉', desc: '듣고 바로 따라 말해 보세요', mask: false, hideKo: true },
  { sec: 120, name: '마무리', desc: '자막 없이 최종 듣기', mask: true },
] as const;

const mmss = (seconds: number) => {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
};

export default function DailyPage() {
  const [params, setParams] = useSearchParams();
  const [meta, setMeta] = useState<LessonMeta[]>([]);
  const routeId = params.get('id');
  const [id, setId] = useState<string | null>(routeId);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const { target, setTarget } = useListeningTarget();
  const [state, setState] = useState<'idle' | 'running' | 'paused' | 'done'>('idle');
  const [step, setStep] = useState(0);
  const [left, setLeft] = useState<number>(STEPS[0].sec);
  const [idx, setIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const prog = useProgressStore();
  const rate = useSettingsStore((s) => s.rate);
  const voiceUri = useSettingsStore((s) => s.voiceUri);
  const readKorean = useSettingsStore((s) => s.readKoreanInPractice);
  const stepRef = useRef(0);
  const cursor = useRef(0);
  stepRef.current = step;

  useEffect(() => { void loadMeta().then(setMeta); }, []);
  const rec = useMemo(() => meta.find((m) => !prog.done[m.id]) ?? meta[0], [meta, prog.done]);
  const curId = id ?? rec?.id ?? null;

  useEffect(() => {
    let active = true;
    setLesson(null);
    if (curId) void loadLesson(curId).then((l) => { if (active) setLesson(l ?? null); });
    return () => { active = false; };
  }, [curId]);

  const lines = useMemo(() => lesson ? targetLines(lesson, target) : [], [lesson, target]);

  const timerRef = useRef<number>();
  const playbackRef = useRef<AbortController>();
  const pauseSession = useCallback(() => {
    playbackRef.current?.abort();
    window.clearInterval(timerRef.current);
    stopSpeak();
    setState((current) => current === 'running' ? 'paused' : current);
  }, []);

  useEffect(() => onPlaybackExit(pauseSession), [pauseSession]);

  useEffect(() => {
    if (state !== 'running' || document.hidden) return;
    const t = window.setInterval(() => setLeft((v) => v - 0.25), 250);
    timerRef.current = t;
    return () => window.clearInterval(t);
  }, [state]);

  useEffect(() => {
    if (state !== 'running' || left > 0) return;
    if (step >= STEPS.length - 1) { finish(); return; }
    const n = step + 1;
    setStep(n);
    setLeft(STEPS[n].sec);
    setToast(`다음 단계: ${STEPS[n].name}`);
    window.setTimeout(() => setToast(null), 2500);
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state !== 'running' || document.hidden || !lines.length) return;
    const session = new AbortController();
    playbackRef.current = session;
    const { signal } = session;
    void (async () => {
      while (!signal.aborted) {
        const i = cursor.current % lines.length;
        setIdx(i);
        const started = Date.now();
        const koFirst = readKorean && step !== 4 && useSettingsStore.getState().koOrder === 'before';
        if (koFirst) {
          await speakKorean(lines[i].ko);
          if (signal.aborted) break;
          await playbackDelay(250, signal);
          if (signal.aborted) break;
        }
        if (lines[i].speaker === 'B') await speakDialogueB(lines[i].tl, rate);
        else await speakAsync(lines[i].tl, rate, voiceUri);
        const spent = Date.now() - started;
        if (signal.aborted) break;
        if (readKorean && step !== 4 && !koFirst) {
          await playbackDelay(250, signal);
          if (signal.aborted) break;
          await speakKorean(lines[i].ko);
          if (signal.aborted) break;
        }
        await playbackDelay(stepRef.current === 4 ? Math.min(6000, Math.max(1200, spent + 500)) : 450, signal);
        if (signal.aborted) break;
        cursor.current = (i + 1) % lines.length;
      }
    })();
    return () => { session.abort(); stopSpeak(); };
  }, [state, step, lines, rate, voiceUri, readKorean]);

  useEffect(() => {
    stopSpeak();
    return () => stopSpeak();
  }, []);

  const finish = () => {
    stopSpeak();
    if (lesson) prog.markDaily(lesson.id);
    setState('done');
  };

  const start = () => {
    if (!lesson || !lines.length) return;
    setId(lesson.id);
    prog.setLast(lesson.id);
    cursor.current = 0;
    setIdx(0);
    setStep(0);
    setLeft(STEPS[0].sec);
    setState('running');
  };

  const reset = useCallback(() => {
    stopSpeak();
    cursor.current = 0;
    setIdx(0);
    setStep(0);
    setLeft(STEPS[0].sec);
    setState('idle');
  }, []);

  useEffect(() => {
    setId(routeId);
    reset();
  }, [routeId, reset]);

  const changeTarget = (next: ListeningTarget) => {
    if (next === target) return;
    reset();
    setTarget(next);
  };

  const remaining = STEPS.slice(step + 1).reduce((a, s) => a + s.sec, 0) + Math.max(0, left);
  const cur = STEPS[step];
  const line = lines[idx];
  const total = STEPS.reduce((a, s) => a + s.sec, 0);
  const isDone = lesson ? prog.dailyDone[lesson.id] === today() : false;
  const targetLabel = LISTENING_TARGETS.find(([value]) => value === target)?.[1];

  return (
    <main className="p-4 pb-28 space-y-4">
      {lesson && <Link to={`/lesson/${lesson.id}`} className="text-sm text-slate-500">← {lesson.no}. {lesson.titleKo} 과 참고</Link>}
      <div className="flex items-center justify-between">
        <h1 className="inline-flex items-center gap-2 text-xl font-bold"><Icon name="timer" size={22} className="text-brand" /> 10분 데일리</h1>
        {state === 'running' || state === 'paused' ? <span className="font-mono text-lg">{mmss(remaining)}</span> : null}
      </div>

      <ListeningTargetSelector value={target} onChange={changeTarget} enabled={lesson ? (value) => targetLines(lesson, value).length > 0 : undefined} />
      {lesson && !lines.length && <p role="status" className="text-sm text-slate-500">선택한 대상의 문장이 없어요. 다른 대상을 선택해 주세요.</p>}
      <p className="text-xs text-slate-500">{targetLabel} · {lines.length}문장 {isDone ? '· 오늘 완료' : ''}</p>

      {state === 'idle' && (
        <section className="space-y-3">
          <p className="text-sm text-slate-600">선택한 대화나 표현을 10분 동안 듣고 따라 말해요. 6단계가 타이머로 자동 전환됩니다.</p>
          <label className="block text-sm font-semibold">
            오늘의 과
            <select value={curId ?? ''} onChange={(e) => {
              const q = new URLSearchParams(params); q.set('id', e.target.value); setParams(q, { replace: true });
            }} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal">
              {meta.map((m) => <option key={m.id} value={m.id}>Vol.{m.vol} · {m.no}과 · {m.titleKo}{m.id === rec?.id ? ' (추천)' : ''}</option>)}
            </select>
          </label>
          <ol className="space-y-1 rounded-xl border border-slate-200 bg-white p-3 text-sm">
            {STEPS.map((s, i) => <li key={s.name} className="flex gap-2"><span className="w-12 flex-none text-slate-500">{s.sec / 60}분</span><span><b>{i + 1}. {s.name}</b> — {s.desc}</span></li>)}
          </ol>
          <button type="button" disabled={!lines.length} onClick={start} className="w-full rounded-full bg-brand py-3 font-semibold text-white disabled:opacity-40">
            <span className="inline-flex items-center gap-2"><Icon name="play" size={18} /> 시작하기 ({total / 60}분)</span>
          </button>
        </section>
      )}

      {(state === 'running' || state === 'paused') && lesson && (
        <section className="space-y-3">
          <div className="flex gap-1" aria-label="단계">
            {STEPS.map((s, i) => <span key={s.name} className={`h-1.5 flex-1 rounded-full ${i < step ? 'bg-brand' : i === step ? 'bg-brand/60' : 'bg-slate-200'}`} />)}
          </div>
          <div>
            <div className="text-xs text-slate-500">{step + 1}/6 · {mmss(left)}</div>
            <h2 className="text-lg font-bold">{cur.name}</h2>
            <p className="text-sm text-slate-600">{cur.desc}</p>
          </div>

          <div className="min-h-40 rounded-2xl border border-slate-200 bg-white p-4">
            {line && (
              <div className={cur.mask ? 'select-none blur-md' : ''} aria-hidden={cur.mask}>
                {line.speaker && <p className="mb-2 text-xs text-slate-500">{line.speaker}</p>}
                <p lang={LANG.code} className="font-target text-xl leading-snug">{cur.name === '리듬 따라가기' ? line.chunks.join(' / ') : line.chunks.join(' ')}</p>
                {!('hideKo' in cur && cur.hideKo) && <p className="mt-1 text-base text-slate-600">{line.ko}</p>}
              </div>
            )}
          </div>

          <div className="flex gap-2">
            {state === 'running'
              ? <button type="button" className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold" onClick={pauseSession}><Icon name="pause" size={14} /> 일시정지</button>
              : <button type="button" className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white" onClick={() => setState('running')}><Icon name="play" size={14} /> 이어서 듣기</button>}
            <button type="button" disabled={state === 'paused'} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => setLeft(0)}>건너뛰기</button>
            <button type="button" className="ml-auto rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold" onClick={reset}>그만하기</button>
          </div>
        </section>
      )}

      {state === 'done' && lesson && (
        <section role="status" className="space-y-3 rounded-2xl border border-green-300 bg-green-50 p-5 text-center">
          <Icon name="check" size={40} className="mx-auto text-brand" />
          <h2 className="text-xl font-bold">오늘의 10분 완료!</h2>
          <p className="text-sm"><b>{lesson.no}. {lesson.titleKo}</b> · {targetLabel} 학습을 마쳤어요.</p>
          <div className="flex justify-center gap-2">
            <Link to={`/lesson/${lesson.id}`} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold">과 다시 보기</Link>
            <button type="button" onClick={reset} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">다시 시작</button>
          </div>
        </section>
      )}

      {toast && <div className="fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 pointer-events-none"><div className="rounded-full bg-slate-800 px-4 py-2 text-sm text-white shadow-lg">{toast}</div></div>}
    </main>
  );
}

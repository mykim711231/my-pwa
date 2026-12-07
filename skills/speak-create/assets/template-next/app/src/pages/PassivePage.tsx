import { useCallback, useEffect, useRef, useState } from 'react';
import { onPlaybackExit, playbackDelay } from '../lib/playbackLifecycle';
import { Link, useSearchParams } from 'react-router-dom';
import { loadLesson } from '../lib/contentLoader';
import { useListeningTarget } from '../hooks/useListeningTarget';
import { targetLines } from '../lib/listeningTargets';
import { speakAsync, speakDialogueB, speakKorean, stopSpeak } from '../lib/tts';
import { useSettingsStore } from '../stores/useSettingsStore';
import LessonRange from '../components/LessonRange';
import { useLessonRange } from '../hooks/useLessonRange';
import Icon from '../components/Icon';
import ScreenLock from '../components/ScreenLock';
import { useProgressStore } from '../stores/useProgressStore';

type Mode = 'one' | 'all' | 'shuffle';
const MODES: { v: Mode; l: string; icon: string }[] = [
  { v: 'one', l: '한 과 반복', icon: 'repeat' },
  { v: 'all', l: '순차', icon: 'arrowRight' },
  { v: 'shuffle', l: '랜덤', icon: 'shuffle' },
];
const btnBrand = 'inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';
// 레벨이 오를수록 사용자가 고른 속도에 곱하는 배율. 사용자 선호는 유지하고 상대적으로만 늦춘다.
const LEVEL_RATE: Record<number, number> = { 1: 1, 2: 1, 3: 0.85, 4: 0.8 };
const CHUNK_GAP = 300;
function clampRate(value: number): number {
  return Math.min(1.4, Math.max(0.6, Math.round(value * 100) / 100));
}
/** 문장 길이에 비례한 발화 후 대기(600~1800ms). 공백을 뺀 글자 수로 계산한다. */
function gapFor(text: string): number {
  const chars = [...text.replace(/\s+/g, '')].length;
  return Math.min(1800, Math.max(600, 600 + Math.max(0, chars - 12) * 40));
}

export default function PassivePage() {
  const [params] = useSearchParams();
  const requestedId = params.get('id');
  const range = useLessonRange(requestedId, 'all');
  const { target } = useListeningTarget();
  const [mode, setMode] = useState<Mode>('all');
  const passiveLast = useProgressStore((s) => s.passiveLast);
  const setPassiveLast = useProgressStore((s) => s.setPassiveLast);
  const [cur, setCur] = useState<string | null>(requestedId ?? passiveLast);
  const currentId = cur && range.selected.has(cur) ? cur : range.scope[0]?.id ?? '';
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const rate = useSettingsStore((s) => s.rate);
  const voiceUri = useSettingsStore((s) => s.voiceUri);
  const readKorean = useSettingsStore((s) => s.readKoreanInPractice);
  const passiveLock = useSettingsStore((s) => s.passiveLock);
  const setPassiveLock = useSettingsStore((s) => s.setPassiveLock);
  const passiveChunk = useSettingsStore((s) => s.passiveChunk);
  const autoLevelRate = useSettingsStore((s) => s.autoLevelRate);
  const [unlocked, setUnlocked] = useState(false);
  const session = useRef<AbortController | null>(null);
  const checkpoint = useRef<{ id: string; selection: string; index: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const listRef = useRef(range.scope);
  listRef.current = range.scope;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => () => { session.current?.abort(); session.current = null; stopSpeak(); }, []);

  const stop = useCallback(() => {
    session.current?.abort(); session.current = null;
    stopSpeak();
    setPlaying(false);
  }, []);

  useEffect(() => {
    stop();
    checkpoint.current = null;
    setPaused(false);
    setNote(null);
    setCur(requestedId ?? useProgressStore.getState().passiveLast);
  }, [requestedId, stop]);

  const resetPlayback = () => {
    stop();
    checkpoint.current = null;
    setPaused(false);
    setNote(null);
  };

  const changeRange = (next: ReadonlySet<string>) => {
    resetPlayback();
    range.setSelected(next);
  };

  useEffect(() => onPlaybackExit(() => {
    if (!session.current) return;
    stop();
    setPaused(true);
  }), [stop]);

  const playFrom = async (startId: string, resume = false) => {
    if (document.hidden || !listRef.current.some(({ id }) => id === startId)) return;
    session.current?.abort();
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    stopSpeak();
    setPaused(false);
    setUnlocked(false);
    if (!resume) checkpoint.current = null;
    setPlaying(true);
    setNote(null);
    let id: string | null = startId;
    let emptyLessons = 0;
    while (id && !signal.aborted) {
      const lesson = await loadLesson(id);
      if (!lesson || signal.aborted) break;
      setCur(id);
      setPassiveLast(id);
      const level = Number(lesson.level) || 1;
      const levelRate = clampRate(autoLevelRate ? rate * (LEVEL_RATE[level] ?? 1) : rate);
      const lines = targetLines(lesson, target);
      const position = checkpoint.current;
      const offset = position?.id === id && position.selection === target ? position.index : 0;
      for (let index = offset; index < lines.length; index++) {
        const line = lines[index];
        checkpoint.current = { id, selection: target, index };
        if (signal.aborted) return;
        if (readKorean) { // 편하게 듣기는 한국어 → 원문 순서로 고정
          await speakKorean(line.ko);
          if (signal.aborted) return;
          await playbackDelay(250, signal);
          if (signal.aborted) return;
        }
        const speakLine = (text: string) => line.speaker === 'B'
          ? speakDialogueB(text, levelRate)
          : speakAsync(text, levelRate, voiceUri);
        const chunks = Array.isArray(line.chunks) ? line.chunks.filter(Boolean) : [];
        if (passiveChunk && chunks.length > 1) {
          for (const chunk of chunks) {
            if (signal.aborted) return;
            await speakLine(chunk);
            if (signal.aborted) return;
            await playbackDelay(CHUNK_GAP, signal);
          }
        } else {
          await speakLine(line.tl);
          if (signal.aborted) return;
          await playbackDelay(gapFor(line.tl), signal);
        }
      }
      if (signal.aborted) return;
      checkpoint.current = null;
      emptyLessons = lines.length ? 0 : emptyLessons + 1;
      if (!lines.length) setNote('이 과에는 대화가 없어요.');
      const list = listRef.current;
      if (emptyLessons >= list.length || (!lines.length && modeRef.current === 'one')) break;
      const mo = modeRef.current;
      if (mo === 'one') id = id;
      else if (mo === 'shuffle' && list.length > 1) {
        const other = list.filter((lesson) => lesson.id !== id);
        id = other[Math.floor(Math.random() * other.length)].id;
      } else id = list[(list.findIndex((x) => x.id === id) + 1) % list.length].id;
    }
    if (!signal.aborted) { session.current = null; setPlaying(false); }
  };


  return (
    <main className="p-4 pb-28 space-y-4">
      <h1 className="inline-flex items-center gap-2 text-xl font-bold"><Icon name="headphones" size={22} className="text-brand" /> 편하게 듣기</h1>
      <p className="text-sm text-slate-600">기본·응용 대화를 차례로 들려줘요. 마지막으로 들은 과부터 이어서 재생해요. 화면을 켜 둔 상태에서 사용해 주세요.</p>

      {range.loading && <p role="status" className="text-sm text-slate-500">교재 목록을 불러오는 중이에요.</p>}
      {range.failed && <p role="status" className="text-sm text-slate-600">교재 목록을 불러오지 못했어요.</p>}
      {range.lessons.length > 0 && <LessonRange lessons={range.lessons} selected={range.selected} onChange={changeRange} />}
      {range.lessons.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="반복 모드">
            {MODES.map((entry) => (
              <button key={entry.v} type="button" role="radio" aria-checked={mode === entry.v} onClick={() => setMode(entry.v)}
                className={'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ' + (mode === entry.v ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white')}>
                <Icon name={entry.icon} size={14} /> {entry.l}
              </button>
            ))}
          </div>
          {range.scope.length > 0 && (
            <label className="block text-sm font-semibold">
              재생할 과
              <select aria-label="재생할 과" value={currentId} onChange={(event) => { resetPlayback(); setCur(event.target.value); }}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal">
                {range.scope.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>{lesson.vol}권 {lesson.no}과 · {lesson.titleKo}</option>
                ))}
              </select>
            </label>
          )}
          <div className="flex items-center gap-2">
            {playing ? (
              <button type="button" className={btnBrand} onClick={stop}><Icon name="pause" size={16} /> 멈춤</button>
            ) : (
              <button type="button" className={btnBrand} disabled={!currentId} onClick={() => void playFrom(currentId, true)}>
                <Icon name="play" size={16} /> {paused ? '이어서 듣기' : '재생'}
              </button>
            )}
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={passiveLock} className="accent-brand"
                onChange={(event) => { setPassiveLock(event.target.checked); setUnlocked(false); }} />
              화면 이동 방지
            </label>
            {!currentId && <span role="status" className="text-xs text-slate-500">재생할 과를 선택해 주세요.</span>}
          </div>
          <p className="text-xs text-slate-500">켜 두고 재생하면 재생 중 터치를 막아요. 주머니에 넣어도 화면이 바뀌지 않아요.</p>
          {note && <p role="status" className="text-xs text-amber-800">{note}</p>}
        </>
      )}
      {playing && passiveLock && !unlocked && (
        <ScreenLock
          title={(() => { const lesson = range.lessons.find((item) => item.id === currentId); return lesson ? `${lesson.vol}권 ${lesson.no}과 · ${lesson.titleKo}` : ''; })()}
          onUnlock={() => setUnlocked(true)} />
      )}
      <Link to="/study" className="block text-center text-sm text-slate-500 underline">학습 메뉴</Link>
    </main>
  );
}

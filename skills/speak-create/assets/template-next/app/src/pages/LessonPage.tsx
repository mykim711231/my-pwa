import { alignRuby } from '../lang/ruby';
import TermText from '../components/TermText';
import { formatReading, hasReading } from '../lang/reading';
import { LANG } from '../lang/config';
import { STRESS_LEGEND } from '../lang/stress';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { onPlaybackExit, playbackDelay } from '../lib/playbackLifecycle';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { loadLesson, loadMeta, loadVocabularyGroups } from '../lib/contentLoader';
import { lessonDialogues } from '../lib/lessonDialogues';
import { LESSON_TABS, parseLessonTab, type LessonTab } from '../lib/listeningTargets';
import type { ExpressionKind } from '../lib/expressionSearch';
import { usePlaybackFollow } from '../hooks/usePlaybackFollow';
import { sentenceMarkId } from '../lib/sentenceMarks';
import { speakAsync, speakDialogueB, speakKorean, stopSpeak } from '../lib/tts';
import { useProgressStore } from '../stores/useProgressStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import type { Lesson, LessonMeta, Turn, Vocab, VocabularyGroup } from '../types/lesson';
import Icon from '../components/Icon';
import SentenceMarkButton from '../components/SentenceMarkButton';
import WordSheet from '../components/WordSheet';
import WordText, { type WordSelection } from '../components/WordText';

type Tab = LessonTab;
const groupKindLabel: Record<string, string> = {
  meaning: '의미', nuance: '뉘앙스', synonym: '유의어', antonym: '반의어',
  related: '연관어', confusable: '혼동어', situation: '상황',
};
const TABS = LESSON_TABS.map(([key]) => key);
const TAB_NAMES = Object.fromEntries(LESSON_TABS) as Record<Tab, string>;
const chip = (on: boolean, padding = 'px-3') => `rounded-full border ${padding} py-1.5 text-sm font-semibold ${on ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600'}`;
const LISTENING_STAGES: { label: string; showTarget: boolean; showKo: boolean; shadow?: boolean; recall?: boolean }[] = [
  { label: '@@LANG_KO@@와 뜻 보기', showTarget: true, showKo: true },
  { label: '소리만 듣기', showTarget: false, showKo: false },
  { label: '@@LANG_KO@@를 보며 따라 말하기', showTarget: true, showKo: false, shadow: true },
  { label: '한국어를 보고 @@LANG_KO@@ 떠올리기', showTarget: true, showKo: true, recall: true },
];
type ListeningLine = { kind: 'basic' | 'applied' | 'vocab' | 'memory'; idx: number; text: string; translation: string; speaker?: Turn['speaker'] };
type Playback =
  | { kind: ListeningLine['kind']; idx: number; sequence: { group: Tab; stage: number | null; recalling: boolean; position: number; total: number } }
  | { kind: string; idx: number; text: string; sequence?: undefined };

function listeningLines(dialogues: ReturnType<typeof lessonDialogues>, group: Tab, vocabulary: Vocab[]): ListeningLine[] {
  if (group === 'vocab' || group === 'memory') return vocabulary.map((word, idx) => ({ kind: group, idx, text: word.term, translation: word.meaning }));
  const lines: ListeningLine[] = [];
  let offset = 0;
  for (const dialog of dialogues[group] ?? []) {
    dialog.turns.forEach((turn, index) => lines.push({ kind: group, idx: offset + index, text: turn.tl, translation: turn.ko, speaker: turn.speaker }));
    offset += dialog.turns.length;
  }
  return lines;
}

export default function LessonPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const focusMatch = /^(basic|applied|required|expanded|vocab|practice)-\d+$/.exec(params.get('focus') ?? '');
  const [lesson, setLesson] = useState<Lesson | null | undefined>(undefined);
  const dialogues = useMemo(() => lesson?.id === id ? lessonDialogues(lesson) : undefined, [id, lesson]);
  const placement = focusMatch && dialogues?.placements.get(focusMatch[0]);
  const focus = placement?.key ?? focusMatch?.[0];
  const initialTab = placement?.tab ?? parseLessonTab(focusMatch?.[1] ?? params.get('tab'));
  const [meta, setMeta] = useState<LessonMeta[]>([]);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [loadedGroups, setLoadedGroups] = useState<{ id: string; groups: VocabularyGroup[] } | null>(null);
  const [playing, setPlaying] = useState<Playback | null>(null);
  const [listeningDone, setListeningDone] = useState<'guided' | 'once' | null>(null);
  const [koreanUnavailable, setKoreanUnavailable] = useState(false);
  const [word, setWord] = useState<WordSelection | null>(null);
  const session = useRef<AbortController | null>(null);
  const checkpoint = useRef<{ group: Tab; guided: boolean; round: number; index: number } | null>(null);
  const cancel = useCallback(() => {
    session.current?.abort();
    session.current = null;
    stopSpeak();
  }, []);
  useEffect(() => onPlaybackExit(() => {
    if (!session.current) return;
    cancel();
    setPlaying(null);
  }), [cancel]);
  const settings = useSettingsStore();
  const setLast = useProgressStore((state) => state.setLast);
  const activeStage = playing?.sequence?.stage;
  const stage = activeStage == null ? undefined : LISTENING_STAGES[activeStage];
  const recalling = playing?.sequence?.recalling;
  const showTarget = stage ? stage.showTarget && !recalling : settings.showTarget;
  const showKorean = stage?.showKo ?? settings.showKo;
  const playbackKey = playing?.sequence ? `${playing.kind}-${playing.idx}` : '';
  const follow = usePlaybackFollow(playbackKey, `${id}:${tab}`, !!lesson);
  useEffect(() => { if (listeningDone) window.scrollTo({ top: 0, behavior: 'instant' }); }, [listeningDone]);

  useEffect(() => { void loadMeta().then(setMeta); }, []);
  const loaded = loadedGroups?.id === id;
  const memoryGroups = loaded ? loadedGroups.groups : [];
  useEffect(() => {
    if (tab !== 'memory' || !id || loaded) return;
    let active = true;
    void loadVocabularyGroups(id).then(
      (groups) => { if (active) setLoadedGroups({ id, groups }); },
      () => { if (active) setLoadedGroups({ id, groups: [] }); },
    );
    return () => { active = false; };
  }, [tab, id, loaded]);
  useEffect(() => {
    let active = true;
    setLesson(undefined);
    if (id) void loadLesson(id).then((l) => { if (active) { setLesson(l ?? null); if (l) setLast(l.id); } });
    return () => { active = false; };
  }, [id, setLast]);
  useEffect(() => {
    setTab(initialTab);
    setPlaying(null);
    setListeningDone(null);
    setKoreanUnavailable(false);
    setWord(null);
    return () => { checkpoint.current = null; cancel(); };
  }, [id, focus, initialTab, cancel]);

  useEffect(() => {
    if (!focus || lesson?.id !== id || tab !== initialTab) return;
    const frame = requestAnimationFrame(() => {
      const item = document.getElementById(`lesson-entry-${focus}`);
      item?.focus({ preventScroll: true });
      item?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [focus, id, initialTab, lesson, tab]);

  const stopAll = () => {
    checkpoint.current = null;
    cancel();
    setPlaying(null);
    setListeningDone(null);
    setKoreanUnavailable(false);
  };

  const playSequence = async (group: Tab, lines: ListeningLine[], guided = false) => {
    const previous = playing?.sequence;
    const stop = previous?.group === group && guided === (previous.stage !== null);
    const saved = checkpoint.current;
    stopAll();
    if (document.hidden || stop || !lines.length) return;
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    const run = saved?.group === group && saved.guided === guided ? saved : { group, guided, round: 0, index: 0 };
    checkpoint.current = run;
    const stages = guided ? LISTENING_STAGES : [undefined];
    const readKorean = !guided && settings.readKoreanInLessons;
    try {
      for (let round = run.round; round < stages.length; round++) {
        const pass = stages[round];
        for (let index = round === run.round ? run.index : 0; index < lines.length; index++) {
          const line = lines[index];
          run.round = round;
          run.index = index;
          if (signal.aborted) return;
          const current = { kind: line.kind, idx: line.idx };
          const sequence = { group, stage: guided ? round : null, recalling: !!pass?.recall, position: index + 1, total: lines.length };
          setPlaying({ ...current, sequence });
          if (pass?.recall) {
            await playbackDelay(Math.min(7000, 2600 + line.text.split(/\s+/).length * 250), signal);
            if (signal.aborted) return;
            setPlaying({ ...current, sequence: { ...sequence, recalling: false } });
          }
          const started = Date.now();
          const koFirst = !!readKorean && !!line.translation && settings.koOrder === 'before';
          if (koFirst) {
            const played = await speakKorean(line.translation);
            if (signal.aborted) return;
            setKoreanUnavailable(!played);
            await playbackDelay(250, signal);
            if (signal.aborted) return;
          }
          if (line.speaker === 'B') await speakDialogueB(line.text, settings.rate);
          else await speakAsync(line.text, settings.rate, settings.voiceUri);
          if (signal.aborted) return;
          if (readKorean && line.translation && !koFirst) {
            await playbackDelay(250, signal);
            if (signal.aborted) return;
            const played = await speakKorean(line.translation);
            if (signal.aborted) return;
            setKoreanUnavailable(!played);
          }
          await playbackDelay(pass?.shadow ? Math.max(1200, Date.now() - started) : 350, signal);
        }
      }
      if (!signal.aborted) setListeningDone(guided ? 'guided' : 'once');
    } finally {
      if (!signal.aborted) { session.current = null; checkpoint.current = null; setPlaying(null); }
    }
  };

  const playText = async (kind: string, idx: number, text: string, speaker?: Turn['speaker']) => {
    stopAll();
    if (document.hidden) return;
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    setPlaying({ kind, idx, text });
    if (speaker === 'B') await speakDialogueB(text, settings.rate);
    else await speakAsync(text, settings.rate, settings.voiceUri);
    if (!signal.aborted) { session.current = null; setPlaying(null); }
  };

  const { prev, next } = useMemo(() => {
    const i = meta.findIndex((m) => m.id === id);
    return { prev: i > 0 ? meta[i - 1] : undefined, next: i >= 0 ? meta[i + 1] : undefined };
  }, [meta, id]);


  if (focus?.startsWith('practice-')) return <Navigate to={`/study?id=${encodeURIComponent(id)}`} replace />;
  if (lesson === undefined) return <main className="p-4">불러오는 중…</main>;
  if (lesson === null) return <main className="p-4">과를 찾을 수 없습니다. <Link to="/path" className="text-brand">목록으로</Link></main>;

  const tabDialogs = tab === 'basic' || tab === 'applied' ? dialogues?.[tab] ?? [] : [];
  const isVocabulary = tab === 'vocab' || tab === 'memory';
  const vocabulary = tab === 'memory' ? memoryGroups.flatMap((group) => group.words) : lesson.vocab;
  const lines = dialogues ? listeningLines(dialogues, tab, vocabulary) : [];
  const sequencePlaying = playing?.sequence?.group === tab && playing.sequence.stage === null;
  const playCurrent = (guided = false) => { void playSequence(tab, lines, guided); };
  const selectTab = (t: Tab) => { if (t !== tab) { stopAll(); setTab(t); } };
  const moveTab = (event: KeyboardEvent<HTMLButtonElement>) => {
    const current = TABS.indexOf(tab);
    let index: number;
    switch (event.key) {
      case 'ArrowLeft': index = (current + TABS.length - 1) % TABS.length; break;
      case 'ArrowRight': index = (current + 1) % TABS.length; break;
      case 'Home': index = 0; break;
      case 'End': index = TABS.length - 1; break;
      default: return;
    }
    event.preventDefault();
    const nextTab = TABS[index];
    selectTab(nextTab);
    document.getElementById(`lesson-tab-${nextTab}`)?.focus();
  };
  const panelProps = { role: 'tabpanel', id: `lesson-panel-${tab}`, 'aria-labelledby': `lesson-tab-${tab}` };
  const openWord = (selection: WordSelection) => { stopAll(); setWord(selection); };
  const closeWord = () => { stopAll(); setWord(null); };
  const location = (kind: ExpressionKind | 'memory', index: number) => {
    const key = `${kind}-${index}`;
    return { id: `lesson-entry-${key}`, tabIndex: key === focus ? -1 : undefined, 'data-expression-match': key === focus || undefined, 'data-playback-line': key };
  };

  const renderVocabulary = (words: Vocab[], start: number, label: string) => (
      <ul className="space-y-2" aria-label={label}>
        {words.map((v, row) => {
          const i = start + row;
          const kind = tab === 'memory' ? 'memory' : 'vocab';
          const playingExample = playing?.kind === 'vocab-example' && playing.idx === i;
          const current = playing?.kind === tab && playing.idx === i;
          const showTerm = showTarget && (!stage?.recall || current);
          return (
            <li key={i} {...location(kind, i)} aria-current={current || playingExample || undefined} className={`card !p-3 ${current || playingExample ? 'ring-2 ring-brand' : ''}`}>
              <div className="flex items-start gap-2">
                <button type="button" aria-label="듣기" onClick={() => void playText(tab, i, v.term)} className="grid h-8 w-8 flex-none place-items-center rounded-full bg-brand text-white"><Icon name="speaker" size={14} /></button>
                <div className="min-w-0">
                  {showTerm && <p className="font-target text-lg font-semibold"><button lang={LANG.code} type="button" aria-haspopup="dialog" className="cursor-pointer rounded-sm text-left hover:bg-brand-50 hover:underline focus-visible:bg-brand-50" onClick={(event) => openWord({ entry: v, trigger: event.currentTarget })}><TermText term={v.term} ipa={v.ipa} show={settings.showIpa} /></button> {settings.showIpa && hasReading(v.ipa, v.term) && <span className="font-sans text-sm text-slate-600">{formatReading(v.ipa, 'word')}</span>} {v.pos && <span className="font-sans text-xs text-slate-500">{v.pos}</span>}</p>}
                  {showKorean && <p className="text-sm text-slate-700">{v.meaning}</p>}
                  {v.nuance && <p className="text-xs font-medium text-brand mt-1">{v.nuance}</p>}
                  {!stage && v.example && (
                    <>
                      {showTarget && <WordText text={v.example} className="mt-1 text-sm text-slate-800" onSelect={openWord} />}
                      {showKorean && <p className="text-xs text-slate-500">{v.translation}</p>}
                      <button type="button" onClick={() => { if (playingExample) stopAll(); else void playText('vocab-example', i, v.example); }} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand">
                        <Icon name="speaker" size={13} /> {playingExample ? '예문 재생 멈추기' : '예문 듣기'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
  );

  return (
    <main ref={follow.readingRef} className="p-4 pb-28 space-y-4">
      <Link to="/path" className="inline-flex items-center gap-1 text-sm text-slate-500"><Icon name="chevronLeft" size={16} /> 학습 경로</Link>

      <header>
        <p className="text-xs font-semibold text-brand">Vol.{lesson.vol} · {lesson.no}과</p>
        <h1 className="mt-1 text-xl font-bold">
          {lesson.titleKo} <span lang={LANG.code} className="font-target font-normal text-slate-500">· {lesson.titleTarget}</span>
        </h1>
        <p className="mt-1 text-xs text-slate-500">Level {lesson.level}</p>
        {lesson.goals['자료 성격'] && <p className="mt-2 text-sm text-slate-600">{lesson.goals['자료 성격']}</p>}
      </header>

      <div ref={follow.controlsRef} role="group" aria-label="학습 도구" className="sticky z-20 flex flex-wrap items-center gap-2 bg-paper py-1">
        <Link to={`/daily?id=${lesson.id}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-brand bg-brand px-2 py-1.5 text-sm font-semibold text-white">
          <Icon name="timer" size={14} /> 10분 데일리
        </Link>
        <Link to={`/mastery?id=${lesson.id}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-brand px-2 py-1.5 text-sm font-semibold text-brand">
          <Icon name="target" size={14} /> 심화 학습
        </Link>
        <button type="button" onClick={() => playCurrent(true)} className={`${chip(!!stage, 'px-2')} whitespace-nowrap`} aria-pressed={!!stage} disabled={!lines.length}>
          {stage ? '학습 듣기 멈추기' : `${TAB_NAMES[tab]} ${LISTENING_STAGES.length}단계 학습 듣기`}
        </button>
        <button type="button" onClick={() => playCurrent()} className={`${chip(sequencePlaying, 'px-2')} whitespace-nowrap`} aria-pressed={sequencePlaying} disabled={!lines.length}>
          <span className="inline-flex items-center gap-1"><Icon name={sequencePlaying ? 'stop' : 'play'} size={14} /> {sequencePlaying ? '멈추기' : `${TAB_NAMES[tab]} 전체 듣기`}</span>
        </button>
        {playing?.sequence && (
          <span role="status" className="basis-full rounded-lg border border-brand bg-white px-3 py-1.5 text-xs text-brand">
            {stage && activeStage != null ? `${activeStage + 1}/${LISTENING_STAGES.length}단계 · ${stage.label} · ` : '재생 중 '}
            {playing.sequence.position}/{playing.sequence.total}{tab === 'memory' ? '항목' : isVocabulary ? '단어' : '문장'}
          </span>
        )}
      </div>
      {listeningDone === 'guided' && <p role="status" className="text-sm text-brand">{LISTENING_STAGES.length}단계 학습 듣기를 마쳤어요. 기존 표시 설정으로 돌아왔어요.</p>}
      {koreanUnavailable && (
        <p role="status" className="text-xs text-slate-600">한국어 음성을 재생할 수 없어 @@LANG_KO@@로 이어서 듣고 있어요. <Link to="/settings#korean-voice-settings" className="font-semibold text-brand underline">한국어 음성 확인</Link></p>
      )}

      <div role="tablist" aria-label="학습 영역" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200">
        {TABS.map((kind) => (
          <button key={kind} type="button" role="tab" id={`lesson-tab-${kind}`} aria-controls={`lesson-panel-${kind}`} aria-selected={tab === kind}
            tabIndex={tab === kind ? 0 : -1} onClick={() => selectTab(kind)} onKeyDown={moveTab}
            className={`-mb-px min-h-10 flex-1 whitespace-nowrap border-b-2 px-1 py-2 text-xs font-semibold min-[480px]:px-2 min-[480px]:text-sm ${tab === kind ? 'border-brand text-brand' : 'border-transparent text-slate-600'}`}>
            {TAB_NAMES[kind]}
          </button>
        ))}
      </div>
      {TABS.filter((kind) => kind !== tab).map((kind) => (
        <div key={kind} role="tabpanel" id={`lesson-panel-${kind}`} aria-labelledby={`lesson-tab-${kind}`} hidden />
      ))}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!!stage} aria-pressed={showTarget} className={chip(showTarget)} onClick={() => settings.toggle('showTarget')}>@@LANG_KO@@</button>
        <button type="button" disabled={!!stage} aria-pressed={showKorean} className={chip(showKorean)} onClick={() => settings.toggle('showKo')}>한글</button>
        {(LANG.dialogueReading || isVocabulary) && (() => { const key = isVocabulary ? 'showIpa' : 'showDialogueReading'; return <button type="button" disabled={!!stage} aria-pressed={settings[key]} className={chip(settings[key])} onClick={() => settings.toggle(key)}>@@READING_LABEL@@</button>; })()}
        {!isVocabulary && <button type="button" aria-pressed={settings.showChunks} className={chip(settings.showChunks)} onClick={() => settings.toggle('showChunks')}>의미단위</button>}
        {playing && !playing.sequence && <span className="self-center text-xs text-slate-500">재생 중</span>}
      </div>
      {!stage && settings.showTarget && (
        <p className="text-xs text-slate-600">@@LANG_KO@@ 단어를 누르면 뜻과 발음을 볼 수 있어요. <Link to="/dictionary" className="font-semibold text-brand underline">단어장에서 묶음 암기</Link>{settings.showIpa && STRESS_LEGEND && <> {STRESS_LEGEND}</>}</p>
      )}
      {!stage && tabDialogs.length > 0 && (
        <p className="text-xs text-slate-600">이해도 표시를 누르면 ✓ 이해했어요, ? 헷갈려요, ! 다시 볼래요 순서로 바뀌어요. !에서 한 번 더 누르면 표시가 지워져요. <Link to="/review#sentence-marks-heading" className="font-semibold text-brand underline">표시한 문장 보기</Link></p>
      )}

      {!isVocabulary && (
        <div {...panelProps} className="space-y-4">
          <section className="card">
            <h2 className="text-sm font-bold text-brand">학습 목표</h2>
            <p className="mt-1 text-sm text-slate-700">{lesson.goals['말하기 목표']}</p>
            {lesson.goals['상황 검색어'] && <p className="mt-1 text-xs text-slate-500">상황 · {lesson.goals['상황 검색어']}</p>}
            {lesson.goals['핵심 문법'] && <p className="mt-1 text-xs text-slate-500">{lesson.goals['핵심 문법']}</p>}
          </section>
          <div key={tab} className="space-y-4">
            {tabDialogs.map((dialog, dialogIndex) => {
              const offset = tabDialogs.slice(0, dialogIndex).reduce((count, previous) => count + previous.turns.length, 0);
              return (
                <section key={dialogIndex} className="space-y-2">
                  {dialog.title && <h3 className="text-sm font-semibold text-brand">{dialog.title}</h3>}
                  {!stage && dialog.context && <p className="rounded-lg bg-brand-50 p-2 text-sm text-slate-700"><DialogText text={dialog.context} /></p>}
                  {dialog.turns.map((t, i) => {
                    const index = offset + i;
                    const current = playing?.kind === dialog.kind && playing.idx === index;
                    const lineShowTarget = showTarget && (!stage?.recall || current);
                    return (
                      <DialogueLine key={i} turn={t} markId={sentenceMarkId(lesson.id, dialog.kind, t.tl)} playing={current} showTarget={lineShowTarget} showReading={LANG.dialogueReading && settings.showDialogueReading} readingMode={!settings.fadeReading || lesson.level <= 2 ? 'show' : lesson.level === 3 ? 'tap' : 'hide'} showKo={showKorean} showChunks={settings.showChunks} onPlay={() => void playText(dialog.kind, index, t.tl, t.speaker)} onWord={openWord} location={location(dialog.kind, index)} />
                    );
                  })}
                </section>
              );
            })}
          </div>
          {!tabDialogs.length && <p className="text-sm text-slate-500">대화가 아직 없어요.</p>}
        </div>
      )}

      {tab === 'vocab' && <div {...panelProps}>{renderVocabulary(lesson.vocab, 0, '주요 단어')}</div>}

      {tab === 'memory' && (
        <div {...panelProps} className="space-y-4">
          <header>
            <h2 className="text-sm font-bold text-brand">묶음 단어</h2>
            <p className="text-sm text-slate-600">{lesson.titleKo} · {lesson.titleTarget}</p>
          </header>
          {memoryGroups.length === 0 && <p role="status" className="text-sm text-slate-600">{loaded ? '이 과의 묶음 단어를 불러오지 못했어요.' : '묶음 단어를 불러오는 중이에요.'}</p>}
          {memoryGroups.map((group, groupIndex) => (
            <section key={group.title} className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-brand">{group.title} ({group.words.length})</h3>
                {group.kind && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand">{groupKindLabel[group.kind] ?? group.kind}</span>}
              </div>
              {group.description && <p className="text-xs text-slate-500">{group.description}</p>}
              {renderVocabulary(group.words, memoryGroups.slice(0, groupIndex).reduce((count, previous) => count + previous.words.length, 0), group.title)}
            </section>
          ))}
        </div>
      )}

      <nav className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
        {prev ? <Link to={`/lesson/${prev.id}`} className="rounded-full border border-slate-200 px-4 py-2 text-sm">← 이전</Link> : <span />}
        <Link to="/path" className="text-sm text-slate-500 underline">목차</Link>
        {next ? <Link to={`/lesson/${next.id}`} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">다음 →</Link> : <span />}
      </nav>
      {word && (
        <WordSheet
          lesson={lesson}
          selection={word}
          playingText={playing?.kind === 'word' && !playing.sequence ? playing.text : undefined}
          onPlay={(text) => { if (playing?.kind === 'word' && !playing.sequence && playing.text === text) stopAll(); else void playText('word', 0, text); }}
          onClose={closeWord}
        />
      )}
    </main>
  );
}

function DialogText({ text }: { text: string }) {
  return text.split(/(`[^`]+`)/g).map((part, index) => part.startsWith('`') && part.endsWith('`')
    ? <span key={index} className="font-medium text-slate-900">{part.slice(1, -1)}</span>
    : part);
}

function DialogueLine({ turn, markId, playing, showTarget, showReading: readingOn, readingMode, showKo, showChunks, onPlay, onWord, location }: {
  turn: Turn;
  markId: string;
  playing: boolean;
  showTarget: boolean;
  showReading: boolean;
  /** show: 항상, tap: 줄마다 눌러서 보기, hide: 숨김(수준별 발음 줄이기). */
  readingMode: 'show' | 'tap' | 'hide';
  showKo: boolean;
  showChunks: boolean;
  onPlay: () => void;
  onWord: (selection: WordSelection) => void;
  location: { id: string; tabIndex: number | undefined; 'data-expression-match': boolean | undefined };
}) {
  const shown = turn.chunks.join(showChunks ? ' / ' : ' ');
  const [revealed, setRevealed] = useState(false);
  const showReading = readingOn && (readingMode === 'show' || (readingMode === 'tap' && revealed));
  const ruby = useMemo(() => (showReading ? alignRuby(shown, turn.reading) : null), [showReading, shown, turn.reading]);
  return (
    <div {...location} aria-current={playing || undefined} className={`rounded-xl border p-3 ${playing ? 'border-brand bg-brand-50' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-start gap-2">
        <div className="flex flex-col gap-1">
          <button type="button" aria-label="듣기" onClick={onPlay} className="grid h-8 w-8 place-items-center rounded-full bg-brand text-white"><Icon name="speaker" size={14} /></button>
          <SentenceMarkButton markId={markId} />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-slate-500">{turn.speaker}</p>
          {showTarget && <WordText text={shown} ruby={ruby} className="font-target text-xl leading-snug" onSelect={onWord} />}
          {showTarget && showReading && turn.reading && !ruby && <p lang="ko" className="text-base leading-snug text-slate-600">{formatReading(turn.reading)}</p>}
          {showTarget && readingOn && readingMode === 'tap' && turn.reading && (
            <button type="button" aria-pressed={revealed} onClick={() => setRevealed((v) => !v)} className="mt-1 rounded-full border border-slate-300 px-2 py-0.5 text-xs text-slate-600">
              {revealed ? `${LANG.readingLabel} 숨기기` : `${LANG.readingLabel} 보기`}
            </button>
          )}
          {showKo && <p className="text-sm text-slate-600">{turn.ko}</p>}
        </div>
      </div>
    </div>
  );
}

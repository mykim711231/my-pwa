import TermText from '../components/TermText';
import { formatReading, hasReading } from '../lang/reading';
import { LANG } from '../lang/config';
import { useEffect, useMemo, useState } from 'react';
import { onPlaybackExit } from '../lib/playbackLifecycle';
import { Link, useSearchParams } from 'react-router-dom';
import { lessonDialogues } from '../lib/lessonDialogues';
import { LESSON_TABS, type LessonTab } from '../lib/listeningTargets';
import LessonRange from '../components/LessonRange';
import { useLessonRange } from '../hooks/useLessonRange';
import Icon from '../components/Icon';
import { loadVolume, loadVocabularyGroups } from '../lib/contentLoader';
import { speakAsync, speakDialogueB, stopSpeak } from '../lib/tts';
import { flashcardIsDue, useFlashcardStore } from '../stores/useFlashcardStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import type { Lesson, VocabularyGroup } from '../types/lesson';

type LegacyKind = 'word' | 'example' | 'phrase' | 'dialog';
type Card = { id: string; kind: LegacyKind; sources: Set<LessonTab>; term: string; reading: string; meaning: string; lesson: string; theme: string; speaker?: string };
const sourceOptions = LESSON_TABS.map(([value, label]) => ({ value, label }));
const LESSON_LABELS = Object.fromEntries(LESSON_TABS) as Record<LessonTab, string>;
const buttonClass = (selected: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm font-semibold ${selected ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600'}`;

function buildCards(lessons: Lesson[], groups: Record<string, VocabularyGroup[]>): Card[] {
  const result: Card[] = [];
  for (const lesson of lessons) {
    const seen = new Map<string, Card>();
    const add = (source: LessonTab, kind: LegacyKind, term: string, reading: string, meaning: string, theme: string, speaker?: string) => {
      if (!term || !meaning) return;
      const id = JSON.stringify([lesson.id, kind, term, meaning]);
      const existing = seen.get(id);
      if (existing) {
        existing.sources.add(source);
        return;
      }
      const card = { id, kind, sources: new Set([source]), term, reading, meaning, lesson: lesson.titleKo, theme, speaker };
      seen.set(id, card);
      result.push(card);
    };

    const addWords = (words: Lesson['vocab'], source: 'vocab' | 'memory') => {
      for (const item of words) {
        if (item.pos === '표현') {
          add(source, 'phrase', item.term, '', item.meaning, LESSON_LABELS[source]);
        } else {
          add(source, 'word', item.term, item.ipa, item.meaning, LESSON_LABELS[source]);
          if (item.example) add(source, 'example', item.example, item.exampleReading ?? '', item.translation, item.term);
        }
      }
    };
    addWords(lesson.vocab, 'vocab');
    addWords((groups[lesson.id] ?? []).flatMap((group) => group.words), 'memory');
    const { placements } = lessonDialogues(lesson);
    for (const kind of ['required', 'expanded'] as const) {
      lesson.core[kind].forEach((item, index) =>
        add(placements.get(kind + '-' + index)?.tab ?? 'basic', 'phrase', item.text, '', item.ko, '표현'));
    }
    for (const dialogue of lesson.dialogs) {
      for (const item of dialogue.turns) add(dialogue.kind, 'dialog', item.tl, item.reading ?? '', item.ko, LESSON_LABELS[dialogue.kind], item.speaker);
    }
  }
  return result;
}

export default function FlashcardsPage() {
  const [params] = useSearchParams();
  const requestedId = params.get('id');
  const range = useLessonRange(requestedId, 'volume');
  const [loaded, setLoaded] = useState<{ scope: typeof range.scope; cards: Card[] } | null>(null);
  const [failedScope, setFailedScope] = useState<typeof range.scope | null>(null);
  const cards = loaded?.scope === range.scope ? loaded.cards : null;
  const failed = range.failed || failedScope === range.scope;
  const [sources, setSources] = useState<LessonTab[]>(() => sourceOptions.map(({ value }) => value));
  const [deck, setDeck] = useState<'due' | 'all'>('due');
  const [direction, setDirection] = useState<'native' | 'ko' | 'mixed'>('native');
  const autoPlay = useSettingsStore((state) => state.flashcardAutoPlay);
  const showIpa = useSettingsStore((state) => state.showIpa);
  const toggleSetting = useSettingsStore((state) => state.toggle);
  const [session, setSession] = useState<Card[]>([]);
  const [cursor, setCursor] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [stats, setStats] = useState({ known: 0, again: 0 });
  const progress = useFlashcardStore((state) => state.cards);
  const grade = useFlashcardStore((state) => state.grade);

  useEffect(() => {
    const scope = range.scope;
    setFailedScope(null);
    if (!scope.length) return;
    let active = true;
    const volumes = [...new Set(scope.map(({ vol }) => vol))];
    void (async () => {
      const books = await Promise.all(volumes.map(loadVolume));
      if (books.some((volume) => !volume.length)) throw new Error('교재를 불러오지 못했어요.');
      const lessons = books.flat().filter((lesson) => range.selected.has(lesson.id));
      const groups = Object.fromEntries(await Promise.all(lessons.map(async (lesson) =>
        [lesson.id, await loadVocabularyGroups(lesson.id).catch(() => [])] as const)));
      if (active) setLoaded({ scope, cards: buildCards(lessons, groups) });
    })().catch(() => { if (active) setFailedScope(scope); });
    return () => { active = false; };
  }, [range.scope, range.selected]);

  const filtered = useMemo(() => (cards ?? []).filter((card) => sources.some((source) => card.sources.has(source))), [cards, sources]);
  const due = useMemo(() => filtered.filter((card) => flashcardIsDue(progress[card.id])), [filtered, progress]);
  const mainDeck = deck === 'all' ? filtered : due;
  const restart = (next: Card[]) => {
    setSession(next);
    setCursor(0);
    setRevealed(false);
    setStats({ known: 0, again: 0 });
  };

  useEffect(() => { restart([]); }, [filtered, deck]);

  const current = cards ? session[cursor] : undefined;
  const showNativeFirst = direction === 'native' || (direction === 'mixed' && cursor % 2 === 0);
  const autoText = autoPlay && (showNativeFirst || revealed) ? current?.term : undefined;
  useEffect(() => {
    const timer = autoText ? window.setTimeout(() => {
      if (document.hidden) return;
      if (current?.speaker === 'B') void speakDialogueB(autoText);
      else void speakAsync(autoText);
    }, 250) : undefined;
    const release = onPlaybackExit(() => window.clearTimeout(timer));
    return () => {
      release(); window.clearTimeout(timer); stopSpeak(); };
  }, [current, autoText]);

  const answer = (known: boolean) => {
    if (!current || !revealed) return;
    grade(current.id, known);
    setStats((previous) => known ? { ...previous, known: previous.known + 1 } : { ...previous, again: previous.again + 1 });
    setRevealed(false);
    setCursor((position) => position + 1);
  };
  const sourceText = current && (
    <div>
      <div className="flex items-center justify-center gap-2">
        <p lang={LANG.code} className="font-target text-xl font-semibold"><TermText term={current.term} ipa={current.reading} show={showIpa} /></p>
        <button type="button" aria-label="발음 듣기" onClick={() => { if (current.speaker === 'B') void speakDialogueB(current.term); else void speakAsync(current.term); }} className="shrink-0 rounded-full p-2 text-brand">
          <Icon name="speaker" size={18} />
        </button>
      </div>
      {showIpa && hasReading(current.reading, current.term) && <p className="mt-1 text-lg text-slate-600">{formatReading(current.reading, current.kind === 'word' ? 'word' : 'sentence')}</p>}
    </div>
  );

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold">플래시카드</h1>
        <Link to={requestedId ? `/study?id=${requestedId}` : '/study'} className="text-sm text-slate-500">학습</Link>
      </div>
      {range.lessons.length > 0 && (
        <LessonRange lessons={range.lessons} selected={range.selected} onChange={(next) => {
          stopSpeak();
          restart([]);
          range.setSelected(next);
        }} />
      )}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="카드 종류">
        {sourceOptions.map(({ value, label }) => {
          const selected = sources.includes(value);
          return (
            <button key={value} type="button" aria-pressed={selected}
              aria-disabled={selected && sources.length === 1 ? true : undefined}
              onClick={() => setSources((current) => current.includes(value)
                ? current.length > 1 ? current.filter((source) => source !== value) : current
                : [...current, value])}
              className={buttonClass(selected)}>{label}</button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="복습 방식">
        <button type="button" aria-pressed={deck === 'due'} onClick={() => setDeck('due')} className={buttonClass(deck === 'due')}>복습 대상 ({due.length})</button>
        <button type="button" aria-pressed={deck === 'all'} onClick={() => setDeck('all')} className={buttonClass(deck === 'all')}>전체 ({filtered.length})</button>
        <button type="button" className={buttonClass(false)} aria-label="카드 방향 바꾸기" onClick={() => { setDirection(direction === 'native' ? 'ko' : direction === 'ko' ? 'mixed' : 'native'); setRevealed(false); }}>
          {direction === 'native' ? '@@LANG_KO@@ → 한글' : direction === 'ko' ? '한글 → @@LANG_KO@@' : '혼합'}
        </button>
        <button type="button" aria-pressed={autoPlay} onClick={() => toggleSetting('flashcardAutoPlay')} className={buttonClass(autoPlay)}>자동 듣기</button>
      </div>
      <p className="text-xs text-slate-500" role="status">진행 {Math.min(cursor, session.length)}/{session.length} · 알았어요 {stats.known} · 다시 {stats.again}</p>
      {failed && <p className="text-sm text-slate-600">교재를 불러오지 못했어요. 연결 상태를 확인하고 다시 열어 주세요.</p>}
      {!failed && (range.loading || (range.scope.length > 0 && !cards)) && <p className="text-sm text-slate-500">카드를 불러오는 중…</p>}
      {range.lessons.length > 0 && (!range.scope.length || cards) && !session.length && (
        <button type="button" disabled={!mainDeck.length} onClick={() => restart(mainDeck)} className="rounded-full bg-brand px-4 py-2 font-semibold text-white disabled:opacity-40">복습 시작</button>
      )}
      {range.lessons.length > 0 && !range.scope.length && <p role="status" className="text-sm text-slate-500">복습할 과를 선택해 주세요.</p>}
      {cards && !mainDeck.length && !session.length && <p role="status" className="text-sm text-slate-500">{deck === 'due' && filtered.length ? '복습 대상 카드가 없어요.' : '선택한 범위에 카드가 없어요.'}</p>}
      {current && (
        <section className="space-y-3" aria-label="현재 카드">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <p className="text-xs text-slate-500">{sourceOptions.filter(({ value }) => sources.includes(value) && current.sources.has(value)).map(({ label }) => label).join(' / ')} · {current.lesson} · {current.theme}{current.speaker ? ` · ${current.speaker}` : ''}</p>
            {showNativeFirst ? sourceText : <p className="text-lg font-semibold">{current.meaning}</p>}
            {revealed && <div className="border-t border-slate-200 pt-4">{showNativeFirst ? <p className="text-lg font-semibold">{current.meaning}</p> : sourceText}</div>}
          </div>
          {!revealed ? (
            <button type="button" className="w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white" onClick={() => setRevealed(true)}>{showNativeFirst ? '뜻 보기' : '@@LANG_KO@@ 보기'}</button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold" onClick={() => answer(false)}>다시</button>
              <button type="button" className="rounded-xl bg-brand px-4 py-3 font-semibold text-white" onClick={() => answer(true)}>알았어요</button>
            </div>
          )}
        </section>
      )}
      {cards && session.length > 0 && !current && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center">
          <h2 className="font-semibold">세션 완료</h2>
          <button type="button" disabled={!mainDeck.length} onClick={() => restart(mainDeck)} className="mt-3 rounded-full bg-brand px-4 py-2 font-semibold text-white disabled:opacity-40">다시 시작</button>
          {!mainDeck.length && <p className="mt-2 text-sm text-slate-500">복습 대상 카드가 없어요.</p>}
        </section>
      )}
    </main>
  );
}

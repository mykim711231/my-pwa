import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import TermText from '../components/TermText';
import { LANG } from '../lang/config';
import { formatReading, hasReading } from '../lang/reading';
import { loadAllVocabularyGroups, loadMeta } from '../lib/contentLoader';
import { speakAsync, stopSpeak } from '../lib/tts';
import { useSettingsStore } from '../stores/useSettingsStore';
import type { LessonMeta, Vocab, VocabularyGroup } from '../types/lesson';

type Loaded = { meta: LessonMeta[]; groups: Record<string, VocabularyGroup[]> };

function WordRow({ word, lessonId, playing, onPlay }: { word: Vocab; lessonId: string; playing: boolean; onPlay: () => void }) {
  const showIpa = useSettingsStore((state) => state.showIpa);
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onPlay} aria-pressed={playing} aria-label={`${word.term} 발음 ${playing ? '멈추기' : '듣기'}`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-white">
          <Icon name={playing ? 'stop' : 'speaker'} size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <b lang={LANG.code} className="font-target text-base"><TermText term={word.term} ipa={word.ipa} show={showIpa} /></b>
            {showIpa && hasReading(word.ipa, word.term) && <span className="text-sm text-slate-600">{formatReading(word.ipa, 'word')}</span>}
            {word.pos && <span className="text-[10px] text-slate-400">{word.pos}</span>}
          </div>
          {word.nuance && <p className="mt-0.5 text-[11px] font-medium text-brand">{word.nuance}</p>}
        </div>
      </div>
      {word.meaning && <p className="mt-2 text-sm font-medium text-slate-900">{word.meaning}</p>}
      {word.etymology && <p className="mt-1 text-xs text-slate-600">어원 · {word.etymology}</p>}
      <p className="mt-1 text-[11px] text-slate-500">출처 · <Link to={`/lesson/${lessonId}`} className="text-brand underline">{lessonId}</Link></p>
    </li>
  );
}

export default function DictionaryPage() {
  const [data, setData] = useState<Loaded | 'error' | null>(null);
  const [vol, setVol] = useState(1);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const rate = useSettingsStore((state) => state.rate);
  const voiceUri = useSettingsStore((state) => state.voiceUri);

  useEffect(() => {
    let active = true;
    void Promise.all([loadMeta(), loadAllVocabularyGroups()]).then(
      ([meta, groups]) => { if (active) setData({ meta, groups }); },
      () => { if (active) setData('error'); },
    );
    return () => { active = false; stopSpeak(); };
  }, []);

  const loaded = data && data !== 'error' ? data : null;
  const volumes = useMemo(() => [...new Set(loaded?.meta.map((item) => item.vol) ?? [])].sort((a, b) => a - b), [loaded]);
  const lessons = useMemo(
    () => (loaded?.meta.filter((item) => item.vol === vol && (loaded.groups[item.id]?.length ?? 0) > 0) ?? []).sort((a, b) => a.no - b.no),
    [loaded, vol],
  );
  const lesson = loaded?.meta.find((item) => item.id === lessonId) ?? null;

  const play = (term: string) => {
    if (playing === term) { stopSpeak(); setPlaying(null); return; }
    setPlaying(term);
    void speakAsync(term, rate, voiceUri).finally(() => setPlaying((value) => (value === term ? null : value)));
  };

  if (data === 'error') return <main className="p-4"><p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">단어장을 불러오지 못했어요.</p></main>;
  if (!loaded) return <main className="p-4"><p role="status" className="text-sm text-slate-500">단어장을 불러오는 중…</p></main>;

  if (lesson) {
    const groups = loaded.groups[lesson.id] ?? [];
    return (
      <main className="space-y-4 p-4 pb-28">
        <button type="button" className="text-sm text-slate-500" onClick={() => { stopSpeak(); setPlaying(null); setLessonId(null); }}>← 묶음 단어</button>
        <div>
          <h1 className="text-base font-bold">{lesson.no}. {lesson.titleKo}</h1>
          <p lang={LANG.code} className="text-xs text-slate-500">{lesson.titleTarget}</p>
        </div>
        {groups.map((group) => (
          <section key={group.title} className="space-y-1.5">
            <h2 className="text-xs font-bold text-brand">{group.title} <span className="font-normal text-slate-400">({group.words.length})</span></h2>
            {group.description && <p className="text-[11px] text-slate-500">{group.description}</p>}
            <ul className="space-y-2">
              {group.words.map((word) => <WordRow key={word.term} word={word} lessonId={lesson.id} playing={playing === word.term} onPlay={() => play(word.term)} />)}
            </ul>
          </section>
        ))}
        <Link to="/flashcards" className="block rounded-xl bg-brand px-4 py-3 text-center font-semibold text-white">플래시카드로 암기</Link>
      </main>
    );
  }

  return (
    <main className="space-y-4 p-4 pb-28">
      <div>
        <h1 className="text-xl font-bold">단어장</h1>
        <p className="mt-1 text-sm text-slate-600">과별 주제에 맞는 확장 단어를 의미 묶음으로 확인하고 암기하세요.</p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="권 선택">
        {volumes.map((value) => (
          <button key={value} type="button" role="tab" aria-selected={vol === value} onClick={() => setVol(value)}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${vol === value ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600'}`}>Vol.{value}</button>
        ))}
      </div>
      {lessons.length === 0 && <p className="text-sm text-slate-500">이 권에는 묶음 단어가 없어요.</p>}
      <ul className="space-y-2">
        {lessons.map((item) => {
          const words = (loaded.groups[item.id] ?? []).flatMap((group) => group.words);
          return (
            <li key={item.id}>
              <button type="button" onClick={() => setLessonId(item.id)} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-left">
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{item.no}. {item.titleKo}</span>
                    <span lang={LANG.code} className="block truncate text-xs text-slate-500">{item.titleTarget} · {words.length}단어</span>
                  </span>
                  <Icon name="chevronRight" size={18} className="text-slate-400" />
                </span>
                <span className="mt-1 block truncate text-xs text-slate-400">{words.map((word) => word.term).join(' · ')}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

import { LANG } from '../lang/config';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { Lesson, Vocab } from '../types/lesson';
import { formatReading, hasReading } from '../lang/reading';
import { toneNote } from '../lang/tone';
import TermText from './TermText';
import { findAiGloss, type AiGloss } from '../lib/aiGlosses';
import { lookupWordSenses, type WordSense } from '../lib/dictionary';
import { createLexicon, findWord, wordKey } from '../lib/wordLookup';
import { useSettingsStore } from '../stores/useSettingsStore';
import Icon from './Icon';
import type { WordSelection } from './WordText';

type Lookup = { status: 'loading' | 'error' } | { status: 'ready'; senses: WordSense[] };

export default function WordSheet({ lesson, selection, playingText, onPlay, onClose }: {
  lesson: Lesson;
  selection: WordSelection;
  playingText: string | undefined;
  onPlay: (text: string) => void;
  onClose: () => void;
}) {
  const { trigger } = selection;
  const showIpa = useSettingsStore((state) => state.showIpa);
  const context = 'text' in selection ? selection : null;
  const nativeDialog = typeof window.HTMLDialogElement?.prototype.showModal === 'function';
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const heading = useId();
  const [lookup, setLookup] = useState<Lookup>({ status: 'loading' });
  const [aiGloss, setAiGloss] = useState<{ status: 'idle' | 'loading' | 'ready'; entry?: AiGloss }>({ status: 'idle' });
  const lexicon = useMemo(() => createLexicon(lesson.vocab.map((entry) => [entry.term, entry] as const)), [lesson.vocab]);
  const local = 'entry' in selection ? selection.entry : findWord(lexicon, selection.text, selection.words, selection.index);

  useEffect(() => {
    const element = dialog.current;
    const root = nativeDialog ? null : document.getElementById('root');
    const wasHidden = root?.getAttribute('aria-hidden');
    const wasInert = root?.hasAttribute('inert');
    const previousOverflow = document.body.style.overflow;
    if (element) element.showModal();
    else {
      closeButton.current?.focus();
      root?.setAttribute('inert', '');
      root?.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = 'hidden';
    }
    closeButton.current?.focus();
    return () => {
      if (element) element.close();
      else {
        if (!wasInert) root?.removeAttribute('inert');
        if (wasHidden == null) root?.removeAttribute('aria-hidden');
        else root?.setAttribute('aria-hidden', wasHidden);
        document.body.style.overflow = previousOverflow;
      }
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [nativeDialog, trigger]);

  useEffect(() => {
    let active = true;
    void lookupWordSenses(lesson.id, context, local?.term).then(
      (senses) => { if (active) setLookup({ status: 'ready', senses }); },
      () => { if (active) setLookup({ status: 'error' }); },
    );
    return () => { active = false; };
  }, [local, context, lesson.id]);

  const matchingLocal = local ? lesson.vocab.filter((entry) => entry !== local && wordKey(entry.term) === wordKey(local.term)) : [];
  const candidates: WordSense[] = [...matchingLocal.map((entry) => ({ entry })), ...(lookup.status === 'ready' ? lookup.senses : [])];
  if (local) candidates.unshift({ entry: local });
  const unique = new Map<string, WordSense>();
  for (const sense of candidates.filter((item) => item.entry.meaning.trim())) {
    const key = wordKey(sense.entry.meaning).replace(/\s+/g, ' ').trim();
    if (!unique.has(key)) unique.set(key, sense);
  }
  const [main, ...others] = [...unique.values()];
  const term = main?.entry.term ?? local?.term ?? context?.words[context.index].text ?? '';
  const reading = main?.entry.ipa?.trim() ? main.entry.ipa : local?.ipa ?? '';
  const hasDictionaryMeaning = Boolean(main?.entry.meaning.trim());

  const localEntries = new Set<Vocab>(local ? [local, ...matchingLocal] : []);
  const lessonSources = new Map<string, { id: string; vol: number; no: number }>();
  let hasCommonSource = false;
  for (const sense of main ? [main, ...others] : []) {
    if (sense.lesson) lessonSources.set(sense.lesson.id, sense.lesson);
    else if (localEntries.has(sense.entry)) lessonSources.set(lesson.id, { id: lesson.id, vol: lesson.vol, no: lesson.no });
    else hasCommonSource = true;
  }
  const hasSource = lessonSources.size > 0 || hasCommonSource;
  const related = main?.entry.related ?? [];

  useEffect(() => {
    const fallbackTerm = local?.term ?? context?.words[context.index].text ?? '';
    if (!fallbackTerm || lookup.status === 'loading' || hasDictionaryMeaning) {
      setAiGloss({ status: 'idle' });
      return;
    }
    let active = true;
    setAiGloss({ status: 'loading' });
    void findAiGloss(fallbackTerm).then(
      (entry) => { if (active) setAiGloss(entry ? { status: 'ready', entry } : { status: 'idle' }); },
      () => { if (active) setAiGloss({ status: 'idle' }); },
    );
    return () => { active = false; };
  }, [context, hasDictionaryMeaning, local, lookup.status]);

  const handleFallbackKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); }
    if (event.key !== 'Tab') return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button, a[href], summary')].filter((control) => control.getClientRects().length);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };

  const wordAudioButton = (text: string) => {
    const playing = playingText === text;
    const label = `단어 발음 ${playing ? '멈추기' : '듣기'}`;
    return (
      <button type="button" onClick={() => onPlay(text)} aria-pressed={playing} aria-label={label} title={label}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2">
        <Icon name={playing ? 'stop' : 'speaker'} size={20} />
      </button>
    );
  };

  const renderSense = ({ entry }: WordSense, first: boolean) => (
      <div key={entry.meaning} className="space-y-2">
      {showIpa && !first && hasReading(entry.ipa, term) && entry.ipa !== main?.entry.ipa && <p className="text-base text-slate-700">{formatReading(entry.ipa, 'word')}</p>}
      <p className="text-base font-medium text-slate-900">{entry.meaning}</p>
      {entry.etymology?.trim() && <p className="text-xs text-slate-600">어원 · {entry.etymology}</p>}
    </div>
  );
  const content = (
      <section className="absolute inset-x-0 bottom-0 mx-auto max-h-[80vh] max-w-xl space-y-3 overflow-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl supports-[height:100dvh]:max-h-[80dvh]">
        <div className="flex items-center justify-between gap-3">
          <h2 id={heading} className="text-sm font-semibold text-brand">단어장</h2>
          <button ref={closeButton} type="button" onClick={onClose} aria-label="닫기" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-xl leading-none text-slate-500">×</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {term && wordAudioButton(term)}
          <p lang={LANG.code} className="break-words font-target text-2xl font-semibold text-slate-900"><TermText term={term} ipa={reading} show={showIpa} /></p>
          {showIpa && hasReading(reading, term) && <p className="text-lg text-slate-700">{formatReading(reading, 'word')}</p>}
        </div>
        {showIpa && toneNote(term) && <p lang="ko" className="text-sm text-slate-600">성조 · {toneNote(term)}</p>}

        {main ? renderSense(main, true) : aiGloss.status === 'ready' && aiGloss.entry ? (
          <ul className="space-y-1">
            {aiGloss.entry.glosses.map((gloss) => <li key={gloss} className="text-base font-medium text-slate-900">{gloss}</li>)}
          </ul>
        ) : (
          <p role="status" className="text-sm text-slate-600">
            {lookup.status === 'loading' || aiGloss.status === 'loading' ? '단어장을 확인하고 있어요…' : lookup.status === 'error' ? '공통 단어장을 불러오지 못했어요.' : '교재와 공통 단어장에 이 단어의 뜻이 아직 없어요.'}
          </p>
        )}
        {others.length > 0 && (
          <details className="space-y-3 rounded-xl border border-slate-200 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-brand">다른 뜻 {others.length}개</summary>
            <div className="space-y-3">{others.map((sense) => renderSense(sense, false))}</div>
          </details>
        )}
        {main && !local && main.lesson && (
          <p className="text-xs text-slate-600">다른 과의 뜻은 현재 문장의 쓰임과 다를 수 있어요.</p>
        )}
        {hasSource && (
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-brand">출처</h3>
            <ul className="space-y-0.5 text-xs text-slate-600">
              {[...lessonSources.values()].map(({ id, vol, no }) => (
                <li key={id}>· <Link to={`/lesson/${id}`} onClick={onClose} className="font-medium text-brand underline">{vol}권 {no}과</Link></li>
              ))}
              {hasCommonSource && <li>· 회화 공통 단어장</li>}
            </ul>
          </div>
        )}
        {related.length > 0 && (
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-brand">관련 어휘</h3>
            <ul className="space-y-0.5 text-sm text-slate-700">
              {related.map((item) => <li key={`${item.entryId}-${item.relation}`}>{item.note ?? item.entryId}</li>)}
            </ul>
          </div>
        )}
      </section>
  );

  return createPortal(nativeDialog ? (
    <dialog ref={dialog} aria-labelledby={heading} className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-slate-950/50"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      {content}
    </dialog>
  ) : (
    <div role="dialog" aria-modal="true" aria-labelledby={heading} className="fixed inset-0 z-50 bg-slate-950/50"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }} onKeyDown={handleFallbackKeys}>
      {content}
    </div>
  ),
    document.body,
  );
}

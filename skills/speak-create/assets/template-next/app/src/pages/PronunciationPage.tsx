import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import DraftBanner from '../components/DraftBanner';
import Icon from '../components/Icon';
import ShadowPractice from '../components/ShadowPractice';
import { LANG } from '../lang/config';
import { PRONUNCIATION } from '../lang/pronunciation';
import type { ListeningItem } from '../lib/listeningTargets';
import { speakAsync } from '../lib/tts';

type Tab = 'rules' | 'pairs' | 'count' | 'record';
const shuffleIndex = (length: number, current: number) => (length < 2 ? 0 : (current + 1 + Math.floor(Math.random() * (length - 1))) % length);
const choiceClass = (done: boolean, correct: boolean, picked: boolean) =>
  !done ? 'border-slate-200 bg-white' : correct ? 'border-green-600 bg-green-50' : picked ? 'border-red-400 bg-red-50' : 'border-slate-200 bg-white opacity-60';

export default function PronunciationPage() {
  const content = PRONUNCIATION;
  const [tab, setTab] = useState<Tab>('rules');
  const [pairIndex, setPairIndex] = useState(0);
  const [pairTarget, setPairTarget] = useState<'a' | 'b'>('a');
  const [pairChoice, setPairChoice] = useState<'a' | 'b' | null>(null);
  const [countIndex, setCountIndex] = useState(0);
  const [countChoice, setCountChoice] = useState<number | null>(null);

  const tabs = useMemo<[Tab, string][]>(() => {
    if (!content) return [];
    const list: [Tab, string][] = [['rules', '규칙']];
    if (content.pairs?.length) list.push(['pairs', '최소대립쌍']);
    if (content.counts?.words.length) list.push(['count', content.counts.unit]);
    list.push(['record', '따라 말하기']);
    return list;
  }, [content]);
  const lines = useMemo<ListeningItem[]>(
    () => (content?.rules ?? []).flatMap((rule) => rule.examples.slice(0, 1).map((example) => ({ tl: example.text, ko: example.ko, chunks: [] }))).slice(0, 8),
    [content],
  );

  if (!content) {
    return (
      <main className="space-y-3 p-4 pb-28">
        <h1 className="text-xl font-bold">발음 연습</h1>
        <p className="text-sm text-slate-600">{LANG.nameKo} 발음 연습 자료는 아직 준비 중입니다. 자료가 들어오면 원어민 및 전문가 검증 전이라도 “원어민 및 전문가 미검증”으로 표시해 제공해요.</p>
        <Link to="/" className="text-sm text-brand underline">홈으로</Link>
      </main>
    );
  }

  const pair = content.pairs?.[pairIndex];
  const word = content.counts?.words[countIndex];
  return (
    <main className="space-y-4 p-4 pb-28">
      <header>
        <h1 className="text-xl font-bold">{content.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{content.intro}</p>
      </header>
      <DraftBanner detail="발음 설명·예시는 검증 전 자료입니다. 실제 발음과 다를 수 있어요." />
      <div role="tablist" aria-label="발음 학습" className="grid grid-cols-2 gap-1.5">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === key ? 'bg-brand text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>{label}</button>
        ))}
      </div>

      {tab === 'rules' && (
        <section className="space-y-3" aria-label="발음 규칙">
          {content.rules.map((rule) => (
            <article key={rule.title} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="font-semibold">{rule.title}</h2>
              <p className="text-sm text-slate-600">{rule.body}</p>
              <ul className="space-y-1 text-sm">
                {rule.examples.map((example) => (
                  <li key={example.text} className="flex items-center justify-between gap-3">
                    <button type="button" onClick={() => void speakAsync(example.text)} className="inline-flex items-center gap-1 text-left" aria-label={`${example.text} 듣기`}>
                      <Icon name="speaker" size={13} className="text-brand" /><span lang={LANG.code} className="font-target">{example.text}</span>
                    </button>
                    <span className="text-right text-xs text-slate-500">{example.ko}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}

      {tab === 'pairs' && pair && (
        <section className="space-y-3">
          <p className="text-sm text-slate-600">두 표현의 차이를 듣고, 실제로 들린 쪽을 고르세요.</p>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
            <button type="button" onClick={() => void speakAsync(pair[pairTarget])} className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white"><Icon name="speaker" size={16} /> 다시 듣기</button>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {(['a', 'b'] as const).map((side) => (
                <button key={side} type="button" disabled={pairChoice !== null} onClick={() => setPairChoice(side)} className={`rounded-xl border px-3 py-3 text-sm font-semibold ${choiceClass(pairChoice !== null, side === pairTarget, side === pairChoice)}`}>
                  <span lang={LANG.code} className="block font-target text-lg">{pair[side]}</span>
                  <span className="block text-xs text-slate-500">{side === 'a' ? pair.aKo : pair.bKo}</span>
                </button>
              ))}
            </div>
            {pairChoice !== null && (
              <div className="mt-3 space-y-2">
                <p className={`text-sm font-semibold ${pairChoice === pairTarget ? 'text-green-700' : 'text-red-700'}`}>{pairChoice === pairTarget ? '정답입니다.' : `다시 들어 보세요. 정답은 ${pair[pairTarget]}입니다.`}</p>
                <button type="button" onClick={() => { setPairIndex(shuffleIndex(content.pairs?.length ?? 0, pairIndex)); setPairTarget(Math.random() < 0.5 ? 'a' : 'b'); setPairChoice(null); }} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">다음 문제</button>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'count' && word && content.counts && (
        <section className="space-y-3">
          <p className="text-sm text-slate-600">단어를 듣고 {content.counts.unit} 수를 고르세요.</p>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
            <p lang={LANG.code} className="font-target text-3xl font-semibold">{word.word}</p>
            <p className="mt-1 text-xs text-slate-500">{word.ko}</p>
            <button type="button" onClick={() => void speakAsync(word.word)} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand"><Icon name="speaker" size={15} /> 듣기</button>
            <div className="mt-4 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${content.counts.choices.length}, minmax(0, 1fr))` }}>
              {content.counts.choices.map((count) => (
                <button key={count} type="button" disabled={countChoice !== null} onClick={() => setCountChoice(count)} className={`rounded-xl border py-2 text-sm font-semibold ${choiceClass(countChoice !== null, count === word.count, count === countChoice)}`}>{count}</button>
              ))}
            </div>
            {countChoice !== null && (
              <div className="mt-3 space-y-2">
                <p className={`text-sm font-semibold ${countChoice === word.count ? 'text-green-700' : 'text-red-700'}`}>{countChoice === word.count ? '정답입니다.' : `정답은 ${word.count}${content.counts.unit}입니다.`}</p>
                <button type="button" onClick={() => { setCountIndex(shuffleIndex(content.counts?.words.length ?? 0, countIndex)); setCountChoice(null); }} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">다음 단어</button>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'record' && <ShadowPractice turns={lines} active done={false} onDone={() => undefined} />}
    </main>
  );
}

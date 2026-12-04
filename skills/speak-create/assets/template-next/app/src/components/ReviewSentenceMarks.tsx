import { LANG } from '../lang/config';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { loadVolume } from '../lib/contentLoader';
import { MARK_LABELS, sentenceMarkId, sentenceMarkVolume, type SentenceMark } from '../lib/sentenceMarks';
import { useProgressStore } from '../stores/useProgressStore';
import type { Lesson } from '../types/lesson';

type Filter = 'all' | SentenceMark;

export default function ReviewSentenceMarks() {
  const marks = useProgressStore((state) => state.sentenceMarks);
  const [filter, setFilter] = useState<Filter>('all');
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { hash } = useLocation();
  const count = Object.keys(marks).length;

  useEffect(() => {
    let active = true;
    const volumes = [...new Set(Object.keys(marks).map(sentenceMarkVolume).filter((vol): vol is number => vol !== undefined))];
    volumes.sort((a, b) => a - b);
    setLessons(volumes.length ? null : []);
    if (volumes.length) void Promise.all(volumes.map(loadVolume)).then((rows) => { if (active) setLessons(rows.flat()); });
    return () => { active = false; };
  }, [marks]);

  useEffect(() => {
    if (hash !== '#sentence-marks-heading') return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <section aria-labelledby="sentence-marks-heading" className="card space-y-3">
      <h2 id="sentence-marks-heading" ref={heading} tabIndex={-1} className="scroll-mt-20 font-bold">표시한 문장</h2>
      {count === 0 ? (
        <p className="text-sm text-slate-600">교재의 대화나 핵심 표현에 이해도를 표시하면 여기에 모여요.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <label htmlFor="sentence-mark-filter">이해도</label>
            <select id="sentence-mark-filter" value={filter} onChange={(event) => setFilter(event.target.value as Filter)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal">
              <option value="all">전체</option>
              {Object.entries(MARK_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <MarkedSentenceLinks lessons={lessons} marks={marks} filter={filter} />
        </>
      )}
    </section>
  );
}

function MarkedSentenceLinks({ lessons, marks, filter }: { lessons: Lesson[] | null; marks: Record<string, SentenceMark>; filter: Filter }) {
  if (!lessons) return <p role="status" className="text-sm text-slate-600">표시한 문장을 불러오는 중…</p>;
  const rows = lessons.flatMap((lesson) => {
    const groups = [
      ...lesson.dialogs.map((dialog) => ({ source: dialog.kind, lines: dialog.turns.map(({ tl, ko }) => ({ tl, ko })) })),
      { source: 'required', lines: lesson.core.required.map(({ text, ko }) => ({ tl: text, ko })) },
      { source: 'expanded', lines: lesson.core.expanded.map(({ text, ko }) => ({ tl: text, ko })) },
    ] as const;
    return groups.flatMap(({ source, lines }) => lines.flatMap(({ tl, ko }, index) => {
      const mark = marks[sentenceMarkId(lesson.id, source, tl)];
      return mark && (filter === 'all' || mark === filter) ? [{ lesson, focus: `${source}-${index}`, tl, ko, mark }] : [];
    }));
  });
  if (!rows.length) return <p className="text-sm text-slate-600">현재 교재에서 선택한 이해도에 해당하는 문장이 없어요.</p>;

  return (
    <ul className="divide-y divide-slate-200">
      {rows.map(({ lesson, focus, tl, ko, mark }) => (
        <li key={`${lesson.id}/${focus}`}>
          <Link to={`/lesson/${lesson.id}?focus=${focus}`} className="block space-y-1 rounded px-1 py-2 hover:bg-brand-50">
            <p className="text-xs font-semibold text-brand">{lesson.vol}권 {lesson.no}과 · {MARK_LABELS[mark]}</p>
            <p lang={LANG.code} className="font-target text-base">{tl}</p>
            <p className="text-sm text-slate-600">{ko}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

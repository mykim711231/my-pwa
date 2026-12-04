import { LANG } from '../lang/config';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { EXPRESSION_LABELS, loadExpressionIndex, searchExpressions } from '../lib/expressionSearch';

const SUGGESTIONS = ['되묻기', '정중하게 거절하기', '일정 재확인'];
const PAGE_SIZE = 24;
const LESSON_LIMIT = 6;

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [input, setInput] = useState(query);
  const [index, setIndex] = useState<Awaited<ReturnType<typeof loadExpressionIndex>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [lessonLimit, setLessonLimit] = useState(LESSON_LIMIT);

  useEffect(() => {
    setInput(query);
    setLimit(PAGE_SIZE);
    setLessonLimit(LESSON_LIMIT);
  }, [query]);
  useEffect(() => {
    let active = true;
    void loadExpressionIndex().then(
      (value) => { if (active) setIndex(value); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [attempt]);

  const results = useMemo(() => index && searchExpressions(index, query), [index, query]);
  const hasQuery = !!query.trim();
  const requestSearch = (value: string) => {
    const trimmed = value.trim();
    setInput(trimmed);
    if (trimmed !== query) setParams(trimmed ? { q: trimmed } : {});
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    requestSearch(input);
  };

  return (
    <main className="p-4 pb-28 space-y-4">
      <h1 className="text-xl font-bold">표현 검색</h1>

      <form role="search" onSubmit={submit} className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-semibold">
          검색어
          <input
            type="search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="예: 포장, could you"
            className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal"
          />
        </label>
        <button type="submit" className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-white">
          <Icon name="search" size={16} /> 검색
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((value) => (
          <button key={value} type="button" onClick={() => requestSearch(value)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700">{value}</button>
        ))}
      </div>

      {failed ? (
        <div className="card space-y-2">
          <p role="status" className="text-sm text-slate-600">검색 자료를 불러오지 못했어요.</p>
          <button type="button" className="text-sm font-semibold text-brand underline" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>다시 불러오기</button>
        </div>
      ) : hasQuery && (
        <>
          <p role="status" className="text-sm text-slate-600">
            {results
              ? results.related.length || results.expressions.length
                ? `관련 과 ${results.related.length}개 · 표현 ${results.expressions.length}개`
                : '검색 결과가 없어요. 더 짧은 @@LANG_KO@@ 문구나 다른 한국어 상황으로 검색해 보세요.'
              : '표현을 검색하고 있어요…'}
          </p>
          {results && results.related.length > 0 && (
            <section aria-labelledby="related-lessons" className="space-y-2">
              <h2 id="related-lessons" className="text-sm font-bold text-brand">관련 과</h2>
              <ul className="space-y-2">
                {results.related.slice(0, lessonLimit).map(({ lesson }) => (
                  <li key={lesson.id}>
                    <Link to={`/lesson/${lesson.id}`} className="card flex items-center justify-between gap-2 !p-3">
                      <span className="text-sm font-semibold">{lesson.vol}권 {lesson.no}과 · {lesson.titleKo}</span>
                      <Icon name="chevronRight" size={16} className="shrink-0 text-slate-400" />
                    </Link>
                  </li>
                ))}
              </ul>
              {lessonLimit < results.related.length && <button type="button" className="text-sm font-semibold text-brand underline" onClick={() => setLessonLimit((value) => value + LESSON_LIMIT)}>관련 과 더 보기</button>}
            </section>
          )}
          {results && results.expressions.length > 0 && (
            <section aria-labelledby="matched-expressions" className="space-y-2">
              <h2 id="matched-expressions" className="text-sm font-bold text-brand">표현</h2>
              <ul className="space-y-2">
                {results.expressions.slice(0, limit).map(({ lesson, entry }) => (
                  <li key={`${lesson.id}-${entry.tl}`}>
                    <Link to={`/lesson/${lesson.id}?focus=${entry.kind}-${entry.index}`} className="card block !p-3">
                      <p className="text-xs text-slate-500">{lesson.vol}권 {lesson.no}과 · {lesson.titleKo} · {EXPRESSION_LABELS[entry.kind]}</p>
                      <p lang={LANG.code} className="mt-1 font-target text-lg leading-snug">{entry.tl}</p>
                      {entry.ko && <p className="mt-1 text-sm text-slate-600">{entry.ko}</p>}
                    </Link>
                  </li>
                ))}
              </ul>
              {limit < results.expressions.length && <button type="button" className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold text-brand" onClick={() => setLimit((value) => value + PAGE_SIZE)}>표현 더 보기</button>}
            </section>
          )}
        </>
      )}
    </main>
  );
}

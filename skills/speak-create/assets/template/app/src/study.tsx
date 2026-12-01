import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onPlaybackExit } from './playbackLifecycle';
import { Link, useSearchParams } from 'react-router-dom';
import { TARGETS, targetLines, useLearning, loadLesson, type Content, type Lesson, type Line, type Target } from './data';
import { speak, stopSpeech, usePlayback, type Pass } from './speech';

function useLesson(content: Content) {
  const [query, setQuery] = useSearchParams();
  const last = useLearning((state) => state.last);
  const id = query.get('id') ?? last ?? content.available[0] ?? '';
  const [lesson, setLesson] = useState<Lesson>();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!id) {
      setMissing(true);
      return;
    }
    let active = true;
    setLesson(undefined);
    setMissing(false);
    void loadLesson(id).then((row) => {
      if (!active) return;
      if (row) setLesson(row);
      else setMissing(true);
    }).catch(() => { if (active) setMissing(true); });
    return () => { active = false; };
  }, [id]);
  return { id, lesson, missing, select: (next: string) => setQuery({ id: next }) };
}

function LessonSelect({ content, id, select }: { content: Content; id: string; select: (id: string) => void }) {
  return <label>과 선택<select value={id} onChange={(event) => select(event.currentTarget.value)}>
    {content.entries.filter((entry) => content.available.includes(entry.id)).map((entry) => <option value={entry.id} key={entry.id}>{entry.volume}권 {entry.number}과 · {entry.title}</option>)}
  </select></label>;
}

function LessonState({ missing }: { missing: boolean }) {
  return <p role="status">{missing ? '교재를 불러오지 못했어요.' : '교재를 불러오는 중…'}</p>;
}

function TargetSelect({ value, change }: { value: Target; change: (target: Target) => void }) {
  return <div className="stack"><b>학습 대상</b><div className="grid" role="group" aria-label="학습 대상">{TARGETS.map(([key, label]) =>
    <button type="button" key={key} aria-pressed={value === key} onClick={() => change(key)}>{label}</button>)}</div></div>;
}

const modes = [
  ['daily', '10분 데일리'], ['mastery', '심화 학습'], ['practice', '복습 · 듣고 답하기'],
  ['review', '심화 학습 복습'], ['passive', '편하게 듣기'], ['cards', '플래시카드'],
];

export function Study({ content }: { content: Content }) {
  const selection = useLesson(content);
  return <><h1>학습</h1><LessonSelect content={content} id={selection.id} select={selection.select} />
    {selection.lesson ? <div className="stack">{modes.map(([to, label]) => <Link className="card block" to={`/study/${to}?id=${selection.id}`} key={to}>{label}</Link>)}</div>
      : <LessonState missing={selection.missing} />}</>;
}

const dailyPasses: { end: number; label: string; pass: Pass }[] = [
  { end: 60, label: '스크립트와 뜻 보기', pass: '함께 보기' },
  { end: 150, label: '소리만 듣기', pass: '소리만 듣기' },
  { end: 270, label: '스크립트 확인', pass: '함께 보기' },
  { end: 360, label: '뜻 보고 떠올리기', pass: '뜻 보고 떠올리기' },
  { end: 480, label: '따라 말하기', pass: '따라 말하기' },
  { end: 600, label: '마무리 듣기', pass: '함께 보기' },
];
const timeText = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function Listening({ content, daily = false }: { content: Content; daily?: boolean }) {
  const selection = useLesson(content);
  return <><Link to={`/study?id=${selection.id}`}>← 학습</Link><h1>{daily ? '10분 데일리' : '편하게 듣기'}</h1>
    <LessonSelect content={content} id={selection.id} select={selection.select} />
    {selection.lesson ? <ListeningSession key={`${daily}:${selection.id}`} lesson={selection.lesson} locale={content.course.locale} daily={daily} />
      : <LessonState missing={selection.missing} />}</>;
}
function ListeningSession({ lesson, locale, daily }: { lesson: Lesson; locale: string; daily: boolean }) {
  const [target, setTarget] = useState<Target>('basic');
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState<number>();
  const [repeat, setRepeat] = useState(false);
  const korean = useLearning((state) => state.options.studyKorean);
  const player = usePlayback(locale);
  const lines = targetLines(lesson, target);
  const stage = dailyPasses.findIndex((step) => elapsed < step.end);
  const running = started !== undefined && stage >= 0;
  const timer = useRef<number>();
  const pauseClock = useCallback(() => {
    window.clearInterval(timer.current);
    player.pause();
    setStarted(undefined);
  }, [player.pause]);
  const reset = () => { pauseClock(); player.stop(); setElapsed(0); };
  useEffect(() => onPlaybackExit(pauseClock), [pauseClock]);
  useEffect(() => {
    if (started === undefined || document.hidden) return;
    const interval = window.setInterval(() => setElapsed(Math.min(600, Math.floor((Date.now() - started) / 1000))), 250);
    timer.current = interval;
    return () => window.clearInterval(interval);
  }, [started]);
  useEffect(() => {
    if (!running || document.hidden) {
      if (daily && stage < 0) { window.clearInterval(timer.current); player.stop(); setStarted(undefined); }
      return;
    }
    void player.play(lines, [dailyPasses[stage].pass], korean, true);
    return player.pause;
  }, [running, stage, target, korean, daily]);
  const shown = player.position ? lines[player.position.index] : undefined;
  const pass = player.position?.pass;
  return <>
    <TargetSelect value={target} change={(value) => { if (value !== target) { reset(); setTarget(value); } }} />
    <p className="muted">{lines.length}문장</p>
    {daily ? <>
      <div className="card row" role="status"><b>{timeText(600 - elapsed)}</b>
        <span>{stage < 0 ? '10분 학습 완료' : `${stage + 1}/6 · ${dailyPasses[stage].label}`}</span></div>
      <div className="buttons">
        {running ? <button type="button" onClick={pauseClock}>일시 정지</button> :
          <button type="button" className="primary" onClick={() => {
            const offset = elapsed === 600 ? 0 : elapsed;
            setElapsed(offset);
            setStarted(Date.now() - offset * 1000);
          }}>{elapsed > 0 && elapsed < 600 ? '이어서 듣기' : '10분 데일리 시작'}</button>}
        {elapsed > 0 && <button type="button" onClick={reset}>처음부터</button>}
      </div>
    </> : <div className="buttons">
      <button type="button" aria-pressed={repeat} onClick={() => { player.stop(); setRepeat(!repeat); }}>한 과 반복</button>
      <button type="button" onClick={() => player.position ? player.stop() : void player.play(lines, ['전체 듣기'], korean, repeat)}>
        {player.position ? '멈추기' : '전체 듣기'}
      </button>
    </div>}
    {shown && <div className="card stack" aria-label="현재 문장">
      <small>{player.position!.index + 1}/{lines.length}</small>
      {pass !== '소리만 듣기' && (pass !== '뜻 보고 떠올리기' || player.position?.reveal) && <p lang={locale}>{shown.text}</p>}
      {pass !== '소리만 듣기' && pass !== '따라 말하기' && <p>{shown.ko}</p>}
    </div>}
    {player.error && <p role="alert">{player.error}</p>}
  </>;
}

const masterySteps = ['듣고 이해', '보고 떠올리기', '따라 말하기'];
export function Mastery({ content }: { content: Content }) {
  const selection = useLesson(content);
  return <><Link to={`/study?id=${selection.id}`}>← 학습</Link><h1>심화 학습</h1>
    <LessonSelect content={content} id={selection.id} select={selection.select} />
    {selection.lesson ? <MasterySession key={selection.id} lesson={selection.lesson} locale={content.course.locale} />
      : <LessonState missing={selection.missing} />}</>;
}
function MasterySession({ lesson, locale }: { lesson: Lesson; locale: string }) {
  const [target, setTarget] = useState<Target>('basic');
  const [step, setStep] = useState(0);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState('');
  const store = useLearning();
  const lines = targetLines(lesson, target);
  const line = lines[index];
  const reset = (next: number) => { stopSpeech(); setError(''); setStep(next); setIndex(0); setAnswer(''); setRevealed(false); };
  useEffect(() => () => stopSpeech(), []);
  const next = (known: boolean) => {
    if (!known) store.remember({ lessonId: lesson.id, text: line.text, ko: line.ko });
    stopSpeech();
    setAnswer(''); setRevealed(false);
    if (index + 1 < lines.length) setIndex(index + 1);
    else reset(step + 1);
  };
  const hear = async () => { setError(await speak(line.text, locale) ? '' : '원문 음성을 재생하지 못했어요.'); };
  const choices = [...new Set([line.ko, ...lines.map((item) => item.ko)])].slice(0, 4).sort();
  return <><TargetSelect value={target} change={(value) => { if (value !== target) { setTarget(value); reset(0); } }} />
    <div className="buttons" aria-label="심화 단계">{masterySteps.map((label, i) => <button type="button" aria-pressed={step === i}
      key={label} onClick={() => reset(i)}>{i + 1}. {label}</button>)}</div>
    {step === 3 ? <section className="card stack"><h2>심화 학습을 마쳤어요.</h2>
      <button type="button" onClick={() => { if (!store.completed.includes(lesson.id)) store.complete(lesson.id); }}>과 완료로 표시</button>
      <Link to="/study/review">심화 학습 복습</Link></section> : <section className="card stack" aria-label="심화 학습 문제">
      <small>{index + 1}/{lines.length} · {masterySteps[step]}</small>
      {step === 0 ? <>
        <button type="button" onClick={() => void hear()}>문장 듣기</button>
        <div className="grid">{choices.map((option) => <button key={option} type="button" disabled={!!answer} onClick={() => setAnswer(option)}>{option}</button>)}</div>
        {answer && <><p role="status">{answer === line.ko ? '맞았어요.' : `정답 · ${line.ko}`}</p>
          <button type="button" onClick={() => next(answer === line.ko)}>다음 문장</button></>}
      </> : step === 1 ? <>
        <p>{line.ko}</p>{revealed ? <><p lang={locale}>{line.text}</p><button type="button" onClick={() => void hear()}>원문 듣기</button>
          <div className="grid"><button type="button" onClick={() => next(false)}>다시 볼래요</button><button type="button" onClick={() => next(true)}>알았어요</button></div></>
          : <button type="button" onClick={() => setRevealed(true)}>원문 확인</button>}
      </> : <><p lang={locale}>{line.text}</p><button type="button" onClick={() => void hear()}>원문 듣기</button>
        <button type="button" onClick={() => next(true)}>따라 했어요</button></>}
      {error && <p role="alert">{error}</p>}
    </section>}</>;
}

export function Practice({ content }: { content: Content }) {
  const selection = useLesson(content);
  const { lesson } = selection;
  useEffect(() => () => stopSpeech(), [selection.id]);
  return <><Link to={`/study?id=${selection.id}`}>← 학습</Link><h1>복습 · 듣고 답하기</h1>
    <LessonSelect content={content} id={selection.id} select={selection.select} />
    {lesson ? <section className="stack" key={lesson.id}>
      <h2>복습</h2>{lesson.quizzes.map((item) => <details className="card" key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>)}
      <h2>듣고 답하기</h2>{lesson.practice.map((item) => <article className="card stack" key={item.text}>
        <button type="button" onClick={() => void speak(item.text, content.course.locale)}>상대 대사 듣기</button>
        <p>{item.hint}</p>
        <details><summary>대사와 예시 답변 보기</summary><p>{item.text}</p><p>{item.answer}</p><p>{item.ko}</p>
          <button type="button" onClick={() => void speak(item.answer, content.course.locale)}>예시 답변 듣기</button></details>
      </article>)}
    </section> : <LessonState missing={selection.missing} />}</>;
}

export function Review({ content }: { content: Content }) {
  const { review, forget } = useLearning();
  useEffect(() => () => stopSpeech(), []);
  return <><Link to="/study">← 학습</Link><h1>심화 학습 복습</h1>
    {!review.length && <p>다시 볼 문장이 없어요.</p>}
    {review.map((item) => <article className="card stack" key={`${item.lessonId}:${item.text}`}><p>{item.ko}</p>
      <details><summary>원문 확인</summary><p>{item.text}</p>
        <div className="buttons"><button type="button" onClick={() => void speak(item.text, content.course.locale)}>원문 듣기</button>
          <button type="button" onClick={() => forget(item.lessonId, item.text)}>복습 완료</button></div>
      </details></article>)}</>;
}

const cardTypes = ['단어', '예문', '핵심 문장', '대화'] as const;
type CardType = typeof cardTypes[number];
export function Flashcards({ content }: { content: Content }) {
  const selection = useLesson(content);
  return <><Link to={`/study?id=${selection.id}`}>← 학습</Link><h1>플래시카드</h1>
    <LessonSelect content={content} id={selection.id} select={selection.select} />
    {selection.lesson ? <CardSession key={selection.id} lesson={selection.lesson} locale={content.course.locale} />
      : <LessonState missing={selection.missing} />}</>;
}
function CardSession({ lesson, locale }: { lesson: Lesson; locale: string }) {
  const [kind, setKind] = useState<CardType>('단어');
  const [back, setBack] = useState(false);
  const [reverse, setReverse] = useState(false);
  const [all, setAll] = useState(false);
  const [viewed, setViewed] = useState<string[]>([]);
  const { cards, grade, options } = useLearning();
  const words = useMemo(() => [...lesson.words, ...lesson.groups.flatMap((item) => item.words)], [lesson]);
  const rows: Line[] = kind === '단어' ? words : kind === '예문' ? words.filter((item) => item.example).map(({ example: text, exampleKo: ko }) => ({ text, ko }))
    : kind === '핵심 문장' ? lesson.phrases : [...lesson.basic, ...lesson.applied];
  const deck = rows.map((row) => ({ row, id: JSON.stringify([lesson.id, kind, row.text, row.ko]) }));
  const next = deck.find((item) => !viewed.includes(item.id) && (all || (cards[item.id] ?? 0) <= Date.now()));
  const original = !reverse || back;
  useEffect(() => {
    if (next && options.autoplay && original) void speak(next.row.text, locale);
    return () => stopSpeech();
  }, [next?.id, original, options.autoplay, locale]);
  return <>
    <div className="grid" role="group" aria-label="카드 종류">{cardTypes.map((type) => <button key={type} type="button" aria-pressed={type === kind}
      onClick={() => { setBack(false); setViewed([]); setKind(type); }}>{type}</button>)}</div>
    <div className="buttons">
      <button type="button" aria-pressed={all} onClick={() => { setAll(!all); setViewed([]); setBack(false); }}>전체 카드</button>
      <button type="button" aria-pressed={reverse} onClick={() => { setBack(false); setReverse(!reverse); }}>한글 먼저</button>
    </div>
    {next ? <section className="card stack" aria-label="현재 카드">
      <p lang={original ? locale : 'ko'}>{original ? next.row.text : next.row.ko}</p>
      {original && options.showReading && next.row.reading && <small>{next.row.reading}</small>}
      {original && <button type="button" onClick={() => void speak(next.row.text, locale)}>발음 듣기</button>}
      {back && !reverse && <p>{next.row.ko}</p>}
      {!back ? <button type="button" onClick={() => setBack(true)}>{reverse ? '원문 보기' : '뜻 보기'}</button>
        : <div className="grid">{[false, true].map((known) => <button type="button" key={String(known)} onClick={() => {
          grade(next.id, known); setViewed([...viewed, next.id]); setBack(false);
        }}>{known ? '알았어요' : '다시'}</button>)}</div>}
    </section> : <p>이 범위에서 볼 카드가 없어요.</p>}
  </>;
}

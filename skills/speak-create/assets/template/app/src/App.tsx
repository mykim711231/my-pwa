import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { downloadBackup, restoreBackup, useLearning, type Content, type Lesson, type Line, type Word, type WordSense } from './data';
import { recommendVoices, speak, stopSpeech, usePlayback, voiceLabel, voicesFor } from './speech';
import { AutoUpdate, InstallCard, PendingUpdate, PwaSettings, ShareApp } from './pwa/settings';
import { usePwaUpdateBlock } from './pwa/runtime';
import { Study, Listening, Mastery, Practice, Review, Flashcards } from './study';

const nav = [['/', '홈'], ['/path', '경로'], ['/search', '검색'], ['/study', '학습'], ['/settings', '설정']];
const labels = { basic: '기본 대화', applied: '응용 대화', phrases: '핵심 문장', words: '주요 단어', groups: '묶음 단어', notes: '회화 노트' } as const;
type Tab = keyof typeof labels;
const tabs = Object.keys(labels) as Tab[];
const title = ({ title, volume, number }: { title: string; volume: number; number: number }) => `${volume}권 ${number}과 · ${title}`;

export default function App({ content }: { content: Content }) {
  const { pathname } = useLocation();
  const safeToUpdate = ['/', '/settings', '/path'].includes(pathname);
  return <>
    <AutoUpdate when={safeToUpdate} />
    <header className="top"><Link to="/">{content.course.name}</Link><Link to="/settings">설정</Link></header>
    <main className="stack">
      {!safeToUpdate && <PendingUpdate onSafeScreen={false} />}
      <Routes>
        <Route path="/" element={<Home content={content} />} />
        <Route path="/path" element={<Path content={content} />} />
        <Route path="/search" element={<Search content={content} />} />
        <Route path="/lesson/:id" element={<LessonPage content={content} />} />
        <Route path="/study" element={<Study content={content} />} />
        <Route path="/study/daily" element={<Listening content={content} daily />} />
        <Route path="/study/passive" element={<Listening content={content} />} />
        <Route path="/study/mastery" element={<Mastery content={content} />} />
        <Route path="/study/practice" element={<Practice content={content} />} />
        <Route path="/study/review" element={<Review content={content} />} />
        <Route path="/study/cards" element={<Flashcards content={content} />} />
        <Route path="/settings" element={<Settings content={content} />} />
        <Route path="*" element={<Link to="/">홈으로</Link>} />
      </Routes>
    </main>
    <nav className="bottom" aria-label="하단 메뉴">{nav.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}</nav>
  </>;
}

function Modal({ label, close, children }: { label: string; close: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { stopSpeech(); if (element?.open) element.close(); };
  }, []);
  return <dialog ref={dialog} aria-label={label} onCancel={(event) => { event.preventDefault(); close(); }}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="stack"><div className="row"><h2>{label}</h2><button type="button" onClick={close}>닫기</button></div>{children}</div>
  </dialog>;
}

function Home({ content }: { content: Content }) {
  const { course, lessons } = content;
  const { last, completed } = useLearning();
  const next = lessons[last] ?? Object.values(lessons)[0];
  return <>
    <section className="hero stack">
      <h1>대화로 배우는 {course.language}</h1>
      <div className="buttons">
        <Link className="button" to={`/lesson/${next.id}`}>이어서 학습</Link>
        <Link className="button" to="/path">학습 경로</Link>
        <ShareApp />
      </div>
    </section>
    <Link className="card block" to={`/study/daily?id=${next.id}`}><b>오늘의 10분 데일리</b><p>{title(next)}</p></Link>
    <section className="card stack"><h2>학습 진도</h2><p>{completed.length}/{Object.keys(lessons).length}과 완료</p>
      <progress value={completed.length} max={Object.keys(lessons).length} aria-label="학습 진도" /></section>
    <PendingUpdate />
    <InstallCard />
  </>;
}

function Path({ content }: { content: Content }) {
  const [query, setQuery] = useSearchParams();
  const levels = [...new Set(content.course.volumes.map((book) => book.level))].sort();
  const level = levels.includes(Number(query.get('level'))) ? Number(query.get('level')) : levels[0];
  const books = content.course.volumes.map((book, index) => ({ ...book, number: index + 1 })).filter((book) => book.level === level);
  const book = books.find((item) => item.number === Number(query.get('volume'))) ?? books[0];
  const entries = content.entries.filter((entry) => entry.volume === book.number);
  const { completed, complete } = useLearning();
  const available = entries.filter((entry) => content.lessons[entry.id]);
  return <>
    <h1>학습 경로</h1>
    <div className="grid" aria-label="레벨 선택">{levels.map((value) => <button key={value} type="button" aria-pressed={level === value}
      onClick={() => setQuery({ level: String(value) })}>Lv.{value}</button>)}</div>
    <div className="grid" aria-label="권 선택">{books.map((item) => <button key={item.number} type="button" aria-pressed={book.number === item.number}
      onClick={() => setQuery({ level: String(level), volume: String(item.number) })}>{item.number}권 · {item.title}</button>)}</div>
    <p className="card">{available.filter((entry) => completed.includes(entry.id)).length}/{available.length}과 완료 · 편성 {entries.length}과</p>
    <ul className="stack plain">{entries.map((entry) => <li className="card row" key={entry.id}>{content.lessons[entry.id] ? <>
      <Link to={`/lesson/${entry.id}`}>{title(entry)}</Link>
      <button type="button" aria-label={`${entry.title} 완료 표시`} aria-pressed={completed.includes(entry.id)} onClick={() => complete(entry.id)}>✓</button>
    </> : <><span>{title(entry)}</span><small>원고 준비 중</small></>}</li>)}</ul>
  </>;
}

function Search({ content }: { content: Content }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase();
  const results = useMemo(() => needle ? Object.values(content.lessons).flatMap((lesson) =>
    (['basic', 'applied', 'phrases', 'words', 'groups'] as const).flatMap((tab) => {
      const rows = tab === 'groups' ? lesson.groups.flatMap((group) => group.words) : lesson[tab];
      return rows.flatMap((line, index) => [line.text, line.ko, line.reading, lesson.title].some((text) => text?.toLocaleLowerCase().includes(needle))
        ? [{ lesson, tab, index, line }] : []);
    })).slice(0, 60) : [], [content, needle]);
  return <><h1>표현 검색</h1><label>찾을 표현<input type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} /></label>
    {needle && !results.length && <p>검색 결과가 없어요.</p>}
    <ul className="stack plain">{results.map(({ lesson, tab, index, line }) => <li className="card" key={`${lesson.id}-${tab}-${index}`}>
      <Link to={`/lesson/${lesson.id}?tab=${tab}&line=${index}`}><b>{line.text}</b><p>{line.ko}</p><small>{lesson.title} · {labels[tab]}</small></Link>
    </li>)}</ul></>;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\$&');
function WordText({ text, words, locale, select }: { text: string; words: Word[]; locale: string; select: (word: Word) => void }) {
  const byTerm = new Map(words.map((word) => [word.text.toLocaleLowerCase(), word]));
  const choices = [...byTerm.keys()].sort((a, b) => b.length - a.length).map(escape).join('|');
  if (!choices) return text;
  const regex = new RegExp(/^(zh|ja|th|lo|km|my)(-|$)/i.test(locale)
    ? `(${choices})` : `(?<![\\p{L}\\p{N}])(${choices})(?![\\p{L}\\p{N}])`, 'giu');
  return text.split(regex).map((part, index) => {
    const word = index % 2 ? byTerm.get(part.toLocaleLowerCase()) : undefined;
    return word ? <button key={index} className="word" type="button" onClick={() => select(word)}>{part}</button> : part;
  });
}

function LessonPage({ content }: { content: Content }) {
  const { id = '' } = useParams();
  const lesson = content.lessons[id];
  return lesson ? <LessonBody key={id} lesson={lesson} locale={content.course.locale} /> : <><h1>과를 찾을 수 없어요.</h1><Link to="/path">학습 경로로</Link></>;
}

function LessonBody({ lesson, locale }: { lesson: Lesson; locale: string }) {
  const [query, setQuery] = useSearchParams();
  const active = tabs.find((tab) => tab === query.get('tab')) ?? 'basic';
  const player = usePlayback(locale);
  const store = useLearning();
  const [selected, setSelected] = useState<Word>();
  const dictionary = [...lesson.words, ...lesson.groups.flatMap((group) => group.words)];
  const wordSenses = selected?.senses ?? [];
  const renderSense = (sense: WordSense, first: boolean) => (
    <section key={sense.id} className="stack">
      {!first && <b>{sense.korean}</b>}
      {first && <p>{sense.partOfSpeech ? `${sense.partOfSpeech} · ` : ''}{sense.korean}</p>}
      {sense.etymology && <small>어원 · {sense.etymology}</small>}
      {sense.examples.map((example) => (
        <div key={example.id} className="stack">
          <p lang={locale}>{example.text}</p>
          {example.reading && <small>{example.reading}</small>}
          <p>{example.ko}</p>
          <button type="button" onClick={() => void speak(example.text, locale)}>예문 듣기</button>
        </div>
      ))}
    </section>
  );
  const lines = active === 'notes' ? [] : active === 'groups' ? lesson.groups.flatMap((group) => group.words) : lesson[active];
  const target = query.get('line');
  const current = player.position?.index;
  useEffect(() => { useLearning.getState().visit(lesson.id); }, [lesson.id]);
  useEffect(() => {
    const index = current ?? (target === null ? undefined : Number(target));
    if (index === undefined) return;
    const frame = requestAnimationFrame(() => {
      const row = document.getElementById(`line-${index}`);
      const bounds = row?.getBoundingClientRect();
      if (bounds && (bounds.top < 160 || bounds.bottom > window.innerHeight - 70)) row?.scrollIntoView({ block: 'center' });
      if (target !== null && current === undefined) row?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [current, target, active]);
  const playOne = (line: Line) => { player.stop(); void speak(line.text, locale); };
  const row = (line: Line, index: number) => {
    const pass = player.position?.pass;
    const showOriginal = pass !== '소리만 듣기' && (pass !== '뜻 보고 떠올리기' || !!player.position?.reveal);
    const showKorean = pass !== '소리만 듣기' && pass !== '따라 말하기';
    const word = 'pos' in line ? line as Word : undefined;
    return <article key={index} id={`line-${index}`} tabIndex={-1} className="card stack" aria-current={current === index ? 'true' : undefined}>
      <div className="row">{line.speaker && <b>{line.speaker}</b>}<button type="button" aria-label={`항목 ${index + 1} 듣기`} onClick={() => playOne(line)}>듣기</button></div>
      {showOriginal && <p lang={locale} className="line">{word ? <button className="word" type="button" onClick={() => { player.stop(); setSelected(word); }}>{line.text}</button>
        : <WordText text={line.text} words={dictionary} locale={locale} select={(entry) => { player.stop(); setSelected(entry); }} />}</p>}
      {showOriginal && store.options.showReading && line.reading && <small>{line.reading}{word ? ` · ${word.pos}` : ''}</small>}
      {showKorean && <p>{line.ko}</p>}
      {showOriginal && word?.example && <details><summary>예문</summary><p lang={locale}>{word.example}</p><p>{word.exampleKo}</p>
        <button type="button" onClick={() => playOne({ text: word.example, ko: '' })}>예문 듣기</button></details>}
    </article>;
  };
  return <>
    <Link to="/path">← 학습 경로</Link>
    <h1>{title(lesson)}</h1><p lang={locale}>{lesson.nativeTitle}</p>
    <div className="tools stack">
      <div className="buttons" aria-label="학습 도구">
        <Link to={`/study/daily?id=${lesson.id}`} className="button">10분 데일리</Link>
        <Link to={`/study/mastery?id=${lesson.id}`} className="button">심화 학습</Link>
        {lines.length > 0 && <><button type="button" onClick={() => void player.play(lines, ['함께 보기', '소리만 듣기', '따라 말하기', '뜻 보고 떠올리기'], false)}>4단계 학습 듣기</button>
          <button type="button" onClick={() => void player.play(lines, ['전체 듣기'], store.options.lessonKorean)}>{labels[active]} 전체 듣기</button></>}
        <button type="button" aria-pressed={store.completed.includes(lesson.id)} onClick={() => store.complete(lesson.id)}>학습 완료</button>
      </div>
      {player.position && <div className="row" role="status"><span>{player.position.pass} · {player.position.index + 1}/{player.position.count}</span><button type="button" onClick={player.stop}>멈추기</button></div>}
    </div>
    {player.error && <p role="alert">{player.error}</p>}
    <div className="buttons tabs" role="group" aria-label="레슨 탭">{tabs.map((tab) =>
      <button type="button" key={tab} aria-pressed={tab === active} onClick={() => { player.stop(); setQuery({ tab }, { replace: true }); }}>{labels[tab]}</button>)}</div>
    {active === 'basic' && <p className="card">{lesson.situation}</p>}
    {active === 'notes' ? <><p className="card wrap">{lesson.notes.replaceAll('\x60', '')}</p><Link to={`/study/practice?id=${lesson.id}`}>복습 · 듣고 답하기</Link></>
      : active === 'groups' ? <><h2>{lesson.title} · 묶음 단어</h2>{lesson.groups.map((group, index) => {
        const offset = lesson.groups.slice(0, index).reduce((sum, item) => sum + item.words.length, 0);
        return <section key={group.name} className="stack"><h3>{group.name} ({group.words.length})</h3>{group.words.map((word, i) => row(word, offset + i))}</section>;
      })}</> : lines.map(row)}
    {selected && <Modal label="단어장" close={() => setSelected(undefined)}>
      <h3 lang={locale}>{selected.text}</h3>{store.options.showReading && <p>{selected.reading}</p>}
      <button type="button" onClick={() => void speak(selected.text, locale)}>단어 듣기</button>
      {wordSenses.length > 0 ? renderSense(wordSenses[0], true) : <p>{selected.pos} · {selected.ko}</p>}
      {wordSenses.length > 1 && <details>
        <summary>다른 뜻 {wordSenses.length - 1}개</summary>
        {wordSenses.slice(1).map((sense) => renderSense(sense, false))}
      </details>}
      {selected.related?.length ? <details><summary>관련 어휘</summary>{selected.related.map((item) => <p key={item.entryId}>{item.entryId} · {item.relation}</p>)}</details> : null}
      <Link to={`/lesson/${selected.sources[0].lessonId}`}>출처 · {selected.sources[0].volume}권 {selected.sources[0].lessonNo}과</Link>
    </Modal>}
  </>;
}

function Settings({ content }: { content: Content }) {
  const { options, option } = useLearning();
  const [revision, setRevision] = useState(0);
  const [showAllNative, setShowAllNative] = useState(false);
  const [showAllKorean, setShowAllKorean] = useState(false);
  const [notice, setNotice] = useState('');
  const [restoring, setRestoring] = useState(false);
  usePwaUpdateBlock(restoring);
  useEffect(() => {
    const changed = () => setRevision((count) => count + 1);
    window.speechSynthesis?.addEventListener('voiceschanged', changed);
    return () => { window.speechSynthesis?.removeEventListener('voiceschanged', changed); stopSpeech(); };
  }, []);
  const voiceList = (locale: string) => voicesFor(locale);
  const voice = (korean: boolean) => {
    const rate = korean ? 'koreanRate' : 'nativeRate';
    const picker = korean ? 'koreanVoice' : 'nativeVoice';
    const locale = korean ? 'ko-KR' : content.course.locale;
    const sample = korean ? Object.values(content.lessons)[0].basic[0].ko : Object.values(content.lessons)[0].basic[0].text;
    const name = korean ? '한국어' : content.course.language;
    const showAll = korean ? showAllKorean : showAllNative;
    const setShowAll = korean ? setShowAllKorean : setShowAllNative;
    const recommended = recommendVoices(locale);
    return <>
      <label>{name} 속도 · {options[rate].toFixed(2)}×
        <input aria-label={`${name} 속도`} type="range" min="0.6" max="1.4" step="0.05" value={options[rate]}
          onChange={(event) => { stopSpeech(); option(rate, event.currentTarget.valueAsNumber); }} />
      </label>
      <label>{name} 음성<select key={revision} value={options[picker]} onChange={(event) => { stopSpeech(); option(picker, event.currentTarget.value); }}>
        <option value="">자동 (추천 음성)</option>
        {recommended.map((item) => <option key={`rec-${item.voiceURI}`} value={item.voiceURI}>{voiceLabel(item)}</option>)}
        {showAll && voiceList(locale).map((item) => <option key={`all-${item.voiceURI}`} value={item.voiceURI}>{voiceLabel(item)}</option>)}
      </select></label>
      <button type="button" onClick={() => setShowAll(!showAll)}>{showAll ? '추천 음성만 보기' : '전체 음성 보기'}</button>
      {recommended.length === 0 && <p>기기 설정에서 {name} 음성을 설치하면 더 자연스럽게 들려요.</p>}
      <button type="button" onClick={async () => { setNotice(await speak(sample, locale, korean) ? '' : '선택한 음성을 재생하지 못했어요.'); }}>{name} 미리 듣기</button>
    </>;
  };
  return <>
    <h1>설정</h1>
    <PwaSettings offlineDescription="앱과 교재를 저장해 두면 오프라인에서도 열 수 있어요. 음성은 기기의 지원 범위에 따라 달라요." />
    <section className="card stack"><h2>발음 표기와 플래시카드</h2>
      <label className="switch"><input type="checkbox" checked={options.showReading} onChange={(event) => option('showReading', event.currentTarget.checked)} /> 발음 표기</label>
      <label className="switch"><input type="checkbox" checked={options.autoplay} onChange={(event) => option('autoplay', event.currentTarget.checked)} /> 플래시카드 자동 음성 재생</label>
    </section>
    <section className="card stack"><h2>원문 음성</h2>{voice(false)}</section>
    <section className="card stack"><h2>한국어 뜻 읽기</h2>
      <label className="switch"><input type="checkbox" checked={options.lessonKorean} onChange={(event) => option('lessonKorean', event.currentTarget.checked)} /> 교재 전체 듣기</label>
      <label className="switch"><input type="checkbox" checked={options.studyKorean} onChange={(event) => option('studyKorean', event.currentTarget.checked)} /> 10분 데일리·편하게 듣기</label>
      {voice(true)}
    </section>
    <section className="card stack"><h2>학습 기록 백업</h2><button type="button" onClick={downloadBackup}>백업 파일 저장</button>
      <label>백업 복원<input type="file" accept=".json,application/json" disabled={restoring} onChange={async (event) => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;
        setRestoring(true);
        try { await restoreBackup(file, content); setNotice('백업을 확인했어요.'); }
        catch (error) { setNotice(error instanceof Error ? error.message : '백업에 실패했어요.'); }
        finally { setRestoring(false); }
      }} /></label>
    </section>
    {notice && <p role="status">{notice}</p>}
  </>;
}

import { Fragment } from 'react';
import { stressMarks } from '../lang/stress';

/** 점은 글자 아래 한가운데에, 밑줄은 글자 폭만큼. 글자 자체는 바꾸지 않아 검색·복사·낭독에 영향이 없다. */
const DOT_STYLE = {
  backgroundImage: 'radial-gradient(circle, currentColor 0.09em, transparent 0.11em)',
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'center calc(100% + 0.12em)',
  backgroundSize: '100% 0.3em',
} as const;

/** 표제어. 언어에 강세 표기법이 있고 발음 표시가 켜져 있으면 강세 모음에 점·밑줄을 단다. */
export default function TermText({ term, ipa, show }: { term: string; ipa?: string; show: boolean }) {
  const marks = show ? stressMarks(term, ipa) : null;
  if (!marks?.length) return <>{term}</>;
  const nodes: React.ReactNode[] = [];
  let pos = 0;
  marks.forEach((mark, i) => {
    if (mark.start > pos) nodes.push(term.slice(pos, mark.start));
    const text = term.slice(mark.start, mark.end);
    nodes.push(mark.kind === 'long'
      ? <span key={i} className="underline decoration-2 underline-offset-[5px]">{text}</span>
      : <span key={i} style={DOT_STYLE}>{text}</span>);
    pos = mark.end;
  });
  if (pos < term.length) nodes.push(term.slice(pos));
  return <>{nodes.map((node, i) => <Fragment key={i}>{node}</Fragment>)}</>;
}

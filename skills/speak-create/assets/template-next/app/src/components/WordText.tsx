import { LANG } from '../lang/config';
import { Fragment, type ReactNode } from 'react';
import type { RubySpan } from '../lang/ruby';
import { tokenizeWords, type WordToken } from '../lib/wordLookup';
import type { Vocab } from '../types/lesson';

export type WordSelection = { trigger: HTMLButtonElement } & ({ text: string; words: WordToken[]; index: number } | { entry: Vocab });

/** [from, to) 구간의 글자를 그리되, 루비 구간은 <ruby>로 감싼다. */
function render(text: string, from: number, to: number, ruby: RubySpan[] | null | undefined): ReactNode {
  if (!ruby?.length) return text.slice(from, to);
  const nodes: ReactNode[] = [];
  let pos = from;
  for (const span of ruby) {
    if (span.end <= from || span.start >= to) continue;
    if (span.start > pos) nodes.push(text.slice(pos, span.start));
    nodes.push(<ruby key={span.start}>{text.slice(span.start, span.end)}<rt>{span.rt}</rt></ruby>);
    pos = span.end;
  }
  if (pos < to) nodes.push(text.slice(pos, to));
  return nodes;
}

/** 한 루비 구간(일본어 한자 덩어리)이 단어 경계에 걸리면 두 단어를 합쳐 눌러도 구간이 끊기지 않게 한다. */
function mergeOverRuby(words: WordToken[], ruby: RubySpan[] | null | undefined): WordToken[] {
  if (!ruby?.length) return words;
  const out: WordToken[] = [];
  for (const word of words) {
    const prev = out[out.length - 1];
    if (prev && ruby.some((span) => span.start < word.start && span.end > word.start && span.start < prev.end)) {
      out[out.length - 1] = { text: prev.text + word.text, start: prev.start, end: word.end };
    } else out.push({ ...word });
  }
  return out;
}

export default function WordText({ text, className, onSelect, ruby }: {
  text: string;
  className?: string;
  onSelect: (selection: WordSelection) => void;
  ruby?: RubySpan[] | null;
}) {
  const words = mergeOverRuby(tokenizeWords(text), ruby);
  return (
    <p lang={LANG.code} className={className}>
      {words.map((word, index) => (
        <Fragment key={word.start}>
          {render(text, words[index - 1]?.end ?? 0, word.start, ruby)}
          <button
            type="button"
            aria-haspopup="dialog"
            className="inline cursor-pointer rounded-sm text-left hover:bg-brand-50 hover:text-brand-700 hover:underline focus-visible:bg-brand-50"
            onClick={(event) => onSelect({ text, words, index, trigger: event.currentTarget })}
          >
            {render(text, word.start, word.end, ruby)}
          </button>
        </Fragment>
      ))}
      {render(text, words[words.length - 1]?.end ?? 0, text.length, ruby)}
    </p>
  );
}

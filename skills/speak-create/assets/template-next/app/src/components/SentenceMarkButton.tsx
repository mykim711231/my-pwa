import { MARK_LABELS, type SentenceMark } from '../lib/sentenceMarks';
import { useProgressStore } from '../stores/useProgressStore';

const APPEARANCE: Record<SentenceMark | 'none', { symbol: string; color: string }> = {
  none: { symbol: '○', color: 'border-slate-300 bg-white text-slate-500' },
  understood: { symbol: '✓', color: 'border-green-200 bg-green-50 text-green-800' },
  unsure: { symbol: '?', color: 'border-amber-300 bg-amber-50 text-amber-900' },
  review: { symbol: '!', color: 'border-red-200 bg-red-50 text-red-800' },
};

export default function SentenceMarkButton({ markId }: { markId: string }) {
  const mark = useProgressStore((state) => state.sentenceMarks[markId]);
  const cycle = useProgressStore((state) => state.cycleSentenceMark);
  const { symbol, color } = APPEARANCE[mark ?? 'none'];
  const label = `이해도 · ${mark ? MARK_LABELS[mark] : '표시 없음'}`;
  return (
    <button type="button" aria-label={label} title={label} onClick={() => cycle(markId)}
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-sm font-semibold ${color}`}>
      <span aria-hidden="true">{symbol}</span>
    </button>
  );
}

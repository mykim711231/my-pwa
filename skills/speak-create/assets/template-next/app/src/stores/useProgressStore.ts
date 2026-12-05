import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SentenceMark } from '../lib/sentenceMarks';

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export type ProgressData = {
  done: Record<string, true>;
  dailyDone: Record<string, string>;
  mastered: Record<string, { score: number; at: string }>;
  last: string | null;
  days: Record<string, true>;
  sentenceMarks: Record<string, SentenceMark>;
};

type P = ProgressData & {
  markDone: (id: string) => void;
  markUndone: (id: string) => void;
  markDaily: (id: string) => void;
  markMastered: (id: string, score: number) => void;
  setLast: (id: string) => void;
  /** 편하게 듣기에서 마지막으로 재생한 과(백업 대상 아님). */
  passiveLast: string | null;
  setPassiveLast: (id: string) => void;
  cycleSentenceMark: (id: string) => void;
};

const NEXT_MARK: Record<SentenceMark, SentenceMark | undefined> = { understood: 'unsure', unsure: 'review', review: undefined };

export const useProgressStore = create<P>()(
  persist(
    (set) => ({
      done: {},
      dailyDone: {},
      mastered: {},
      days: {},
      sentenceMarks: {},
      last: null,
      markDone: (id) => set((s) => ({ done: { ...s.done, [id]: true }, days: { ...s.days, [today()]: true }, last: id })),
      markUndone: (id) => set((s) => {
        const done = { ...s.done };
        delete done[id];
        return { done };
      }),
      markDaily: (id) => set((s) => ({ dailyDone: { ...s.dailyDone, [id]: today() }, days: { ...s.days, [today()]: true }, last: id })),
      markMastered: (id, score) => set((s) => ({ mastered: { ...s.mastered, [id]: { score, at: today() } }, days: { ...s.days, [today()]: true }, last: id })),
      setLast: (last) => set({ last }),
      passiveLast: null,
      setPassiveLast: (passiveLast) => set({ passiveLast }),
      cycleSentenceMark: (id) => set((s) => {
        const sentenceMarks = { ...s.sentenceMarks };
        const previous = sentenceMarks[id];
        const next = previous ? NEXT_MARK[previous] : 'understood';
        if (next) sentenceMarks[id] = next;
        else delete sentenceMarks[id];
        return { sentenceMarks };
      }),
    }),
    { name: '@@APP_ID@@-progress' },
  ),
);

export function streak(days: Record<string, true>): number {
  const d = new Date();
  if (!days[today()]) d.setDate(d.getDate() - 1);
  let n = 0;
  for (;;) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!days[key]) break;
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const REVIEW_MODES = ['listen-ko', 'listen-target', 'recall-ko', 'recall-target'] as const;
export type ReviewMode = typeof REVIEW_MODES[number];
export type ReviewItem = { lessonId: string; tl: string; ko: string; at: number; passed?: Partial<Record<ReviewMode, true>> };

type S = {
  items: ReviewItem[];
  add: (item: Omit<ReviewItem, 'at' | 'passed'>) => void;
  pass: (lessonId: string, tl: string, mode: ReviewMode) => void;
  clear: () => void;
};

export const useReviewStore = create<S>()(
  persist(
    (set) => ({
      items: [],
      add: (item) => set((s) => {
        if (s.items.some((x) => x.lessonId === item.lessonId && x.tl === item.tl)) return {};
        return { items: [...s.items, { ...item, at: Date.now() }] };
      }),
      pass: (lessonId, tl, mode) => set((s) => ({
        items: s.items.flatMap((item) => {
          if (item.lessonId !== lessonId || item.tl !== tl) return [item];
          const passed = { ...item.passed, [mode]: true } as ReviewItem['passed'];
          return REVIEW_MODES.every((value) => passed?.[value]) ? [] : [{ ...item, passed }];
        }),
      })),
      clear: () => set({ items: [] }),
    }),
    { name: '@@APP_ID@@-review' },
  ),
);

import type { Lesson, Turn } from '../types/lesson';
import { lessonDialogues } from './lessonDialogues';

export const DIALOG_TABS = [
  ['basic', '기본 대화'],
  ['applied', '응용 대화'],
] as const;

export const LESSON_TABS = [
  ...DIALOG_TABS,
  ['vocab', '주요 단어'],
  ['memory', '묶음 단어'],
] as const;
export type LessonTab = typeof LESSON_TABS[number][0];

export const LISTENING_TARGETS = [
  ...DIALOG_TABS,
  ['combined', '기본/응용 대화'],
] as const;
export type ListeningTarget = typeof LISTENING_TARGETS[number][0];

export type ListeningItem = { tl: string; ko: string; chunks: string[]; speaker?: Turn['speaker'] };

export function parseLessonTab(value: string | null): LessonTab {
  return value === 'applied' || value === 'vocab' || value === 'memory' ? value : 'basic';
}

export function parseListeningTarget(value: string | null): ListeningTarget {
  if (value === 'applied' || value === 'basic') return value;
  if (value === 'core' || value === 'vocab' || value === 'memory') return 'basic';
  return 'combined';
}

export function targetLines(lesson: Lesson, target: ListeningTarget): ListeningItem[] {
  const dialogues = lessonDialogues(lesson);
  const flatten = (dialogs: typeof dialogues.basic) => dialogs.flatMap((dialog) => dialog.turns);
  const applied = flatten(dialogues.applied);
  if (target === 'applied') return applied;

  const basic = flatten(dialogues.basic);
  return target === 'combined' ? [...basic, ...applied] : basic;
}

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { id as appName } from '../pwa.json';

export type Line = { text: string; ko: string; reading?: string; speaker?: string };
export type WordSource = { lessonId: string; volume: number; lessonNo: number };
export type RelatedWord = { entryId: string; relation: string; note?: string };
export type WordExample = { id: string; text: string; reading?: string; ko: string; audioStatus: "pending" | "ready" };
export type WordSense = {
  id: string;
  korean: string;
  partOfSpeech?: string;
  reading?: string;
  etymology?: string;
  examples: WordExample[];
};
export type Word = Line & {
  schemaVersion: 2;
  id: string;
  pos: string;
  example: string;
  exampleKo: string;
  exampleReading?: string;
  etymology?: string;
  senses: WordSense[];
  sources: WordSource[];
  related?: RelatedWord[];
  audioStatus: "pending" | "ready";
  status: 'draft' | 'approved';
};
export type Entry = { id: string; title: string; volume: number; number: number; level: number };
export type Lesson = Entry & {
  nativeTitle: string; situation: string; notes: string;
  basic: Line[]; applied: Line[]; phrases: Line[]; words: Word[];
  groups: { name: string; words: Word[] }[];
  quizzes: { question: string; answer: string }[];
  practice: { text: string; hint: string; answer: string; ko: string }[];
};
export type Book = { level: number; title: string; topics: string[] };
export type Content = {
  course: { name: string; language: string; locale: string; pronunciation: string; githubOwner: string; color: string; volumes: Book[] };
  entries: Entry[];
  available: string[];
};
let contentPromise: Promise<Content> | null = null;
const volumeCache = new Map<number, Promise<Record<string, Lesson>>>();

export function loadContent(): Promise<Content> {
  contentPromise ??= fetch(`${import.meta.env.BASE_URL}data/course.json`)
    .then((response) => {
      if (!response.ok) throw new Error('교재를 불러오지 못했어요.');
      return response.json() as Promise<Content>;
    })
    .catch((error) => { contentPromise = null; throw error; });
  return contentPromise;
}

export function loadVolume(volume: number): Promise<Record<string, Lesson>> {
  const cached = volumeCache.get(volume);
  if (cached) return cached;
  const request = fetch(`${import.meta.env.BASE_URL}data/lessons-vol${volume}.json`)
    .then((response) => {
      if (!response.ok) throw new Error(`교재 ${volume}권을 불러오지 못했어요.`);
      return response.json() as Promise<Record<string, Lesson>>;
    })
    .catch((error) => { volumeCache.delete(volume); throw error; });
  volumeCache.set(volume, request);
  return request;
}

export async function loadLesson(id: string): Promise<Lesson | undefined> {
  const volume = Number(/^vol(\d+)-/.exec(id)?.[1]);
  if (!volume) return undefined;
  return (await loadVolume(volume))[id];
}

export async function loadAllLessons(): Promise<Record<string, Lesson>> {
  const content = await loadContent();
  const volumes = [...new Set(content.available.map((id) => Number(/^vol(\d+)-/.exec(id)?.[1])).filter(Boolean))];
  return Object.assign({}, ...await Promise.all(volumes.map(loadVolume))) as Record<string, Lesson>;
}

export const TARGETS = [
  ['basic', '기본 대화'], ['applied', '응용 대화'], ['phrases', '핵심 문장'], ['all', '기본·응용 대화 + 핵심 문장'],
] as const;
export type Target = typeof TARGETS[number][0];
export function targetLines(lesson: Lesson, target: Target): Line[] {
  return target === 'all' ? [...lesson.basic, ...lesson.applied, ...lesson.phrases] : lesson[target];
}
export const defaultOptions = {
  nativeRate: 1, koreanRate: 1, nativeVoice: '', nativeVoiceB: '', koreanVoice: '',
  splitSpeakers: true,
  lessonKorean: true, studyKorean: false, autoplay: false, showReading: true,
};
type Options = typeof defaultOptions;
type Review = { lessonId: string; text: string; ko: string };
type Saved = {
  options: Options; completed: string[]; last: string; cards: Record<string, number>; review: Review[];
};
type Store = Saved & {
  option: <K extends keyof Options>(key: K, value: Options[K]) => void;
  complete: (id: string) => void; visit: (id: string) => void;
  grade: (id: string, known: boolean) => void; remember: (row: Review) => void;
  forget: (lessonId: string, text: string) => void;
};
export const useLearning = create<Store>()(persist((set) => ({
  options: defaultOptions, completed: [], last: '', cards: {}, review: [],
  option: (key, value) => set((current) => ({ options: { ...current.options, [key]: value } })),
  complete: (id) => set((current) => ({ completed: current.completed.includes(id)
    ? current.completed.filter((value) => value !== id) : [...current.completed, id] })),
  visit: (last) => set({ last }),
  grade: (key, known) => set((current) => ({ cards: { ...current.cards, [key]: Date.now() + (known ? 3 : 1) * 86400000 } })),
  remember: (row) => set((current) => current.review.some((item) => item.lessonId === row.lessonId && item.text === row.text)
    ? current : { review: [...current.review, row] }),
  forget: (lessonId, text) => set((current) => ({ review: current.review.filter((row) => row.lessonId !== lessonId || row.text !== text) })),
}), { name: `${appName.toLowerCase()}-study-v1` }));

export function downloadBackup() {
  const { options, completed, last, cards, review } = useLearning.getState();
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app: appName, version: 1, options, completed, last, cards, review }, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${appName}-backup.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function restoreBackup(file: File, content: Content) {
  const data = JSON.parse(await file.text());
  if (data?.app !== appName || data.version !== 1) throw new Error('이 앱의 백업 파일을 선택해 주세요.');
  const available = new Set(content.available);
  const validId = (id: unknown) => typeof id === 'string' && available.has(id);
  const options = { ...defaultOptions };
  for (const key of ['nativeRate', 'koreanRate'] as const) {
    const value = data.options?.[key];
    if (typeof value !== 'number' || value < 0.6 || value > 1.4) throw new Error('저장한 음성 속도를 확인해 주세요.');
    options[key] = value;
  }
  for (const key of ['nativeVoice', 'koreanVoice'] as const) {
    if (typeof data.options?.[key] !== 'string') throw new Error('저장한 음성을 확인해 주세요.');
    options[key] = data.options[key];
  }
  if (typeof data.options?.nativeVoiceB === 'string') options.nativeVoiceB = data.options.nativeVoiceB;
  for (const key of ['lessonKorean', 'studyKorean', 'autoplay', 'showReading'] as const) {
    if (typeof data.options?.[key] !== 'boolean') throw new Error('저장한 학습 설정을 확인해 주세요.');
    options[key] = data.options[key];
  }
  if (typeof data.options?.splitSpeakers === 'boolean') options.splitSpeakers = data.options.splitSpeakers;
  if (!Array.isArray(data.completed) || !data.completed.every(validId) || (data.last !== '' && !validId(data.last))
    || !data.cards || typeof data.cards !== 'object' || Array.isArray(data.cards) ||
    !Object.values(data.cards).every((due) => typeof due === 'number' && Number.isFinite(due) && due >= 0) ||
    !Array.isArray(data.review) || !data.review.every((row: Review) => row && validId(row.lessonId) && typeof row.text === 'string' && typeof row.ko === 'string')) {
    throw new Error('저장한 학습 기록을 확인해 주세요.');
  }
  // Capture the valid fields only. A backup cannot replace a store action.
  if (window.confirm('백업 파일의 진도와 설정을 적용할까요?')) {
    useLearning.setState({ options, completed: [...new Set<string>(data.completed)], last: data.last, cards: data.cards, review: data.review });
  }
}

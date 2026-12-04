import type { Vocab } from '../types/lesson';
import { loadVolume } from './contentLoader';
import { createLexicon, findWord, wordKey, type WordToken } from './wordLookup';

type WordReference = { lessonId: string; vocabIndex: number };
type DictionaryGroup = { references: WordReference[]; common: Vocab[] };
export type WordSense = { entry: Vocab; lesson?: { id: string; vol: number; no: number } };
type Dictionary = { entries: Map<string, DictionaryGroup>; lexicon: ReturnType<typeof createLexicon<DictionaryGroup>> };
let dictionary: Promise<Dictionary> | undefined;

async function loadIndex<T>(name: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`);
  if (!response.ok) throw new Error('단어장을 불러올 수 없습니다.');
  return response.json();
}

function loadDictionary() {
  dictionary ??= Promise.all([
    loadIndex<Record<string, WordReference[]>>('word-index'),
    loadIndex<Record<string, Vocab[]>>('common-words'),
  ]).then(([lessonWords, commonWords]) => {
    const entries = new Map<string, DictionaryGroup>();
    for (const term of new Set([...Object.keys(lessonWords), ...Object.keys(commonWords)])) {
      const key = wordKey(term);
      const group = entries.get(key) ?? { references: [], common: [] };
      if (!entries.has(key)) entries.set(key, group);
      if (lessonWords[term]) group.references.push(...lessonWords[term]);
      if (commonWords[term]) group.common.push(...commonWords[term]);
    }
    return { entries, lexicon: createLexicon(entries) };
  }).catch((error) => {
    dictionary = undefined;
    throw error;
  });
  return dictionary;
}

type Context = { text: string; words: WordToken[]; index: number };

export async function lookupWordSenses(lessonId: string, context: Context | null, exactTerm?: string): Promise<WordSense[]> {
  const { entries, lexicon } = await loadDictionary();
  const group = exactTerm ? entries.get(wordKey(exactTerm)) : context && findWord(lexicon, context.text, context.words, context.index, true);
  if (!group) return [];

  const references = group.references.filter((item) => item.lessonId !== lessonId);
  const volumes = new Set(references.map((item) => Number(item.lessonId.match(/^vol(\d+)-/)?.[1])));
  const lessons = new Map((await Promise.all([...volumes].map(loadVolume))).flat().map((lesson) => [lesson.id, lesson]));
  const sourced = references.flatMap(({ lessonId, vocabIndex }) => {
    const lesson = lessons.get(lessonId);
    const entry = lesson?.vocab[vocabIndex];
    return lesson && entry ? [{ entry, lesson: { id: lesson.id, vol: lesson.vol, no: lesson.no } }] : [];
  });
  const common = group.common.map((entry) => ({ entry }));
  if (exactTerm) return [...common, ...sourced];
  return [...sourced, ...common];
}

export const MARK_LABELS = {
  understood: '이해했어요',
  unsure: '헷갈려요',
  review: '다시 볼래요',
};

export type SentenceMark = keyof typeof MARK_LABELS;
type SentenceSource = 'basic' | 'applied' | 'required' | 'expanded';

export function sentenceMarkId(lessonId: string, source: SentenceSource, text: string) {
  return `${lessonId}/${source}/${text.replace(/\s+/g, ' ').trim()}`;
}

export function sentenceMarkVolume(id: string) {
  const match = /^vol([1-9]\d*)-(?:0[1-9]|[1-9]\d+)\/(?:basic|applied|required|expanded)\/\S.*$/.exec(id);
  if (!match) return undefined;
  const volume = Number(match[1]);
  return Number.isSafeInteger(volume) ? volume : undefined;
}

import type { Lesson } from '../types/lesson';

type Placement = { tab: 'basic' | 'applied'; key: string };

const normalize = (text: string) =>
  ' ' + text.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim() + ' ';

export function lessonDialogues(lesson: Lesson) {
  const basic = lesson.dialogs.filter((dialog) => dialog.kind === 'basic');
  const applied = lesson.dialogs.filter((dialog) => dialog.kind === 'applied');
  const dialogueLines: { tab: 'basic' | 'applied'; key: string; text: string }[] = [];
  for (const kind of ['basic', 'applied'] as const) {
    let offset = 0;
    for (const dialog of lesson.dialogs.filter((item) => item.kind === kind)) {
      dialog.turns.forEach((turn, index) => {
        dialogueLines.push({ tab: kind, key: `${kind}-${offset + index}`, text: normalize(turn.tl) });
      });
      offset += dialog.turns.length;
    }
  }
  const placements = new Map<string, Placement>();
  const added = new Map<string, Placement>();
  for (const kind of ['required', 'expanded'] as const) {
    lesson.core[kind].forEach((line, index) => {
      const key = `${kind}-${index}`;
      const text = normalize(line.text);
      if (!text.trim()) return;
      const earlier = dialogueLines.find((turn) => turn.text.includes(text)) ?? added.get(text);
      if (earlier) {
        placements.set(key, earlier);
      } else {
        const location = { tab: 'basic' as const, key };
        placements.set(key, location);
        added.set(text, location);
      }
    });
  }
  return { basic, applied, placements };
}

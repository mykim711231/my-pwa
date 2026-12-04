import { wordKey } from './wordLookup';

export type AiGloss = { term: string; glosses: string[] };
type AiGlossFile = { entries: AiGloss[] };
let glossary: Promise<Map<string, AiGloss>> | undefined;

function loadGlossary() {
  glossary ??= fetch(`${import.meta.env.BASE_URL}data/ai-glosses.json`).then(async (response) => {
    if (!response.ok) throw new Error('뜻을 불러올 수 없습니다.');
    const data = (await response.json()) as AiGlossFile;
    return new Map(data.entries.map((entry) => [wordKey(entry.term), entry]));
  }).catch((error) => {
    glossary = undefined;
    throw error;
  });
  return glossary;
}

export async function findAiGloss(term: string): Promise<AiGloss | undefined> {
  const key = wordKey(term.trim());
  if (!key) return undefined;
  return (await loadGlossary()).get(key);
}

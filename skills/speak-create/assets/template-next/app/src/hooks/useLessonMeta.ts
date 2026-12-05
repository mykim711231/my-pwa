import { useEffect, useState } from 'react';
import { loadMeta } from '../lib/contentLoader';
import type { LessonMeta } from '../types/lesson';

export function useLessonMeta() {
  const [meta, setMeta] = useState<LessonMeta[] | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void loadMeta().then((rows) => { if (active) setMeta(rows); });
    return () => { active = false; };
  }, [attempt]);

  const retry = () => {
    setMeta(null);
    setAttempt((value) => value + 1);
  };
  return { meta, retry };
}

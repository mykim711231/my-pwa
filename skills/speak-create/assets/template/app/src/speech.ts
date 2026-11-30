import { useCallback, useEffect, useRef, useState } from 'react';
import { useLearning, type Line } from './data';
import { onPlaybackExit, playbackDelay } from './playbackLifecycle';

let cancelSpeech: (() => void) | undefined;
export function stopSpeech() { cancelSpeech?.(); window.speechSynthesis?.cancel(); }
onPlaybackExit(stopSpeech, false);
export function voicesFor(locale: string) {
  return window.speechSynthesis?.getVoices().filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === locale.toLowerCase().split('-')[0]) ?? [];
}

const NOVELTY = new Set(['Bubbles', 'Cellos', 'Wobble', 'Fred', 'Jester', 'Junior', 'Kathy', 'Zarvox', 'Whisper']);
const PREFERRED: Record<string, string[]> = {
  ko: ['Yuna', 'SunHi', 'Google 한국의'],
  zh: ['Tingting', 'Xiaoxiao', 'Google 普通话'],
  ja: ['Kyoko', 'Nanami', 'Google 日本語'],
  en: ['Ava', 'Aria', 'Samantha', 'Google US English'],
};

export function voiceScore(voice: SpeechSynthesisVoice): number {
  const name = voice.name || '';
  if (/Online\s*\(Natural\)/i.test(name)) return 100;
  if (/^Google[\s-]/i.test(name)) return voice.localService === false ? 90 : 70;
  if (/Premium/i.test(name)) return 85;
  if (/Enhanced/i.test(name)) return 80;
  if (/Samsung/i.test(name)) return 50;
  if (voice.localService === false) return 60;
  return 30;
}

export function rankVoices(locale: string): SpeechSynthesisVoice[] {
  const prefix = locale.toLowerCase().slice(0, 2);
  return voicesFor(locale)
    .filter((voice) => !NOVELTY.has(voice.name))
    .sort((a, b) => {
      const diff = voiceScore(b) - voiceScore(a);
      if (diff) return diff;
      const list = PREFERRED[prefix] ?? [];
      const rank = (name: string) => {
        const index = list.findIndex((item) => name === item || name.startsWith(item));
        return index === -1 ? 999 : index;
      };
      return rank(a.name) - rank(b.name) || a.name.localeCompare(b.name);
    });
}

export function recommendVoices(locale: string, online: boolean = typeof navigator === 'undefined' ? true : navigator.onLine): SpeechSynthesisVoice[] {
  const ranked = rankVoices(locale).filter((voice) => online || voice.localService);
  const high = ranked.filter((voice) => voiceScore(voice) >= 80);
  return (high.length ? high : ranked).slice(0, 3);
}

export function voiceLabel(voice: SpeechSynthesisVoice): string {
  const quality = voiceScore(voice) >= 80 ? ' · 고음질' : '';
  return `${voice.name} · ${voice.localService ? '기기' : '온라인'}${quality}`;
}

/** 저장된 voiceURI가 OS 업데이트로 바뀌어도 이름으로 다시 찾는다. */
export function findVoice(choices: SpeechSynthesisVoice[], uri: string): SpeechSynthesisVoice | undefined {
  if (!uri) return undefined;
  const exact = choices.find((voice) => voice.voiceURI === uri);
  if (exact) return exact;
  const target = uri.toLowerCase();
  return choices.find((voice) => voice.name.length >= 2 && target.includes(voice.name.toLowerCase()));
}

export function speak(text: string, locale: string, korean = false): Promise<boolean> {
  stopSpeech();
  if (document.hidden || !window.speechSynthesis || !text.trim()) return Promise.resolve(false);
  const settings = useLearning.getState().options;
  const choices = voicesFor(locale).filter((voice) => navigator.onLine || voice.localService);
  const ranked = [...choices].sort((a, b) => voiceScore(b) - voiceScore(a));
  const wanted = korean ? settings.koreanVoice : settings.nativeVoice;
  const choice = findVoice(choices, wanted)
    ?? ranked.find((voice) => voice.lang.toLowerCase() === locale.toLowerCase() && voice.localService)
    ?? ranked.find((voice) => voice.lang.toLowerCase() === locale.toLowerCase()) ?? ranked[0];
  if (korean && !choice) return Promise.resolve(false);
  return new Promise((resolve) => {
    const phrase = new SpeechSynthesisUtterance(text);
    phrase.lang = choice?.lang || locale;
    phrase.rate = korean ? settings.koreanRate : settings.nativeRate;
    if (choice) phrase.voice = choice;
    const timer = window.setTimeout(() => finish(false), Math.max(12000, text.length * 300));
    const cancel = () => finish(false);
    const finish = (ok: boolean) => {
      window.clearTimeout(timer);
      if (cancelSpeech === cancel) { cancelSpeech = undefined; resolve(ok); }
    };
    cancelSpeech = cancel;
    phrase.onend = () => finish(true);
    phrase.onerror = () => finish(false);
    try { window.speechSynthesis.speak(phrase); } catch { finish(false); }
  });
}

export type Pass = '함께 보기' | '소리만 듣기' | '따라 말하기' | '뜻 보고 떠올리기' | '전체 듣기';
export function usePlayback(locale: string) {
  const active = useRef<AbortController | null>(null);
  const checkpoint = useRef<{ key: string; pass: number; index: number } | null>(null);
  const [position, setPosition] = useState<{ index: number; count: number; pass: Pass; reveal: boolean } | null>(null);
  const [error, setError] = useState('');
  const cancel = useCallback(() => {
    active.current?.abort();
    active.current = null;
    stopSpeech();
  }, []);
  const pause = useCallback(() => { if (active.current) { cancel(); setPosition(null); } }, [cancel]);
  const stop = useCallback(() => { checkpoint.current = null; cancel(); setPosition(null); }, [cancel]);
  useEffect(() => onPlaybackExit(pause), [pause]);
  useEffect(() => cancel, [cancel]);

  async function play(lines: Line[], passes: Pass[], korean: boolean, repeat = false) {
    cancel();
    setError('');
    if (document.hidden || !lines.length) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const key = JSON.stringify([passes, korean, repeat, lines]);
    const run = checkpoint.current?.key === key ? checkpoint.current : { key, pass: 0, index: 0 };
    checkpoint.current = run;
    let translationUnavailable = false;
    do {
      for (let passIndex = run.pass; passIndex < passes.length; passIndex++) {
        const pass = passes[passIndex];
        for (let index = passIndex === run.pass ? run.index : 0; index < lines.length; index++) {
          if (signal.aborted) return;
          const line = lines[index];
          run.pass = passIndex;
          run.index = index;
          const recall = pass === '뜻 보고 떠올리기';
          setPosition({ index, count: lines.length, pass, reveal: !recall });
          if (recall) await playbackDelay(1600, signal);
          if (signal.aborted) return;
          if (recall) setPosition({ index, count: lines.length, pass, reveal: true });
          const ok = await speak(line.text, locale);
          if (signal.aborted) return;
          if (!ok) {
            setError('원문 음성을 재생하지 못했어요. 설정에서 음성을 확인해 주세요.');
            active.current = null;
            checkpoint.current = null;
            setPosition(null);
            return;
          }
          if (korean && !translationUnavailable && line.ko && (pass === '함께 보기' || pass === '전체 듣기')) {
            translationUnavailable = !await speak(line.ko, 'ko-KR', true);
            if (signal.aborted) return;
            if (translationUnavailable) setError('한국어 음성을 사용할 수 없어 원문을 이어서 들어요.');
          }
          if (pass === '따라 말하기') await playbackDelay(900, signal);
        }
      }
      run.pass = 0;
      run.index = 0;
    } while (repeat && !signal.aborted);
    if (!signal.aborted) { active.current = null; checkpoint.current = null; setPosition(null); }
  }
  return { position, error, pause, stop, play };
}

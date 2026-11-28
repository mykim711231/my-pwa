import { useEffect, useRef, useState } from 'react';
import { useLearning, type Line } from './data';

let cancelSpeech: (() => void) | undefined;
export function stopSpeech() { cancelSpeech?.(); window.speechSynthesis?.cancel(); }
export function voicesFor(locale: string) {
  return window.speechSynthesis?.getVoices().filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === locale.toLowerCase().split('-')[0]) ?? [];
}

export function speak(text: string, locale: string, korean = false): Promise<boolean> {
  stopSpeech();
  if (!window.speechSynthesis || !text.trim()) return Promise.resolve(false);
  const settings = useLearning.getState().options;
  const choices = voicesFor(locale).filter((voice) => navigator.onLine || voice.localService);
  const choice = choices.find((voice) => voice.voiceURI === (korean ? settings.koreanVoice : settings.nativeVoice))
    ?? choices.find((voice) => voice.lang.toLowerCase() === locale.toLowerCase() && voice.localService)
    ?? choices.find((voice) => voice.lang.toLowerCase() === locale.toLowerCase()) ?? choices[0];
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
  const current = useRef(0);
  const [position, setPosition] = useState<{ index: number; count: number; pass: Pass; reveal: boolean } | null>(null);
  const [error, setError] = useState('');
  const stop = () => { current.current++; stopSpeech(); setPosition(null); };
  useEffect(() => () => { current.current++; stopSpeech(); }, []);
  async function play(lines: Line[], passes: Pass[], korean: boolean, repeat = false) {
    stop();
    setError('');
    if (!lines.length) return;
    const token = current.current;
    let translationUnavailable = false;
    do {
      for (const pass of passes) {
        for (const [index, line] of lines.entries()) {
          if (current.current !== token) return;
          const recall = pass === '뜻 보고 떠올리기';
          setPosition({ index, count: lines.length, pass, reveal: !recall });
          if (recall) await new Promise((resolve) => window.setTimeout(resolve, 1600));
          if (current.current !== token) return;
          if (recall) setPosition({ index, count: lines.length, pass, reveal: true });
          const ok = await speak(line.text, locale);
          if (current.current !== token) return;
          if (!ok) {
            setError('원문 음성을 재생하지 못했어요. 설정에서 음성을 확인해 주세요.');
            setPosition(null);
            return;
          }
          if (korean && !translationUnavailable && line.ko && (pass === '함께 보기' || pass === '전체 듣기')) {
            translationUnavailable = !await speak(line.ko, 'ko-KR', true);
            if (current.current !== token) return;
            if (translationUnavailable) setError('한국어 음성을 사용할 수 없어 원문을 이어서 들어요.');
          }
          if (pass === '따라 말하기') await new Promise((resolve) => window.setTimeout(resolve, 900));
        }
      }
    } while (repeat && current.current === token);
    if (current.current === token) setPosition(null);
  }
  return { position, error, stop, play };
}

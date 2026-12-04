import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { speakAsync, speakDialogueB, stopSpeak } from '../lib/tts';

export const MAX_RECORDING_SECONDS = 60;

type CapturePhase = 'requesting' | 'recording' | 'saving';
type Capture = {
  index: number;
  phase: CapturePhase;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  startedAt?: number;
  stoppedAt?: number;
  timeout?: number;
};
type Clip = { url: string; seconds: number };
type Playback = { index: number; kind: 'original' | 'recording'; player?: HTMLAudioElement };
type Notice = { index: number; message: string };

function releaseCapture(run: Capture) {
  window.clearTimeout(run.timeout);
  const recorder = run.recorder;
  if (recorder) {
    recorder.ondataavailable = null;
    recorder.onerror = null;
    recorder.onstop = null;
    if (recorder.state !== 'inactive') recorder.stop();
  }
  run.stream?.getTracks().forEach((track) => track.stop());
}

function microphoneError(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return '마이크 권한이 필요해요. 브라우저의 사이트 설정에서 마이크를 허용한 뒤 다시 눌러 주세요.';
  if (name === 'NotFoundError') return '마이크를 찾지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요.';
  return '마이크를 사용할 수 없어요. 다른 앱에서 마이크를 사용 중인지 확인한 뒤 다시 시도해 주세요.';
}

export function useShadowRecording(active: boolean) {
  const [capture, setCapture] = useState<{ index: number; phase: CapturePhase } | null>(null);
  const [clips, setClips] = useState<Record<number, Clip>>({});
  const [playback, setPlayback] = useState<Playback | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const currentCapture = useRef<Capture | null>(null);
  const currentPlayback = useRef<Playback | null>(null);
  const saved = useRef<Record<number, Clip>>({});
  const supported = typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';

  const discardCapture = useCallback(() => {
    const run = currentCapture.current;
    currentCapture.current = null;
    if (run) releaseCapture(run);
  }, []);

  const stopPlayback = useCallback(() => {
    const run = currentPlayback.current;
    currentPlayback.current = null;
    if (run?.kind === 'original') stopSpeak();
    if (run?.player) {
      run.player.onended = null;
      run.player.onerror = null;
      run.player.pause();
    }
  }, []);

  useLayoutEffect(() => {
    if (active) return;
    discardCapture();
    stopPlayback();
    setCapture(null);
    setPlayback(null);
    setNotice(null);
  }, [active, discardCapture, stopPlayback]);

  useLayoutEffect(() => () => {
    discardCapture();
    stopPlayback();
    for (const clip of Object.values(saved.current)) URL.revokeObjectURL(clip.url);
    saved.current = {};
  }, [discardCapture, stopPlayback]);

  useEffect(() => {
    const stopAll = () => {
      stopPlayback();
      discardCapture();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stopAll();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', stopAll);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', stopAll);
    };
  }, [discardCapture, stopPlayback]);

  useEffect(() => {
    if (capture?.phase !== 'recording') return;
    const timer = window.setInterval(() => {
      const start = currentCapture.current?.startedAt;
      if (start !== undefined) setElapsed(Math.min(MAX_RECORDING_SECONDS, Math.floor((performance.now() - start) / 1000)));
    }, 250);
    return () => window.clearInterval(timer);
  }, [capture]);

  const stopRecording = () => {
    const run = currentCapture.current;
    if (!run) return;
    if (run.phase === 'requesting') {
      discardCapture();
      setCapture(null);
      return;
    }
    if (run.phase !== 'recording' || !run.recorder) return;
    window.clearTimeout(run.timeout);
    run.phase = 'saving';
    run.stoppedAt = performance.now();
    setCapture({ index: run.index, phase: run.phase });
    if (run.recorder.state !== 'inactive') run.recorder.stop();
  };

  const startRecording = async (index: number) => {
    if (!active || !supported || currentCapture.current) return;
    stopPlayback();
    setPlayback(null);
    setNotice(null);
    setElapsed(0);

    const run: Capture = { index, phase: 'requesting' };
    currentCapture.current = run;
    setCapture({ index, phase: run.phase });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (currentCapture.current !== run) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      run.stream = stream;
      const recorder = new MediaRecorder(stream);
      run.recorder = recorder;
      const parts: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size) parts.push(event.data); };
      recorder.onerror = () => {
        if (currentCapture.current !== run) return;
        discardCapture();
        setCapture(null);
        setNotice({ index, message: '녹음이 중단됐어요. 마이크 연결을 확인한 뒤 다시 녹음해 주세요.' });
      };
      recorder.onstop = () => {
        if (currentCapture.current !== run) return;
        discardCapture();
        setCapture(null);
        const blob = new Blob(parts, { type: recorder.mimeType || parts[0]?.type });
        if (!blob.size) {
          setNotice({ index, message: '녹음 파일이 만들어지지 않았어요. 잠시 말한 뒤 다시 종료해 주세요.' });
          return;
        }
        const end = run.stoppedAt ?? performance.now();
        const seconds = Math.max(1, Math.round((end - (run.startedAt ?? end)) / 1000));
        const url = URL.createObjectURL(blob);
        const previous = saved.current[index];
        if (previous) URL.revokeObjectURL(previous.url);
        saved.current = { ...saved.current, [index]: { url, seconds } };
        setClips(saved.current);
      };

      recorder.start();
      run.startedAt = performance.now();
      run.phase = 'recording';
      run.timeout = window.setTimeout(stopRecording, MAX_RECORDING_SECONDS * 1000);
      setCapture({ index, phase: run.phase });
    } catch (error) {
      if (currentCapture.current !== run) return;
      discardCapture();
      setCapture(null);
      setNotice({ index, message: microphoneError(error) });
    }
  };

  const play = async (index: number, kind: Playback['kind'], text: string, speaker?: 'A' | 'B') => {
    if (!active || currentCapture.current) return;
    const previous = currentPlayback.current;
    stopPlayback();
    setPlayback(null);
    setNotice(null);
    if (previous?.index === index && previous.kind === kind) return;

    const run: Playback = { index, kind };
    const finish = (message?: string) => {
      if (currentPlayback.current !== run) return;
      stopPlayback();
      setPlayback(null);
      if (message) setNotice({ index, message });
    };
    const clip = saved.current[index];
    if (kind === 'recording' && !clip) return;
    currentPlayback.current = run;
    setPlayback(run);
    if (kind === 'original') {
      if (speaker === 'B') await speakDialogueB(text);
      else await speakAsync(text);
      finish();
      return;
    }

    const player = new Audio(clip.url);
    run.player = player;
    const fail = () => finish('녹음을 재생하지 못했어요. 다시 재생하거나 다시 녹음해 주세요.');
    player.onended = () => finish();
    player.onerror = fail;
    try {
      await player.play();
    } catch {
      fail();
    }
  };

  return { supported, capture, clips, playback, notice, elapsed, startRecording, stopRecording, play };
}

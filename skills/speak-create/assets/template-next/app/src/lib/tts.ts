import { LANG } from '../lang/config';
import { useSettingsStore } from '../stores/useSettingsStore';
import { readStoredAudio } from './offlineAudio';
import { cleanVoices, findVoice, pickAlternateVoice, pickVoice } from './voiceList';

const B = import.meta.env.BASE_URL;
const normalize = (s: string) => s.replace(/\s+/g, ' ').trim();

let manifestP: Promise<Record<string, string>> | null = null;
const MANIFEST_VERSION = '2026-12-02-1';
async function fetchManifest(file: string): Promise<Record<string, string>> {
  try {
    const res = await fetch(`${B}data/${file}?v=${MANIFEST_VERSION}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('manifest');
    return await res.json() as Record<string, string>;
  } catch {
    try {
      const res = await fetch(`${B}data/${file}`);
      if (!res.ok) throw new Error('manifest');
      return await res.json() as Record<string, string>;
    } catch {
      return {};
    }
  }
}
const loadManifest = (): Promise<Record<string, string>> =>
  (manifestP ??= fetchManifest(`${LANG.code}-tts-manifest.json`));

let bManifestP: Promise<Record<string, string>> | null = null;
const loadBManifest = (): Promise<Record<string, string>> =>
  (bManifestP ??= fetchManifest(`${LANG.code}-b-tts-manifest.json`));

export async function enMp3Url(text: string): Promise<string | null> {
  const f = (await loadManifest())[normalize(text)];
  return f ? `${B}tts/${f}` : null;
}

export async function enBMp3Url(text: string): Promise<string | null> {
  const f = (await loadBManifest())[normalize(text)];
  return f ? `${B}tts/${f}` : null;
}

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
let token = 0;
// 지연 재생(재시도) 중에 멈춤이 눌리면 예약된 발화를 버리기 위한 세대 번호.
let deviceEpoch = 0;
let audio: HTMLAudioElement | null = null;
let settle: (() => void) | null = null;

let sharedAudio: HTMLAudioElement | null = null;
const getAudio = () => (sharedAudio ??= new Audio());
let audioUnlocked = false;
const SILENT_WAV = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  const a = getAudio();
  try {
    a.muted = true;
    a.src = SILENT_WAV;
    a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
  } catch {
    a.muted = false;
  }
}
if (typeof document !== 'undefined') {
  const onGesture = () => {
    unlockAudio();
    document.removeEventListener('pointerdown', onGesture, true);
    document.removeEventListener('keydown', onGesture, true);
  };
  document.addEventListener('pointerdown', onGesture, true);
  document.addEventListener('keydown', onGesture, true);
}

export function stopSpeak() {
  token++;
  deviceEpoch++;
  if (audio) { audio.pause(); audio = null; }
  if (ttsSupported()) window.speechSynthesis.cancel();
  const s = settle; settle = null; s?.();
}

type VoiceLocale = string;

export function deviceVoices(locale: VoiceLocale): SpeechSynthesisVoice[] {
  if (!ttsSupported()) return [];
  return cleanVoices(window.speechSynthesis.getVoices(), locale);
}

// iOS는 직전 발화를 취소한 직후 시작한 발화나 다른 언어 음성으로 바뀐 첫 발화를 소리 없이 버리는 일이 있다.
// 시작 신호가 없거나 소리 없이 끝나면 잠깐 쉬고 한 번 더 재생한다.
const RETRY_GAP = 250;
const SILENT_END_MS = 120;
// 소리 없이 버려진 첫 시도를 빨리 알아채도록 첫 시도의 시작 신호 대기를 짧게 둔다.
const WATCHDOG_FIRST_MS = 1500;

function speakOnDevice(text: string, locale: VoiceLocale, rate: number, voiceUri: string | null, done: (played: boolean) => void) {
  if (!ttsSupported()) return done(false);
  const synth = window.speechSynthesis;
  const epoch = deviceEpoch;
  let finished = false;
  const finish = (played: boolean) => {
    if (finished) return;
    finished = true;
    done(played);
  };
  const attempt = (retry: boolean) => {
    if (finished || epoch !== deviceEpoch) return;
    const voice = pickVoice(synth.getVoices(), locale, voiceUri) ?? undefined;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang.replace('_', '-') ?? locale;
    u.rate = rate;
    u.volume = useSettingsStore.getState().ttsVolume;
    if (voice) u.voice = voice;
    const begin = Date.now();
    let started = false;
    let settled = false;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const again = () => {
      if (settled) return;
      settled = true;
      if (watchdog !== undefined) clearTimeout(watchdog);
      if (retry) return finish(false);
      synth.cancel();
      setTimeout(() => attempt(true), RETRY_GAP);
    };
    const end = (played: boolean) => {
      if (settled) return;
      settled = true;
      if (watchdog !== undefined) clearTimeout(watchdog);
      finish(played);
    };
    u.onstart = () => { started = true; if (watchdog !== undefined) clearTimeout(watchdog); };
    u.onend = () => {
      if (!started && Date.now() - begin < SILENT_END_MS && text.length > 3) return again();
      end(true);
    };
    u.onerror = (event) => {
      if (event.error === 'canceled' || event.error === 'interrupted') return end(false);
      again();
    };
    watchdog = setTimeout(() => { if (!started) again(); }, retry ? 4000 : WATCHDOG_FIRST_MS);
    try { synth.speak(u); } catch { end(false); }
  };
  // 재생 중이던 발화가 남아 있으면 취소한 뒤 잠깐 쉬고 시작한다.
  if (synth.speaking || synth.pending) {
    synth.cancel();
    setTimeout(() => attempt(false), RETRY_GAP / 2);
  } else {
    attempt(false);
  }
}

export function speakKorean(translation: string): Promise<boolean> {
  const text = normalize(translation.replace(/\([^)]*\)|（[^）]*）/g, ''));
  if (!text) return Promise.resolve(false);
  const { koreanRate, koreanVoiceUri } = useSettingsStore.getState();
  stopSpeak();
  return new Promise((resolve) => {
    let done = false;
    const cancel = () => finish(false);
    const finish = (played: boolean) => {
      if (done) return;
      done = true;
      if (settle === cancel) settle = null;
      resolve(played);
    };
    settle = cancel;
    speakOnDevice(text, 'ko-KR', koreanRate, koreanVoiceUri, finish);
  });
}

async function speakResolved(
  text: string,
  rate: number,
  voiceUri: string | null,
  resolveUrl: () => Promise<string | null>,
  fallbackUrl?: () => Promise<string | null>,
): Promise<void> {
  stopSpeak();
  const my = token;
  return new Promise((resolve) => {
    let done = false;
    let objectUrl: string | undefined;
    const finish = () => {
      if (done) return;
      done = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (settle === finish) settle = null;
      resolve();
    };
    settle = finish;
    const useDeviceVoice = () => speakOnDevice(normalize(text.replace(/\s+\/\s+/g, ' ')), LANG.locale, rate, voiceUri, finish);
    let usedFallback = false;
    const retryPrimary = () => {
      if (!fallbackUrl || usedFallback) return useDeviceVoice();
      usedFallback = true;
      void fallbackUrl().then((u) => { if (my !== token) return; if (u) void play(u); else useDeviceVoice(); });
    };
    const play = async (url: string) => {
      if (my !== token) return finish();
      const stored = await readStoredAudio(url);
      if (my !== token) return finish();
      if (stored?.size) objectUrl = URL.createObjectURL(stored);
      const a = getAudio();
      a.pause();
      a.currentTime = 0;
      a.muted = false;
      a.crossOrigin = objectUrl ? null : 'anonymous';
      a.src = objectUrl ?? url;
      a.playbackRate = rate;
      a.volume = useSettingsStore.getState().ttsVolume;
      audio = a;
      let started = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const fallback = () => {
        if (timer) clearTimeout(timer);
        if (my !== token || audio !== a) return;
        audio = null;
        retryPrimary();
      };
      timer = setTimeout(() => { if (!started) fallback(); }, 1800);
      a.onplaying = () => { started = true; if (timer) clearTimeout(timer); };
      a.onended = () => { if (timer) clearTimeout(timer); if (audio === a) audio = null; finish(); };
      a.onerror = fallback;
      a.play().catch(fallback);
    };
    if (useSettingsStore.getState().voiceMode === 'device') return useDeviceVoice();
    void resolveUrl().then((url) => { if (url) void play(url); else retryPrimary(); });
  });
}

export function speakAsync(text: string, rate = useSettingsStore.getState().rate, voiceUri: string | null = useSettingsStore.getState().voiceUri): Promise<void> {
  return speakResolved(text, rate, voiceUri, () => enMp3Url(text));
}

export function speakDialogueB(text: string, rate = useSettingsStore.getState().rate): Promise<void> {
  const { voiceMode, deviceAB, voiceUri, voiceUriB } = useSettingsStore.getState();
  if (voiceMode === 'device' && !deviceAB) return speakAsync(text, rate);
  if (voiceMode === 'device') {
    const voices = ttsSupported() ? window.speechSynthesis.getVoices() : [];
    const bUri = findVoice(cleanVoices(voices, LANG.locale), voiceUriB)?.voiceURI
      ?? pickAlternateVoice(voices, LANG.locale, voiceUri)?.voiceURI
      ?? voiceUri;
    return speakAsync(text, rate, bUri);
  }
  return speakResolved(text, rate, voiceUri, async () => (await enBMp3Url(text)) ?? (await enMp3Url(text)));
}
export function speak(text: string, rate = useSettingsStore.getState().rate, voiceUri: string | null = useSettingsStore.getState().voiceUri) {
  void speakAsync(text, rate, voiceUri);
}


// 앱이 백그라운드로 가거나 닫히면 TTS와 편하게 듣기 오디오를 즉시 멈춘다.
// 모바일 PWA는 백그라운드에서도 페이지가 살아 있어 재생이 남을 수 있다.
if (typeof document !== 'undefined') {
  const stopOnHide = () => {
    if (document.visibilityState === 'hidden') stopSpeak();
  };
  document.addEventListener('visibilitychange', stopOnHide);
  window.addEventListener('pagehide', stopSpeak);
}

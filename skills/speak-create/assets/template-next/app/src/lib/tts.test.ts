import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeVoice } from '../test/fakeLang';

vi.mock('../lang/config', async () => ({ LANG: (await import('../test/fakeLang')).fakeLang }));
vi.mock('./offlineAudio', () => ({ readStoredAudio: async () => null }));

import { useSettingsStore } from '../stores/useSettingsStore';
import { enBMp3Url, enMp3Url, speakAsync, speakDialogueB, speakKorean, stopSpeak } from './tts';

class FakeUtterance {
  text: string;
  lang = '';
  rate = 1;
  volume = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) { this.text = text; }
}

const synth = {
  spoken: [] as FakeUtterance[],
  speaking: false,
  pending: false,
  /** true면 speak() 뒤에도 큐에 남아 있는 것처럼 보인다(iOS에서 음성 전환이 늦는 상황). */
  holdQueue: false,
  voices: [] as SpeechSynthesisVoice[],
  getVoices() { return this.voices; },
  speak(u: FakeUtterance) { this.spoken.push(u); if (this.holdQueue) this.speaking = true; },
  cancel() { this.speaking = false; this.pending = false; },
  addEventListener() {},
  removeEventListener() {},
};
const last = () => synth.spoken[synth.spoken.length - 1];
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  synth.spoken = [];
  synth.speaking = false;
  synth.pending = false;
  synth.holdQueue = false;
  synth.voices = [fakeVoice('Samantha', 'en-US'), fakeVoice('Daniel', 'en-US'), fakeVoice('Yuna', 'ko-KR')];
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
  useSettingsStore.setState({ voiceMode: 'device', deviceAB: true, voiceUri: 'Samantha', voiceUriB: 'Daniel', koreanVoiceUri: null, koreanRate: 1, rate: 1, ttsVolume: 1 });
});

afterEach(() => {
  stopSpeak();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('한국어 재생(speakKorean)', () => {
  it('괄호 설명을 빼고 ko-KR로 읽으며, 끝나면 true', async () => {
    const result = speakKorean('안녕하세요 (hello)');
    expect(last().text).toBe('안녕하세요');
    expect(last().lang.startsWith('ko')).toBe(true);
    last().onstart?.();
    last().onend?.();
    await expect(result).resolves.toBe(true);
  });

  it('읽을 글자가 없으면 재생하지 않고 false', async () => {
    await expect(speakKorean('(설명만)')).resolves.toBe(false);
    expect(synth.spoken).toHaveLength(0);
  });

  it('시작 감시: 큐도 비었고 시작도 안 하면 2초 뒤 false로 끝나 다음 문장으로 넘어간다', async () => {
    const result = speakKorean('안녕하세요');
    await tick(1999);
    let settled = false;
    void result.then(() => { settled = true; });
    await tick(0);
    expect(settled).toBe(false);
    await tick(1);
    await expect(result).resolves.toBe(false);
  });

  it('시작 감시: 큐에 남아 있으면 포기하지 않고 기다렸다가 시작되면 true', async () => {
    synth.holdQueue = true;
    const result = speakKorean('안녕하세요');
    let settled = false;
    void result.then(() => { settled = true; });
    await tick(8000);
    expect(settled).toBe(false);
    last().onstart?.();
    await tick(10000);
    expect(settled).toBe(false);
    last().onend?.();
    await expect(result).resolves.toBe(true);
  });

  it('시작 감시: 큐에 남아 있어도 20초가 지나면 false로 끝난다', async () => {
    synth.holdQueue = true;
    const result = speakKorean('안녕하세요');
    await tick(21000);
    await expect(result).resolves.toBe(false);
  });

  it('재생 중 stopSpeak가 불리면 기다리던 쪽이 풀린다', async () => {
    synth.holdQueue = true;
    const result = speakKorean('안녕하세요');
    stopSpeak();
    await expect(result).resolves.toBe(false);
  });
});

describe('재생 순서: 원문 다음 한국어', () => {
  it('원문이 끝난 뒤에야 한국어가 시작된다', async () => {
    const order: string[] = [];
    const original = speakAsync('hello world').then(() => order.push('원문 끝'));
    expect(last().text).toBe('hello world');
    expect(last().lang).toBe('en-US');
    expect(synth.spoken).toHaveLength(1);
    last().onstart?.();
    last().onend?.();
    await original;
    const korean = speakKorean('안녕').then(() => order.push('한국어 끝'));
    expect(synth.spoken.map((u) => u.text)).toEqual(['hello world', '안녕']);
    last().onstart?.();
    last().onend?.();
    await korean;
    expect(order).toEqual(['원문 끝', '한국어 끝']);
  });

  it('슬래시로 나뉜 표기는 공백으로 이어 읽는다', () => {
    void speakAsync('a / b');
    expect(last().text).toBe('a b');
  });
});

describe('B 화자 음성(speakDialogueB)', () => {
  it('기기 음성 + A/B 분리: 설정한 B 음성으로 읽는다', () => {
    void speakDialogueB('hi');
    expect(last().voice?.name).toBe('Daniel');
  });

  it('B 음성을 따로 정하지 않으면 A와 다른 음성을 자동 배정한다', () => {
    useSettingsStore.setState({ voiceUriB: null });
    void speakDialogueB('hi');
    expect(last().voice?.name).toBe('Daniel');
  });

  it('A/B 분리를 끄면 B도 A 음성으로 읽는다', () => {
    useSettingsStore.setState({ deviceAB: false });
    void speakDialogueB('hi');
    expect(last().voice?.name).toBe('Samantha');
  });

  it('A 화자는 저장한 A 음성으로 읽는다', () => {
    void speakAsync('hi', 1, 'Samantha');
    expect(last().voice?.name).toBe('Samantha');
  });
});

describe('녹음 음원 매니페스트', () => {
  it('B 매니페스트는 별도 파일을 읽고 A는 A 파일을 읽는다', async () => {
    const requested: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      requested.push(url);
      const body = url.includes('-b-tts-manifest') ? { hi: 'b-file.mp3' } : { hi: 'a-file.mp3' };
      return { ok: true, json: async () => body };
    });
    expect(await enMp3Url('hi')).toMatch(/tts\/a-file\.mp3$/);
    expect(await enBMp3Url(' hi ')).toMatch(/tts\/b-file\.mp3$/);
    expect(requested.some((url) => url.includes('xx-tts-manifest.json'))).toBe(true);
    expect(requested.some((url) => url.includes('xx-b-tts-manifest.json'))).toBe(true);
  });
});

describe('기기 음성이 없으면 녹음 음성으로 자동 전환', () => {
  // 재생기(Audio)는 모듈에서 한 번만 만들어 재사용하므로, 기록 배열은 테스트마다 바꿔 끼운다.
  let played: string[] = [];
  class FakeAudio {
    src = ''; muted = false; volume = 1; playbackRate = 1; currentTime = 0; crossOrigin: string | null = null;
    onplaying: (() => void) | null = null; onended: (() => void) | null = null; onerror: (() => void) | null = null;
    pause() {}
    play() { played.push(this.src); this.onplaying?.(); return Promise.resolve(); }
  }
  beforeEach(() => {
    played = [];
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('fetch', async (url: string) => ({ ok: true, json: async () => (url.includes('-b-tts-manifest') ? { hi: 'b-file.mp3' } : { hi: 'a-file.mp3' }) }));
  });

  it('학습 언어 음성이 없으면 기기 음성 설정이어도 녹음 mp3를 재생한다', async () => {
    synth.voices = [fakeVoice('Yuna', 'ko-KR')];
    void speakAsync('hi');
    await tick(10);
    expect(played.some((src) => /a-file\.mp3$/.test(src))).toBe(true);
    expect(synth.spoken.filter((u) => u.lang.startsWith('en'))).toHaveLength(0);
  });

  it('B 화자도 음성이 없으면 B 녹음 mp3를 쓴다', async () => {
    synth.voices = [fakeVoice('Yuna', 'ko-KR')];
    void speakDialogueB('hi');
    await tick(10);
    expect(played.some((src) => /b-file\.mp3$/.test(src))).toBe(true);
  });

  it('단일 음성 설정이어도 음성이 없으면 B 녹음 mp3를 쓴다', async () => {
    synth.voices = [fakeVoice('Yuna', 'ko-KR')];
    useSettingsStore.setState({ deviceAB: false });
    void speakDialogueB('hi');
    await tick(10);
    expect(played.some((src) => /b-file\.mp3$/.test(src))).toBe(true);
  });

  it('학습 언어 음성이 있으면 기기 음성을 그대로 쓴다', () => {
    void speakAsync('hi');
    expect(last().text).toBe('hi');
    expect(played).toHaveLength(0);
  });
});

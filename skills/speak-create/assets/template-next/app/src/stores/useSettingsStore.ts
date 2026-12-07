import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type FontSize = 'md' | 'lg' | 'xl';
export const THEMES = ['light', 'sepia', 'dark', 'system'] as const;
type Theme = typeof THEMES[number];
export const WARMTH_LEVELS = [0, 1, 2, 3] as const;
type BlueLight = typeof WARMTH_LEVELS[number];

export type SettingsData = {
  showTarget: boolean;
  showKo: boolean;
  /** 단어장·단어 시트·플래시카드의 발음. */
  showIpa: boolean;
  /** 대화 본문의 발음(병음·가나·로마자). LANG.dialogueReading인 언어에서만 쓴다. */
  showDialogueReading: boolean;
  /** 레벨이 오를수록 본문 발음을 줄인다: 1·2레벨 표시, 3레벨 줄마다 눌러서 보기, 4레벨 숨김. */
  fadeReading: boolean;
  theme: Theme;
  /** 편하게 듣기 재생 중 터치를 막아 화면 이동을 방지한다. */
  passiveLock: boolean;
  ttsVolume: number;
  wifiOnlyDownloads: boolean;
  autoDownload: boolean;
  onboarded: boolean;
  installDismissedAt: number;
  fontSize: FontSize;
  blueLight: BlueLight;
  flashcardAutoPlay: boolean;
  rate: number;
  voiceMode: 'device' | 'recorded';
  deviceAB: boolean;
  voiceUri: string | null;
  voiceUriB: string | null;
  readKoreanInLessons: boolean;
  readKoreanInPractice: boolean;
  koreanVoiceUri: string | null;
  koreanRate: number;
  /** 편하게 듣기에서 긴 문장을 의미 단위(chunk)로 끊어 재생한다. */
  passiveChunk: boolean;
  /** 편하게 듣기에서 레벨이 오를수록 재생 속도를 조금 느리게 한다. */
  autoLevelRate: boolean;
};

export const KOREAN_AUDIO_DEFAULTS = {
  readKoreanInLessons: true,
  readKoreanInPractice: true,
  koreanVoiceUri: null,
  koreanRate: 1,
};

export const STUDY_SETTING_DEFAULTS = {
  showIpa: true,
  showDialogueReading: true,
  fadeReading: false,
  theme: 'light' as Theme,
  passiveLock: false,
  ttsVolume: 1,
  wifiOnlyDownloads: false,
  autoDownload: true,
  onboarded: false,
  installDismissedAt: 0,
  blueLight: 0 as BlueLight,
  flashcardAutoPlay: true,
  passiveChunk: false,
  autoLevelRate: true,
};

export const PLAYBACK_RATE_RANGE = { min: 0.6, max: 1.4, step: 0.05 };

export function isPlaybackRate(value: unknown): value is number {
  const { min, max, step } = PLAYBACK_RATE_RANGE;
  if (typeof value !== 'number' || value < min || value > max) return false;
  const steps = (value - min) / step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}

type S = SettingsData & {
  setVoiceMode: (v: 'device' | 'recorded') => void;
  setDeviceAB: (v: boolean) => void;
  setVoiceUri: (v: string | null) => void;
  setVoiceUriB: (v: string | null) => void;
  setKoreanVoiceUri: (v: string | null) => void;
  setKoreanRate: (v: number) => void;
  toggle: (k: 'showTarget' | 'showKo' | 'showIpa' | 'showDialogueReading' | 'fadeReading' | 'flashcardAutoPlay' | 'readKoreanInLessons' | 'readKoreanInPractice') => void;
  setFontSize: (v: FontSize) => void;
  setBlueLight: (v: BlueLight) => void;
  setTheme: (v: Theme) => void;
  setPassiveLock: (v: boolean) => void;
  setPassiveChunk: (v: boolean) => void;
  setAutoLevelRate: (v: boolean) => void;
  setTtsVolume: (v: number) => void;
  setWifiOnlyDownloads: (v: boolean) => void;
  setAutoDownload: (v: boolean) => void;
  setOnboarded: (v: boolean) => void;
  dismissInstall: () => void;
  resetSettings: () => void;
  setRate: (v: number) => void;
};

export const useSettingsStore = create<S>()(
  persist(
    (set) => ({
      showTarget: true,
      showKo: true,
      fontSize: 'md',
      rate: 1,
      voiceMode: 'device',
      deviceAB: true,
      ...KOREAN_AUDIO_DEFAULTS,
      ...STUDY_SETTING_DEFAULTS,
      setVoiceMode: (voiceMode) => set({ voiceMode }),
      setDeviceAB: (deviceAB) => set({ deviceAB }),
      voiceUri: null,
      setVoiceUri: (voiceUri) => set({ voiceUri }),
      voiceUriB: null,
      setVoiceUriB: (voiceUriB) => set({ voiceUriB }),
      setKoreanVoiceUri: (koreanVoiceUri) => set({ koreanVoiceUri }),
      setKoreanRate: (koreanRate) => set({ koreanRate }),
      toggle: (k) => set((s) => ({ [k]: !s[k] }) as Partial<S>),
      setFontSize: (fontSize) => set({ fontSize }),
      setBlueLight: (blueLight) => set({ blueLight }),
      setTheme: (theme) => set({ theme }),
      setPassiveLock: (passiveLock) => set({ passiveLock }),
      setPassiveChunk: (passiveChunk) => set({ passiveChunk }),
      setAutoLevelRate: (autoLevelRate) => set({ autoLevelRate }),
      setTtsVolume: (ttsVolume) => set({ ttsVolume }),
      setWifiOnlyDownloads: (wifiOnlyDownloads) => set({ wifiOnlyDownloads }),
      setAutoDownload: (autoDownload) => set({ autoDownload }),
      setOnboarded: (onboarded) => set({ onboarded }),
      dismissInstall: () => set({ installDismissedAt: Date.now() }),
      resetSettings: () => set((state) => ({ showTarget: true, showKo: true, fontSize: 'md', ...STUDY_SETTING_DEFAULTS, ...KOREAN_AUDIO_DEFAULTS, rate: 1, voiceMode: 'device', deviceAB: true, voiceUri: null, voiceUriB: null, onboarded: state.onboarded, installDismissedAt: state.installDismissedAt, autoDownload: state.autoDownload })),
      setRate: (rate) => set({ rate }),
    }),
    {
      name: '@@APP_ID@@-settings',
      version: 6,
      migrate: (persisted) => {
        const state = (persisted ?? {}) as Partial<S>;
        delete (state as { showChunks?: boolean }).showChunks;
        delete (state as { koOrder?: string }).koOrder;
        return {
          ...state,
          theme: state.theme === 'system' || !state.theme ? 'light' : state.theme,
          // 발음 토글이 둘로 갈렸다. 예전에 발음을 껐다면 본문도 꺼진 채로 둔다.
          showDialogueReading: state.showDialogueReading ?? state.showIpa ?? true,
          deviceAB: state.deviceAB ?? true,
          voiceUriB: state.voiceUriB ?? null,
        } as S;
      },
    },
  ),
);

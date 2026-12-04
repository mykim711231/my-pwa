import { useProgressStore, type ProgressData } from '../stores/useProgressStore';
import { REVIEW_MODES, useReviewStore, type ReviewItem } from '../stores/useReviewStore';
import { isPlaybackRate, KOREAN_AUDIO_DEFAULTS, STUDY_SETTING_DEFAULTS, useSettingsStore, type SettingsData } from '../stores/useSettingsStore';
import { sentenceMarkVolume, type SentenceMark } from './sentenceMarks';
import { REVIEW_DAYS, useFlashcardStore, type FlashcardEntry } from '../stores/useFlashcardStore';

const APP_ID = '@@APP_ID@@';
const BACKUP_VERSION = 1;

export type Backup = {
  app: typeof APP_ID;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  progress: ProgressData;
  review: ReviewItem[];
  flashcards?: Record<string, FlashcardEntry>;
  settings: SettingsData;
};

function invalid(): never {
  throw new Error('백업 파일의 학습 기록이나 설정을 읽을 수 없어요.');
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

function day(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function lessonId(value: unknown): value is string {
  return typeof value === 'string' && /^vol[1-9]\d*-(?:0[1-9]|[1-9]\d+)$/.test(value);
}

function readRecord<T>(value: unknown, keyIsValid: (key: string) => boolean, readValue: (value: unknown) => T): Record<string, T> {
  return Object.fromEntries(Object.entries(object(value)).map(([key, entry]) => {
    if (!keyIsValid(key)) invalid();
    return [key, readValue(entry)];
  }));
}

function readTrue(value: unknown): true {
  if (value !== true) invalid();
  return value;
}

function readDay(value: unknown): string {
  if (!day(value)) invalid();
  return value;
}

function readProgress(value: unknown): ProgressData {
  const { done, dailyDone, mastered, last, days, sentenceMarks } = object(value);
  if (last != null && !lessonId(last)) invalid();
  return {
    done: readRecord(done, lessonId, readTrue),
    dailyDone: readRecord(dailyDone, lessonId, readDay),
    mastered: readRecord(mastered, lessonId, (entry) => {
      const { score, at } = object(entry);
      if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) invalid();
      return { score, at: readDay(at) };
    }),
    last: last ?? null,
    days: readRecord(days, day, readTrue),
    sentenceMarks: sentenceMarks === undefined ? {} : readRecord<SentenceMark>(sentenceMarks, (id) => sentenceMarkVolume(id) !== undefined, (mark) => {
      if (mark !== 'understood' && mark !== 'unsure' && mark !== 'review') invalid();
      return mark;
    }),
  };
}

function readReview(value: unknown): ReviewItem[] {
  if (!Array.isArray(value)) invalid();
  return value.map((entry) => {
    const item = object(entry);
    const { tl, ko, at } = item;
    if (!lessonId(item.lessonId) || typeof tl !== 'string' || !tl.trim() || typeof ko !== 'string' || !ko.trim()) invalid();
    if (typeof at !== 'number' || !Number.isFinite(at) || at < 0) invalid();
    const saved = item.passed === undefined ? {} : object(item.passed);
    const passed: ReviewItem['passed'] = {};
    for (const mode of REVIEW_MODES) {
      if (saved[mode] === true) passed[mode] = true;
    }
    return { lessonId: item.lessonId, tl, ko, at, passed };
  });
}

function readSettings(value: unknown): SettingsData {
  const {
    showTarget, showKo, showChunks, fontSize, rate, voiceMode, voiceUri,
    deviceAB = true,
    voiceUriB = null,
    showIpa = STUDY_SETTING_DEFAULTS.showIpa,
    showDialogueReading: dialogueReadingRaw,
    fadeReading = STUDY_SETTING_DEFAULTS.fadeReading,
    theme = STUDY_SETTING_DEFAULTS.theme,
    autoDownload = STUDY_SETTING_DEFAULTS.autoDownload,
    onboarded = STUDY_SETTING_DEFAULTS.onboarded,
    installDismissedAt = STUDY_SETTING_DEFAULTS.installDismissedAt,
    keepAwake = STUDY_SETTING_DEFAULTS.keepAwake,
    ttsVolume = STUDY_SETTING_DEFAULTS.ttsVolume,
    wifiOnlyDownloads = STUDY_SETTING_DEFAULTS.wifiOnlyDownloads,
    blueLight = STUDY_SETTING_DEFAULTS.blueLight,
    level = STUDY_SETTING_DEFAULTS.level,
    flashcardAutoPlay = STUDY_SETTING_DEFAULTS.flashcardAutoPlay,
    readKoreanInLessons = KOREAN_AUDIO_DEFAULTS.readKoreanInLessons,
    readKoreanInPractice = KOREAN_AUDIO_DEFAULTS.readKoreanInPractice,
    koreanVoiceUri = KOREAN_AUDIO_DEFAULTS.koreanVoiceUri,
    koreanRate = KOREAN_AUDIO_DEFAULTS.koreanRate,
    koOrder = KOREAN_AUDIO_DEFAULTS.koOrder,
  } = object(value);
  if (typeof showTarget !== 'boolean' || typeof showKo !== 'boolean' || typeof showChunks !== 'boolean' || typeof showIpa !== 'boolean' || typeof flashcardAutoPlay !== 'boolean') invalid();
  const showDialogueReading = dialogueReadingRaw === undefined ? showIpa : dialogueReadingRaw; // 이전 백업은 발음 토글 하나였다
  if (typeof showDialogueReading !== 'boolean' || typeof fadeReading !== 'boolean') invalid();
  if (theme !== 'light' && theme !== 'sepia' && theme !== 'dark' && theme !== 'system') invalid();
  if (typeof keepAwake !== 'boolean' || typeof wifiOnlyDownloads !== 'boolean') invalid();
  if (typeof autoDownload !== 'boolean' || typeof onboarded !== 'boolean' || typeof installDismissedAt !== 'number') invalid();
  if (typeof ttsVolume !== 'number' || !Number.isFinite(ttsVolume) || ttsVolume < 0 || ttsVolume > 1) invalid();
  if (typeof blueLight !== 'number' || !Number.isInteger(blueLight) || blueLight < 0 || blueLight > 3) invalid();
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 4) invalid();
  if (fontSize !== 'md' && fontSize !== 'lg' && fontSize !== 'xl') invalid();
  if (!isPlaybackRate(rate)) invalid();
  if (voiceMode !== 'device' && voiceMode !== 'recorded') invalid();
  if (typeof deviceAB !== 'boolean') invalid();
  if (voiceUri !== null && typeof voiceUri !== 'string') invalid();
  if (voiceUriB !== null && typeof voiceUriB !== 'string') invalid();
  if (typeof readKoreanInLessons !== 'boolean' || typeof readKoreanInPractice !== 'boolean') invalid();
  if (koreanVoiceUri !== null && typeof koreanVoiceUri !== 'string') invalid();
  if (!isPlaybackRate(koreanRate)) invalid();
  if (koOrder !== 'after' && koOrder !== 'before') invalid();
  return { showTarget, showKo, showChunks, showIpa, showDialogueReading, fadeReading, theme: theme as SettingsData['theme'], keepAwake, ttsVolume, wifiOnlyDownloads, autoDownload, onboarded, installDismissedAt, fontSize, blueLight: blueLight as SettingsData['blueLight'], level: level as SettingsData['level'], flashcardAutoPlay, rate, voiceMode, deviceAB, voiceUri, voiceUriB, readKoreanInLessons, readKoreanInPractice, koreanVoiceUri, koreanRate, koOrder };
}

function readFlashcards(value: unknown) {
  return readRecord(value, (id) => !!id, (entry) => {
    const { box, due } = object(entry);
    if (typeof box !== 'number' || !Number.isInteger(box) || box < 1 || box >= REVIEW_DAYS.length) invalid();
    if (typeof due !== 'number' || !Number.isFinite(due) || due < 0) invalid();
    return { box, due };
  });
}

export function createBackup(): Backup {
  const { done, dailyDone, mastered, last, days, sentenceMarks } = useProgressStore.getState();
  const settings = readSettings(useSettingsStore.getState());
  return {
    app: APP_ID,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    progress: { done, dailyDone, mastered, last: last ?? null, days, sentenceMarks },
    review: useReviewStore.getState().items,
    flashcards: useFlashcardStore.getState().cards,
    settings,
  };
}

export function parseBackup(text: string): Backup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('JSON 백업 파일을 읽을 수 없어요.');
  }
  const { app, version, exportedAt, progress, review, settings, flashcards } = object(parsed);
  if (app !== APP_ID) throw new Error('@@APP_NAME@@ 백업 파일을 선택해 주세요.');
  if (version !== BACKUP_VERSION) throw new Error('이 버전의 백업 파일을 복원할 수 없어요.');
  if (typeof exportedAt !== 'string' || !Number.isFinite(Date.parse(exportedAt))) invalid();
  return {
    app,
    version,
    exportedAt,
    progress: readProgress(progress),
    review: readReview(review),
    flashcards: flashcards === undefined ? undefined : readFlashcards(flashcards),
    settings: readSettings(settings),
  };
}

export async function restoreBackup(backup: Backup): Promise<void> {
  const restore = async () => {
    const groups = [
      [useProgressStore.persist, backup.progress],
      [useReviewStore.persist, { items: backup.review }],
      [useSettingsStore.persist, backup.settings],
      ...(backup.flashcards ? [[useFlashcardStore.persist, { cards: backup.flashcards }] as const] : []),
    ] as const;
    if (groups.some(([persist]) => !persist)) throw new Error('브라우저에서 학습 기록을 저장할 수 없어요.');

    const writes = groups.map(([persist, data]) => {
      const options = persist.getOptions();
      const name = options.name;
      if (!name) throw new Error('학습 기록의 저장 위치를 확인할 수 없어요.');
      return { name, value: JSON.stringify({ state: data, version: options.version ?? 0 }) };
    });

    let previous: (string | null)[];
    try {
      previous = writes.map(({ name }) => localStorage.getItem(name));
    } catch {
      throw new Error('브라우저에서 현재 학습 기록을 읽을 수 없어요.');
    }

    let applied = 0;
    try {
      for (const { name, value } of writes) {
        localStorage.setItem(name, value);
        applied++;
      }
    } catch {
      const changed = writes.slice(0, applied);
      try {
        // Reclaim space used by the partial write before restoring the previous values.
        changed.forEach(({ name }) => localStorage.removeItem(name));
        changed.forEach(({ name }, index) => {
          const value = previous[index];
          if (value !== null) localStorage.setItem(name, value);
        });
      } catch {
        throw new Error('저장 오류가 발생해 복원을 끝내지 못했어요. 백업 파일을 보관하고 다시 시도해 주세요.');
      }
      throw new Error('복원을 취소했어요. 브라우저 저장 공간을 확인한 뒤 다시 시도해 주세요.');
    }

    await Promise.all(groups.map(([persist]) => persist.rehydrate()));
  };

  if (navigator.locks) await navigator.locks.request('@@APP_ID@@-backup-restore', restore);
  else await restore();
}

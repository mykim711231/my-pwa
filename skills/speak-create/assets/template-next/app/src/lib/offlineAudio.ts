import { audioStore, audioStoreSupported, audioKey } from './audioStore';

const BASE = import.meta.env.BASE_URL;
const FILE_TIMEOUT_MS = 20_000;
const WORKERS = 4;

export type AudioVolume = { vol: number; total: number; available: number; files: string[]; bytes: number };

type AudioSelection = { vol: number | 'all'; files: string[] };

export const offlineAudioSupported = () => audioStoreSupported();

export async function loadAudioCatalog(): Promise<AudioVolume[]> {
  const response = await fetch(`${BASE}data/offline-audio.json`);
  if (!response.ok) throw new Error('음원 목록을 불러올 수 없습니다.');
  return response.json() as Promise<AudioVolume[]>;
}

function savedUrl(file: string, vol: AudioSelection['vol']): string {
  const url = new URL(`${BASE}tts/${file}`, window.location.origin);
  if (vol !== 'all') url.searchParams.set('volume', String(vol));
  return url.href;
}

function isAudio(response: Response): boolean {
  const type = response.headers.get('content-type')?.toLowerCase().split(';')[0] ?? '';
  return response.status === 200 && response.headers.get('content-length') !== '0'
    && (type.startsWith('audio/') || type === 'application/octet-stream');
}

export async function readStoredAudio(url: string): Promise<Blob | undefined> {
  if (!offlineAudioSupported()) return undefined;
  try {
    const blob = await audioStore.get(url);
    if (blob && blob.size > 0) return blob;
  } catch {
    // 저장소를 사용할 수 없어도 온라인 재생은 계속 동작해야 한다.
  }
  return undefined;
}

export async function getStoredAudioStatus(volumes: AudioVolume[], allFiles: string[]) {
  const keys = new Set(await audioStore.keys());
  const count = (selection: AudioSelection) => selection.files.filter(
    (file) => keys.has(audioKey(savedUrl(file, selection.vol))),
  ).length;
  return {
    counts: Object.fromEntries(volumes.map((volume) => [volume.vol, count(volume)])),
    done: count({ vol: 'all', files: allFiles }),
  };
}

async function withAudioLock<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  if (navigator.locks) return navigator.locks.request('@@APP_ID@@-audio', { signal }, work);
  return work();
}

async function storeFile(url: string, signal: AbortSignal) {
  const request = new AbortController();
  const abort = () => request.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  const timeout = window.setTimeout(abort, FILE_TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache: 'no-store', signal: request.signal });
    if (!isAudio(response)) throw new Error('유효한 MP3 응답이 아닙니다.');
    if (request.signal.aborted) throw new Error('다운로드가 중단됐습니다.');
    await audioStore.put(url, await response.blob());
  } finally {
    window.clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}

export function downloadAudioVolume(volume: AudioSelection, signal: AbortSignal) {
  return withAudioLock(async () => {
    const keys = new Set(await audioStore.keys());
    const missing = volume.files.filter((file) => !keys.has(audioKey(savedUrl(file, volume.vol))));
    let savedCount = volume.files.length - missing.length;
    let next = 0;
    let outOfSpace = false;

    const worker = async () => {
      while (!signal.aborted && !outOfSpace && next < missing.length) {
        const file = missing[next++];
        try {
          await storeFile(savedUrl(file, volume.vol), signal);
          savedCount++;
        } catch (error) {
          if (signal.aborted) return;
          if (error instanceof DOMException && error.name === 'QuotaExceededError') outOfSpace = true;
        }
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));
    return { saved: savedCount, outOfSpace };
  }, signal);
}

export function deleteStoredAudioVolume(
  volume: AudioSelection,
  signal?: AbortSignal,
  onProgress?: (done: number, total: number) => void,
) {
  return withAudioLock(async () => {
    // 저장된 파일만 지워야 진행률이 실제 남은 양과 맞는다.
    const keys = new Set(await audioStore.keys());
    const saved = volume.files.filter((file) => keys.has(audioKey(savedUrl(file, volume.vol))));
    const batchSize = 100;
    onProgress?.(0, saved.length);
    for (let i = 0; i < saved.length && !signal?.aborted; i += batchSize) {
      const files = saved.slice(i, i + batchSize);
      await Promise.all(files.map((file) => audioStore.delete(savedUrl(file, volume.vol))));
      onProgress?.(Math.min(i + batchSize, saved.length), saved.length);
    }
  }, signal);
}

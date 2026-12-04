import { audioStore, audioStoreSupported, audioKey } from './audioStore';

const BASE = import.meta.env.BASE_URL;
const FILE_TIMEOUT_MS = 20_000;
const WORKERS = 4;

export type AudioVolume = { vol: number; total: number; available: number; files: string[]; bytes: number };

export const offlineAudioSupported = () => audioStoreSupported();

export async function loadAudioCatalog(): Promise<AudioVolume[]> {
  const response = await fetch(`${BASE}data/offline-audio.json`);
  if (!response.ok) throw new Error('음원 목록을 불러올 수 없습니다.');
  return response.json() as Promise<AudioVolume[]>;
}

function savedUrl(file: string, vol: number): string {
  const url = new URL(`${BASE}tts/${file}`, window.location.origin);
  url.searchParams.set('volume', String(vol));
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

export async function getStoredAudioCounts(volumes: AudioVolume[]): Promise<Record<number, number>> {
  if (!offlineAudioSupported()) return {};
  const keys = new Set(await audioStore.keys());
  return Object.fromEntries(volumes.map((volume) => [
    volume.vol,
    volume.files.filter((file) => keys.has(audioKey(savedUrl(file, volume.vol)))).length,
  ]));
}

async function withVolumeLock<T>(vol: number, work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  if (navigator.locks) return await navigator.locks.request(`@@APP_ID@@-audio:${vol}`, { signal }, work);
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

export function downloadAudioVolume(volume: AudioVolume, signal: AbortSignal, onProgress: (saved: number) => void) {
  return withVolumeLock(volume.vol, async () => {
    const keys = new Set(await audioStore.keys());
    const missing = volume.files.filter((file) => !keys.has(audioKey(savedUrl(file, volume.vol))));
    let savedCount = volume.files.length - missing.length;
    let next = 0;
    let outOfSpace = false;
    onProgress(savedCount);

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
        onProgress(savedCount);
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));
    return { saved: savedCount, outOfSpace };
  }, signal);
}

export function deleteStoredAudioVolume(volume: AudioVolume, signal?: AbortSignal) {
  return withVolumeLock(volume.vol, async () => {
    await Promise.all(volume.files.map((file) => audioStore.delete(savedUrl(file, volume.vol))));
  }, signal);
}

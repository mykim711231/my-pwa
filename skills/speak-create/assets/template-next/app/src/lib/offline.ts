import { LANG } from '../lang/config';
import { loadVolume } from './contentLoader';
import { enMp3Url } from './tts';
import { audioStore, audioStoreSupported, audioKey } from './audioStore';
import type { Lesson } from '../types/lesson';

const B = import.meta.env.BASE_URL;
export type DownloadProgress = { done: number; failed: number; total: number };
const jobs = new Map<AbortController, Promise<DownloadProgress>>();

function texts(lessons: Lesson[]): string[] {
  const set = new Set<string>();
  const add = (text?: string) => { if (text) set.add(text); };
  for (const lesson of lessons) {
    for (const dialog of lesson.dialogs) for (const turn of dialog.turns) add(turn.tl);
    for (const line of [...lesson.core.required, ...lesson.core.expanded]) add(line.text || line.tl);
    for (const word of lesson.vocab) { add(word.term); add(word.example); }
  }
  return [...set];
}

export async function volUrls(vol: number): Promise<string[]> {
  const lessons = await loadVolume(vol);
  const urls = await Promise.all(texts(lessons).map((text) => enMp3Url(text)));
  return [...new Set(urls.filter((url): url is string => !!url))];
}

async function manifestFiles(name: string, signal?: AbortSignal, cache?: Cache): Promise<string[]> {
  const url = `${B}data/${name}`;
  const response = cache ? await cache.match(url) : await fetch(url, { signal });
  if (!response?.ok) throw new Error('음원 목록을 가져올 수 없어요.');
  const manifest: Record<string, string> = await response.json();
  const files = Object.values(manifest);
  if (files.some((file) => typeof file !== 'string' || !/^[a-f0-9]+\.mp3$/.test(file))) {
    throw new Error('음원 목록을 확인할 수 없어요.');
  }
  return files;
}

export async function allAudioFiles(signal?: AbortSignal, cache?: Cache): Promise<string[]> {
  const files = new Set(await manifestFiles(`${LANG.code}-tts-manifest.json`, signal, cache));
  // B 화자 음성은 새 배포에서만 있으므로, 목록이 없으면 기본 음성만 받는다.
  const bFiles = await manifestFiles(`${LANG.code}-b-tts-manifest.json`, signal, cache).catch((error) => {
    if (cache) throw error;
    return [];
  });
  for (const file of bFiles) files.add(file);
  return [...files];
}

export async function allAudioUrls(signal?: AbortSignal, cache?: Cache): Promise<string[]> {
  return (await allAudioFiles(signal, cache)).map((file) => `${B}tts/${file}`);
}

function isAudio(response: Response): boolean {
  const type = response.headers.get('content-type')?.toLowerCase() ?? '';
  return response.status === 200 && (type.startsWith('audio/') || type.startsWith('application/octet-stream'));
}

/**
 * 과거 Cache Storage에 저장했던 음원을 IndexedDB로 옮기고 캐시를 비운다.
 * Cache Storage에 수천 개 엔트리가 남으면 iOS 부팅이 느려지므로 한 번 이전한 뒤 지운다.
 */
export async function migrateAudioCache(): Promise<void> {
  if (!audioStoreSupported()) return;
  const legacyNames = ['tts-audio', '@@APP_ID@@-tts-audio', '@@APP_ID@@-offline-audio-v1'];
  const prefix = new URL(`${B}tts/`, location.origin).href;
  for (const name of legacyNames) {
    if (!(await caches.has(name))) continue;
    const legacy = await caches.open(name);
    for (const request of await legacy.keys()) {
      if (!request.url.startsWith(prefix)) continue;
      const response = await legacy.match(request);
      if (!response || !isAudio(response)) continue;
      if (await audioStore.has(request.url)) continue;
      try {
        await audioStore.put(request.url, await response.blob());
      } catch {
        break; // 용량 초과 등은 다음 기회에 이어서 이전한다.
      }
    }
    await caches.delete(name);
  }
}

export async function cachedCount(urls: string[]): Promise<number> {
  if (!audioStoreSupported()) return 0;
  const keys = new Set(await audioStore.keys());
  let count = 0;
  for (const url of new Set(urls)) if (keys.has(audioKey(url))) count++;
  return count;
}

export function downloadAudioUrls(urls: string[], onProgress: (progress: DownloadProgress) => void, signal?: AbortSignal): Promise<DownloadProgress> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });
  const job = (async () => {
    const files = [...new Set(urls)];
    const keys = new Set(await audioStore.keys());
    const queue = files.filter((url) => !keys.has(audioKey(url)));
    const progress = { done: files.length - queue.length, failed: 0, total: files.length };
    onProgress({ ...progress });
    const worker = async () => {
      while (queue.length && !controller.signal.aborted) {
        const url = queue.shift()!;
        try {
          const cached = await audioStore.get(url);
          if (!cached || cached.size === 0) {
            let saved = false;
            for (let attempt = 0; attempt < 2 && !saved; attempt++) {
              if (controller.signal.aborted) break;
              const request = new AbortController();
              const stop = () => request.abort();
              controller.signal.addEventListener('abort', stop, { once: true });
              const timer = window.setTimeout(stop, 20000);
              try {
                const download = new URL(url, location.origin);
                download.searchParams.set('offline', '1');
                const response = await fetch(download.href, { signal: request.signal, cache: 'no-store' });
                if (!isAudio(response)) throw new Error('음원을 받을 수 없어요.');
                if (controller.signal.aborted) break;
                await audioStore.put(url, await response.blob());
                saved = true;
              } catch (error) {
                if (controller.signal.aborted) break;
                if (error instanceof DOMException && error.name === 'QuotaExceededError') throw error;
                if (attempt === 1) throw error;
              } finally {
                clearTimeout(timer);
                controller.signal.removeEventListener('abort', stop);
              }
            }
            if (!saved) continue;
          }
          progress.done++;
        } catch (error) {
          if (!controller.signal.aborted) {
            progress.failed++;
            if (error instanceof DOMException && error.name === 'QuotaExceededError') controller.abort();
          }
        }
        onProgress({ ...progress });
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    return progress;
  })();
  jobs.set(controller, job);
  return job.finally(() => {
    jobs.delete(controller);
    signal?.removeEventListener('abort', abort);
  });
}

export async function cancelAudioDownloads(): Promise<void> {
  for (const controller of jobs.keys()) controller.abort();
  await Promise.allSettled(jobs.values());
}

export async function downloadVol(urls: string[], onProgress: (done: number) => void, signal?: AbortSignal): Promise<void> {
  const result = await downloadAudioUrls(urls, (progress) => onProgress(progress.done), signal);
  if (result.failed) throw new Error('받지 못한 음원이 있어요. 다시 시도해 주세요.');
}

export async function deleteVol(urls: string[]): Promise<void> {
  await Promise.all(urls.map((url) => audioStore.delete(url)));
}

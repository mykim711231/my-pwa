import { useEffect, useRef, useState } from 'react';
import {
  deleteStoredAudioVolume,
  downloadAudioVolume,
  getStoredAudioStatus,
  loadAudioCatalog,
  offlineAudioSupported,
  type AudioVolume,
} from '../lib/offlineAudio';
import { allAudioFiles } from '../lib/offline';
import { useOfflineStore } from '../stores/useOfflineStore';
import { useSettingsStore } from '../stores/useSettingsStore';

type Job = { kind: 'download' | 'delete'; volume: number | 'all'; controller: AbortController };

const size = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

function formatSize(bytes: number) {
  return bytes >= 1_000_000 ? `${size.format(bytes / 1_000_000)} MB` : `${size.format(bytes / 1_000)} KB`;
}

export default function OfflineAudioSettings() {
  const supported = offlineAudioSupported();
  const voiceMode = useSettingsStore((state) => state.voiceMode);
  const setVoiceMode = useSettingsStore((state) => state.setVoiceMode);
  const wifiOnly = useSettingsStore((state) => state.wifiOnlyDownloads);
  const autoDownload = useSettingsStore((state) => state.autoDownload);
  const setAutoDownload = useSettingsStore((state) => state.setAutoDownload);
  const [volumes, setVolumes] = useState<AudioVolume[]>();
  const [allFiles, setAllFiles] = useState<string[]>([]);
  const [totalSaved, setTotalSaved] = useState(0);
  const autoBusy = useOfflineStore((state) => state.audio === 'checking' || state.audio === 'downloading');
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState<Job['kind'] | 'stopping'>();
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const current = useRef<Job | null>(null);

  useEffect(() => {
    if (!supported) return;
    const abort = new AbortController();
    let timer: number | undefined;
    let changed = false;
    let load: Promise<[AudioVolume[], string[]]> | undefined;
    // IndexedDB sends one event per file. Read a single snapshot for both totals and rows.
    const refresh = async () => {
      try {
        const [rows, files] = await (load ??= Promise.all([loadAudioCatalog(), allAudioFiles(abort.signal)]));
        const saved = await getStoredAudioStatus(rows, files);
        if (abort.signal.aborted) return;
        setVolumes(rows);
        setAllFiles(files);
        setCounts(saved.counts);
        setTotalSaved(saved.done);
        const state = useOfflineStore.getState();
        if (state.manualAudio?.kind === 'all') {
          useOfflineStore.setState({ manualAudio: { kind: 'all', done: saved.done, total: files.length } });
        }
        if (files.length && state.audio !== 'checking' && state.audio !== 'downloading') {
          const audio = saved.done === files.length ? 'ready' : state.audio === 'ready' ? 'paused' : state.audio;
          useOfflineStore.setState({ done: saved.done, total: files.length, audio });
        }
      } catch {
        if (!abort.signal.aborted) setLoadError(true);
      }
    };
    const scheduleRefresh = (delay: number) => {
      changed = true;
      if (timer !== undefined) return;
      timer = window.setTimeout(async () => {
        changed = false;
        await refresh();
        timer = undefined;
        if (changed && !abort.signal.aborted) scheduleRefresh(300);
      }, delay);
    };
    const onChanged = () => scheduleRefresh(300);
    window.addEventListener('speak-audio-changed', onChanged);
    scheduleRefresh(0);
    return () => {
      abort.abort();
      window.clearTimeout(timer);
      window.removeEventListener('speak-audio-changed', onChanged);
    };
  }, [attempt, supported]);

  useEffect(() => () => {
    const job = current.current;
    current.current = null;
    job?.controller.abort();
    if (job?.kind === 'download') useOfflineStore.setState({ manualAudio: null });
  }, []);

  const totalFiles = allFiles.length;
  const all = { vol: 'all' as const, files: allFiles };

  const connectionKnown = typeof (navigator as Navigator & { connection?: { type?: string } }).connection?.type === 'string';

  const run = async (selection: AudioVolume | typeof all, kind: Job['kind']) => {
    if (current.current || !selection.files.length) return;
    const label = selection.vol === 'all' ? '전체' : `${selection.vol}권`;
    const connection = (navigator as Navigator & { connection?: { type?: string } }).connection;
    if (kind === 'download' && wifiOnly && connection?.type === 'cellular') {
      setNotice('Wi-Fi에서만 받기 설정이 켜져 있어요. Wi-Fi에 연결한 뒤 다시 시도해 주세요.');
      return;
    }
    if (kind === 'download' && wifiOnly && !connectionKnown
      && !window.confirm('이 기기는 연결 종류를 확인할 수 없어요.\nWi-Fi에 연결돼 있나요? 모바일 데이터라면 취소하세요.')) return;
    if (kind === 'delete') {
      const sizeHint = 'bytes' in selection ? `(최대 ${formatSize(selection.bytes)})` : '';
      const extra = autoDownload ? '\n자동 저장이 켜져 있으면 다시 받기 때문에, 삭제하면 자동 저장도 함께 꺼요.' : '';
      if (!window.confirm(`${label}에서 내려받은 음원${sizeHint}을 지울까요?\n지운 뒤 녹음 음성으로 들으려면 다시 받아야 해요.${extra}`)) return;
      if (autoDownload) setAutoDownload(false);
    }
    const job: Job = { kind, volume: selection.vol, controller: new AbortController() };
    current.current = job;
    setBusy(kind);
    setNotice('');
    if (kind === 'download') {
      useOfflineStore.setState({
        manualAudio: selection.vol === 'all' ? { kind: 'all', done: totalSaved, total: totalFiles } : { kind: 'volume' },
      });
    }
    // 자동 저장이 같은 파일을 동시에 받거나, 지운 파일을 다시 받지 않도록 수동 작업 동안 멈춘다.
    let release: (() => void) | undefined;
    let message = '';
    try {
      const pwa = await import('../lib/pwa');
      if (job.controller.signal.aborted) return;
      release = pwa.releaseOfflineDownload;
      await pwa.holdOfflineDownload();
      if (job.controller.signal.aborted) return;
      if (kind === 'download') {
        const result = await downloadAudioVolume(selection, job.controller.signal);
        message = job.controller.signal.aborted ? '다운로드를 중단했어요. 받은 파일은 이어서 사용할 수 있어요.'
          : result.outOfSpace ? '기기의 저장공간이 부족해요. 공간을 확보한 뒤 이어받을 수 있어요.'
          : result.saved < selection.files.length ? '일부 음원을 받지 못했어요. 연결을 확인하고 다시 시도해 주세요.'
          : `${label} 음원을 저장했어요.`;
      } else {
        await deleteStoredAudioVolume(selection, job.controller.signal);
        message = `${label}에서 내려받은 음원을 지웠어요.`;
      }
    } catch {
      message = job.controller.signal.aborted ? '다운로드를 중단했어요.'
        : kind === 'download' ? '음원을 저장하지 못했어요. 연결과 저장공간을 확인한 뒤 다시 시도해 주세요.'
        : '저장한 음원을 지우지 못했어요. 다시 시도해 주세요.';
    } finally {
      if (current.current === job) {
        current.current = null;
        setBusy(undefined);
        setNotice(message || '다운로드를 중단했어요.');
        if (kind === 'download') useOfflineStore.setState({ manualAudio: null });
      }
      release?.();
    }
  };

  return (
    <section className="card space-y-3" aria-label="권별 녹음 음원">
      {!supported ? (
        <p className="text-sm text-slate-600">이 브라우저에서는 음원을 저장할 수 없어요.</p>
      ) : loadError ? (
        <div className="space-y-2">
          <p role="status" className="text-sm text-slate-600">음원 목록이나 저장 상태를 불러오지 못했어요.</p>
          <button type="button" className="text-sm font-semibold text-brand underline" onClick={() => { setLoadError(false); setAttempt((value) => value + 1); }}>다시 불러오기</button>
        </div>
      ) : !volumes ? (
        <p role="status" className="text-sm text-slate-600">음원 목록을 불러오는 중…</p>
      ) : (
        <>
          {voiceMode === 'recorded' && !autoDownload && !busy && totalFiles > 0 && totalSaved === 0 && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">녹음 음성을 선택했지만 저장된 음원이 아직 없어요. 아래 ‘전체 받기’나 권별 받기로 저장하면 오프라인에서도 들려요. 저장 전에는 인터넷이 연결돼 있어야 재생돼요.</p>}
          {wifiOnly && !connectionKnown && <p className="text-xs text-slate-600">이 기기는 연결 종류를 알 수 없어 Wi-Fi 여부를 확인하지 못해요. 모바일 데이터에서는 직접 받지 않도록 주의해 주세요.</p>}
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap gap-2">
              {busy === 'download' || busy === 'stopping' ? (
                <button type="button" disabled={busy === 'stopping'} className="rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={() => { current.current?.controller.abort(); setBusy('stopping'); }}>{busy === 'stopping' ? '중단 중…' : '중단'}</button>
              ) : (
                <button type="button" disabled={!!busy || autoBusy || totalSaved === totalFiles} className="rounded-full bg-brand px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={() => void run(all, 'download')}>전체 받기</button>
              )}
              <button type="button" disabled={!!busy || !totalSaved} className="rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => void run(all, 'delete')}>전체 삭제</button>
            </div>
          </div>
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
            {volumes.map((row) => {
              const n = row.files.length;
              const got = counts[row.vol] ?? 0;
              const done = n > 0 && got === n;
              const activeVolume = busy === 'download' && current.current?.volume === row.vol;
              const status = n === 0 ? '음원 준비 중'
                : done ? `${n < row.total ? '제공 음원 저장 완료' : '저장 완료'} · ${formatSize(row.bytes)}`
                : activeVolume ? `받는 중 ${got.toLocaleString()}/${n.toLocaleString()}개`
                : `${got > 0 ? '일부 저장' : '미저장'} · 전체 ${formatSize(row.bytes)}`;
              return (
                <li key={row.vol} className="space-y-2 p-3">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <b>{row.vol}권</b>
                    <span className="text-slate-600">{status}</span>
                  </div>
                  {n > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {!done && <button type="button" disabled={!!busy || autoBusy} className="rounded-full bg-brand px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={() => void run(row, 'download')}>{got ? '이어받기' : '받기'}</button>}
                      {got > 0 && <button type="button" disabled={!!busy} className="rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => void run(row, 'delete')}>{row.vol}권 삭제</button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {totalSaved > 0 && voiceMode === 'device' && (
            <button type="button" className="text-sm font-semibold text-brand underline" onClick={() => setVoiceMode('recorded')}>녹음 음성으로 듣기</button>
          )}
          {busy === 'delete' && <p role="status" className="text-sm text-slate-600">저장 음원을 지우는 중…</p>}
          {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
          <p className="text-xs text-slate-600">저장한 MP3는 녹음 음성 모드에서 들을 수 있어요. {voiceMode === 'recorded' && autoDownload ? '설정을 나가도 자동 저장이 이어서 받아요.' : '설정을 나가면 직접 받던 다운로드는 멈추고, 받은 파일은 남아요.'}</p>
        </>
      )}
    </section>
  );
}

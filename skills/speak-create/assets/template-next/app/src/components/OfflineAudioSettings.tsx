import { useEffect, useRef, useState } from 'react';
import {
  deleteStoredAudioVolume,
  downloadAudioVolume,
  getStoredAudioCounts,
  loadAudioCatalog,
  offlineAudioSupported,
  type AudioVolume,
} from '../lib/offlineAudio';
import { useSettingsStore } from '../stores/useSettingsStore';

type Job = { kind: 'download' | 'delete'; controller: AbortController };

const size = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

function formatSize(bytes: number) {
  return bytes >= 1_000_000 ? `${size.format(bytes / 1_000_000)} MB` : `${size.format(bytes / 1_000)} KB`;
}

export default function OfflineAudioSettings() {
  const supported = offlineAudioSupported();
  const voiceMode = useSettingsStore((state) => state.voiceMode);
  const setVoiceMode = useSettingsStore((state) => state.setVoiceMode);
  const wifiOnly = useSettingsStore((state) => state.wifiOnlyDownloads);
  const setWifiOnly = useSettingsStore((state) => state.setWifiOnlyDownloads);
  const autoDownload = useSettingsStore((state) => state.autoDownload);
  const setAutoDownload = useSettingsStore((state) => state.setAutoDownload);
  const [volumes, setVolumes] = useState<AudioVolume[]>();
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [selected, setSelected] = useState<number>();
  const [busy, setBusy] = useState<Job['kind'] | 'stopping'>();
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const current = useRef<Job | null>(null);

  useEffect(() => {
    if (!supported) return;
    let active = true;
    void loadAudioCatalog()
      .then(async (rows) => {
        const saved = await getStoredAudioCounts(rows);
        if (!active) return;
        setVolumes(rows);
        setCounts(saved);
      })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [attempt, supported]);

  useEffect(() => () => {
    const job = current.current;
    current.current = null;
    job?.controller.abort();
  }, []);

  const volume = volumes?.find((row) => row.vol === selected)
    ?? volumes?.find((row) => row.available && row.available === row.total)
    ?? volumes?.find((row) => row.available)
    ?? volumes?.[0];
  const saved = volume ? counts[volume.vol] ?? 0 : 0;
  const total = volume?.files.length ?? 0;
  const complete = total > 0 && saved === total;
  const downloadable = (volumes ?? []).filter((row) => row.files.length > 0 && (counts[row.vol] ?? 0) < row.files.length);
  const deletable = (volumes ?? []).filter((row) => (counts[row.vol] ?? 0) > 0);
  const totalSaved = (volumes ?? []).reduce((sum, row) => sum + (counts[row.vol] ?? 0), 0);
  const totalFiles = (volumes ?? []).reduce((sum, row) => sum + row.files.length, 0);

  const connectionKnown = typeof (navigator as Navigator & { connection?: { type?: string } }).connection?.type === 'string';

  const run = async (rows: AudioVolume[], kind: Job['kind']) => {
    if (current.current || !rows.length) return;
    const connection = (navigator as Navigator & { connection?: { type?: string } }).connection;
    if (kind === 'download' && wifiOnly && connection?.type === 'cellular') {
      setNotice('Wi-Fi에서만 받기 설정이 켜져 있어요. Wi-Fi에 연결한 뒤 다시 시도해 주세요.');
      return;
    }
    if (kind === 'delete') {
      const label = rows.length === 1 ? `${rows[0].vol}권` : `전체 ${rows.length}권`;
      const bytes = rows.reduce((sum, row) => sum + row.bytes, 0);
      const extra = autoDownload ? '\n자동 저장이 켜져 있으면 다시 받기 때문에, 삭제하면 자동 저장도 함께 꺼요.' : '';
      if (!window.confirm(`${label}에서 내려받은 음원(최대 ${formatSize(bytes)})을 지울까요?\n지운 뒤 녹음 음성으로 들으려면 다시 받아야 해요.${extra}`)) return;
      if (autoDownload) setAutoDownload(false);
    }
    const job: Job = { kind, controller: new AbortController() };
    current.current = job;
    setBusy(kind);
    setNotice('');
    // 자동 저장이 같은 파일을 동시에 받거나, 지운 파일을 다시 받지 않도록 수동 작업 동안 멈춘다.
    const pwa = await import('../lib/pwa');
    await pwa.holdOfflineDownload();
    let message = '';
    try {
      if (kind === 'download') {
        let outOfSpace = false;
        let incomplete = false;
        for (const row of rows) {
          if (job.controller.signal.aborted || outOfSpace) break;
          const result = await downloadAudioVolume(row, job.controller.signal, (saved) => {
            if (current.current === job) setCounts((previous) => ({ ...previous, [row.vol]: saved }));
          });
          if (result.outOfSpace) outOfSpace = true;
          else if (result.saved < row.files.length && !job.controller.signal.aborted) incomplete = true;
        }
        message = job.controller.signal.aborted ? '다운로드를 중단했어요. 받은 파일은 이어서 사용할 수 있어요.'
          : outOfSpace ? '기기의 저장공간이 부족해요. 공간을 확보한 뒤 이어받을 수 있어요.'
          : incomplete ? '일부 음원을 받지 못했어요. 연결을 확인하고 다시 시도해 주세요.'
          : rows.length === 1 ? `${rows[0].vol}권 음원을 저장했어요.` : `${rows.length}권 음원을 저장했어요.`;
      } else {
        for (const row of rows) await deleteStoredAudioVolume(row, job.controller.signal);
        message = rows.length === 1 ? `${rows[0].vol}권에서 내려받은 음원을 지웠어요.` : `전체 ${rows.length}권의 내려받은 음원을 지웠어요.`;
      }
    } catch {
      message = job.controller.signal.aborted ? '다운로드를 중단했어요.'
        : kind === 'download' ? '음원을 저장하지 못했어요. 연결과 저장공간을 확인한 뒤 다시 시도해 주세요.'
        : '저장한 음원을 지우지 못했어요. 다시 시도해 주세요.';
    } finally {
      if (current.current === job) {
        try {
          const next = await getStoredAudioCounts(rows);
          if (current.current === job) setCounts((previous) => ({ ...previous, ...next }));
        } catch {
          message = '저장 상태를 확인하지 못했어요. 설정을 다시 열어 확인해 주세요.';
        }
      }
      if (current.current === job) {
        current.current = null;
        setBusy(undefined);
        setNotice(message);
      }
      pwa.releaseOfflineDownload();
    }
  };

  return (
    <section className="card space-y-3" aria-labelledby="offline-audio-heading">
      <h2 id="offline-audio-heading" className="font-bold">오프라인 음원</h2>
      {!supported ? (
        <p className="text-sm text-slate-600">이 브라우저에서는 음원을 저장할 수 없어요.</p>
      ) : loadError ? (
        <div className="space-y-2">
          <p role="status" className="text-sm text-slate-600">음원 목록이나 저장 상태를 불러오지 못했어요.</p>
          <button type="button" className="text-sm font-semibold text-brand underline" onClick={() => { setLoadError(false); setAttempt((value) => value + 1); }}>다시 불러오기</button>
        </div>
      ) : !volume ? (
        <p role="status" className="text-sm text-slate-600">음원 목록을 불러오는 중…</p>
      ) : (
        <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={wifiOnly} onChange={(event) => setWifiOnly(event.target.checked)} className="accent-brand" />
            Wi-Fi에서만 음원 받기
          </label>
          {voiceMode === 'recorded' && totalSaved === 0 && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">녹음 음성을 선택했지만 저장된 음원이 아직 없어요. 아래 ‘전체 받기’나 권별 받기로 저장하면 오프라인에서도 들려요. 저장 전에는 인터넷이 연결돼 있어야 재생돼요.</p>}
          {wifiOnly && !connectionKnown && <p className="text-xs text-slate-600">이 기기는 연결 종류를 알 수 없어 Wi-Fi 여부를 확인하지 못해요. 모바일 데이터에서는 직접 받지 않도록 주의해 주세요.</p>}
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <p className="text-sm font-medium">전체 {totalSaved.toLocaleString()}/{totalFiles.toLocaleString()}개 저장됨</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!!busy || !downloadable.length} className="rounded-full bg-brand px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={() => void run(downloadable, 'download')}>전체 받기</button>
              <button type="button" disabled={!!busy || !deletable.length} className="rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => void run(deletable, 'delete')}>전체 삭제</button>
            </div>
          </div>
          <label className="block text-sm font-medium">
            저장할 권
            <select
              value={volume.vol}
              disabled={!!busy}
              onChange={(event) => { setSelected(Number(event.target.value)); setNotice(''); }}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-normal"
            >
              {volumes?.map((row) => (
                <option key={row.vol} value={row.vol}>{row.vol}권 · {row.available === 0 ? '음원 준비 중' : row.available < row.total ? '일부 음원' : '음원 전체 제공'}</option>
              ))}
            </select>
          </label>
          {total > 0 ? (
            <>
              <div className="space-y-1 text-sm">
                <p className="text-slate-600">준비된 음성 {volume.available}/{volume.total}개 · {formatSize(volume.bytes)}</p>
                <p className="font-medium">{complete ? '저장 완료' : `저장 ${saved}/${total}개`}</p>
                <progress aria-label={`${volume.vol}권 음원 저장`} value={saved} max={total} className="h-2 w-full accent-brand" />
              </div>
              <div className="flex flex-wrap gap-2">
                {busy === 'download' || busy === 'stopping' ? (
                  <button type="button" disabled={busy === 'stopping'} className="rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={() => {
                    current.current?.controller.abort();
                    setBusy('stopping');
                  }}>{busy === 'stopping' ? '중단 중…' : '중단'}</button>
                ) : !complete && (
                  <button type="button" disabled={!!busy} className="rounded-full bg-brand px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={() => void run([volume], 'download')}>
                    {saved ? '이어받기' : '내려받기'}
                  </button>
                )}
                {saved > 0 && <button type="button" disabled={!!busy} className="rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => void run([volume], 'delete')}>저장 삭제</button>}
              </div>
              {saved > 0 && voiceMode === 'device' && (
                <button type="button" className="text-sm font-semibold text-brand underline" onClick={() => setVoiceMode('recorded')}>녹음 음성으로 듣기</button>
              )}
            </>
          ) : <p className="text-sm text-slate-600">이 권은 내려받을 수 있는 음원이 아직 없어요.</p>}
          {busy === 'delete' && <p role="status" className="text-sm text-slate-600">저장 음원을 지우는 중…</p>}
          {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
          <p className="text-xs text-slate-600">저장한 MP3는 녹음 음성 모드에서 들을 수 있어요. 설정을 나가면 다운로드는 멈추고, 받은 파일은 남아요.</p>
        </>
      )}
    </section>
  );
}

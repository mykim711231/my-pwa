import { useOfflineStore } from '../stores/useOfflineStore';
import { useSettingsStore } from '../stores/useSettingsStore';

const coreMessages = {
  idle: '교재·단어장은 처음 사용할 때 자동 저장해요.',
  preparing: '전권 교재·단어장을 자동 저장하고 있어요.',
  error: '교재 자동 저장을 마치지 못했어요. 연결 후 다시 시도해 주세요.',
  unsupported: '이 브라우저에서는 오프라인 자동 저장을 사용할 수 없어요.',
};

const audioMessages = {
  idle: '화면을 누르면 녹음 음원 저장 상태를 확인해요.',
  checking: '저장된 녹음 음원을 확인하고 있어요…',
  downloading: '녹음 음원을 저장하고 있어요. 앱을 열어 두세요.',
  ready: '교재·단어장·녹음 음원이 모두 저장됐어요.',
  paused: '녹음 음원 저장이 대기 중이에요.',
  offline: '인터넷에 연결되면 녹음 음원 저장을 이어가요.',
  wifi: 'Wi-Fi에 연결되면 녹음 음원을 이어서 저장해요.',
  unavailable: '내려받을 녹음 음원이 아직 준비되지 않았어요.',
  error: '일부 음원을 저장하지 못했어요. 남은 음원을 다시 받을 수 있어요.',
};

export default function OfflineStatus({ compact = false }: { compact?: boolean }) {
  const s = useOfflineStore();
  const { voiceMode, autoDownload, setAutoDownload } = useSettingsStore();
  const recorded = voiceMode === 'recorded';
  const coreReady = s.core === 'ready';
  const audioPending = recorded && s.audio !== 'ready';
  const manual = s.manualAudio;
  const showStatus = !compact || manual?.kind === 'all'
    || (coreReady ? audioPending && s.audio !== 'idle' && s.audio !== 'checking' : s.core === 'preparing' || s.core === 'error');
  const playbackError = s.playbackError;
  if (!showStatus && !playbackError) return null;

  const progress = manual?.kind === 'all' ? manual : s;
  const showProgress = showStatus && (manual?.kind === 'all'
    || (!manual && coreReady && audioPending && s.audio !== 'checking' && s.done < s.total));
  const canRetry = showStatus && !manual && coreReady && recorded && (s.audio === 'error' || s.audio === 'unavailable');
  const canPause = showStatus && !manual && coreReady && recorded && (s.audio === 'downloading' || s.audio === 'checking');
  const canResume = showStatus && !manual && coreReady && audioPending && !autoDownload && !canRetry && !canPause;
  const retryAudio = () => {
    setAutoDownload(true);
    void import('../lib/pwa').then((module) => module.resumeOfflineDownload());
  };

  const message = manual?.kind === 'all' ? '전체 녹음 음원을 저장하고 있어요.'
    : manual ? '선택한 권의 녹음 음원을 저장하고 있어요.'
    : s.core !== 'ready' ? coreMessages[s.core]
    : !recorded ? '교재·단어장 저장 완료. 기기 음성을 사용하고 있어요.'
      : !autoDownload && (s.audio === 'idle' || s.audio === 'paused') ? '녹음 음원 저장이 일시 중지됐어요.'
        : s.audio === 'error' && !s.total ? '녹음 음원 목록을 확인하지 못했어요.'
          : audioMessages[s.audio];

  return (
    <div className={`text-sm ${compact ? 'mx-4 mt-2 rounded-xl border border-brand-200 bg-brand-50 p-3' : 'space-y-2'}`}>
      {showStatus && <p role="status">{message}</p>}
      {playbackError && <div className="mt-1 text-amber-800">
        <p role="alert">{playbackError}</p>
        <button type="button" aria-label="음성 안내 닫기" className="mt-1 text-xs underline" onClick={() => useOfflineStore.setState({ playbackError: null })}>닫기</button>
      </div>}
      {showProgress && <>
        <p className="mt-1 text-xs text-slate-600">음원 {progress.done.toLocaleString()}/{progress.total.toLocaleString()}개 저장됨{!manual && s.failed ? ` · 실패 ${s.failed}개` : ''}</p>
        <progress aria-label="음원 저장 진행률" value={progress.done} max={progress.total} className="mt-1 h-2 w-full accent-brand" />
      </>}
      {((showStatus && !manual && s.core === 'error') || canRetry || canResume || canPause) && (
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-brand">
          {showStatus && !manual && s.core === 'error' && <button type="button" onClick={() => void import('../lib/pwa').then((module) => module.retryOfflineSetup())}>교재 다시 저장</button>}
          {canRetry && <button type="button" onClick={retryAudio}>{s.total ? '남은 음원 다시 받기' : '음원 목록 다시 확인'}</button>}
          {canResume && <button type="button" onClick={retryAudio}>{s.done > 0 ? '음원 저장 이어가기' : '음원 저장 시작'}</button>}
          {canPause && <button type="button" onClick={() => setAutoDownload(false)}>저장 일시 중지</button>}
        </div>
      )}
    </div>
  );
}

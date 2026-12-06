import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

const HOLD_MS = 3000;

type WakeLockSentinelLike = { release: () => Promise<void> };

/**
 * 편하게 듣기 중 호주머니 속 접촉으로 화면이 이동하거나 재생이 바뀌지 않도록 터치를 막는다.
 * 해제 방법을 항상 보여 주고, 막힌 곳을 눌러도 안내를 강조해 "왜 안 되지?"가 생기지 않게 한다.
 */
export default function ScreenLock({ title, onUnlock }: { title: string; onUnlock: () => void }) {
  const [holding, setHolding] = useState(false);
  const [flash, setFlash] = useState(false);
  const timer = useRef<number>();
  const flashTimer = useRef<number>();
  const taps = useRef<number[]>([]);

  const notify = () => {
    setFlash(true);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(false), 1500);
    try { navigator.vibrate?.(30); } catch { /* 진동 미지원 */ }
  };

  const stopHold = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };

  useEffect(() => () => { window.clearTimeout(timer.current); window.clearTimeout(flashTimer.current); }, []);

  // 잠금 중에는 화면을 켜 둔다. 꺼지면 재생이 멈춘다.
  useEffect(() => {
    const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock;
    if (!wakeLock) return;
    let lock: WakeLockSentinelLike | null = null;
    let active = true;
    const request = async () => {
      if (!active || document.visibilityState !== 'visible') return;
      try { lock = await wakeLock.request('screen'); } catch { /* 지원하지 않거나 거절됨 */ }
    };
    void request();
    const onVisibility = () => { if (document.visibilityState === 'visible') void request(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  // 뒤로가기(제스처·버튼)는 가짜 기록을 다시 쌓아 화면 이동을 막는다.
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const onPop = () => {
      window.history.pushState(null, '', window.location.href);
      notify();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.history.back();
    };
  }, []);

  const startHold = () => {
    setHolding(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(onUnlock, HOLD_MS);
  };

  // 화면 읽기·키보드 사용자를 위한 대체 해제: 해제 버튼을 연속 3번 누른다.
  const tripleTap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1500), now];
    if (taps.current.length >= 3) onUnlock();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="화면 잠김"
      className="fixed inset-0 z-[100] flex select-none flex-col items-center justify-center gap-6 bg-black p-6 text-center text-slate-400"
      style={{ touchAction: 'none', overscrollBehavior: 'none' }}
      onPointerDown={(event) => { if (event.target === event.currentTarget) notify(); }}>
      <Icon name="lock" size={40} className="text-slate-500" />
      <div className="space-y-1">
        <p className="text-lg font-semibold text-slate-300">화면 잠김</p>
        {title && <p className="text-sm">{title}</p>}
      </div>
      <p className={`text-sm transition-colors ${flash ? 'font-semibold text-amber-300' : ''}`} role="status">
        실수로 화면이 이동하지 않도록 잠가 두었어요.<br />아래 버튼을 3초 길게 누르면 풀려요.
      </p>
      <button type="button" aria-label="화면 잠금 해제 (3초 길게 누르기, 또는 연속 3번 누르기)"
        className="relative h-14 w-56 touch-none overflow-hidden rounded-full border border-slate-600 text-sm font-semibold text-slate-200"
        onPointerDown={(event) => { event.stopPropagation(); startHold(); }}
        onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold}
        onContextMenu={(event) => event.preventDefault()}
        onClick={tripleTap}>
        <span aria-hidden className="absolute inset-y-0 left-0 bg-slate-600"
          style={{ width: holding ? '100%' : '0%', transition: holding ? `width ${HOLD_MS}ms linear` : 'none' }} />
        <span className="relative">길게 눌러 잠금 해제</span>
      </button>
    </div>
  );
}

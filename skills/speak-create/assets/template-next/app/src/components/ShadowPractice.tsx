import { LANG } from '../lang/config';
import { useEffect, useState } from 'react';
import { MAX_RECORDING_SECONDS, useShadowRecording } from '../hooks/useShadowRecording';
import type { ListeningItem } from '../lib/listeningTargets';
import Icon from './Icon';

const control = 'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold disabled:opacity-50';

export default function ShadowPractice({ turns, active, current = -1, done, onDone }: {
  turns: ListeningItem[];
  active: boolean;
  /** 전체 듣기가 지금 읽는 문장(없으면 -1). 그 카드를 강조하고 화면 가운데로 따라간다. */
  current?: number;
  done: boolean;
  onDone: () => void;
}) {
  const recording = useShadowRecording(active);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  useEffect(() => {
    if (!active || current < 0) return;
    document.getElementById(`shadow-card-${current}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [active, current]);
  if (!active) return null;
  if (!turns.length) return <p className="text-sm text-slate-500">문장이 없습니다.</p>;

  return (
    <section aria-label="따라 말하기 연습" className="space-y-3">
      <div className="space-y-1 text-sm text-slate-600">
        <p>원문을 듣고 따라 말해 보세요. 녹음한 목소리를 바로 들어볼 수 있어요.</p>
        {recording.supported ? (
          <p className="text-xs">문장당 최대 {MAX_RECORDING_SECONDS}초까지 녹음할 수 있어요. 녹음은 기기에서만 재생되며, 다른 과나 대화로 바꾸거나 심화 학습을 나가면 지워져요.</p>
        ) : (
          <p className="text-xs">이 브라우저에서는 녹음을 사용할 수 없어요. 원문을 듣고 ‘따라 했어요’를 눌러 진행하세요.</p>
        )}
      </div>
      {turns.map((turn, index) => {
        const phase = recording.capture?.index === index ? recording.capture.phase : undefined;
        const clip = recording.clips[index];
        const playing = recording.playback?.index === index ? recording.playback.kind : undefined;
        const blocking = !!recording.capture;
        const recordLabel = phase === 'requesting' ? '요청 취소'
          : phase === 'recording' ? '녹음 끝내기'
          : phase === 'saving' ? '녹음 처리 중'
          : clip ? '다시 녹음' : '녹음';
        const notice = recording.notice?.index === index ? recording.notice.message : undefined;
        return (
          <article key={index} id={`shadow-card-${index}`} aria-label={`${index + 1}번 문장`} aria-current={current === index ? 'true' : undefined} className={`card space-y-3 !p-3 ${current === index ? 'border-brand bg-brand-50 ring-2 ring-brand' : checked.has(index) ? 'border-brand-200 bg-brand-50' : ''}`}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p lang={LANG.code} className="font-target text-lg leading-snug">{turn.tl}</p>
                <p className="text-sm text-slate-600">{turn.ko}</p>
              </div>
              <button
                type="button"
                disabled={blocking || checked.has(index)}
                onClick={() => setChecked((items) => new Set(items).add(index))}
                className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${checked.has(index) ? 'bg-brand text-white' : 'border border-slate-200 text-slate-600 disabled:opacity-50'}`}
              >
                {checked.has(index) ? '완료' : '따라 했어요'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={blocking} onClick={() => void recording.play(index, 'original', turn.tl, turn.speaker)} className={`${control} border-brand text-brand`}>
                <Icon name={playing === 'original' ? 'stop' : 'speaker'} size={15} /> {playing === 'original' ? '원문 멈추기' : '원문 듣기'}
              </button>
              {recording.supported && (
                <button
                  type="button"
                  disabled={phase === 'saving' || (blocking && !phase)}
                  onClick={() => { if (phase) recording.stopRecording(); else void recording.startRecording(index); }}
                  className={`${control} ${phase === 'recording' ? 'border-red-600 bg-red-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
                >
                  <Icon name={phase === 'recording' ? 'stop' : 'mic'} size={15} /> {recordLabel}
                </button>
              )}
              {clip && (
                <button type="button" disabled={blocking} onClick={() => void recording.play(index, 'recording', turn.tl)} className={`${control} border-slate-200 bg-white text-slate-700`}>
                  <Icon name={playing === 'recording' ? 'stop' : 'play'} size={15} /> {playing === 'recording' ? '내 목소리 멈추기' : '내 목소리 듣기'}
                </button>
              )}
            </div>

            {phase === 'requesting' && <p role="status" className="text-xs text-slate-600">마이크 권한을 확인하고 있어요.</p>}
            {phase === 'recording' && <p className="text-xs font-semibold text-red-700"><span role="status">녹음 중</span> <span aria-hidden="true">· {recording.elapsed}/{MAX_RECORDING_SECONDS}초</span></p>}
            {!phase && clip && <p role="status" className="text-xs text-slate-600">녹음됨 · {clip.seconds}초</p>}
            {notice && <p role="status" className="text-sm text-amber-800">{notice}</p>}
          </article>
        );
      })}
      {checked.size === turns.length && !done && (
        <button type="button" onClick={onDone} disabled={!!recording.capture} className="w-full rounded-full bg-brand py-2 font-semibold text-white disabled:opacity-50">
          따라 말하기 마치기
        </button>
      )}
      {done && <p className="text-sm font-semibold text-brand">따라 말하기 완료</p>}
    </section>
  );
}

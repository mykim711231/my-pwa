import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { createBackup, parseBackup, restoreBackup, type Backup } from '../lib/backup';

type Selection = { name: string; backup: Backup };
const button = 'inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-sm font-semibold disabled:opacity-50';
const savedDate = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
const fontLabels = { md: '보통', lg: '크게', xl: '아주 크게' };

export default function BackupSettings() {
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const fileToken = useRef(0);
  const [selection, setSelection] = useState<Selection>();
  const [reading, setReading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => () => { fileToken.current++; }, []);
  useEffect(() => { if (selection) previewHeading.current?.focus(); }, [selection]);

  const download = () => {
    const backup = createBackup();
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `@@APP_ID@@-backup-${backup.exportedAt.slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('백업 파일 다운로드를 시작했어요.');
  };

  const selectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const token = ++fileToken.current;
    setSelection(undefined);
    setStatus('');
    setReading(true);
    try {
      const backup = parseBackup(await file.text());
      if (token === fileToken.current) setSelection({ name: file.name, backup });
    } catch (error) {
      if (token === fileToken.current) setStatus(error instanceof Error ? error.message : '백업 파일을 읽을 수 없어요.');
    } finally {
      if (token === fileToken.current) setReading(false);
    }
  };

  const restore = async () => {
    if (!selection || restoring) return;
    setRestoring(true);
    setStatus('');
    try {
      await restoreBackup(selection.backup);
      setSelection(undefined);
      setStatus('백업에서 학습 기록과 설정을 복원했어요.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '학습 기록을 복원할 수 없어요.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-3 border-y border-slate-200 py-3">
      <h3 className="text-sm font-semibold">백업과 복원</h3>
      <p className="text-sm text-slate-600">진도, 문장 이해도, 복습·플래시카드 기록, 화면·음성 설정을 파일로 옮길 수 있어요. 개인 녹음과 오프라인 MP3는 각 기기에서 관리해요.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${button} border-brand bg-brand text-white`} disabled={restoring} onClick={download}>백업 파일 저장</button>
        <button ref={chooseButton} type="button" className={`${button} border-slate-300 text-slate-700`} disabled={reading || restoring} onClick={() => fileInput.current?.click()}>백업 파일 선택</button>
      </div>
      <input ref={fileInput} type="file" accept=".json,application/json" aria-label="@@APP_NAME@@ 백업 파일" className="hidden" onChange={(event) => void selectFile(event)} />

      {selection && (
        <section aria-label="복원 미리보기" className="space-y-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm">
          <h4 ref={previewHeading} tabIndex={-1} className="font-semibold">복원 미리보기</h4>
          <p className="break-words text-slate-700">{selection.name} · {savedDate.format(new Date(selection.backup.exportedAt))}</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-slate-700">
            <div><dt className="inline">완료 </dt><dd className="inline font-semibold">{Object.keys(selection.backup.progress.done).length}과</dd></div>
            <div><dt className="inline">데일리 </dt><dd className="inline font-semibold">{Object.keys(selection.backup.progress.dailyDone).length}과</dd></div>
            <div><dt className="inline">심화 </dt><dd className="inline font-semibold">{Object.keys(selection.backup.progress.mastered).length}과</dd></div>
            <div><dt className="inline">복습 </dt><dd className="inline font-semibold">{selection.backup.review.length}문장</dd></div>
            <div><dt className="inline">이해도 표시 </dt><dd className="inline font-semibold">{Object.keys(selection.backup.progress.sentenceMarks).length}문장</dd></div>
            {selection.backup.flashcards && <div><dt className="inline">플래시카드</dt><dd className="inline font-semibold"> {Object.keys(selection.backup.flashcards).length}장</dd></div>}
          </dl>
          <p className="text-slate-700">설정 · 글자 {fontLabels[selection.backup.settings.fontSize]} · {selection.backup.settings.voiceMode === 'recorded' ? '녹음 음성' : '기기 음성'} · {selection.backup.settings.rate}×</p>
          <p className="text-slate-700">복원하면 현재 학습 기록과 설정이 이 파일의 내용으로 바뀝니다.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${button} border-brand bg-brand text-white`} disabled={restoring} onClick={() => void restore()}>{restoring ? '복원 중…' : '백업 적용'}</button>
            <button type="button" className={`${button} border-slate-300 bg-white text-slate-700`} disabled={restoring} onClick={() => { setSelection(undefined); setStatus(''); chooseButton.current?.focus(); }}>취소</button>
          </div>
        </section>
      )}
      {(status || reading) && <p role="status" className="text-sm text-slate-700">{reading ? '백업 파일을 확인하는 중…' : status}</p>}
    </div>
  );
}

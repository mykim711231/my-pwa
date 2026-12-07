import { audioStore, audioStoreSupported } from '../lib/audioStore';
import { LANG } from '../lang/config';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { speak, speakDialogueB, speakKorean, stopSpeak } from '../lib/tts';
import { useProgressStore } from '../stores/useProgressStore';
import { useReviewStore } from '../stores/useReviewStore';
import { useFlashcardStore } from '../stores/useFlashcardStore';
import { PLAYBACK_RATE_RANGE, THEMES, useSettingsStore } from '../stores/useSettingsStore';
import { useOfflineStore } from '../stores/useOfflineStore';
import { feedbackUrl } from '../lib/feedback';
import { isBasicMode } from '../lib/compatibility';
import { openInChromeUrl } from '../lib/inapp';
import { isIOS } from '../lib/inapp';
import { cleanVoices, findVoice, voiceLabel, watchVoices } from '../lib/voiceList';
import VoiceSetupCard from '../components/VoiceSetupCard';
import Icon from '../components/Icon';
import { Card, Row, SectionHeader, Segmented, Toggle } from '../components/ui';
import AppUpdate from '../components/AppUpdate';
import OfflineAudioSettings from '../components/OfflineAudioSettings';
import OfflineStatus from '../components/OfflineStatus';
import VoiceHelp from '../components/VoiceHelp';
import BackupSettings from '../components/BackupSettings';

const pill = 'inline-flex items-center gap-1.5 rounded-full border border-brand px-3 py-1.5 text-sm font-semibold text-brand';

// 음성 미리 듣기 문장. 선택한 음성의 언어로 읽어야 하므로 학습 언어별로 둔다.
const PREVIEW_SAMPLE: Record<string, string> = {
  ar: 'مرحبًا، أهلًا بك في تعلم العربية.',
  de: 'Hallo, willkommen beim Deutschlernen.',
  en: 'Could I get a latte?',
  es: 'Hola, bienvenido a aprender español.',
  fr: 'Bonjour, bienvenue dans l’apprentissage du français.',
  id: 'Halo, selamat datang di pelajaran bahasa Indonesia.',
  ja: 'こんにちは、日本語の勉強へようこそ。',
  ru: 'Здравствуйте, добро пожаловать на уроки русского языка.',
  th: 'สวัสดี ยินดีต้อนรับสู่การเรียนภาษาไทย',
  vi: 'Xin chào, chào mừng bạn đến với bài học tiếng Việt.',
  zh: '你好，欢迎学习中文。',
};

export default function SettingsPage() {
  const s = useSettingsStore();
  const basic = isBasicMode();
  const [deviceVoiceList, setDeviceVoiceList] = useState<SpeechSynthesisVoice[]>([]);
  const voices = cleanVoices(deviceVoiceList, LANG.locale);
  const koreanVoices = cleanVoices(deviceVoiceList, 'ko-KR');
  const savedEnVoice = findVoice(voices, s.voiceUri);
  const savedKoVoice = findVoice(koreanVoices, s.koreanVoiceUri);
  const savedBEnVoice = findVoice(voices, s.voiceUriB);
  const savedEnMissing = !!s.voiceUri && !savedEnVoice;
  const savedKoMissing = !!s.koreanVoiceUri && !savedKoVoice;
  const savedBEnMissing = !!s.voiceUriB && !savedBEnVoice;
  const refreshVoices = () => setDeviceVoiceList(window.speechSynthesis.getVoices());
  const externalUrl = openInChromeUrl(window.location.href);
  const [previewNotice, setPreviewNotice] = useState('');
  const [storage, setStorage] = useState<{ usage: string; quota: string; percent: number; audio: string; audioPercent: number; other: string } | null>(null);
  const previewRequest = useRef(0);
  const koreanSection = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  const offlineUnsupported = useOfflineStore((state) => state.core === 'unsupported');
  const lang = LANG.nameKo;
  const reportUrl = feedbackUrl('/settings');

  useEffect(() => {
    const load = () => setDeviceVoiceList(window.speechSynthesis.getVoices());
    const stopVoices = watchVoices(load);
    return () => {
      stopVoices();
      previewRequest.current++;
      stopSpeak();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const refresh = () => setDeviceVoiceList(window.speechSynthesis.getVoices());
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    if (!deviceVoiceList.length) return;
    const tl = findVoice(cleanVoices(deviceVoiceList, LANG.locale), s.voiceUri);
    if (tl && s.voiceUri && tl.voiceURI !== s.voiceUri) s.setVoiceUri(tl.voiceURI);
    const ko = findVoice(cleanVoices(deviceVoiceList, 'ko-KR'), s.koreanVoiceUri);
    if (ko && s.koreanVoiceUri && ko.voiceURI !== s.koreanVoiceUri) s.setKoreanVoiceUri(ko.voiceURI);
  }, [deviceVoiceList, s.voiceUri, s.koreanVoiceUri]);

  useEffect(() => {
    if (!navigator.storage?.estimate) return;
    let timer = 0;
    let alive = true;
    const mb = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;
    const refresh = () => {
      void Promise.all([
        navigator.storage.estimate(),
        audioStoreSupported() ? audioStore.bytes().catch(() => 0) : Promise.resolve(0),
      ]).then(([{ usage = 0, quota = 0 }, audioBytes]) => {
        if (!alive) return;
        const audio = Math.min(audioBytes, usage);
        setStorage({
          usage: mb(usage),
          quota: mb(quota),
          percent: quota ? Math.min(100, Math.round(usage * 100 / quota)) : 0,
          audio: mb(audio),
          audioPercent: quota ? Math.min(100, Math.round(audio * 100 / quota)) : 0,
          other: mb(Math.max(0, usage - audio)),
        });
      }).catch(() => undefined);
    };
    const onChanged = () => { window.clearTimeout(timer); timer = window.setTimeout(refresh, 600); };
    refresh();
    window.addEventListener('speak-audio-changed', onChanged);
    return () => { alive = false; window.clearTimeout(timer); window.removeEventListener('speak-audio-changed', onChanged); };
  }, []);

  useEffect(() => {
    if (hash !== '#korean-voice-settings') return;
    koreanSection.current?.scrollIntoView();
    koreanSection.current?.focus({ preventScroll: true });
  }, [hash]);

  const clearPreview = () => {
    const request = ++previewRequest.current;
    stopSpeak();
    setPreviewNotice('');
    return request;
  };

  const previewKorean = async () => {
    const request = clearPreview();
    const played = await speakKorean('라테 한 잔 주실 수 있을까요?');
    if (previewRequest.current !== request) return;
    setPreviewNotice(played ? '한국어 음성을 재생했어요.' : '한국어 음성을 재생할 수 없어요. 기기의 한국어 음성팩과 연결 상태를 확인해 주세요.');
  };

  const resetProgress = () => {
    if (!window.confirm('학습 진도와 문장 이해도, 복습 목록, 플래시카드 기록을 모두 지울까요?')) return;
    useProgressStore.setState({ done: {}, dailyDone: {}, mastered: {}, days: {}, last: null, passiveLast: null, sentenceMarks: {} });
    useReviewStore.getState().clear();
    useFlashcardStore.setState({ cards: {} });
  };

  const advanced = 'mt-3 rounded-2xl border border-slate-200 bg-white p-3 text-sm';
  const subhead = 'mb-1 mt-4 text-sm font-semibold text-slate-700';

  return (
    <main className="p-4 space-y-2">
      <h1 className="text-xl font-bold">설정</h1>

      <section>
        <SectionHeader title="소리" subtitle="자주 바꾸는 소리 설정이에요." />
        <Card className="divide-y divide-slate-200">
          <Row label="목소리 종류" description={`녹음 음성은 미리 만들어 둔 음원이라 어느 기기에서나 같은 목소리로 들려요. 기기 음성은 휴대폰에 설치된 ${lang} 음성으로 읽어요.`} stack>
            <Segmented<'device' | 'recorded'>
              value={s.voiceMode}
              options={[{ v: 'recorded', l: '녹음 음성' }, { v: 'device', l: '기기 음성' }]}
              onChange={(mode) => { stopSpeak(); if (mode === 'recorded') s.setAutoDownload(true); s.setVoiceMode(mode); }}
            />
          </Row>
          <Row label={`속도: ${s.rate.toFixed(2)}×`} description="처음 배울 때는 0.80× 정도를 권해요.">
            <input type="range" {...PLAYBACK_RATE_RANGE} value={s.rate} className="h-6 w-36 max-w-full accent-brand" aria-label={`${lang} 속도`}
              onChange={(event) => s.setRate(event.currentTarget.valueAsNumber)} />
          </Row>
          <Row label="편하게 듣기: 문장 끊어 읽기" description="긴 문장을 의미 단위로 나눠 재생해 따라 하기 쉽게 해요.">
            <Toggle label="편하게 듣기 문장 끊어 읽기" on={s.passiveChunk} onClick={() => s.setPassiveChunk(!s.passiveChunk)} />
          </Row>
          <Row label="편하게 듣기: 레벨별 속도" description="레벨이 오를수록 고른 속도에 배율을 곱해 조금 느리게 들려줘요(3레벨 0.85×, 4레벨 0.8×).">
            <Toggle label="편하게 듣기 레벨별 속도 자동" on={s.autoLevelRate} onClick={() => s.setAutoLevelRate(!s.autoLevelRate)} />
          </Row>
          <Row label={`음량: ${Math.round(s.ttsVolume * 100)}%`} description="녹음 음성과 기기 음성에 함께 적용돼요.">
            <input type="range" min={0.3} max={1} step={0.05} value={s.ttsVolume} className="h-6 w-36 max-w-full accent-brand" aria-label="음량"
              onChange={(event) => s.setTtsVolume(event.currentTarget.valueAsNumber)} />
          </Row>
          {s.voiceMode === 'device' && (
            <Row label={`${lang} 목소리 고르기`} stack description={voices.length ? `기기 음성은 음성팩에 따라 인터넷이 필요할 수 있어요.${isIOS() ? ' iPhone은 웹에서 언어당 목소리 1개만 보여요. 더 자연스러운 목소리는 녹음 음성을 쓰세요.' : ''}` : `이 기기에서 ${lang} 음성을 찾지 못해 녹음 음성으로 재생해요. 설치 방법은 아래 '고급'에 있어요.`}>
              <div className="flex w-full max-w-full flex-col items-stretch gap-2 sm:max-w-64">
                <select aria-label={`${lang} 음성 선택`} value={s.voiceUri ?? ''}
                  onChange={(event) => { clearPreview(); s.setVoiceUri(event.target.value || null); }}
                  className="w-full max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="">자동</option>
                  {savedEnMissing && <option value={s.voiceUri ?? ''}>선택한 음성(기기에서 감지 안 됨)</option>}
                  {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voiceLabel(voice)}</option>)}
                </select>
                <button type="button" className={pill} aria-label={`${lang} 음성 들어보기`} onClick={() => { clearPreview(); speak(PREVIEW_SAMPLE[LANG.code] ?? PREVIEW_SAMPLE.en); }}>
                  <Icon name="speaker" size={16} /> 들어보기
                </button>
              </div>
            </Row>
          )}
          <Row label="플래시카드 자동 재생" description={`플래시카드에서 카드가 바뀌면 ${lang} 음성을 한 번 들려줘요.`}>
            <Toggle label="플래시카드 자동 재생" on={s.flashcardAutoPlay} onClick={() => s.toggle('flashcardAutoPlay')} />
          </Row>
        </Card>

        <details className={advanced}>
          <summary className="cursor-pointer font-semibold">고급: 두 사람 목소리 · 기기 음성 설치</summary>
          <div className="mt-3 space-y-3">
            <Card className="divide-y divide-slate-200">
              {s.voiceMode === 'recorded' ? (
                <Row label="두 사람 목소리 구분" description={LANG.recordedSingleVoice ? '녹음 음성은 대화의 A와 B를 같은 목소리로 들려줘요.' : '녹음 음성은 대화의 A와 B를 서로 다른 목소리로 들려줘요.'}>
                  <span className="text-sm text-slate-500">{LANG.recordedSingleVoice ? '한 목소리' : '항상 구분'}</span>
                </Row>
              ) : voices.length > 1 ? (
                <>
                  <Row label="두 사람 목소리 구분" description="대화의 B 대사를 A와 다른 목소리로 읽어요. '한 목소리'를 고르면 A와 B를 같은 목소리로 읽어요." stack>
                    <Segmented<'split' | 'single'>
                      value={s.deviceAB ? 'split' : 'single'}
                      options={[{ v: 'split', l: '구분(권장)' }, { v: 'single', l: '한 목소리' }]}
                      onChange={(value) => { clearPreview(); s.setDeviceAB(value === 'split'); }}
                    />
                  </Row>
                  {s.deviceAB && (
                    <Row label="B 목소리 고르기" stack description="자동은 A와 다른 목소리를 골라요.">
                      <div className="flex w-full max-w-full flex-col items-stretch gap-2 sm:max-w-64">
                        <select aria-label="대화 B 화자 음성 선택" value={s.voiceUriB ?? ''}
                          onChange={(event) => { clearPreview(); s.setVoiceUriB(event.target.value || null); }}
                          className="w-full max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                          <option value="">자동(다른 목소리)</option>
                          {savedBEnMissing && <option value={s.voiceUriB ?? ''}>선택한 음성(기기에서 감지 안 됨)</option>}
                          {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voiceLabel(voice)}</option>)}
                        </select>
                        <button type="button" className={pill} aria-label="대화 B 화자 음성 들어보기" onClick={() => { clearPreview(); void speakDialogueB(PREVIEW_SAMPLE[LANG.code] ?? PREVIEW_SAMPLE.en); }}>
                          <Icon name="speaker" size={16} /> 들어보기
                        </button>
                      </div>
                    </Row>
                  )}
                </>
              ) : (
                <Row label="두 사람 목소리 구분" description={voices.length === 0 ? `이 기기에는 ${lang} 음성이 없어 녹음 음원으로 A와 B를 구분해 들려줘요.` : `이 기기에는 ${lang} 목소리가 1개뿐이라 A와 B를 같은 목소리로 읽어요.`}>
                  <span className="text-sm text-slate-500">{voices.length === 0 ? '녹음 음원' : '한 목소리'}</span>
                </Row>
              )}
            </Card>
            <VoiceSetupCard voices={voices} locale={LANG.locale} languageLabel={LANG.nameKo} externalUrl={externalUrl} onRefresh={refreshVoices} />
            <VoiceHelp externalUrl={externalUrl} />
          </div>
        </details>
      </section>

      <section id="korean-voice-settings" aria-labelledby="korean-voice-title" ref={koreanSection} tabIndex={-1} className="scroll-mt-20">
        <SectionHeader title="한국어 뜻 읽기" subtitle={`교재 전체 듣기·10분 데일리는 ${lang} → 한국어, 편하게 듣기는 한국어 → ${lang} 순서로 읽어요.`} />
        <Card className="divide-y divide-slate-200">
          <Row label="교재 전체 듣기에서" description="대화·핵심 문장·단어를 전체 듣기할 때 한국어 뜻도 읽어요.">
            <Toggle label="교재 전체 듣기 한국어 뜻 읽기" on={s.readKoreanInLessons} onClick={() => s.toggle('readKoreanInLessons')} />
          </Row>
          <Row label="10분 데일리·편하게 듣기에서" description="데일리의 따라 말하기 단계에서는 한국어 뜻을 읽지 않아요.">
            <Toggle label="학습 중 한국어 뜻 읽기" on={s.readKoreanInPractice} onClick={() => s.toggle('readKoreanInPractice')} />
          </Row>
          <Row label={`한국어 속도: ${s.koreanRate.toFixed(2)}×`}>
            <input type="range" {...PLAYBACK_RATE_RANGE} value={s.koreanRate} className="h-6 w-36 max-w-full accent-brand" aria-label="한국어 속도"
              onChange={(event) => s.setKoreanRate(event.currentTarget.valueAsNumber)} />
          </Row>
          <Row label="한국어 목소리 고르기" stack description={koreanVoices.length ? (isIOS() ? 'iPhone은 웹에서 언어당 목소리 1개만 보여요.' : '이 기기에서 쓸 수 있는 한국어 목소리예요.') : '이 기기에서 한국어 음성을 찾지 못했어요. 기기 설정에서 한국어 음성팩을 설치해 주세요.'}>
            <div className="flex w-full max-w-full flex-col items-stretch gap-2 sm:max-w-64">
              <select aria-label="한국어 음성 선택" value={s.koreanVoiceUri ?? ''}
                onChange={(event) => { clearPreview(); s.setKoreanVoiceUri(event.target.value || null); }}
                className="w-full max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">자동</option>
                {savedKoMissing && <option value={s.koreanVoiceUri ?? ''}>선택한 음성(기기에서 감지 안 됨)</option>}
                {koreanVoices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voiceLabel(voice)}</option>)}
              </select>
              <button type="button" className={pill} aria-label="한국어 음성 들어보기" onClick={() => void previewKorean()}>
                <Icon name="speaker" size={16} /> 들어보기
              </button>
            </div>
          </Row>
        </Card>
        {previewNotice && <p role="status" className="mt-2 text-sm text-slate-600">{previewNotice}</p>}
        {!koreanVoices.length && <div className="mt-2"><VoiceSetupCard voices={koreanVoices} locale="ko-KR" languageLabel="한국어" externalUrl={externalUrl} onRefresh={refreshVoices} /></div>}
      </section>

      <section>
        <SectionHeader title="화면" />
        <Card className="divide-y divide-slate-200">
          <Row label="글자 크기" stack>
            <Segmented<string>
              value={s.fontSize}
              options={[{ v: 'md', l: '보통' }, { v: 'lg', l: '크게' }, { v: 'xl', l: '아주 크게' }]}
              onChange={(value) => s.setFontSize(value as typeof s.fontSize)}
            />
          </Row>
          <Row label="화면 색" stack>
            <Segmented<string>
              value={s.theme}
              options={THEMES.map((value) => ({ v: value, l: value === 'light' ? '밝게' : value === 'sepia' ? '종이색' : value === 'dark' ? '어둡게' : '기기 설정' }))}
              onChange={(value) => s.setTheme(value as typeof s.theme)}
            />
          </Row>
          <Row label="눈 편하게(파란빛 줄이기)" description="화면에 따뜻한 색을 덧입혀요." stack>
            <Segmented<string>
              value={String(s.blueLight)}
              options={[{ v: '0', l: '끄기' }, { v: '1', l: '약하게' }, { v: '2', l: '보통' }, { v: '3', l: '강하게' }]}
              onChange={(value) => s.setBlueLight(Number(value) as typeof s.blueLight)}
            />
          </Row>
        </Card>
      </section>

      <section>
        <SectionHeader title="글자 표시" subtitle="교재 화면에 무엇을 보여 줄지 골라요." />
        <Card className="divide-y divide-slate-200">
          <Row label={`${lang} 문장`}>
            <Toggle label={`${lang} 표시`} on={s.showTarget} onClick={() => s.toggle('showTarget')} />
          </Row>
          {LANG.dialogueReading && (
            <Row label={`대화 발음 (${LANG.readingLabel})`} description="대화 문장에 발음을 함께 보여줘요.">
              <Toggle label={`본문 발음 (${LANG.readingLabel})`} on={s.showDialogueReading} onClick={() => s.toggle('showDialogueReading')} />
            </Row>
          )}
          {LANG.dialogueReading && s.showDialogueReading && (
            <Row label="레벨이 오르면 발음 줄이기" description="1·2레벨은 발음을 보이고, 3레벨은 줄을 눌러야 보이고, 4레벨은 숨겨요.">
              <Toggle label="수준별 발음 줄이기" on={s.fadeReading} onClick={() => s.toggle('fadeReading')} />
            </Row>
          )}
          <Row label={LANG.dialogueReading ? `단어 발음 (${LANG.readingLabel})` : `발음 (${LANG.readingLabel})`} description="단어장·단어 카드·플래시카드에 발음을 보여줘요.">
            <Toggle label={LANG.dialogueReading ? `단어 발음 (${LANG.readingLabel})` : `발음 표시 (${LANG.readingLabel})`} on={s.showIpa} onClick={() => s.toggle('showIpa')} />
          </Row>
          <Row label="한국어 뜻">
            <Toggle label="한글 표시" on={s.showKo} onClick={() => s.toggle('showKo')} />
          </Row>
        </Card>
      </section>

      <section>
        <SectionHeader title="인터넷 없이 듣기" subtitle="녹음 음원을 기기에 저장해 두면 인터넷 없이도 들어요." />
        <Card className="divide-y divide-slate-200">
          <div className="p-4"><OfflineStatus /></div>
          {!offlineUnsupported && (
            <>
              <Row label="녹음 음원 저장" description="녹음 음성을 고르면 전체 음원을 자동으로 받아요. 기기 음성으로 바꾸면 받기를 멈춰요.">
                <span className="text-sm text-slate-500">{s.voiceMode === 'recorded' ? (s.autoDownload ? '자동 저장' : '일시 중지') : '사용 안 함'}</span>
              </Row>
              <Row label="Wi-Fi에서만 받기" description="모바일 데이터를 아끼려면 켜 두세요.">
                <Toggle label="Wi-Fi에서만 음원 받기" on={s.wifiOnlyDownloads} onClick={() => s.setWifiOnlyDownloads(!s.wifiOnlyDownloads)} />
              </Row>
            </>
          )}
        </Card>
        {!offlineUnsupported && (
          <details className={advanced}>
            <summary className="cursor-pointer font-semibold">음원 전체 받기·지우기</summary>
            <div className="mt-3"><OfflineAudioSettings /></div>
          </details>
        )}
      </section>

      <section>
        <SectionHeader title="기록 백업" subtitle="기록은 이 기기 안에만 저장돼요. 기기를 바꾸기 전에 백업해 두세요." />
        <Card className="p-4 space-y-3">
          <BackupSettings />
        </Card>
        <h3 className={subhead}>저장 공간</h3>
        <Card className="p-4 space-y-3">
          {storage ? (
            <>
              <p className="text-sm">이 앱이 쓰는 공간 <b>{storage.usage}</b> <span className="text-slate-500">(쓸 수 있는 {storage.quota} 중 {storage.percent}%)</span></p>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-brand" style={{ width: `${storage.audioPercent}%` }} />
                <div className="h-full bg-slate-400" style={{ width: `${Math.max(0, storage.percent - storage.audioPercent)}%` }} />
              </div>
              <ul className="space-y-1 text-sm text-slate-600">
                <li className="flex items-center gap-2"><span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-brand" /> 녹음 음원 <b className="ml-auto text-slate-900">{storage.audio}</b></li>
                <li className="flex items-center gap-2"><span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-slate-400" /> 앱·교재·기타 <b className="ml-auto text-slate-900">{storage.other}</b></li>
              </ul>
            </>
          ) : <p className="text-sm text-slate-500">이 브라우저는 저장 공간 정보를 알려 주지 않아요.</p>}
          <p className="text-xs text-slate-500">녹음 음원은 위 '인터넷 없이 듣기 → 음원 전체 받기·지우기'에서 지울 수 있어요.</p>
        </Card>
      </section>

      <section>
        <SectionHeader title="정보" />
        <Card className="p-4 space-y-3">
          <AppUpdate />
          {basic && (
            <div className="space-y-2">
              <p className="text-xs text-slate-500">오래된 Android·Chrome이라 교재·듣기 위주의 기본 기능으로 실행 중이에요. 설치한 앱이 바로 닫히면 아래 방법을 써 주세요.</p>
              <div className="flex flex-wrap gap-2">
                <a className="inline-block rounded-full border border-brand px-3 py-2 font-semibold text-brand" href={`${import.meta.env.BASE_URL}browser.html#/`}>브라우저 호환 모드 열기</a>
                <a className="inline-block rounded-full border border-brand px-3 py-2 font-semibold text-brand" href={openInChromeUrl(`${window.location.origin}${import.meta.env.BASE_URL}`)}>Chrome에서 열고 다시 설치</a>
              </div>
            </div>
          )}
        </Card>
        <Card className="mt-3 divide-y divide-slate-200">
          <Link to="/help" className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="inline-flex items-center gap-2"><Icon name="help" size={16} className="text-brand" /> 도움말 · 소리가 안 날 때</span>
            <Icon name="chevronRight" size={16} className="text-slate-400" />
          </Link>
          {reportUrl && (
            <a href={reportUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="inline-flex items-center gap-2"><Icon name="flag" size={16} className="text-brand" /> 틀린 표현·오류 알려주기</span>
              <Icon name="chevronRight" size={16} className="text-slate-400" />
            </a>
          )}
          <button type="button" onClick={() => window.dispatchEvent(new Event('open-install-guide'))} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
            <span className="inline-flex items-center gap-2"><Icon name="download" size={16} className="text-brand" /> 앱 설치 안내 다시 보기</span>
            <Icon name="chevronRight" size={16} className="text-slate-400" />
          </button>
          <Link to="/series" className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="inline-flex items-center gap-2"><Icon name="map" size={16} className="text-brand" /> Speak 시리즈 · 다른 언어 앱</span>
            <Icon name="chevronRight" size={16} className="text-slate-400" />
          </Link>
          <Link to="/settings/about" className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="inline-flex items-center gap-2"><Icon name="help" size={16} className="text-brand" /> 앱 정보 · 라이선스</span>
            <Icon name="chevronRight" size={16} className="text-slate-400" />
          </Link>
        </Card>
      </section>

      <section>
        <SectionHeader title="초기화" subtitle="되돌릴 수 없어요. 필요하면 먼저 백업하세요." />
        <Card className="divide-y divide-red-100 border-red-200">
          <button type="button" onClick={() => { if (window.confirm('화면·소리·표시 설정만 기본값으로 되돌릴까요? 학습 진도와 기록은 그대로 남아요.')) s.resetSettings(); }} className="w-full px-4 py-3 text-left text-sm">
            <b className="block text-red-700">설정만 초기화</b>
            <span className="text-xs text-slate-500">학습 기록은 그대로 두고 설정만 처음 값으로 돌려요.</span>
          </button>
          <button type="button" onClick={resetProgress} className="w-full px-4 py-3 text-left text-sm">
            <b className="block text-red-700">학습 기록 모두 지우기</b>
            <span className="text-xs text-slate-500">진도·이해도·복습 목록·플래시카드 기록을 지워요.</span>
          </button>
        </Card>
      </section>

      <p className="pb-4 text-center text-xs text-slate-400">@@APP_NAME@@ · @@VOLUMES@@권 @@LESSONS@@과</p>
    </main>
  );
}

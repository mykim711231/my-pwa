import { LANG } from '../lang/config';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { speak, speakKorean, stopSpeak } from '../lib/tts';
import { useProgressStore } from '../stores/useProgressStore';
import { useReviewStore } from '../stores/useReviewStore';
import { useFlashcardStore } from '../stores/useFlashcardStore';
import { PLAYBACK_RATE_RANGE, STUDY_LEVELS, THEMES, useSettingsStore } from '../stores/useSettingsStore';
import { LEVEL_NAMES } from '../lib/contentLoader';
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
  const [storage, setStorage] = useState<{ usage: string; quota: string; percent: number } | null>(null);
  const previewRequest = useRef(0);
  const koreanSection = useRef<HTMLElement>(null);
  const { hash } = useLocation();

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
    void navigator.storage.estimate().then(({ usage = 0, quota = 0 }) => {
      setStorage({
        usage: `${(usage / 1_000_000).toFixed(1)} MB`,
        quota: `${(quota / 1_000_000).toFixed(1)} MB`,
        percent: quota ? Math.min(100, Math.round(usage * 100 / quota)) : 0,
      });
    }).catch(() => undefined);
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
    useProgressStore.setState({ done: {}, dailyDone: {}, mastered: {}, days: {}, last: null, sentenceMarks: {} });
    useReviewStore.getState().clear();
    useFlashcardStore.setState({ cards: {} });
  };

  return (
    <main className="p-4 space-y-2">
      <h1 className="text-xl font-bold">설정</h1>

      <section>
        <SectionHeader title="화면" />
        <Card className="divide-y divide-slate-200">
          <Row label="화면 테마" description="라이트·세피아·다크·시스템 중에서 고릅니다." stack>
            <Segmented<string>
              value={s.theme}
              options={THEMES.map((value) => ({ v: value, l: value === 'light' ? '라이트' : value === 'sepia' ? '세피아' : value === 'dark' ? '다크' : '시스템' }))}
              onChange={(value) => s.setTheme(value as typeof s.theme)}
            />
          </Row>
          <Row label="글자 크기" description="화면 전체의 글자 크기예요." stack>
            <Segmented<string>
              value={s.fontSize}
              options={[{ v: 'md', l: '보통' }, { v: 'lg', l: '크게' }, { v: 'xl', l: '아주 크게' }]}
              onChange={(value) => s.setFontSize(value as typeof s.fontSize)}
            />
          </Row>
          <Row label="@@LANG_KO@@ 표시" description="@@LANG_KO@@ 문장을 보여줍니다.">
            <Toggle label="@@LANG_KO@@ 표시" on={s.showTarget} onClick={() => s.toggle('showTarget')} />
          </Row>
          {LANG.dialogueReading && (
            <Row label={`본문 발음 (${LANG.readingLabel})`} description="대화 문장 위·아래에 발음을 보여줍니다.">
              <Toggle label={`본문 발음 (${LANG.readingLabel})`} on={s.showDialogueReading} onClick={() => s.toggle('showDialogueReading')} />
            </Row>
          )}
          {LANG.dialogueReading && (
            <Row label="수준별 발음 줄이기" description="1·2레벨은 발음을 보이고, 3레벨은 줄마다 눌러서 보고, 4레벨은 숨겨요. 단어 발음은 그대로예요.">
              <Toggle label="수준별 발음 줄이기" on={s.fadeReading} onClick={() => s.toggle('fadeReading')} />
            </Row>
          )}
          <Row label={LANG.dialogueReading ? `단어 발음 (${LANG.readingLabel})` : `발음 표시 (${LANG.readingLabel})`} description="단어장·단어 시트·플래시카드에서 단어의 발음을 보여줍니다.">
            <Toggle label={LANG.dialogueReading ? `단어 발음 (${LANG.readingLabel})` : `발음 표시 (${LANG.readingLabel})`} on={s.showIpa} onClick={() => s.toggle('showIpa')} />
          </Row>
          <Row label="의미단위 표시" description="문장을 이해하기 좋은 의미 덩어리로 나누어 표시해요.">
            <Toggle label="의미단위 표시" on={s.showChunks} onClick={() => s.toggle('showChunks')} />
          </Row>
          <Row label="한글 표시" description="한국어 뜻을 함께 보여줍니다.">
            <Toggle label="한글 표시" on={s.showKo} onClick={() => s.toggle('showKo')} />
          </Row>
          <Row label="청색광 차단" description="화면 전체에 따뜻한 색을 덧입혀 파란빛을 줄여요." stack>
            <Segmented<string>
              value={String(s.blueLight)}
              options={[{ v: '0', l: '끄기' }, { v: '1', l: '약하게' }, { v: '2', l: '보통' }, { v: '3', l: '강하게' }]}
              onChange={(value) => s.setBlueLight(Number(value) as typeof s.blueLight)}
            />
          </Row>
          <Row label="재생 중 화면 꺼짐 방지" description="듣기 학습 중 화면이 자동으로 꺼지지 않게 해요.">
            <Toggle label="화면 꺼짐 방지" on={s.keepAwake} onClick={() => s.setKeepAwake(!s.keepAwake)} />
          </Row>
        </Card>
      </section>

      <section>
        <SectionHeader title="학습" subtitle="홈에 표시되는 진도와 오늘의 데일리 추천 기준이에요." />
        <Card className="divide-y divide-slate-200">
          <Row label="내 레벨" stack>
            <Segmented<string>
              grid
              value={String(s.level)}
              options={STUDY_LEVELS.filter((level) => level !== 0).map((level) => ({ v: String(level), l: LEVEL_NAMES[level] }))}
              onChange={(value) => s.setLevel(Number(value) as typeof s.level)}
            />
          </Row>
        </Card>
      </section>

      <section>
        <SectionHeader title="플래시카드" subtitle="카드 학습 중 음성 동작을 설정해요." />
        <Card>
          <Row label="자동 음성 재생" description="카드가 바뀌면 자동으로 @@LANG_KO@@ 음성이 한 번 재생돼요.">
            <Toggle label="자동 음성 재생" on={s.flashcardAutoPlay} onClick={() => s.toggle('flashcardAutoPlay')} />
          </Row>
        </Card>
      </section>

      <section>
        <SectionHeader title="음성 재생 방식" subtitle="기기 음성과 녹음 음성 중에서 고릅니다." />
        <Card className="divide-y divide-slate-200">
          <Row label="재생 방식" description="기기 음성을 오프라인에서 쓰려면 스마트폰에 @@LANG_KO@@ 음성팩이 설치되어 있어야 해요." stack>
            <Segmented<'device' | 'recorded'>
              value={s.voiceMode}
              options={[{ v: 'device', l: '기기 음성' }, { v: 'recorded', l: '녹음 음성' }]}
              onChange={(mode) => { stopSpeak(); s.setVoiceMode(mode); }}
            />
          </Row>
          {s.voiceMode === 'recorded' ? (
            <Row label="화자 분리" description="녹음 음성은 A Ava(여성) / B Andrew(남성) 화자로 분리해 재생해요.">
              <span className="text-sm text-slate-500">A Ava · B Andrew</span>
            </Row>
          ) : voices.length > 1 ? (
            <Row label="화자 분리" description="B 대사를 A와 다른 목소리로 재생해요. 단일 음성을 고르면 B도 A 음성으로 재생해요." stack>
              <Segmented<'split' | 'single'>
                value={s.deviceAB ? 'split' : 'single'}
                options={[{ v: 'split', l: '화자 분리(권장)' }, { v: 'single', l: '단일 음성' }]}
                onChange={(value) => { clearPreview(); s.setDeviceAB(value === 'split'); }}
              />
            </Row>
          ) : (
            <Row label="화자 분리" description="이 기기에서는 @@LANG_KO@@ 음성이 1개뿐이라 B도 A와 같은 음성으로 재생해요.">
              <span className="text-sm text-slate-500">A 음성으로 재생</span>
            </Row>
          )}
        </Card>
        <p className="mt-2 px-1 text-xs text-slate-500">기기 음성은 화자 분리를 고르면 A와 다른 @@LANG_KO@@ 음성을 B에 자동 배정하고, 다른 음성이 없으면 A로 재생해요. 단일 음성을 고르면 B도 A 음성으로 재생합니다. 녹음 음성은 항상 준비된 A/B 음원으로 화자를 분리해 재생합니다.</p>
      </section>

      <section>
        <SectionHeader title="음성 (TTS)" subtitle="선택한 기기·온라인 음성으로 읽어 줘요." />
        <Card className="divide-y divide-slate-200">
          <Row label={`속도: ${s.rate.toFixed(2)}×`} description="처음 배울 때는 0.80× 정도를 권해요.">
            <input type="range" {...PLAYBACK_RATE_RANGE} value={s.rate} className="h-6 w-36 max-w-full accent-brand" aria-label="@@LANG_KO@@ 속도"
              onChange={(event) => s.setRate(event.currentTarget.valueAsNumber)} />
          </Row>
          <Row label={`TTS 음량: ${Math.round(s.ttsVolume * 100)}%`} description="기기 음성과 녹음 음성에 함께 적용돼요.">
            <input type="range" min={0.3} max={1} step={0.05} value={s.ttsVolume} className="h-6 w-36 max-w-full accent-brand" aria-label="TTS 음량"
              onChange={(event) => s.setTtsVolume(event.currentTarget.valueAsNumber)} />
          </Row>
          <Row label="음성 미리 듣기">
            <button type="button" className={pill} onClick={() => { clearPreview(); speak('Could I get a latte?'); }}>
              <Icon name="speaker" size={16} /> 들어보기
            </button>
          </Row>
          <Row label="@@LANG_KO@@ 음성 선택" stack description={voices.length ? `기기 음성은 오프라인 사용 가능 여부가 음성팩에 따라 달라요.${isIOS() ? ' iPhone은 웹에서 언어당 음성 1개만 제공돼요. 더 자연스러운 음성은 녹음 음성을 사용하세요.' : ''}` : '@@LANG_KO@@ 음성이 보이지 않으면 스마트폰의 음성 설정에서 @@LANG_KO@@ 음성팩을 설치해 주세요.'}>
            <select aria-label="@@LANG_KO@@ 음성 선택" value={s.voiceUri ?? ''} disabled={s.voiceMode !== 'device'}
              onChange={(event) => { clearPreview(); s.setVoiceUri(event.target.value || null); }}
              className="w-full max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-40 sm:max-w-64">
              <option value="">자동</option>
              {savedEnMissing && <option value={s.voiceUri ?? ''}>선택한 음성(기기에서 감지 안 됨)</option>}
              {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voiceLabel(voice)}</option>)}
            </select>
          </Row>
          {s.voiceMode === 'recorded' ? (
            <Row label="대화 B 화자 음성" description="녹음 음성은 항상 B 대사를 준비된 B 음원으로 재생해요.">
              <span className="text-sm text-slate-500">B 음원으로 재생</span>
            </Row>
          ) : (!s.deviceAB || voices.length <= 1 ? (
            <Row label="대화 B 화자 음성" description={voices.length <= 1 ? '이 기기에서는 @@LANG_KO@@ 음성이 1개뿐이라 B도 A와 같은 음성으로 재생해요.' : '단일 음성 모드라 B 대사도 A와 같은 @@LANG_KO@@ 음성으로 재생해요.'}>
              <span className="text-sm text-slate-500">A 음성으로 재생</span>
            </Row>
          ) : (
            <Row label="대화 B 화자 음성" stack description="B 화자에게 A와 다른 @@LANG_KO@@ 기기 음성을 배정해요. 자동은 A와 다른 음성을 고르고, 없으면 A로 재생해요.">
              <select aria-label="대화 B 화자 음성 선택" value={s.voiceUriB ?? ''}
                onChange={(event) => { clearPreview(); s.setVoiceUriB(event.target.value || null); }}
                className="w-full max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm sm:max-w-64">
                <option value="">자동(다른 음성)</option>
                {savedBEnMissing && <option value={s.voiceUriB ?? ''}>선택한 음성(기기에서 감지 안 됨)</option>}
                {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voiceLabel(voice)}</option>)}
              </select>
            </Row>
          ))}
        </Card>
        <div className="mt-2"><VoiceSetupCard voices={voices} locale={LANG.locale} languageLabel={LANG.nameKo} externalUrl={externalUrl} onRefresh={refreshVoices} /></div>
      </section>

      <VoiceHelp externalUrl={externalUrl} />

      <section id="korean-voice-settings" aria-labelledby="korean-voice-title" ref={koreanSection} tabIndex={-1} className="scroll-mt-20">
        <SectionHeader title="한국어 뜻 읽기" subtitle="원문과 한국어 뜻을 설정한 순서로 읽어요." />
        <Card className="divide-y divide-slate-200">
          <Row label="교재 전체 듣기" description="대화·핵심 문장·단어를 전체 듣기할 때 한국어 뜻을 읽어요.">
            <Toggle label="교재 전체 듣기 한국어 뜻 읽기" on={s.readKoreanInLessons} onClick={() => s.toggle('readKoreanInLessons')} />
          </Row>
          <Row label="10분 데일리·편하게 듣기" description="원문과 한국어 뜻을 읽어요. 데일리의 따라 말하기 단계에서는 원문만 나와요.">
            <Toggle label="학습 중 한국어 뜻 읽기" on={s.readKoreanInPractice} onClick={() => s.toggle('readKoreanInPractice')} />
          </Row>
          <Row label="읽기 순서" description="원문과 한국어 뜻을 읽는 순서예요. 한국어 뜻 읽기가 켜져 있을 때만 적용됩니다.">
            <div className="inline-flex overflow-hidden rounded-full border border-slate-300 text-sm">
              <button type="button" aria-pressed={s.koOrder === 'after'} disabled={!s.readKoreanInLessons && !s.readKoreanInPractice} onClick={() => s.setKoOrder('after')}
                className={`px-3 py-1.5 font-semibold disabled:opacity-40 ${s.koOrder === 'after' ? 'bg-brand text-white' : 'bg-white text-slate-600'}`}>원문 → 한국어</button>
              <button type="button" aria-pressed={s.koOrder === 'before'} disabled={!s.readKoreanInLessons && !s.readKoreanInPractice} onClick={() => s.setKoOrder('before')}
                className={`border-l border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40 ${s.koOrder === 'before' ? 'bg-brand text-white' : 'bg-white text-slate-600'}`}>한국어 → 원문</button>
            </div>
          </Row>
          <Row label={`한국어 속도 ${s.koreanRate.toFixed(2)}×`} description="처음 배울 때는 0.80× 정도를 권해요.">
            <input type="range" {...PLAYBACK_RATE_RANGE} value={s.koreanRate} className="h-6 w-36 max-w-full accent-brand" aria-label="한국어 속도"
              onChange={(event) => s.setKoreanRate(event.currentTarget.valueAsNumber)} />
          </Row>
          <Row label="한국어 음성 선택" stack description={koreanVoices.length ? `Google 한국어·온라인 음성도 선택할 수 있어요.${isIOS() ? ' iPhone은 웹에서 언어당 음성 1개만 제공돼요. 더 자연스러운 음성은 녹음 음성을 사용하세요.' : ''}` : '한국어 음성이 보이지 않으면 스마트폰의 음성 설정에서 한국어 음성팩을 설치해 주세요.'}>
            <select aria-label="한국어 음성 선택" value={s.koreanVoiceUri ?? ''}
              onChange={(event) => { clearPreview(); s.setKoreanVoiceUri(event.target.value || null); }}
              className="w-full max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm sm:max-w-64">
              <option value="">자동</option>
              {savedKoMissing && <option value={s.koreanVoiceUri ?? ''}>선택한 음성(기기에서 감지 안 됨)</option>}
              {koreanVoices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voiceLabel(voice)}</option>)}
            </select>
          </Row>
          <Row label="음성 미리 듣기">
            <button type="button" className={pill} onClick={() => void previewKorean()}>
              <Icon name="speaker" size={16} /> 한국어 미리 듣기
            </button>
          </Row>
        </Card>
        <div className="mt-2"><VoiceSetupCard voices={koreanVoices} locale="ko-KR" languageLabel="한국어" externalUrl={externalUrl} onRefresh={refreshVoices} /></div>
        {previewNotice && <p role="status" className="mt-2 text-sm text-slate-600">{previewNotice}</p>}
      </section>

      <section>
        <SectionHeader title="앱 업데이트" subtitle="기존에 설치한 앱에서 계속 사용해요." />
        <Card className="p-4 space-y-3">
          <AppUpdate />
          <p className="text-sm">
            현재 사용 모드: <b>{basic ? '기본 학습' : '전체 기능'}</b>
          </p>
          <p className="text-xs text-slate-500">구형 Android·Chrome에서는 교재·듣기 위주의 기본 학습 모드로 실행해요.</p>
          <a className="inline-block rounded-full border border-brand px-3 py-2 font-semibold text-brand" href={`${import.meta.env.BASE_URL}browser.html#/`}>브라우저 호환 모드 열기</a>
            <a className="ml-2 inline-block rounded-full border border-brand px-3 py-2 font-semibold text-brand" href={openInChromeUrl(`${window.location.origin}${import.meta.env.BASE_URL}`)}>Chrome에서 열고 다시 설치</a>
        </Card>
      </section>

      <section>
        <SectionHeader title="자동 설치·오프라인 저장" subtitle="전권 교재와 음원을 저장해 두고 오프라인에서도 들어요." />
        <Card className="divide-y divide-slate-200 mb-3">
          <div className="p-4"><OfflineStatus /></div>
          {s.voiceMode === 'recorded' ? (
            <Row label="녹음 음원 자동 저장" description="녹음 음성을 사용할 때 전체 음원을 받아 두고 중단되면 이어받아요.">
              <Toggle label="녹음 음원 자동 저장" on={s.autoDownload} onClick={() => s.setAutoDownload(!s.autoDownload)} />
            </Row>
          ) : <Row label="녹음 음원 자동 저장" description="기기 음성 사용 중에는 받지 않아요."><span className="text-sm text-slate-500">사용 안 함</span></Row>}
          <Row label="Wi-Fi에서만 음원 받기" description="모바일 데이터 사용을 줄이고 Wi-Fi에서만 오프라인 음원을 받아요.">
            <Toggle label="Wi-Fi에서만 음원 받기" on={s.wifiOnlyDownloads} onClick={() => s.setWifiOnlyDownloads(!s.wifiOnlyDownloads)} />
          </Row>
        </Card>
        <SectionHeader title="권별 녹음 음원" subtitle="필요한 권만 골라 저장할 수 있어요." />
        <OfflineAudioSettings />
      </section>

      <section>
        <SectionHeader title="학습 진행상황 백업" subtitle="진도·형광펜·설정을 파일로 저장하거나 복원해요." />
        <Card className="p-4 space-y-3">
          <p className="text-sm text-slate-500">이 앱은 서버가 없어 기록이 이 기기 안에만 저장됩니다.</p>
          <BackupSettings />
          <button type="button" onClick={resetProgress} className="rounded-full border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700">진도 초기화</button>
        </Card>
      </section>

      <section>
        <SectionHeader title="저장 공간" subtitle="용량이 부족할 때만 캐시를 비우세요." />
        <Card className="p-4 space-y-3">
          {storage ? (
            <>
              <p className="text-sm">사용 중 <b>{storage.usage}</b> / 할당 <b>{storage.quota}</b> <span className="text-slate-500">({storage.percent}%)</span></p>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-brand" style={{ width: `${storage.percent}%` }} /></div>
            </>
          ) : <p className="text-sm text-slate-500">브라우저가 저장 공간 정보를 제공하지 않아요.</p>}
          <p className="text-xs text-slate-500">음원은 위의 오프라인 음원에서 관리할 수 있어요.</p>
        </Card>
      </section>

      <section>
        <SectionHeader title="정보" />
        <Card className="divide-y divide-slate-200">
          <Link to="/settings/about" className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="inline-flex items-center gap-2"><Icon name="help" size={16} className="text-brand" /> 앱 정보 · 라이선스</span>
            <Icon name="chevronRight" size={16} className="text-slate-400" />
          </Link>
          <Link to="/help" className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="inline-flex items-center gap-2"><Icon name="help" size={16} className="text-brand" /> 도움말 · 설치·음성 안내</span>
            <Icon name="chevronRight" size={16} className="text-slate-400" />
          </Link>
          <button type="button" onClick={() => window.dispatchEvent(new Event('open-install-guide'))} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
            <span className="inline-flex items-center gap-2"><Icon name="download" size={16} className="text-brand" /> 앱 설치 안내 다시 보기</span>
            <Icon name="chevronRight" size={16} className="text-slate-400" />
          </button>
          <button type="button" onClick={() => { if (window.confirm('화면·음성·학습 설정만 기본값으로 되돌릴까요? 학습 진도와 기록은 유지됩니다.')) s.resetSettings(); }} className="w-full px-4 py-3 text-left text-sm font-semibold text-red-700">
            설정만 초기화
          </button>
        </Card>
      </section>

      <div className="text-center text-xs text-slate-400">
        <p>@@APP_NAME@@ · @@VOLUMES@@권 @@LESSONS@@과</p>
        <Link to="/path" className="text-brand underline">학습 경로로</Link>
      </div>
    </main>
  );
}

import { LANG } from '../lang/config';
import { isStandalone } from './inapp';

export type SeriesApp = {
  name: string; id: string; langKo: string;
  /** 대표 표준(지역·표준어 기준) */ standard: string;
  /** 발음 표기 방식 */ reading: string;
  /** 기기 음성 로케일(표시용) */ ttsLocale: string;
  /** Windows 설정에서 추가할 언어 이름 */ windowsLang: string;
  /** Windows 음성 로케일 */ windowsLocale: string;
};

/** Speak 시리즈 앱 목록(영어 EngSpeak 등 기존 앱 제외). 앱이 늘면 이 목록만 갱신한다. 모든 앱이 같은 출처의 `/앱이름/` 경로에 배포된다. */
export const SERIES: readonly SeriesApp[] = [
  {
    name: 'SpeakArabic', id: 'speakarabic', langKo: '아랍어',
    standard: '현대 표준 아랍어(MSA)', reading: '하라카트·로마자', ttsLocale: 'ar-SA', windowsLang: '아랍어(사우디아라비아)', windowsLocale: 'ar-SA',
  },
  {
    name: 'SpeakChinese', id: 'speakchinese', langKo: '중국어',
    standard: '본토 보통화', reading: '병음·성조', ttsLocale: 'zh-CN', windowsLang: '중국어 간체(중국)', windowsLocale: 'zh-CN',
  },
  {
    name: 'SpeakEnglish', id: 'speakenglish', langKo: '영어',
    standard: '미국 영어', reading: 'IPA', ttsLocale: 'en-US', windowsLang: '영어(미국)', windowsLocale: 'en-US',
  },
  {
    name: 'SpeakFrench', id: 'speakfrench', langKo: '프랑스어',
    standard: '프랑스 표준 프랑스어', reading: 'IPA', ttsLocale: 'fr-FR', windowsLang: '프랑스어(프랑스)', windowsLocale: 'fr-FR',
  },
  {
    name: 'SpeakGerman', id: 'speakgerman', langKo: '독일어',
    standard: '독일 표준 독일어', reading: 'IPA', ttsLocale: 'de-DE', windowsLang: '독일어(독일)', windowsLocale: 'de-DE',
  },
  {
    name: 'SpeakIndonesian', id: 'speakindonesian', langKo: '인도네시아어',
    standard: '표준 인도네시아어', reading: 'IPA', ttsLocale: 'id-ID', windowsLang: '인도네시아어(인도네시아)', windowsLocale: 'id-ID',
  },
  {
    name: 'SpeakJapanese', id: 'speakjapanese', langKo: '일본어',
    standard: '표준 일본어', reading: '히라가나 읽기', ttsLocale: 'ja-JP', windowsLang: '일본어(일본)', windowsLocale: 'ja-JP',
  },
  {
    name: 'SpeakRussian', id: 'speakrussian', langKo: '러시아어',
    standard: '표준 러시아어', reading: '강세·IPA', ttsLocale: 'ru-RU', windowsLang: '러시아어(러시아)', windowsLocale: 'ru-RU',
  },
  {
    name: 'SpeakSpanish', id: 'speakspanish', langKo: '스페인어',
    standard: '중립 라틴아메리카 스페인어', reading: '강세·IPA', ttsLocale: 'es-419 우선, 없으면 es-MX', windowsLang: '스페인어(멕시코)', windowsLocale: 'es-MX',
  },
  {
    name: 'SpeakThai', id: 'speakthai', langKo: '태국어',
    standard: '방콕 기준 표준 태국어', reading: '로마자·성조', ttsLocale: 'th-TH', windowsLang: '태국어(태국)', windowsLocale: 'th-TH',
  },
  {
    name: 'SpeakVietnamese', id: 'speakvietnamese', langKo: '베트남어',
    standard: '하노이 기준 표준 베트남어', reading: '성조·IPA', ttsLocale: 'vi-VN', windowsLang: '베트남어(베트남)', windowsLocale: 'vi-VN',
  },
];

export const isCurrentSeriesApp = (app: SeriesApp) => app.id === LANG.appId;
export const seriesUrl = (app: SeriesApp) => `${window.location.origin}/${app.name}/`;
// 아이콘·QR은 앱마다 public/series/에 내려받아 두어 오프라인에서도 보인다.
export const seriesIconUrl = (app: SeriesApp) => `${import.meta.env.BASE_URL}series/${app.id}.png`;
export const seriesQrUrl = (app: SeriesApp) => `${import.meta.env.BASE_URL}series/${app.id}-qr.svg`;

// 앱들은 같은 출처를 쓰므로 localStorage가 공유된다. 설치형으로 실행됐을 때만 표시를 남긴다.
// 앱을 삭제해도 표시는 남고, iOS 홈 화면 앱은 저장소가 Safari와 분리되어 반영되지 않는다. 그래서 "추정"으로만 쓴다.
const key = (id: string) => `speak-series-installed-${id}`;

export function markSeriesInstalled(): void {
  try {
    const mark = () => localStorage.setItem(key(LANG.appId), '1');
    if (isStandalone()) mark();
    window.addEventListener('appinstalled', mark, { once: true });
  } catch { /* 저장소를 쓸 수 없음 */ }
}

export function seemsInstalled(app: SeriesApp): boolean {
  try { return localStorage.getItem(key(app.id)) === '1'; } catch { return false; }
}

import { LANG } from '../lang/config';
import { isStandalone } from './inapp';

export type SeriesApp = { name: string; id: string; langKo: string };

/** Speak 시리즈 앱 목록(영어 EngSpeak 등 기존 앱 제외). 앱이 늘면 이 목록만 갱신한다. 모든 앱이 같은 출처의 `/앱이름/` 경로에 배포된다. */
export const SERIES: readonly SeriesApp[] = [
  { name: 'SpeakArabic', id: 'speakarabic', langKo: '아랍어' },
  { name: 'SpeakChinese', id: 'speakchinese', langKo: '중국어' },
  { name: 'SpeakEnglish', id: 'speakenglish', langKo: '영어' },
  { name: 'SpeakFrench', id: 'speakfrench', langKo: '프랑스어' },
  { name: 'SpeakGerman', id: 'speakgerman', langKo: '독일어' },
  { name: 'SpeakIndonesian', id: 'speakindonesian', langKo: '인도네시아어' },
  { name: 'SpeakJapanese', id: 'speakjapanese', langKo: '일본어' },
  { name: 'SpeakRussian', id: 'speakrussian', langKo: '러시아어' },
  { name: 'SpeakSpanish', id: 'speakspanish', langKo: '스페인어' },
  { name: 'SpeakThai', id: 'speakthai', langKo: '태국어' },
  { name: 'SpeakVietnamese', id: 'speakvietnamese', langKo: '베트남어' },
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

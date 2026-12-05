import { LANG } from '../lang/config';

/**
 * 오류 제보용 Google 폼(시리즈 공통 1개).
 * 폼에서 "미리 채워진 링크 가져오기"로 얻은 주소(…/viewform)와 항목 번호(entry.숫자)를 넣는다.
 * url이 비어 있으면 앱에서 제보 링크를 숨긴다.
 */
export const FEEDBACK_FORM = {
  // 제보 기능 잠시 끔. 다시 켜려면 url에 'https://docs.google.com/forms/d/e/1FAIpQLSd5Nc7GL63H0w1h4zvcoPnVDPkgqqGwbraKQy5A6jRmhIdRHA/viewform'를 넣는다.
  url: '',
  entries: { app: 'entry.592514968', place: 'entry.79488942', version: 'entry.1697682015' },
};

/** 앱 이름·화면 위치·버전을 미리 채운 제보 주소. 폼이 준비되지 않았으면 null. */
export function feedbackUrl(place = window.location.hash.replace(/^#/, '') || '/'): string | null {
  const { url, entries } = FEEDBACK_FORM;
  if (!url) return null;
  const query = new URLSearchParams({ usp: 'pp_url' });
  const fill: [string, string][] = [
    [entries.app, LANG.appName],
    [entries.place, place],
    [entries.version, `${__APP_VERSION__} · ${__APP_BUILD__}`],
  ];
  for (const [key, value] of fill) if (key) query.set(key, value);
  return `${url}?${query.toString()}`;
}

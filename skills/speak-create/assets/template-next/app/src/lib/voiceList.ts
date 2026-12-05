const NOVELTY = new Set([
  'Bubbles', 'Cellos', 'Wobble', 'Fred', 'Good News', 'Jester', 'Junior', 'Kathy',
  'Organ', 'Superstar', 'Ralph', 'Trinoids', 'Whisper', 'Zarvox', 'Albert', 'Bad News',
  'Bahh', 'Bells', 'Boing', 'Bruce', 'Deranged', 'Hysterical', 'Pipe Organ', 'Princess',
  'Sandy', 'Shelley', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Eddy',
]);

const PREFERRED = [
  'Samantha', 'Ava', 'Allison', 'Susan', 'Karen', 'Daniel', 'Alex', 'Nicky', 'Aaron', 'Joey',
  'Kyoko', 'O-ren', 'Yuna', '유나', 'Tingting', 'Ting-Ting', 'Meijia', 'Mei-Jia',
];

/**
 * 학습 대상 언어만 남긴다.
 * - 중국어: 본토 보통화(zh-CN, zh-SG, zh-Hans). zh-TW/zh-HK 제외.
 * - @@LANG_KO@@: 미국 @@LANG_KO@@(en-US). en-GB/AU 등 제외.
 * - 일본어: ja-JP, 한국어: ko-KR.
 */
const LOCALE_PATTERNS: Record<string, RegExp> = {
  zh: /^zh$|^zh[-_](cn|sg|hans)([-_].*)?$/,
  en: /^en$|^en[-_]us([-_].*)?$/,
  ja: /^ja$|^ja[-_]jp([-_].*)?$/,
  ko: /^ko$|^ko[-_]kr([-_].*)?$/,
  ar: /^ar([-_].*)?$/,
  de: /^de([-_].*)?$/,
  es: /^es([-_].*)?$/,
  fr: /^fr([-_].*)?$/,
  id: /^id([-_].*)?$/,
  ru: /^ru([-_].*)?$/,
  th: /^th([-_].*)?$/,
  vi: /^vi([-_].*)?$/,
};

const normalize = (lang: string) => lang.toLowerCase().replace('_', '-');

const baseName = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, '').trim();

/** 같은 로캘의 음성을 모두 남긴다. 중국어는 북경어, @@LANG_KO@@는 미국 @@LANG_KO@@만. */
export function cleanVoices(voices: SpeechSynthesisVoice[], locale: string): SpeechSynthesisVoice[] {
  const prefix = normalize(locale).slice(0, 2);
  const pattern = LOCALE_PATTERNS[prefix];
  const seen = new Set<string>();
  return voices
    .filter((voice) => {
      const lang = normalize(voice.lang);
      if (!lang.startsWith(prefix)) return false;
      return pattern ? pattern.test(lang) : true;
    })
    .filter((voice) => !NOVELTY.has(voice.name))
    .filter((voice) => {
      const key = `${voice.name}|${voice.lang}|${voice.localService}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => {
      const ai = PREFERRED.indexOf(a.name);
      const bi = PREFERRED.indexOf(b.name);
      if (ai !== -1 || bi !== -1) return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      return a.name.localeCompare(b.name);
    });
}

const VENDOR_PREFIX = /^(microsoft|google|samsung|apple)\s+/i;

const FEMALE_NAMES = new Set([
  'huihui', 'yaoyao', 'xiaoxiao', 'xiaoyi', 'ayumi', 'haruka', 'nanami', 'mayumi', 'tingting',
  'meijia', 'kyoko', 'o-ren', 'samantha', 'karen', 'ava', 'allison', 'susan', 'victoria',
  'fiona', 'tessa', 'moira', 'serena', 'yuna', 'sunhi', 'heami', 'seohyeon', 'jimin', 'zira',
  'hazel', 'aria', 'jenny', 'emma', 'michelle', 'ana', 'ashley', 'cora', 'elizabeth', 'monica',
  'sara', 'nancy', 'amber', 'luna', 'olivia', 'irene', 'us english', '日本語', '普通话',
]);

const MALE_NAMES = new Set([
  'kangkang', 'yunxi', 'yunjian', 'yunyang', 'yunze', 'yunhao', 'zhiwei', 'keita', 'daichi',
  'naoki', 'ichiro', 'takumi', 'kenji', 'alex', 'daniel', 'fred', 'aaron', 'arthur', 'gordon',
  'lee', 'oliver', 'thomas', 'david', 'mark', 'guy', 'eric', 'christopher', 'andrew', 'brian',
  'roger', 'steffan', 'ryan', 'tony', 'jason', 'brandon', 'jacob', 'william', 'liam', 'connor',
  'injoon', 'gookmin', 'bongjin', 'hyunwoo',
]);

function voiceCore(name: string): string {
  return name
    .replace(VENDOR_PREFIX, '')
    .split(' - ')[0]
    .replace(/[(（].*$/, '')
    .trim()
    .toLowerCase();
}

const hasCoreName = (names: Set<string>, core: string): boolean =>
  names.has(core) || names.has(core.split(/\s+/)[0] ?? '');

/** 음성 이름에서 성별을 추정한다. 확실하지 않으면 null을 돌려 표기를 생략한다. */
export function voiceGender(voice: SpeechSynthesisVoice): '남성' | '여성' | null {
  const name = voice.name.toLowerCase();
  if (name.includes('female')) return '여성';
  if (/\bmale\b/.test(name)) return '남성';
  const core = voiceCore(voice.name);
  if (hasCoreName(FEMALE_NAMES, core)) return '여성';
  if (hasCoreName(MALE_NAMES, core)) return '남성';
  return null;
}

/** select 옵션 라벨. 음질 점수 없이 이름·성별·언어·온라인 여부만 보여 준다. */
export function voiceLabel(voice: SpeechSynthesisVoice): string {
  const gender = voiceGender(voice);
  const service = voice.localService === false ? ' · 온라인' : ' · 오프라인';
  return `${voice.name}${gender ? ` · ${gender}` : ''} · ${voice.lang}${service}`;
}

/**
 * 저장된 voiceURI로 음성을 찾는다. OS 업데이트나 음성팩 재설치로 URI가
 * 바뀌어도 이름이 URI에 남아 있으면 다시 찾아 준다.
 */
export function findVoice(voices: SpeechSynthesisVoice[], uri: string | null | undefined): SpeechSynthesisVoice | null {
  if (!uri) return null;
  const exact = voices.find((voice) => voice.voiceURI === uri);
  if (exact) return exact;
  const target = uri.toLowerCase();
  return voices.find((voice) => {
    const name = baseName(voice.name).toLowerCase();
    return name.length >= 2 && target.includes(name);
  }) ?? null;
}

/**
 * 자동 재생용 음성 선택. 저장한 음성이 유효하면 그것을 쓰고,
 * 아니면 사용 가능한 첫 번째 음성을 쓴다. 오프라인이면 기기 음성만 고른다.
 */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  locale: string,
  preferredUri?: string | null,
): SpeechSynthesisVoice | null {
  const pool = cleanVoices(voices, locale);
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;
  const usable = online ? pool : pool.filter((voice) => voice.localService !== false);
  if (preferredUri) {
    const preferred = findVoice(usable, preferredUri);
    if (preferred) return preferred;
  }
  return usable[0] ?? null;
}

/**
 * A 화자 음성과 다른 음성을 고른다(반대 성별 우선). B 화자 자동 배정에 쓰며,
 * 다른 음성이 없으면 null을 돌려 호출한 쪽이 A로 폴백하게 한다.
 */
export function pickAlternateVoice(
  voices: SpeechSynthesisVoice[],
  locale: string,
  primaryUri?: string | null,
): SpeechSynthesisVoice | null {
  const pool = cleanVoices(voices, locale);
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;
  const usable = online ? pool : pool.filter((voice) => voice.localService !== false);
  const primary = pickVoice(voices, locale, primaryUri);
  const others = usable.filter((voice) => voice.voiceURI !== primary?.voiceURI);
  // 대화에서 화자가 구분되도록 A와 반대 성별을 먼저 고른다. 성별을 모르면 건너뛰고, 없으면 첫 번째 다른 음성.
  const gender = primary ? voiceGender(primary) : null;
  const opposite = gender ? others.find((voice) => { const g = voiceGender(voice); return g !== null && g !== gender; }) : undefined;
  return opposite ?? others[0] ?? null;
}

/** Android Chrome first getVoices() can be empty. Poll briefly and listen for changes. */
export function watchVoices(update: () => void): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return () => undefined;
  let stopped = false;
  const run = () => { if (!stopped) update(); };
  const timer = window.setInterval(run, 500);
  const stopTimer = window.setTimeout(() => window.clearInterval(timer), 8000);
  window.speechSynthesis.addEventListener('voiceschanged', run);
  update();
  return () => {
    stopped = true;
    window.clearInterval(timer);
    window.clearTimeout(stopTimer);
    window.speechSynthesis.removeEventListener('voiceschanged', run);
  };
}

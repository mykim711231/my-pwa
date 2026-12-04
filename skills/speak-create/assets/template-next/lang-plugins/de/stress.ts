/**
 * 독일어 단어장 강세 표기(Duden·Hueber 방식): 강세 있는 짧은 모음은 아래 점, 긴 모음·이중모음은 아래 밑줄.
 * 사전에는 음절 정보가 없어서, IPA의 음절핵(모음)을 센 뒤 표제어의 모음 글자 덩어리와 순서대로 맞춘다.
 * 개수가 맞지 않거나 분할이 하나로 정해지지 않으면 null(표시하지 않는다). 잘못 표시하는 것보다 표시하지 않는 쪽이 안전하다.
 */
export type StressMark = { start: number; end: number; kind: 'short' | 'long' };

export const STRESS_LEGEND: string | null = '강세 모음: 점(·)은 짧게, 밑줄은 길게 읽어요.';

const VOWELS = 'aɑeɛəɪioɔøœuʊyʏɐæɜ';
const DIPHTHONGS = ['aɪ', 'aʊ', 'ɔʏ', 'ɔɪ', 'oʊ'];
const NON_SYLLABIC = '̯';
const SYLLABIC = '̩';
const ORTHO = /[aeiouyäöüAEIOUYÄÖÜ]+/g;
const DIGRAPHS = new Set(['ie', 'ei', 'au', 'eu', 'äu', 'ey', 'ay', 'ai', 'aa', 'ee', 'oo', 'ou', 'ui', 'oe']);
const ARTICLES = new Set(['der', 'die', 'das', 'ein', 'eine', 'den', 'dem', 'des', 'einen', 'einem', 'einer']);

type Nucleus = { long: boolean; diphthong: boolean; stressed: boolean; syllabicConsonant: boolean; glide: boolean };

/** IPA 낱말 하나의 음절핵 목록. ˈ 뒤 첫 음절핵이 강세 음절이다. */
function nuclei(token: string): Nucleus[] {
  const out: Nucleus[] = [];
  const cs = [...token];
  let stress = false;
  let glide = false;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    if (c === 'ˈ') { stress = true; continue; }
    if (c === 'ˌ') continue;
    if (VOWELS.includes(c)) {
      if (cs[i + 1] === NON_SYLLABIC) { glide = true; i += 1; continue; } // 반모음(i̯ u̯)은 음절핵이 아니다
      const n: Nucleus = { long: false, diphthong: false, stressed: stress, syllabicConsonant: false, glide };
      stress = false;
      glide = false;
      let j = i + 1;
      while (cs[j] === '̃' || cs[j] === SYLLABIC) j++;
      if (cs[j] === 'ː') { n.long = true; j++; }
      if (VOWELS.includes(cs[j] ?? '') && cs[j + 1] === NON_SYLLABIC) { n.diphthong = true; j += 2; }
      else if (!n.long && DIPHTHONGS.includes(c + (cs[j] ?? ''))) { n.diphthong = true; j += 1; }
      out.push(n);
      i = j - 1;
      continue;
    }
    if ('nlmŋ'.includes(c) && cs[i + 1] === SYLLABIC) { // 성절 자음(n̩ l̩)
      out.push({ long: false, diphthong: false, stressed: stress, syllabicConsonant: true, glide: false });
      stress = false;
      i += 1;
    }
  }
  return out;
}

/** 모음 글자 덩어리를 낱글자·이중모음 조각으로 나누는 모든 방법(조각 길이 목록). */
function segmentations(group: string): number[][] {
  if (!group) return [[]];
  const out: number[][] = group.length > 1 ? [[group.length]] : [];
  for (const len of [1, 2]) {
    if (len > group.length) continue;
    if (len === 2 && (group.length === 2 || !DIGRAPHS.has(group.slice(0, 2).toLowerCase()))) continue;
    for (const rest of segmentations(group.slice(len))) out.push([len, ...rest]);
  }
  return out;
}

/** 표기 모음 조각 목록. 음절핵 수와 맞는 분할이 하나뿐일 때만 돌려준다. */
function pieces(word: string, count: number): { start: number; end: number }[] | null {
  let combos: { start: number; end: number }[][] = [[]];
  for (const group of word.matchAll(ORTHO)) {
    const next: { start: number; end: number }[][] = [];
    for (const lengths of segmentations(group[0])) {
      let at = group.index ?? 0;
      const made = lengths.map((len) => { const piece = { start: at, end: at + len }; at += len; return piece; });
      for (const combo of combos) if (combo.length + made.length <= count) next.push([...combo, ...made]);
    }
    combos = next;
  }
  const exact = combos.filter((combo) => combo.length === count);
  return exact.length === 1 ? exact[0] : null;
}

type Mark = { start: number; end: number; kind: 'short' | 'long' };

function markWord(word: string, token: string, single: boolean): Mark | null | 'unmarked' {
  const ns = nuclei(token);
  let k = ns.findIndex((n) => n.stressed);
  if (k < 0 && single && ns.length === 1) k = 0; // 한 음절 낱말은 ˈ가 없어도 그 모음이 강세다
  if (k < 0) return 'unmarked';
  const n = ns[k];
  if (n.syllabicConsonant) return null;
  const parts = pieces(word, ns.length);
  if (!parts) return null;
  let { start } = parts[k];
  const { end } = parts[k];
  if (n.glide && end - start === 2 && /^i/i.test(word.slice(start, end))) start += 1; // -tion: io에서 o만
  return { start, end, kind: n.long || n.diphthong ? 'long' : 'short' };
}

export const stressMarks = (term: string, ipa: string | undefined): StressMark[] | null => {
  if (!ipa) return null;
  const tokens = ipa.replace(/^[/[]+|[/\]]+$/g, '').split(/\s+/).filter(Boolean);
  let words = [...term.matchAll(/\S+/g)].filter((m) => /\p{L}/u.test(m[0]));
  let ts = tokens;
  if (words.length > 1 && words.length === ts.length && ARTICLES.has(words[0][0].toLowerCase())) { words = words.slice(1); ts = ts.slice(1); }
  while (words.length > ts.length && ARTICLES.has(words[0][0].toLowerCase())) words = words.slice(1);
  if (!words.length || words.length !== ts.length) return null;
  const marks: StressMark[] = [];
  for (let i = 0; i < words.length; i++) {
    const m = words[i];
    const letters = m[0].replace(/[^\p{L}]/gu, '');
    const lead = m[0].search(/\p{L}/u);
    const r = markWord(letters, ts[i], ts.length === 1);
    if (r === null) return null;
    if (r !== 'unmarked') marks.push({ start: (m.index ?? 0) + lead + r.start, end: (m.index ?? 0) + lead + r.end, kind: r.kind });
  }
  return marks.length ? marks : null;
};

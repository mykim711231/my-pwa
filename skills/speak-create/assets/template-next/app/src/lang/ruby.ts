import { LANG } from './config';
import { tokenizeWords } from '../lib/wordLookup';

/** 본문 글자 위에 얹을 발음. [start, end) 는 본문 문자열의 UTF-16 위치. */
export type RubySpan = { start: number; end: number; rt: string };

const HAN = /\p{Script=Han}/u;
const kanaToHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\$&');

/** 중국어: 한자 1자 = 병음 1음절. 얼화(那儿 nàr)는 儿을 앞 글자와 한 음절로 본다. 개수가 맞지 않으면 null(발음 줄로 대체). */
function alignPinyin(text: string, reading: string): RubySpan[] | null {
  const syllables = reading.split(/[\s/]+/).filter((s) => /\p{L}/u.test(s));
  const run = (erhua: boolean): RubySpan[] | null => {
    const spans: RubySpan[] = [];
    let i = 0;
    let k = 0;
    for (const ch of text) {
      if (HAN.test(ch)) {
        const last = spans[spans.length - 1];
        if (erhua && ch === '儿' && last && last.end === i) {
          last.end += ch.length;
        } else {
          if (k >= syllables.length) return null;
          spans.push({ start: i, end: i + ch.length, rt: syllables[k++] });
        }
      }
      i += ch.length;
    }
    return spans.length && k === syllables.length ? spans : null;
  };
  const spans = run(false) ?? run(true);
  return spans && groupByWord(text, spans);
}

/** 같은 단어(분절 결과)에 속한 이웃 한자들의 병음을 한 루비로 묶는다(你好 → nǐ hǎo). 분절을 못 쓰면 글자별 그대로다. */
function groupByWord(text: string, spans: RubySpan[]): RubySpan[] {
  const words = tokenizeWords(text);
  if (!words.length) return spans;
  const out: RubySpan[] = [];
  for (const span of spans) {
    const word = words.find((w) => span.start >= w.start && span.start < w.end);
    const prev = out[out.length - 1];
    if (word && prev && prev.end === span.start && prev.start >= word.start && span.end <= word.end) {
      prev.end = span.end;
      prev.rt = `${prev.rt} ${span.rt}`;
    } else out.push({ ...span });
  }
  return out;
}

/** 일본어: 가나는 읽기와 글자 그대로 맞추고, 그 사이 한자 덩어리에 읽기를 배정한다. */
function alignKana(text: string, reading: string): RubySpan[] | null {
  const rd = kanaToHira(reading.replace(/\s+/g, ''));
  const raw = reading.replace(/\s+/g, '');
  const parts: string[] = [];
  // 읽기를 얹을 덩어리: 한자 덩어리와 알파벳·숫자 덩어리(S → エス).
  const targets: { start: number; end: number }[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (HAN.test(ch) || ch === '々' || ch === '〆') {
      let j = i + 1;
      while (j < text.length && (HAN.test(text[j]) || text[j] === '々')) j++;
      parts.push('(.+?)');
      targets.push({ start: i, end: j });
      i = j;
    } else if (/[A-Za-z0-9０-９Ａ-Ｚａ-ｚ]/.test(ch)) {
      let j = i + 1;
      while (j < text.length && /[A-Za-z0-9０-９Ａ-Ｚａ-ｚ]/.test(text[j])) j++;
      // 알파벳 읽기는 가나뿐이라 구두점(、)을 넘지 않게 해 덩어리 경계를 정확히 맞춘다.
      parts.push('([ぁ-ゖー]+?)');
      targets.push({ start: i, end: j });
      i = j;
    } else if (/[\s/]/.test(ch)) {
      i++;
    } else if (ch === 'ー') {
      parts.push('.');
      i++;
    } else if (/[、。！？，．,.!?「」『』（）()・…～〜]/.test(ch)) {
      parts.push(`${escape(ch)}?`);
      i++;
    } else {
      parts.push(escape(kanaToHira(ch)));
      i++;
    }
  }
  // 한자도 알파벳·숫자도 없으면(가나만) 얹을 글자가 없어 발음 줄도 필요 없다.
  if (!targets.length) return [];
  // 가타카나→히라가나 변환은 길이를 바꾸지 않으므로 위치를 원문 읽기에 그대로 쓴다.
  // 모든 조각을 캡처 그룹으로 감싸 길이를 누적하면 한자 덩어리의 읽기 위치를 알 수 있다.
  const match = new RegExp(`^${parts.map((p) => `(${p.replace(/^\((.*)\)$/, '$1')})`).join('')}$`, 'u').exec(rd);
  if (!match) return null;
  const spans: RubySpan[] = [];
  let at = 0;
  let k = 0;
  parts.forEach((p, n) => {
    const len = match[n + 1].length;
    if (p.startsWith('(')) spans.push({ ...targets[k++], rt: raw.slice(at, at + len) });
    at += len;
  });
  return spans;
}

/** 현재 앱 언어의 루비 방식으로 맞춘다. 맞추지 못하면 null. */
export function alignRuby(text: string, reading: string | undefined): RubySpan[] | null {
  if (!reading || LANG.rubyMode === 'none') return null;
  return LANG.rubyMode === 'pinyin' ? alignPinyin(text, reading) : alignKana(text, reading);
}

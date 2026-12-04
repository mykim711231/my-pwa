/**
 * 베트남어 성조 풀이. 성조는 철자의 성조 부호(ngang 무표, huyền ˋ, sắc ´, hỏi ̉, ngã ˜, nặng ̣)로 정해지므로
 * 사전의 성조 IPA(˧˥ 같은 Chao 성조 문자)가 읽기 어려운 학습자를 위해 음절별 성조 이름을 한글로 덧붙인다.
 * 베트남어 철자로 볼 수 없는 표제어(숫자·외래어·약어)는 null이다. 잘못 붙이는 것보다 붙이지 않는 쪽이 안전하다.
 */
const TONES: Record<string, string> = {
  '̀': '낮게 내려가는 소리(huyền)',
  '́': '올라가는 소리(sắc)',
  '̉': '내려갔다 올라가는 소리(hỏi)',
  '̃': '끊어서 올라가는 소리(ngã)',
  '̣': '짧게 눌리는 소리(nặng)',
};
const NGANG = '평평한 소리(ngang)';
// 베트남어 음절에 쓰지 않는 글자(f j w z)와 숫자가 있으면 베트남어 철자가 아니다.
const SYLLABLE = /^[a-zà-ỹđ]+$/iu;
const FOREIGN = /[fjwz]/i;

export const toneNote = (term: string): string | null => {
  const syllables = term.trim().split(/[\s-]+/).filter(Boolean);
  if (!syllables.length || syllables.length > 6) return null;
  const parts: string[] = [];
  for (const syllable of syllables) {
    if (!SYLLABLE.test(syllable) || FOREIGN.test(syllable)) return null;
    const marks = Array.from(syllable.normalize('NFD')).filter((ch) => ch in TONES);
    if (marks.length > 1) return null;
    parts.push(`${syllable} ${marks.length ? TONES[marks[0]] : NGANG}`);
  }
  return parts.join(' · ');
};

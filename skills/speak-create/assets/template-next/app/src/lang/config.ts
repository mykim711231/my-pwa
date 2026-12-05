/**
 * 언어·앱 고유 값은 이 파일에만 둔다. `@@...@@` 자리표시자는 create-speak.mjs가 course.json으로 채운다.
 * 코어(pages/components/lib/stores)에는 언어명·로캘·앱 이름을 직접 쓰지 않는다.
 */
export const LANG = {
  /** 학습 언어 ISO 639-1 코드. HTML lang 속성, TTS 매니페스트 파일명에 쓴다. */
  code: '@@LANG_CODE@@',
  /** 기기 음성 로캘. 예: en-US */
  locale: '@@LOCALE@@',
  /** 한국어 언어 이름. 예: @@LANG_KO@@ */
  nameKo: '@@LANG_KO@@',
  /** 로고 두 줄. 예: Speak / English */
  brandLine1: 'Speak',
  brandLine2: '@@LANG_EN@@',
  /** 발음 표기 방식. 'ipa'면 /…/로 감싸고, 'plain'이면 가나·병음 등을 그대로 보인다. */
  readingStyle: '@@READING_STYLE@@' as 'ipa' | 'plain' | 'mixed',
  /** 설정 화면 이름. 예: IPA, 가나, 병음 */
  readingLabel: '@@READING_LABEL@@',
  /** 대화 본문 아래·위에 발음을 보일지. 영·프·독·스·베트남어는 본문에는 두지 않고 단어장·단어 시트에서만 보인다. */
  dialogueReading: ('@@DIALOGUE_READING@@' as string) === 'true',
  /** 단어 나누기. 'space'는 공백·문장부호, 'segmenter'는 띄어쓰기 없는 언어(중·일·태). */
  wordBreak: '@@WORD_BREAK@@' as 'space' | 'segmenter',
  /** 본문 글자 위 발음. 'pinyin'(한자당 음절), 'kana'(한자 덩어리), 'none'. */
  rubyMode: '@@RUBY_MODE@@' as 'none' | 'pinyin' | 'kana',
  /** 학습 언어가 오른쪽→왼쪽이면 true(아랍어). 목표어 글자(lang 속성 요소)만 방향을 바꾸고 한국어 UI는 그대로다. */
  rtl: ('@@RTL@@' as string) === 'true',
  /** 녹음 음성의 대화 A·B가 같은 목소리면 true(Doc/course.json의 ttsVoice와 ttsVoiceB가 같을 때). 설정 화면 문구에 쓴다. */
  recordedSingleVoice: ('@@RECORDED_SINGLE_VOICE@@' as string) === 'true',
  appName: '@@APP_NAME@@',
  appId: '@@APP_ID@@',
  volumes: Number('@@VOLUMES@@'),
  lessonsPerVolume: Number('@@LESSONS_PER_VOLUME@@'),
  /** 권별 이름. JSON 객체 {"1":"..."} */
  levelNames: JSON.parse('@@LEVEL_NAMES_JSON@@') as Record<number, string>,
} as const;

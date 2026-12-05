/** 테스트용 언어 설정. 앱마다 다른 LANG 값에 의존하지 않도록 vi.mock('../lang/config')에 쓴다. */
export const fakeLang = {
  code: 'xx',
  locale: 'en-US',
  nameKo: '테스트어',
  readingStyle: 'plain' as 'ipa' | 'plain' | 'mixed',
  wordBreak: 'space' as 'space' | 'segmenter',
  rubyMode: 'none' as 'none' | 'pinyin' | 'kana',
};

export function fakeVoice(name: string, lang: string, localService = true): SpeechSynthesisVoice {
  return { name, lang, voiceURI: name, localService, default: false } as SpeechSynthesisVoice;
}

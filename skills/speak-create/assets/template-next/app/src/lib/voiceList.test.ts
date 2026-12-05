import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanVoices, findVoice, pickAlternateVoice, pickVoice } from './voiceList';
import { fakeVoice } from '../test/fakeLang';

const voices = [
  fakeVoice('Samantha', 'en-US'),
  fakeVoice('Daniel', 'en-US'),
  fakeVoice('Daniel', 'en-GB'),
  fakeVoice('Bubbles', 'en-US'),
  fakeVoice('Kyoko', 'ja-JP'),
  fakeVoice('Online One', 'en-US', false),
];

afterEach(() => vi.unstubAllGlobals());

describe('cleanVoices', () => {
  it('같은 로캘만 남기고 장난감 음성과 다른 지역 음성을 뺀다', () => {
    const names = cleanVoices(voices, 'en-US').map((voice) => `${voice.name}|${voice.lang}`);
    expect(names).toContain('Samantha|en-US');
    expect(names).not.toContain('Bubbles|en-US');
    expect(names).not.toContain('Daniel|en-GB');
    expect(names).not.toContain('Kyoko|ja-JP');
  });

  it('선호 음성이 앞에 온다', () => {
    expect(cleanVoices(voices, 'en-US')[0].name).toBe('Samantha');
  });
});

describe('findVoice', () => {
  it('URI가 바뀌어도 이름이 남아 있으면 다시 찾는다', () => {
    const pool = cleanVoices(voices, 'en-US');
    expect(findVoice(pool, 'com.apple.voice.compact.en-US.Daniel')?.name).toBe('Daniel');
  });

  it('저장값이 없으면 null', () => {
    expect(findVoice(cleanVoices(voices, 'en-US'), null)).toBeNull();
  });
});

describe('pickVoice / pickAlternateVoice', () => {
  it('저장한 음성을 우선한다', () => {
    expect(pickVoice(voices, 'en-US', 'Daniel')?.name).toBe('Daniel');
  });

  it('오프라인이면 온라인 전용 음성을 고르지 않는다', () => {
    vi.stubGlobal('navigator', { onLine: false });
    const only = [fakeVoice('Online One', 'en-US', false), fakeVoice('Local', 'en-US')];
    expect(pickVoice(only, 'en-US', 'Online One')?.name).toBe('Local');
  });

  it('B 화자 음성은 A와 다른 음성이고, 하나뿐이면 null이다', () => {
    const a = pickVoice(voices, 'en-US', 'Samantha');
    const b = pickAlternateVoice(voices, 'en-US', 'Samantha');
    expect(b).not.toBeNull();
    expect(b?.voiceURI).not.toBe(a?.voiceURI);
    expect(pickAlternateVoice([fakeVoice('Solo', 'en-US')], 'en-US', 'Solo')).toBeNull();
  });

  it('B 자동 배정은 A와 반대 성별을 먼저 고른다', () => {
    const zh = [fakeVoice('Huihui', 'zh-CN'), fakeVoice('Yaoyao', 'zh-CN'), fakeVoice('Kangkang', 'zh-CN')];
    expect(pickAlternateVoice(zh, 'zh-CN', 'Huihui')?.name).toBe('Kangkang');
    expect(pickAlternateVoice(zh, 'zh-CN', 'Kangkang')?.name).toBe('Huihui');
  });

  it('반대 성별이 없거나 성별을 모르면 첫 번째 다른 음성으로 돌아간다', () => {
    const female = [fakeVoice('Huihui', 'zh-CN'), fakeVoice('Yaoyao', 'zh-CN')];
    expect(pickAlternateVoice(female, 'zh-CN', 'Huihui')?.name).toBe('Yaoyao');
    const unknown = [fakeVoice('Alpha', 'zh-CN'), fakeVoice('Beta', 'zh-CN')];
    expect(pickAlternateVoice(unknown, 'zh-CN', 'Alpha')?.name).toBe('Beta');
  });
});

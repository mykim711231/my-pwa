import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeLang } from '../test/fakeLang';

vi.mock('./config', async () => ({ LANG: (await import('../test/fakeLang')).fakeLang }));

import { formatReading, hasReading } from './reading';

beforeEach(() => { fakeLang.readingStyle = 'plain'; });

describe('formatReading (플래시카드·단어 읽기)', () => {
  it('plain은 그대로 보인다', () => {
    expect(formatReading('nǐ hǎo')).toBe('nǐ hǎo');
  });

  it('ipa는 슬래시를 한 번만 감싼다', () => {
    fakeLang.readingStyle = 'ipa';
    expect(formatReading('həˈloʊ')).toBe('/həˈloʊ/');
    expect(formatReading('/həˈloʊ/')).toBe('/həˈloʊ/');
  });

  it('mixed는 단어 읽기만 대괄호로 감싼다', () => {
    fakeLang.readingStyle = 'mixed';
    expect(formatReading('privet', 'sentence')).toBe('privet');
    expect(formatReading('prʲɪˈvʲet', 'word')).toBe('[prʲɪˈvʲet]');
  });
});

describe('hasReading', () => {
  it('읽기가 비었거나 표제어와 같으면 보여 주지 않는다', () => {
    expect(hasReading('', '你好')).toBe(false);
    expect(hasReading(undefined, '你好')).toBe(false);
    expect(hasReading('カメラ', 'カメラ')).toBe(false);
  });

  it('표제어와 다르면 보여 준다', () => {
    expect(hasReading('nǐ hǎo', '你好')).toBe(true);
  });
});

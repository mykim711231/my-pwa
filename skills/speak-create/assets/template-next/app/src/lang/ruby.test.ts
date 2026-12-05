import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeLang } from '../test/fakeLang';

vi.mock('./config', async () => ({ LANG: (await import('../test/fakeLang')).fakeLang }));

import { alignRuby } from './ruby';

const slice = (text: string, spans: { start: number; end: number }[] | null) => spans?.map((s) => text.slice(s.start, s.end));

beforeEach(() => { fakeLang.rubyMode = 'none'; fakeLang.wordBreak = 'space'; });

describe('alignRuby', () => {
  it('ruby 방식이 none이거나 읽기가 없으면 null', () => {
    expect(alignRuby('hello', 'helo')).toBeNull();
    fakeLang.rubyMode = 'kana';
    expect(alignRuby('漢字', undefined)).toBeNull();
  });

  describe('kana', () => {
    beforeEach(() => { fakeLang.rubyMode = 'kana'; });

    it('한자 덩어리에만 읽기를 얹는다', () => {
      const spans = alignRuby('私は学生です', 'わたしはがくせいです');
      expect(slice('私は学生です', spans)).toEqual(['私', '学生']);
      expect(spans?.map((s) => s.rt)).toEqual(['わたし', 'がくせい']);
    });

    it('알파벳 덩어리에도 가나 읽기를 얹는다(S → えす)', () => {
      const text = 'Sです';
      const spans = alignRuby(text, 'えすです');
      expect(slice(text, spans)).toEqual(['S']);
      expect(spans?.[0].rt).toBe('えす');
    });

    it('가나만 있으면 얹을 글자가 없어 빈 배열', () => {
      expect(alignRuby('ありがとう', 'ありがとう')).toEqual([]);
    });

    it('읽기가 글자와 맞지 않으면 null(발음 줄로 대체)', () => {
      expect(alignRuby('私は学生です', 'まったくちがう')).toBeNull();
    });
  });

  describe('pinyin', () => {
    beforeEach(() => { fakeLang.rubyMode = 'pinyin'; });

    it('한자 1자당 병음 1음절을 맞춘다', () => {
      const spans = alignRuby('你好', 'nǐ hǎo');
      expect(slice('你好', spans)?.join('')).toBe('你好');
      expect(spans?.map((s) => s.rt).join(' ')).toBe('nǐ hǎo');
    });

    it('알파벳·숫자에는 병음을 얹지 않는다', () => {
      const text = 'A你好';
      const spans = alignRuby(text, 'nǐ hǎo');
      expect(spans?.every((s) => s.start >= 1)).toBe(true);
    });

    it('음절 수가 다르면 null', () => {
      expect(alignRuby('你好', 'nǐ')).toBeNull();
    });

    it('얼화(儿)는 앞 글자와 한 음절로 본다', () => {
      const spans = alignRuby('那儿', 'nàr');
      expect(spans).not.toBeNull();
      expect(spans?.map((s) => s.rt).join(' ')).toBe('nàr');
    });
  });
});

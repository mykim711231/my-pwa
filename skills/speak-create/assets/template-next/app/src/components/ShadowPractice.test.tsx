import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lang/config', async () => ({ LANG: (await import('../test/fakeLang')).fakeLang }));
vi.mock('../hooks/useShadowRecording', () => ({
  MAX_RECORDING_SECONDS: 60,
  useShadowRecording: () => ({
    supported: false, capture: null, clips: {}, playback: null, notice: null, elapsed: 0,
    play: vi.fn(), startRecording: vi.fn(), stopRecording: vi.fn(),
  }),
}));

import ShadowPractice from './ShadowPractice';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const turns = [
  { tl: 'one', ko: '하나', chunks: [] },
  { tl: 'two', ko: '둘', chunks: [] },
  { tl: 'three', ko: '셋', chunks: [] },
];

let root: Root;
let host: HTMLDivElement;
let scrollIntoView: ReturnType<typeof vi.fn>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const render = (props: { active?: boolean; current?: number }) =>
  act(async () => root.render(
    <ShadowPractice turns={turns} active={props.active ?? true} current={props.current} done={false} onDone={() => {}} />,
  ));

describe('ShadowPractice 하이라이트·스크롤', () => {
  it('지금 읽는 카드에만 aria-current가 붙는다', async () => {
    await render({ current: 1 });
    const current = host.querySelectorAll('article[aria-current="true"]');
    expect(current).toHaveLength(1);
    expect(current[0].id).toBe('shadow-card-1');
  });

  it('전체 듣기가 아니면 어떤 카드도 강조하지 않는다', async () => {
    await render({ current: -1 });
    expect(host.querySelectorAll('article[aria-current]')).toHaveLength(0);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('현재 카드를 화면 가운데로 따라간다', async () => {
    await render({ current: 2 });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('shadow-card-2'));
  });

  it('현재 문장이 바뀌면 그 카드로 다시 따라간다', async () => {
    await render({ current: 0 });
    await render({ current: 1 });
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView.mock.contexts[1]).toBe(document.getElementById('shadow-card-1'));
  });

  it('활성 단계가 아니면 그리지 않는다', async () => {
    await render({ active: false, current: 1 });
    expect(host.querySelector('article')).toBeNull();
  });
});

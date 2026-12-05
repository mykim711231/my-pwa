import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlaybackFollow } from './usePlaybackFollow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HEADER = 56;
const CONTROLS = 40;
const VIEWPORT = 800;
// data-playback-line 별 화면 위치(top, height)
let lines: Record<string, { top: number; height: number }> = {};

function Probe({ index }: { index: string }) {
  const { readingRef, controlsRef } = usePlaybackFollow(index, 'scope', true);
  return (
    <div>
      <div ref={controlsRef} data-test="controls" />
      <section ref={readingRef}>
        <p data-playback-line="a" />
        <p data-playback-line="b" />
      </section>
    </div>
  );
}

let root: Root;
let host: HTMLDivElement;
let scrollTo: ReturnType<typeof vi.fn>;

beforeEach(() => {
  lines = {};
  document.body.innerHTML = '<header></header>';
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  scrollTo = vi.fn();
  vi.stubGlobal('scrollTo', scrollTo);
  Object.defineProperty(window, 'scrollTo', { value: scrollTo, configurable: true, writable: true });
  Object.defineProperty(window, 'innerHeight', { value: VIEWPORT, configurable: true, writable: true });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { cb(0); return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const rect = (top: number, height: number) => ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    if (this.tagName === 'HEADER') return rect(0, HEADER);
    if (this.dataset.test === 'controls') return rect(HEADER, CONTROLS);
    const line = lines[this.dataset.playbackLine ?? ''];
    return line ? rect(line.top, line.height) : rect(0, 0);
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe('usePlaybackFollow (읽는 문장 따라가기)', () => {
  it('문장이 화면 안에 보이면 스크롤하지 않는다', async () => {
    lines.a = { top: 200, height: 60 };
    await act(async () => root.render(<Probe index="a" />));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('문장이 고정 메뉴 뒤에 가리면 가운데로 즉시 이동한다(smooth 아님)', async () => {
    lines.a = { top: 10, height: 60 };
    await act(async () => root.render(<Probe index="a" />));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    const arg = scrollTo.mock.calls[0][0] as { top: number; behavior: string };
    expect(arg.behavior).toBe('instant');
    const top = HEADER + CONTROLS + 12;
    const bottom = VIEWPORT - 12;
    expect(arg.top).toBeCloseTo(10 - (top + (bottom - top - 60) / 2));
  });

  it('하단 메뉴 뒤로 내려가도 이동한다', async () => {
    lines.a = { top: 780, height: 60 };
    await act(async () => root.render(<Probe index="a" />));
    expect(scrollTo).toHaveBeenCalled();
  });

  it('index가 비어 있으면 아무것도 하지 않는다', async () => {
    lines.a = { top: 10, height: 60 };
    await act(async () => root.render(<Probe index="" />));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('고정 컨트롤 바를 헤더 높이 바로 아래에 둔다', async () => {
    await act(async () => root.render(<Probe index="" />));
    const controls = document.querySelector<HTMLElement>('[data-test="controls"]');
    expect(controls?.style.top).toBe(`${HEADER}px`);
  });
});

export function onPlaybackExit(stop: (event: Event) => void, capture = true): () => void {
  const onVisibility = (event: Event) => {
    if (document.hidden) stop(event);
  };

  // Cancel the playback session before any engine-level handler settles pending audio.
  document.addEventListener('visibilitychange', onVisibility, capture);
  window.addEventListener('pagehide', stop, capture);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility, capture);
    window.removeEventListener('pagehide', stop, capture);
  };
}

export function playbackDelay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) { resolve(); return; }
    const timer = window.setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });

    function finish() {
      window.clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
  });
}

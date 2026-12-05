import { create } from 'zustand';

type OfflineState = {
  core: 'idle' | 'preparing' | 'ready' | 'error' | 'unsupported';
  audio: 'idle' | 'checking' | 'downloading' | 'ready' | 'paused' | 'offline' | 'wifi' | 'unavailable' | 'error';
  done: number;
  total: number;
  failed: number;
  manualAudio: { kind: 'volume' } | { kind: 'all'; done: number; total: number } | null;
  updateReady: boolean;
  updateState: 'idle' | 'checking' | 'downloading' | 'current' | 'ready' | 'applying' | 'offline' | 'error';
  playbackError: string | null;
};

export const useOfflineStore = create<OfflineState>(() => ({
  core: 'idle', audio: 'idle', done: 0, total: 0, failed: 0, manualAudio: null, updateReady: false, updateState: 'idle', playbackError: null,
}));

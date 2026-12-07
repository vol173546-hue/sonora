'use client';

import { create } from 'zustand';
import { SelfJSON } from '@/lib/types';

interface SessionState {
  self: SelfJSON | null;
  setSelf: (s: SelfJSON) => void;
  refresh: () => Promise<void>;
}

export const useSession = create<SessionState>((set) => ({
  self: null,
  setSelf: (self) => set({ self }),
  refresh: async () => {
    const { apiGet } = await import('@/lib/fetcher');
    try {
      const self = await apiGet<SelfJSON>('/api/auth/me');
      set({ self });
    } catch {
      set({ self: null });
    }
  },
}));

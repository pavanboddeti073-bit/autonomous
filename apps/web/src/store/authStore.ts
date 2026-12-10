'use client';

import { create } from 'zustand';
import type { UserProfile } from '@resqswarm/shared-types';

interface AuthState {
  token: string | null;
  user: UserProfile | null;
  hydrated: boolean;
  setSession: (token: string, user: UserProfile) => void;
  logout: () => void;
  hydrate: () => void;
}

const STORAGE_KEY = 'resqswarm_session_v1';

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  hydrated: false,
  setSession: (token, user) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
    }
    set({ token, user, hydrated: true });
  },
  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
    set({ token: null, user: null, hydrated: true });
  },
  hydrate: () => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          set({ token: parsed.token ?? null, user: parsed.user ?? null, hydrated: true });
          return;
        }
      } catch {
        // ignore parse errors
      }
    }
    set({ hydrated: true });
  },
}));

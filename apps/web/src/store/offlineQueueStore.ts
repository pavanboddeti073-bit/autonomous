'use client';

import { create } from 'zustand';
import { apiFetch } from '@/lib/api';

export interface OfflineReportDraft {
  localId: string;
  payload: Record<string, unknown>;
  status: 'saved_locally' | 'waiting_for_connection' | 'uploading' | 'uploaded_received' | 'failed';
  errorMessage?: string;
  createdAt: string;
}

interface OfflineQueueState {
  drafts: OfflineReportDraft[];
  isOnline: boolean;
  setOnline: (online: boolean) => void;
  addDraft: (payload: Record<string, unknown>) => OfflineReportDraft;
  flushQueue: (token: string | null) => Promise<void>;
  clearUploaded: () => void;
}

const QUEUE_KEY = 'resqswarm_offline_reports_v1';

function loadDrafts(): OfflineReportDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveDrafts(drafts: OfflineReportDraft[]) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(drafts));
  }
}

export const useOfflineQueueStore = create<OfflineQueueState>((set, get) => ({
  drafts: loadDrafts(),
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  setOnline: (isOnline) => set({ isOnline }),
  addDraft: (payload) => {
    const draft: OfflineReportDraft = {
      localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      payload,
      status: get().isOnline ? 'saved_locally' : 'waiting_for_connection',
      createdAt: new Date().toISOString(),
    };
    const next = [draft, ...get().drafts];
    saveDrafts(next);
    set({ drafts: next });
    return draft;
  },
  flushQueue: async (token) => {
    if (!token || !get().isOnline) return;
    const current = [...get().drafts];
    for (let i = 0; i < current.length; i++) {
      const item = current[i];
      if (item.status === 'uploaded_received') continue;
      current[i] = { ...item, status: 'uploading' };
      set({ drafts: [...current] });
      try {
        await apiFetch('/incidents', {
          method: 'POST',
          token,
          body: JSON.stringify(item.payload),
        });
        current[i] = { ...item, status: 'uploaded_received' };
      } catch (err) {
        current[i] = {
          ...item,
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : 'Upload failed',
        };
      }
      saveDrafts(current);
      set({ drafts: [...current] });
    }
  },
  clearUploaded: () => {
    const remaining = get().drafts.filter((d) => d.status !== 'uploaded_received');
    saveDrafts(remaining);
    set({ drafts: remaining });
  },
}));

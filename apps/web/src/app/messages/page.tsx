'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { Conversation } from '@resqswarm/shared-types';

export default function MessagesPage() {
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['conversations', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<Conversation[]>('/conversations', { token }),
  });

  return (
    <AppShell>
      <div className="max-w-3xl space-y-4">
        <h1 className="text-2xl font-bold">Messages & Coordination Rooms</h1>
        {!token ? (
          <p className="text-sm text-muted">Please sign in to access your authorized conversations.</p>
        ) : (
          <div className="space-y-3">
            {(query.data ?? []).map((conv) => (
              <Link
                key={conv.id}
                href={`/messages/${conv.id}`}
                className="block bg-panel p-4 rounded-xl border border-borderc hover:border-primary transition"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold">
                    <MessageSquare className="w-4 h-4 text-primary" />
                    {conv.title}
                  </div>
                  <span className="text-xs uppercase px-2 py-0.5 rounded bg-panel-alt text-muted">
                    {conv.type.replace('_', ' ')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

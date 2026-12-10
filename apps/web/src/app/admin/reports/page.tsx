'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import type { CommunityPost } from '@resqswarm/shared-types';

export default function AdminReportsPage() {
  const query = useQuery({
    queryKey: ['posts'],
    queryFn: () => apiFetch<CommunityPost[]>('/posts'),
  });
  const flagged = (query.data ?? []).filter((p) => p.flaggedCount > 0);

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Moderation & Flagged Content</h1>
        {flagged.length === 0 ? (
          <p className="text-sm text-muted">No flagged posts in moderation queue.</p>
        ) : (
          flagged.map((p) => (
            <div key={p.id} className="bg-panel p-4 rounded-xl border border-borderc">
              <div className="font-bold text-sm">{p.title}</div>
              <div className="text-xs text-emergency">Flags: {p.flaggedCount}</div>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}

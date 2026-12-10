'use client';

import { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { EmergencyIncident } from '@resqswarm/shared-types';

export default function OfficialIncidentDetailPage({
  params,
}: {
  params: Promise<{ incidentId: string }>;
}) {
  const { incidentId } = use(params);
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['incident', incidentId, token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<{ incident: EmergencyIncident }>(`/incidents/${incidentId}`, { token }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <Link href="/official/incidents" className="text-sm text-primary hover:underline">← Back to Incidents</Link>
        {query.data && (
          <div className="bg-panel p-6 rounded-xl border border-borderc space-y-2">
            <h1 className="text-2xl font-bold">{query.data.incident.title}</h1>
            <p className="text-sm text-muted">{query.data.incident.description}</p>
            <div className="text-xs font-semibold uppercase">Status: {query.data.incident.status}</div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

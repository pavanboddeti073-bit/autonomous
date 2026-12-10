'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { EmergencyIncident } from '@resqswarm/shared-types';

export default function OfficialIncidentsPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['incidents', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<EmergencyIncident[]>('/incidents', { token }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/incidents/${id}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incidents'] }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Official Incident Verification Queue</h1>
        <div className="space-y-3">
          {(query.data ?? []).map((inc) => (
            <div key={inc.id} className="bg-panel p-4 rounded-xl border border-borderc flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <Link href={`/official/incidents/${inc.id}`} className="font-bold hover:text-primary">
                  {inc.title}
                </Link>
                <div className="text-xs text-muted mt-0.5">
                  {inc.locationLabel} • Affected: {inc.affectedPeopleCount ?? 'N/A'} • Status: <strong className="uppercase">{inc.status}</strong>
                </div>
              </div>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => statusMutation.mutate({ id: inc.id, status: 'verified' })}
                  className="px-3 py-1.5 bg-success text-white rounded-lg font-semibold"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => statusMutation.mutate({ id: inc.id, status: 'resolved' })}
                  className="px-3 py-1.5 bg-primary text-white rounded-lg font-semibold"
                >
                  Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

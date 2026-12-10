'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { ApprovalRequest } from '@resqswarm/shared-types';

export default function OfficialApprovalsPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['approvals', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<ApprovalRequest[]>('/approvals', { token }),
  });

  const decideMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approved' | 'rejected' }) =>
      apiFetch(`/approvals/${id}/decide`, {
        method: 'POST',
        token,
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['approvals'] }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Human Approval Queue</h1>
        <p className="text-sm text-muted">
          Consequential AI recommendations require explicit official approval before execution.
        </p>
        <div className="space-y-3">
          {(query.data ?? []).map((a) => (
            <div key={a.id} className="bg-panel p-5 rounded-xl border border-borderc space-y-2">
              <div className="flex justify-between font-bold">
                <span>{a.title}</span>
                <span className="uppercase text-xs px-2 py-0.5 rounded bg-panel-alt">{a.status}</span>
              </div>
              <p className="text-sm text-muted">{a.summary}</p>
              {a.status === 'pending' && (
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => decideMutation.mutate({ id: a.id, decision: 'approved' })}
                    className="px-4 py-2 bg-success text-white rounded-lg text-xs font-semibold"
                  >
                    Approve & Authorize
                  </button>
                  <button
                    type="button"
                    onClick={() => decideMutation.mutate({ id: a.id, decision: 'rejected' })}
                    className="px-4 py-2 bg-emergency text-white rounded-lg text-xs font-semibold"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

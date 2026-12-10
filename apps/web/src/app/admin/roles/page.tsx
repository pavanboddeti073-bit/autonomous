'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

interface RoleVerification {
  id: string;
  email: string;
  fullName: string;
  requestedRole: string;
  status: string;
  evidenceSummary: string;
}

export default function AdminRolesPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['role-verifications', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<RoleVerification[]>('/admin/role-verifications', { token }),
  });

  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'verified' | 'rejected' }) =>
      apiFetch(`/admin/role-verifications/${id}/decide`, {
        method: 'POST',
        token,
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['role-verifications'] }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Sensitive Role Verification Queue</h1>
        {(query.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">No pending role verification requests.</p>
        ) : (
          (query.data ?? []).map((rv) => (
            <div key={rv.id} className="bg-panel p-4 rounded-xl border border-borderc flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm">{rv.fullName} ({rv.email})</div>
                <div className="text-xs text-muted">Requested Role: <strong>{rv.requestedRole}</strong> • Status: {rv.status}</div>
              </div>
              {rv.status === 'pending' && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => decide.mutate({ id: rv.id, decision: 'verified' })} className="px-3 py-1.5 bg-success text-white rounded text-xs font-semibold">
                    Verify
                  </button>
                  <button type="button" onClick={() => decide.mutate({ id: rv.id, decision: 'rejected' })} className="px-3 py-1.5 bg-emergency text-white rounded text-xs font-semibold">
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}

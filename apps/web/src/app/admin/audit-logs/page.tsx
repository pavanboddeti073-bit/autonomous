'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  createdAt: string;
}

export default function AdminAuditLogsPage() {
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['audit-logs', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<AuditLog[]>('/admin/audit-logs', { token }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">System Audit Logs</h1>
        <div className="bg-panel rounded-xl border border-borderc divide-y">
          {(query.data ?? []).map((log) => (
            <div key={log.id} className="p-3 text-xs flex items-center justify-between">
              <div>
                <span className="font-bold text-primary">{log.action}</span> on {log.resourceType}
              </div>
              <span className="text-muted">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

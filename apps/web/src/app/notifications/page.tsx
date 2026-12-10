'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { NotificationItem } from '@resqswarm/shared-types';

export default function NotificationsPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<NotificationItem[]>('/notifications', { token }),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/read`, { method: 'PATCH', token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <AppShell>
      <div className="max-w-3xl space-y-4">
        <h1 className="text-2xl font-bold">Notification Center</h1>
        {!token ? (
          <p className="text-sm text-muted">Sign in to view notifications.</p>
        ) : (query.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">No notifications yet.</p>
        ) : (
          <div className="space-y-3">
            {(query.data ?? []).map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border bg-panel flex items-start justify-between gap-4 ${
                  n.read ? 'border-borderc opacity-75' : 'border-primary'
                }`}
              >
                <div>
                  <div className="font-semibold text-sm">{n.title}</div>
                  <div className="text-xs text-muted mt-1">{n.message}</div>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markRead.mutate(n.id)}
                    className="text-xs font-semibold text-primary hover:underline shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

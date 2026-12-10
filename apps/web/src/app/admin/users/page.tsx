'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { UserProfile } from '@resqswarm/shared-types';

export default function AdminUsersPage() {
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['admin-users', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<UserProfile[]>('/admin/users', { token }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Registered Users</h1>
        <div className="bg-panel rounded-xl border border-borderc overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-panel-alt border-b text-xs uppercase text-muted">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(query.data ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-medium">{u.fullName}</td>
                  <td className="p-3 text-xs text-muted">{u.email}</td>
                  <td className="p-3 text-xs uppercase font-semibold">{u.role}</td>
                  <td className="p-3 text-xs">{u.verificationStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

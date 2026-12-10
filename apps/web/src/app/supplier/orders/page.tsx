'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { Delivery } from '@resqswarm/shared-types';

export default function SupplierOrdersPage() {
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['deliveries', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<Delivery[]>('/deliveries', { token }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Incoming Orders & Dispatches</h1>
        {(query.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">No active dispatches yet. Officials approve allocations before dispatch.</p>
        ) : (
          <div className="space-y-3">
            {(query.data ?? []).map((d) => (
              <Link key={d.id} href={`/supplier/orders/${d.id}`} className="block bg-panel p-4 rounded-xl border border-borderc">
                <div className="flex justify-between text-sm font-semibold">
                  <span>{d.destinationLabel}</span>
                  <span className="uppercase text-primary">{d.status}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

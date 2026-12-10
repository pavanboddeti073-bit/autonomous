'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { Delivery } from '@resqswarm/shared-types';

export default function DriverDeliveriesPage() {
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['deliveries', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<Delivery[]>('/deliveries', { token }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">My Assigned Deliveries</h1>
        {(query.data ?? []).map((d) => (
          <Link key={d.id} href={`/driver/deliveries/${d.id}`} className="block bg-panel p-4 rounded-xl border border-borderc">
            <div className="flex justify-between text-sm font-semibold">
              <span>{d.destinationLabel}</span>
              <span className="uppercase text-primary">{d.status}</span>
            </div>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}

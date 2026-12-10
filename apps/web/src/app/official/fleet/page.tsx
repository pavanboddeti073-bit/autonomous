'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { Vehicle } from '@resqswarm/shared-types';

export default function OfficialFleetPage() {
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['vehicles', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<Vehicle[]>('/vehicles', { token }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Fleet & Vehicle Availability</h1>
        <div className="grid md:grid-cols-3 gap-4">
          {(query.data ?? []).map((v) => (
            <div key={v.id} className="bg-panel p-4 rounded-xl border border-borderc space-y-1 text-sm">
              <div className="font-bold">{v.registrationId}</div>
              <div className="text-xs text-muted uppercase">{v.vehicleType} • Capacity: {v.capacityUnits} units</div>
              <div className="text-xs font-semibold text-primary uppercase">{v.status}</div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

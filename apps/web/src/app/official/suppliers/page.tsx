'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import type { Supplier } from '@resqswarm/shared-types';

export default function OfficialSuppliersPage() {
  const query = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => apiFetch<Supplier[]>('/suppliers'),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Regional Supplier Network</h1>
        <div className="grid md:grid-cols-3 gap-4">
          {(query.data ?? []).map((s) => (
            <div key={s.id} className="bg-panel p-4 rounded-xl border border-borderc space-y-1">
              <div className="font-bold text-sm">{s.businessName}</div>
              <div className="text-xs text-muted">{s.locationLabel} • {s.category}</div>
              <div className="text-xs font-semibold text-success uppercase">{s.operatingStatus}</div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

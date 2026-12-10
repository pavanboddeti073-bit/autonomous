'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { RouteCandidate } from '@resqswarm/shared-types';

export default function OfficialRoutesPage() {
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['routes-eval', token],
    enabled: Boolean(token),
    queryFn: () =>
      apiFetch<{ candidates: RouteCandidate[] }>('/routes/evaluate', {
        method: 'POST',
        token,
        body: JSON.stringify({
          origin: { lat: 17.22, lng: 80.11 },
          destination: { lat: 17.2473, lng: 80.1514 },
          vehicleType: 'truck',
          requiredCapacityUnits: 500,
        }),
      }),
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Risk-Aware Route Evaluation</h1>
        <div className="space-y-3">
          {(query.data?.candidates ?? []).map((r) => (
            <div key={r.id} className="bg-panel p-5 rounded-xl border border-borderc space-y-2">
              <div className="flex justify-between font-bold">
                <span>{r.name}</span>
                <span className={r.recommended ? 'text-success' : 'text-emergency'}>
                  {r.recommended ? 'RECOMMENDED' : 'REJECTED'}
                </span>
              </div>
              <div className="text-xs text-muted">
                Distance: {r.distanceKm} km • Est Time: {r.estimatedMinutes} min • Total Cost: {r.costBreakdown.totalCost}
              </div>
              {r.rejectedReason && <div className="text-xs text-emergency font-semibold">{r.rejectedReason}</div>}
              {r.uncertaintyWarning && <div className="text-xs text-warning bg-warning/10 p-2 rounded">{r.uncertaintyWarning}</div>}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

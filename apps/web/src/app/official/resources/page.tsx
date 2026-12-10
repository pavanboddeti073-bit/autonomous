'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { AllocationRecommendation } from '@resqswarm/shared-types';

interface AllocationResponse {
  recommendations: AllocationRecommendation[];
  totalsByCategory: Record<
    string,
    { totalDemand: number; confirmedAvailableStock: number; totalAllocated: number; unmetDemand: number }
  >;
}

export default function OfficialResourcesPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['allocations', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<AllocationResponse>('/resource-allocations', { token }),
  });

  const computeMutation = useMutation({
    mutationFn: () => apiFetch<AllocationResponse>('/resource-allocations/compute', { method: 'POST', token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['allocations'] }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Deterministic Resource Optimisation</h1>
            <p className="text-sm text-muted">Allocations strictly respect confirmed supplier inventory constraints.</p>
          </div>
          <button
            type="button"
            onClick={() => computeMutation.mutate()}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold"
          >
            Recompute Allocations
          </button>
        </div>

        {query.data && (
          <>
            <div className="grid md:grid-cols-3 gap-4">
              {Object.entries(query.data.totalsByCategory).map(([cat, vals]) => (
                <div key={cat} className="bg-panel p-4 rounded-xl border border-borderc space-y-1 text-xs">
                  <div className="font-bold uppercase text-sm">{cat}</div>
                  <div>Demand: <strong>{vals.totalDemand}</strong></div>
                  <div>Confirmed Stock: <strong className="text-primary">{vals.confirmedAvailableStock}</strong></div>
                  <div>Allocated: <strong className="text-success">{vals.totalAllocated}</strong></div>
                  <div>Unmet Shortage: <strong className="text-emergency">{vals.unmetDemand}</strong></div>
                </div>
              ))}
            </div>

            <div className="bg-panel rounded-xl border border-borderc p-4 space-y-2">
              <h2 className="font-bold text-sm">Allocation Explanations</h2>
              {query.data.recommendations.map((rec, i) => (
                <div key={i} className="p-3 rounded-lg bg-panel-alt text-xs">
                  {rec.explanation}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { RiskMap } from '@/components/RiskMap';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { EmergencyIncident, RoadCondition, RouteCandidate, Supplier } from '@resqswarm/shared-types';

export default function MapPage() {
  const { token } = useAuthStore();

  const incidentsQuery = useQuery({
    queryKey: ['incidents', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<EmergencyIncident[]>('/incidents', { token }),
  });

  const suppliersQuery = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => apiFetch<Supplier[]>('/suppliers'),
  });

  const roadQuery = useQuery({
    queryKey: ['road-conditions'],
    queryFn: () => apiFetch<RoadCondition[]>('/road-conditions'),
  });

  const routesQuery = useQuery({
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
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold">Risk-Aware Emergency & Logistics Map</h1>
          <p className="text-sm text-muted">
            Red = Incidents • Blue = Suppliers • Dark Red/Amber = Road Hazards • Green = Recommended Feasible Route
          </p>
        </div>

        <RiskMap
          incidents={incidentsQuery.data ?? []}
          suppliers={suppliersQuery.data ?? []}
          roadConditions={roadQuery.data ?? []}
          routes={routesQuery.data?.candidates ?? []}
          heightClass="h-[500px]"
        />

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-panel rounded-xl border border-borderc p-4 space-y-2">
            <h2 className="font-bold text-sm">Road Condition Reports</h2>
            {(roadQuery.data ?? []).map((rc) => (
              <div key={rc.id} className="p-2.5 rounded-lg bg-panel-alt text-xs flex items-center justify-between">
                <div>
                  <div className="font-semibold">{rc.segmentName}</div>
                  <div className="text-muted">Verified: {rc.verified ? 'Yes' : 'Unverified'}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded font-bold uppercase ${
                    rc.status === 'closed' ? 'bg-emergency/15 text-emergency' : 'bg-warning/15 text-warning'
                  }`}
                >
                  {rc.status}
                </span>
              </div>
            ))}
          </div>

          <div className="bg-panel rounded-xl border border-borderc p-4 space-y-2">
            <h2 className="font-bold text-sm">Route Scoring & Constraints</h2>
            {!token ? (
              <p className="text-xs text-muted">Sign in to evaluate live delivery routes.</p>
            ) : (
              (routesQuery.data?.candidates ?? []).map((r) => (
                <div
                  key={r.id}
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    r.recommended ? 'border-success bg-success/10/40' : 'border-emergency/40 bg-emergency/10/30'
                  }`}
                >
                  <div className="font-bold flex justify-between">
                    <span>{r.name}</span>
                    <span>Cost: {r.costBreakdown.totalCost}</span>
                  </div>
                  {r.rejectedReason && <div className="text-emergency font-medium">{r.rejectedReason}</div>}
                  {r.uncertaintyWarning && <div className="text-warning">{r.uncertaintyWarning}</div>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

'use client';

import { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { EmergencyIncident, IncidentStatusHistoryEntry } from '@resqswarm/shared-types';

export default function IncidentDetailPage({
  params,
}: {
  params: Promise<{ incidentId: string }>;
}) {
  const { incidentId } = use(params);
  const { token } = useAuthStore();

  const query = useQuery({
    queryKey: ['incident', incidentId, token],
    enabled: Boolean(token),
    queryFn: () =>
      apiFetch<{ incident: EmergencyIncident; history: IncidentStatusHistoryEntry[] }>(
        `/incidents/${incidentId}`,
        { token }
      ),
  });

  return (
    <AppShell>
      <div className="max-w-3xl space-y-6">
        <Link href="/dashboard" className="text-sm text-primary hover:underline">← Back to Dashboard</Link>
        {!token ? (
          <p className="text-sm text-muted">Please sign in to view this incident.</p>
        ) : query.isLoading ? (
          <p className="text-sm text-muted">Loading incident...</p>
        ) : query.data ? (
          <>
            <div className="bg-panel rounded-xl border border-borderc p-6 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emergency uppercase">{query.data.incident.category}</span>
                <span className="px-2.5 py-1 rounded bg-panel-alt font-semibold uppercase">
                  {query.data.incident.status}
                </span>
              </div>
              <h1 className="text-2xl font-bold">{query.data.incident.title}</h1>
              <p className="text-sm text-ink/90">{query.data.incident.description}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                <div className="p-3 rounded-lg bg-panel-alt">
                  <div className="text-muted">Affected</div>
                  <div className="font-bold text-sm">{query.data.incident.affectedPeopleCount ?? 'N/A'}</div>
                </div>
                <div className="p-3 rounded-lg bg-panel-alt">
                  <div className="text-muted">Water Units</div>
                  <div className="font-bold text-sm">{query.data.incident.waterRequirementUnits ?? 0}</div>
                </div>
                <div className="p-3 rounded-lg bg-panel-alt">
                  <div className="text-muted">Food Packets</div>
                  <div className="font-bold text-sm">{query.data.incident.foodRequirementUnits ?? 0}</div>
                </div>
                <div className="p-3 rounded-lg bg-panel-alt">
                  <div className="text-muted">Medical Kits</div>
                  <div className="font-bold text-sm">{query.data.incident.medicalRequirementUnits ?? 0}</div>
                </div>
              </div>
              {query.data.incident.aiRecommendedUrgency && (
                <div className="p-3 rounded-lg bg-warning/10 border border-warning/30 text-xs text-warning">
                  AI Recommended Urgency: <strong>{query.data.incident.aiRecommendedUrgency.toUpperCase()}</strong>{' '}
                  (Advisory only — not an official severity classification)
                </div>
              )}
            </div>

            <div className="bg-panel rounded-xl border border-borderc p-6 space-y-3">
              <h2 className="font-bold">Status History</h2>
              {query.data.history.length === 0 ? (
                <p className="text-xs text-muted">Initial verified demo record.</p>
              ) : (
                query.data.history.map((h) => (
                  <div key={h.id} className="text-xs p-2.5 rounded bg-panel-alt flex justify-between">
                    <span>
                      {h.fromStatus ? `${h.fromStatus} → ` : ''}
                      <strong>{h.toStatus}</strong> {h.reason ? `(${h.reason})` : ''}
                    </span>
                    <span className="text-muted">{new Date(h.createdAt).toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-emergency">Incident not found or access denied.</p>
        )}
      </div>
    </AppShell>
  );
}

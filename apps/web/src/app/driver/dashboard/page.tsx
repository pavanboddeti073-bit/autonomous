'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { Delivery, Vehicle } from '@resqswarm/shared-types';

export default function DriverDashboardPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const vehiclesQuery = useQuery({
    queryKey: ['vehicles', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<Vehicle[]>('/vehicles', { token }),
  });

  const deliveriesQuery = useQuery({
    queryKey: ['deliveries', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<Delivery[]>('/deliveries', { token }),
  });

  const updateDelivery = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/deliveries/${id}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['deliveries'] }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Driver & Fleet Operations</h1>
            <p className="text-sm text-muted">Assigned deliveries and vehicle status. Simulated GPS positions are clearly labelled.</p>
          </div>
          <Link href="/driver/deliveries" className="text-sm text-primary font-semibold hover:underline">
            All My Deliveries
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-panel p-5 rounded-xl border border-borderc space-y-3">
            <h2 className="font-bold text-sm">Fleet Vehicles</h2>
            {(vehiclesQuery.data ?? []).map((v) => (
              <div key={v.id} className="p-3 rounded-lg bg-panel-alt text-xs flex items-center justify-between">
                <div>
                  <div className="font-bold">{v.registrationId} ({v.vehicleType})</div>
                  <div className="text-muted">Capacity: {v.capacityUnits} units • {v.locationSimulated ? 'Simulated GPS' : 'Live GPS'}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-panel border font-semibold uppercase">{v.status}</span>
              </div>
            ))}
          </div>

          <div className="bg-panel p-5 rounded-xl border border-borderc space-y-3">
            <h2 className="font-bold text-sm">Assigned Deliveries</h2>
            {(deliveriesQuery.data ?? []).length === 0 ? (
              <p className="text-xs text-muted">No deliveries assigned yet.</p>
            ) : (
              (deliveriesQuery.data ?? []).map((d) => (
                <div key={d.id} className="p-3 rounded-lg bg-panel-alt text-xs space-y-2">
                  <div className="flex justify-between font-bold">
                    <Link href={`/driver/deliveries/${d.id}`} className="text-primary hover:underline">
                      {d.destinationLabel}
                    </Link>
                    <span className="uppercase">{d.status}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateDelivery.mutate({ id: d.id, status: 'in_transit' })}
                      className="px-2 py-1 bg-primary text-white rounded"
                    >
                      Start Transit
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDelivery.mutate({ id: d.id, status: 'delivered' })}
                      className="px-2 py-1 bg-success text-white rounded"
                    >
                      Confirm Delivered
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

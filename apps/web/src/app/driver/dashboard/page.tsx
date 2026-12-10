'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { Delivery, Vehicle } from '@resqswarm/shared-types';

export default function DriverDashboardPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const [regId, setRegId] = useState('');
  const [vehType, setVehType] = useState('truck');
  const [capacity, setCapacity] = useState('400');
  const [gpsStatus, setGpsStatus] = useState('');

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

  const registerVehicleMutation = useMutation({
    mutationFn: () =>
      apiFetch('/vehicles', {
        method: 'POST',
        token,
        body: JSON.stringify({
          registrationId: regId,
          vehicleType: vehType,
          capacityUnits: Number(capacity),
        }),
      }),
    onSuccess: () => {
      setRegId('');
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });

  const shareGpsMutation = useMutation({
    mutationFn: ({ id, lat, lng, accuracyMeters }: { id: string; lat: number; lng: number; accuracyMeters?: number }) =>
      apiFetch(`/vehicles/${id}/location`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ lat, lng, accuracyMeters }),
      }),
    onSuccess: () => {
      setGpsStatus('Live GPS location updated on map.');
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
    onError: (err) => {
      setGpsStatus(err instanceof Error ? err.message : 'Unable to share GPS');
    },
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

  function handleShareLiveGps(vehicleId: string) {
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation unavailable.');
      return;
    }
    setGpsStatus('Requesting GPS permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        shareGpsMutation.mutate({
          id: vehicleId,
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracyMeters: Math.round(pos.coords.accuracy),
        });
      },
      () => setGpsStatus('GPS permission denied.')
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-ink">Driver & Fleet Operations</h1>
            <p className="text-sm text-muted">Register vehicles, share authorized live GPS positions, and update deliveries.</p>
          </div>
          <Link href="/driver/deliveries" className="text-sm text-primary font-semibold hover:underline">
            All My Deliveries
          </Link>
        </div>

        {gpsStatus && (
          <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs text-cyan">
            {gpsStatus}
          </div>
        )}

        {token && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              registerVehicleMutation.mutate();
            }}
            className="bg-panel p-4 rounded-xl border border-borderc flex flex-wrap items-center gap-3"
          >
            <input
              required
              placeholder="Registration ID (e.g., TS-04-AB-1234)"
              value={regId}
              onChange={(e) => setRegId(e.target.value)}
              className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-xs flex-1 min-w-[180px]"
            />
            <select
              value={vehType}
              onChange={(e) => setVehType(e.target.value)}
              className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-xs"
            >
              <option value="truck">Truck</option>
              <option value="van">Van</option>
              <option value="pickup">Pickup</option>
              <option value="boat">Boat</option>
              <option value="ambulance">Ambulance</option>
            </select>
            <input
              required
              type="number"
              min={10}
              placeholder="Capacity units"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-xs w-32"
            />
            <button
              type="submit"
              disabled={registerVehicleMutation.isPending}
              className="px-4 py-2 bg-primary text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Register Vehicle
            </button>
          </form>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-panel p-5 rounded-xl border border-borderc space-y-3">
            <h2 className="font-bold text-sm">Fleet Vehicles</h2>
            {(vehiclesQuery.data ?? []).map((v) => (
              <div key={v.id} className="p-3 rounded-lg bg-panel-alt border border-borderc text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold">{v.registrationId} ({v.vehicleType})</div>
                  <div className="text-muted">
                    Capacity: {v.capacityUnits} units • {v.locationSimulated ? 'Simulated GPS (DEMO)' : 'Live GPS'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleShareLiveGps(v.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary/15 border border-primary/40 text-cyan rounded font-semibold"
                  >
                    <MapPin className="w-3 h-3" /> Share GPS
                  </button>
                  <span className="px-2 py-0.5 rounded bg-panel border border-borderc font-semibold uppercase">{v.status}</span>
                </div>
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

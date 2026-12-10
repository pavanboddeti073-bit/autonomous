'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { SupplierProduct } from '@resqswarm/shared-types';

export default function SupplierDashboardPage() {
  const { user, token } = useAuthStore();
  const queryClient = useQueryClient();

  const [showRegister, setShowRegister] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('Drinking water');
  const [locationLabel, setLocationLabel] = useState('');
  const [lat, setLat] = useState('17.2473');
  const [lng, setLng] = useState('80.1514');
  const [regMsg, setRegMsg] = useState('');

  const invQuery = useQuery({
    queryKey: ['inventory'],
    queryFn: () => apiFetch<SupplierProduct[]>('/inventory'),
  });

  const registerSupplierMutation = useMutation({
    mutationFn: () =>
      apiFetch('/suppliers', {
        method: 'POST',
        token,
        body: JSON.stringify({
          businessName,
          category,
          locationLabel,
          coordinates: { lat: Number(lat), lng: Number(lng) },
          deliveryCapable: true,
        }),
      }),
    onSuccess: () => {
      setRegMsg('Supplier registered and added to the live map.');
      setBusinessName('');
      setLocationLabel('');
      setShowRegister(false);
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (err) => {
      setRegMsg(err instanceof Error ? err.message : 'Supplier registration failed');
    },
  });

  const products = invQuery.data ?? [];
  const totalAvailable = products.reduce((s, p) => s + p.availableQuantity, 0);
  const totalReserved = products.reduce((s, p) => s + p.reservedQuantity, 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-ink">Supplier & Shop Network Dashboard</h1>
            <p className="text-sm text-muted">Register your shop/depot, manage verified emergency inventory, and track reservations.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowRegister((v) => !v)}
              className="px-4 py-2 bg-panel-alt border border-borderc text-cyan rounded-lg text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Register Supplier
            </button>
            <Link href="/supplier/inventory/new" className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold">
              + Add Product
            </Link>
          </div>
        </div>

        {regMsg && (
          <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 text-sm text-cyan">
            {regMsg}
          </div>
        )}

        {showRegister && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              registerSupplierMutation.mutate();
            }}
            className="bg-panel p-5 rounded-xl border border-borderc space-y-3"
          >
            <h2 className="font-bold text-sm text-ink">Register New Supplier / Local Shop</h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                required
                placeholder="Business / Shop Name"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              >
                <option value="Drinking water">Drinking Water</option>
                <option value="Grocery">Grocery / Food</option>
                <option value="Medical supplies">Medical Supplies / Pharmacy</option>
                <option value="Relief materials">Relief Materials</option>
              </select>
              <input
                required
                placeholder="Address / Town"
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                required
                type="number"
                step="any"
                placeholder="Latitude"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm w-36"
              />
              <input
                required
                type="number"
                step="any"
                placeholder="Longitude"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm w-36"
              />
              <button
                type="button"
                onClick={() =>
                  navigator.geolocation?.getCurrentPosition((p) => {
                    setLat(String(p.coords.latitude.toFixed(5)));
                    setLng(String(p.coords.longitude.toFixed(5)));
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-panel-alt border border-borderc text-xs text-cyan"
              >
                <MapPin className="w-3.5 h-3.5" /> Use My GPS
              </button>
              <button
                type="submit"
                disabled={registerSupplierMutation.isPending}
                className="ml-auto px-5 py-2 bg-success text-bg font-bold rounded-lg text-sm"
              >
                {registerSupplierMutation.isPending ? 'Saving...' : 'Save Supplier'}
              </button>
            </div>
          </form>
        )}

        {!user || !['supplier', 'shop_owner', 'official', 'admin'].includes(user.role) ? (
          <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 text-sm text-warning">
            Supplier role required to register suppliers or manage inventory.
          </div>
        ) : null}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-panel p-4 rounded-xl border border-borderc">
            <div className="text-xs text-muted">Total SKUs</div>
            <div className="text-2xl font-bold mt-1">{products.length}</div>
          </div>
          <div className="bg-panel p-4 rounded-xl border border-borderc">
            <div className="text-xs text-muted">Available Units</div>
            <div className="text-2xl font-bold text-success mt-1">{totalAvailable}</div>
          </div>
          <div className="bg-panel p-4 rounded-xl border border-borderc">
            <div className="text-xs text-muted">Reserved Units</div>
            <div className="text-2xl font-bold text-warning mt-1">{totalReserved}</div>
          </div>
          <div className="bg-panel p-4 rounded-xl border border-borderc">
            <div className="text-xs text-muted">Quick Links</div>
            <div className="flex flex-col text-xs font-semibold text-primary mt-1 gap-1">
              <Link href="/supplier/inventory">Manage Inventory</Link>
              <Link href="/supplier/orders">View Orders</Link>
            </div>
          </div>
        </div>

        <div className="bg-panel rounded-xl border border-borderc overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-panel-alt border-b border-borderc text-xs uppercase text-muted">
              <tr>
                <th className="p-3">Product</th>
                <th className="p-3">Supplier</th>
                <th className="p-3">Category</th>
                <th className="p-3">Available</th>
                <th className="p-3">Reserved</th>
                <th className="p-3">Trust Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderc/60">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-medium">{p.name}</td>
                  <td className="p-3 text-xs text-muted">{p.supplierName}</td>
                  <td className="p-3 uppercase text-xs">{p.category}</td>
                  <td className="p-3 font-bold text-success">{p.availableQuantity} {p.unit}</td>
                  <td className="p-3 font-semibold text-warning">{p.reservedQuantity}</td>
                  <td className="p-3 text-xs uppercase">{p.trustLevel.replace('_', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

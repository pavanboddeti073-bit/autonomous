'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { SupplierProduct } from '@resqswarm/shared-types';

export default function SupplierDashboardPage() {
  const { user } = useAuthStore();
  const invQuery = useQuery({
    queryKey: ['inventory'],
    queryFn: () => apiFetch<SupplierProduct[]>('/inventory'),
  });

  const products = invQuery.data ?? [];
  const totalAvailable = products.reduce((s, p) => s + p.availableQuantity, 0);
  const totalReserved = products.reduce((s, p) => s + p.reservedQuantity, 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Supplier & Shop Network Dashboard</h1>
            <p className="text-sm text-muted">Manage verified emergency inventory, reservations, and dispatch readiness.</p>
          </div>
          <Link href="/supplier/inventory/new" className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold">
            + Add Product
          </Link>
        </div>

        {!user || !['supplier', 'shop_owner', 'official', 'admin'].includes(user.role) ? (
          <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 text-sm text-warning">
            Supplier role required to manage inventory. Sign in with the Demo Supplier account to test.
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

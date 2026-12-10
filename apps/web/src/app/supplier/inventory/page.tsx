'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { SupplierProduct } from '@resqswarm/shared-types';

export default function SupplierInventoryPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();
  const invQuery = useQuery({
    queryKey: ['inventory'],
    queryFn: () => apiFetch<SupplierProduct[]>('/inventory'),
  });

  const updateQty = useMutation({
    mutationFn: ({ id, availableQuantity }: { id: string; availableQuantity: number }) =>
      apiFetch(`/inventory/${id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ availableQuantity }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventory'] }),
  });

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Supplier Inventory Management</h1>
          <Link href="/supplier/inventory/new" className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold">
            + Add Product
          </Link>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {(invQuery.data ?? []).map((p) => (
            <div key={p.id} className="bg-panel p-4 rounded-xl border border-borderc flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm">{p.name}</div>
                <div className="text-xs text-muted">{p.supplierName}</div>
                <div className="text-xs mt-1">
                  Available: <strong>{p.availableQuantity} {p.unit}</strong> • Reserved: {p.reservedQuantity}
                </div>
              </div>
              {token && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateQty.mutate({ id: p.id, availableQuantity: p.availableQuantity + 50 })}
                    className="px-2.5 py-1.5 bg-panel-alt hover:bg-primary/20 rounded text-xs font-semibold"
                  >
                    +50
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

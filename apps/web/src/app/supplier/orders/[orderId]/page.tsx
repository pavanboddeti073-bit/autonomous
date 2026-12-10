'use client';

import { use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';

export default function SupplierOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = use(params);
  return (
    <AppShell>
      <div className="space-y-4">
        <Link href="/supplier/orders" className="text-sm text-primary hover:underline">← Back to Orders</Link>
        <h1 className="text-2xl font-bold">Order #{orderId.slice(0, 8)}</h1>
        <p className="text-sm text-muted">Order reservation and dispatch tracking active.</p>
      </div>
    </AppShell>
  );
}

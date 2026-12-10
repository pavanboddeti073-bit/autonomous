'use client';

import { use } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';

export default function DriverDeliveryDetailPage({
  params,
}: {
  params: Promise<{ deliveryId: string }>;
}) {
  const { deliveryId } = use(params);
  return (
    <AppShell>
      <div className="space-y-4">
        <Link href="/driver/deliveries" className="text-sm text-primary hover:underline">← Back to Deliveries</Link>
        <h1 className="text-2xl font-bold">Delivery #{deliveryId.slice(0, 8)}</h1>
        <p className="text-sm text-muted">Route instructions and delivery confirmation.</p>
      </div>
    </AppShell>
  );
}

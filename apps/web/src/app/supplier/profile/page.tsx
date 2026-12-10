'use client';

import { AppShell } from '@/components/AppShell';
import { useAuthStore } from '@/store/authStore';

export default function SupplierProfilePage() {
  const { user } = useAuthStore();
  return (
    <AppShell>
      <div className="max-w-xl bg-panel p-6 rounded-xl border border-borderc space-y-2">
        <h1 className="text-xl font-bold">Supplier Business Profile</h1>
        <p className="text-sm text-muted">Account: {user?.fullName ?? 'Not signed in'}</p>
        <p className="text-sm text-muted">Operating Status: Open • Delivery Capable: Yes</p>
      </div>
    </AppShell>
  );
}

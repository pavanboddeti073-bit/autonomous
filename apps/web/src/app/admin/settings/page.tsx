'use client';

import { AppShell } from '@/components/AppShell';

export default function AdminSettingsPage() {
  return (
    <AppShell>
      <div className="max-w-xl bg-panel p-6 rounded-xl border border-borderc space-y-2 text-sm">
        <h1 className="text-xl font-bold">Admin System Settings</h1>
        <p className="text-muted">Human Approval Gate: <strong>Enforced</strong></p>
        <p className="text-muted">Official Government Webhook Integration: <strong>Internal Official Dashboard (No unconfigured external dispatch)</strong></p>
      </div>
    </AppShell>
  );
}

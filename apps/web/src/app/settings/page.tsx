'use client';

import { AppShell } from '@/components/AppShell';
import { useAuthStore } from '@/store/authStore';

export default function SettingsPage() {
  const { user } = useAuthStore();
  return (
    <AppShell>
      <div className="max-w-xl space-y-4">
        <h1 className="text-2xl font-bold">Settings & Privacy</h1>
        <div className="bg-panel rounded-xl border border-borderc p-6 space-y-3 text-sm">
          <div className="flex justify-between py-2 border-b border-borderc/60">
            <span>Preferred Language</span>
            <strong className="uppercase">{user?.preferredLanguage ?? 'en'}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-borderc/60">
            <span>Location Sharing</span>
            <span className="text-success font-medium">Explicit Consent Only</span>
          </div>
          <div className="flex justify-between py-2">
            <span>Offline PWA Queue</span>
            <span className="text-primary font-medium">Enabled</span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

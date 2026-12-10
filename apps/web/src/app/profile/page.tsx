'use client';

import { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { UserProfile } from '@resqswarm/shared-types';

export default function ProfilePage() {
  const { token, user, setSession } = useAuthStore();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [locationLabel, setLocationLabel] = useState(user?.locationLabel ?? '');
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    const updated = await apiFetch<UserProfile>('/profiles/me', {
      method: 'PATCH',
      token,
      body: JSON.stringify({ fullName, locationLabel }),
    });
    setSession(token, updated);
    setSaved(true);
  }

  return (
    <AppShell>
      <div className="max-w-xl space-y-4">
        <h1 className="text-2xl font-bold">My Profile</h1>
        {!user ? (
          <p className="text-sm text-muted">Please sign in to manage your profile.</p>
        ) : (
          <form onSubmit={handleSave} className="bg-panel rounded-xl border border-borderc p-6 space-y-4">
            <div className="text-xs text-muted">
              Role: <strong className="uppercase">{user.role}</strong> • Verification: <strong>{user.verificationStatus}</strong>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Location Label</label>
              <input
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
            </div>
            {saved && <p className="text-xs text-success">Profile updated.</p>}
            <button type="submit" className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-semibold">
              Save Changes
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}

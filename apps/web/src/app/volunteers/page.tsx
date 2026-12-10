'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { VolunteerProfile } from '@resqswarm/shared-types';

export default function VolunteersPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();
  const [serviceArea, setServiceArea] = useState('');
  const [skillsText, setSkillsText] = useState('Water distribution, Food distribution');

  const query = useQuery({
    queryKey: ['volunteers', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<VolunteerProfile[]>('/volunteers', { token }),
  });

  const registerMutation = useMutation({
    mutationFn: () =>
      apiFetch('/volunteers', {
        method: 'POST',
        token,
        body: JSON.stringify({
          serviceArea,
          skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
          available: true,
        }),
      }),
    onSuccess: () => {
      setServiceArea('');
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
    },
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Community Help & Volunteer Network</h1>
          <p className="text-sm text-muted">
            Verified volunteers matched by proximity, skills, and availability. Medical/technical rescue requires verified credentials.
          </p>
        </div>

        {token && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              registerMutation.mutate();
            }}
            className="bg-panel rounded-xl border border-borderc p-5 space-y-3"
          >
            <h2 className="font-bold text-sm">Register / Update Volunteer Availability</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Service area (e.g., Khammam / Village A)"
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
              <input
                required
                placeholder="Skills (comma separated)"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={registerMutation.isPending}
              className="px-4 py-2 bg-success text-white rounded-lg text-sm font-semibold"
            >
              {registerMutation.isPending ? 'Saving...' : 'Save Volunteer Profile'}
            </button>
          </form>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          {(query.data ?? []).map((v) => (
            <div key={v.id} className="bg-panel rounded-xl border border-borderc p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">{v.fullName}</span>
                <span className={`text-xs px-2 py-0.5 rounded font-semibold ${v.available ? 'bg-success/10 text-success' : 'bg-panel-alt text-muted'}`}>
                  {v.available ? 'Available' : 'Unavailable'}
                </span>
              </div>
              <div className="text-xs text-muted">Area: {v.serviceArea} • Verified: {v.verified ? 'Yes' : 'Pending'}</div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {v.skills.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded bg-panel-alt text-xs">{s}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

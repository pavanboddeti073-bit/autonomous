'use client';

import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { useAuthStore } from '@/store/authStore';

export default function AdminDashboardPage() {
  const { user } = useAuthStore();
  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Platform Administration</h1>
        {user?.role !== 'admin' && (
          <div className="p-4 rounded-xl bg-emergency/10 border border-emergency/30 text-sm text-emergency">
            Administrator privileges required.
          </div>
        )}
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { href: '/admin/users', title: 'Users', desc: 'Inspect registered accounts and statuses' },
            { href: '/admin/roles', title: 'Role Verifications', desc: 'Approve or reject sensitive official role requests' },
            { href: '/admin/audit-logs', title: 'Audit Logs', desc: 'Review security and operational audit trail' },
            { href: '/admin/reports', title: 'Flagged Reports', desc: 'Moderation and misinformation queue' },
            { href: '/admin/settings', title: 'System Settings', desc: 'Platform safety and integration configuration' },
          ].map((c) => (
            <Link key={c.href} href={c.href} className="bg-panel p-5 rounded-xl border border-borderc hover:border-primary transition">
              <div className="font-bold">{c.title}</div>
              <div className="text-xs text-muted mt-1">{c.desc}</div>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

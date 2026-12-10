'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { UserProfile } from '@resqswarm/shared-types';

const DEMO_ACCOUNTS = [
  { label: 'Citizen (DEMO)', email: 'citizen.demo@resqswarm.local', route: '/dashboard' },
  { label: 'Official Coordinator (DEMO)', email: 'official.demo@resqswarm.local', route: '/official/dashboard' },
  { label: 'Supplier (DEMO)', email: 'supplier.demo@resqswarm.local', route: '/supplier/dashboard' },
  { label: 'Driver (DEMO)', email: 'driver.demo@resqswarm.local', route: '/driver/dashboard' },
  { label: 'Volunteer (DEMO)', email: 'volunteer.demo@resqswarm.local', route: '/volunteers' },
  { label: 'Admin (DEMO)', email: 'admin.demo@resqswarm.local', route: '/admin/dashboard' },
];

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(loginEmail: string, loginPass: string, redirectTo?: string) {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      setSession(res.token, res.user);
      if (redirectTo) {
        router.push(redirectTo);
      } else if (['official', 'emergency_coordinator', 'village_officer'].includes(res.user.role)) {
        router.push('/official/dashboard');
      } else if (res.user.role === 'supplier' || res.user.role === 'shop_owner') {
        router.push('/supplier/dashboard');
      } else if (res.user.role === 'driver') {
        router.push('/driver/dashboard');
      } else if (res.user.role === 'admin') {
        router.push('/admin/dashboard');
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-panel rounded-2xl p-8 space-y-6 shadow-xl">
        <div>
          <Link href="/" className="text-xs font-semibold text-primary hover:underline">← ResQSwarm Home</Link>
          <h1 className="text-2xl font-bold text-ink mt-2">Sign in to ResQSwarm</h1>
          <p className="text-sm text-muted">Access emergency coordination, community feed, and logistics.</p>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-emergency/10 border border-emergency/30 text-sm text-emergency">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLogin(email, password);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-ink mb-1">Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-ink mb-1">Password</label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-primary hover:bg-blue-600 text-white font-semibold rounded-lg text-sm transition disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="border-t border-borderc pt-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            One-Click Demo Accounts (DEMO DATA)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => handleLogin(acc.email, 'DemoPass123!', acc.route)}
                className="text-left px-3 py-2 rounded-lg border border-borderc hover:bg-panel-alt text-xs font-medium text-ink"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-sm text-muted">
          Need an account?{' '}
          <Link href="/register" className="text-primary font-semibold hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { UserProfile } from '@resqswarm/shared-types';

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [requestedRole, setRequestedRole] = useState('citizen');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile; verificationNotice?: string }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            email,
            password,
            requestedRole,
            preferredLanguage,
          }),
        }
      );
      setSession(res.token, res.user);
      if (res.verificationNotice) {
        setNotice(res.verificationNotice);
        setTimeout(() => router.push('/dashboard'), 1800);
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-panel rounded-2xl p-8 space-y-5 shadow-xl">
        <div>
          <Link href="/" className="text-xs font-semibold text-primary hover:underline">← ResQSwarm Home</Link>
          <h1 className="text-2xl font-bold text-ink mt-2">Create ResQSwarm Account</h1>
          <p className="text-sm text-muted">Official and coordinator roles require administrator verification.</p>
        </div>

        {error && <div role="alert" className="p-3 rounded-lg bg-emergency/10 text-sm text-emergency">{error}</div>}
        {notice && <div className="p-3 rounded-lg bg-warning/10 text-sm text-warning">{notice}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium mb-1">Full Name</label>
            <input
              id="fullName"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium mb-1">Email</label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-pass" className="block text-sm font-medium mb-1">Password (min 8 chars)</label>
            <input
              id="reg-pass"
              type="password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="role" className="block text-sm font-medium mb-1">Role</label>
              <select
                id="role"
                value={requestedRole}
                onChange={(e) => setRequestedRole(e.target.value)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              >
                <option value="citizen">Citizen</option>
                <option value="volunteer">Volunteer</option>
                <option value="supplier">Supplier</option>
                <option value="shop_owner">Shop Owner</option>
                <option value="driver">Driver</option>
                <option value="village_officer">Village Officer (Verified)</option>
                <option value="official">Official (Verified)</option>
              </select>
            </div>
            <div>
              <label htmlFor="lang" className="block text-sm font-medium mb-1">Language</label>
              <select
                id="lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full px-3 py-2 border border-borderc bg-panel-alt text-ink rounded-lg text-sm"
              >
                <option value="en">English</option>
                <option value="te">Telugu (తెలుగు)</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-primary hover:bg-blue-600 text-white font-semibold rounded-lg text-sm"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
        <p className="text-center text-sm text-muted">
          Already registered? <Link href="/login" className="text-primary font-semibold hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}

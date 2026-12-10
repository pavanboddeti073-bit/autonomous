'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

interface AnalyticsData {
  totalIncidents: number;
  verifiedIncidents: number;
  openRequests: number;
  totalDemand: number;
  totalAvailableStock: number;
  totalReservedStock: number;
  totalUnmetDemand: number;
  activeSuppliers: number;
  availableVehicles: number;
  deliveriesInProgress: number;
  completedDeliveries: number;
  totalsByCategory?: Record<
    string,
    { totalDemand: number; confirmedAvailableStock: number; totalAllocated: number; unmetDemand: number }
  >;
}

export default function OfficialAnalyticsPage() {
  const { token } = useAuthStore();
  const query = useQuery({
    queryKey: ['analytics', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<AnalyticsData>('/analytics', { token }),
  });

  const data = query.data;
  const chartRows = data?.totalsByCategory
    ? Object.entries(data.totalsByCategory).map(([cat, v]) => ({
        category: cat.toUpperCase(),
        demand: v.totalDemand,
        stock: v.confirmedAvailableStock,
        allocated: v.totalAllocated,
        unmet: v.unmetDemand,
      }))
    : [];

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2 text-ink">
              <BarChart3 className="w-5 h-5 text-cyan" /> Operational Intelligence & Analytics
            </h1>
            <p className="text-xs text-muted">
              Real-time supply chain metrics computed from active database records (includes clearly labelled DEMO DATA).
            </p>
          </div>
        </div>

        {!token ? (
          <div className="p-4 rounded-xl bg-panel border border-borderc text-sm text-muted">
            Sign in with an Official or Coordinator account to view operational analytics.
          </div>
        ) : data ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total Incidents', val: data.totalIncidents, color: 'text-ink' },
                { label: 'Verified Incidents', val: data.verifiedIncidents, color: 'text-success' },
                { label: 'Total Demand', val: data.totalDemand, color: 'text-warning' },
                { label: 'Available Stock', val: data.totalAvailableStock, color: 'text-cyan' },
                { label: 'Reserved Stock', val: data.totalReservedStock, color: 'text-primary' },
                { label: 'Unmet Demand', val: data.totalUnmetDemand, color: 'text-emergency' },
                { label: 'Active Suppliers', val: data.activeSuppliers, color: 'text-cyan' },
                { label: 'Available Vehicles', val: data.availableVehicles, color: 'text-success' },
              ].map((m) => (
                <div key={m.label} className="bg-panel border border-borderc rounded-xl p-4">
                  <div className="text-[11px] text-muted uppercase">{m.label}</div>
                  <div className={`text-2xl font-bold mt-1 ${m.color}`}>{m.val}</div>
                </div>
              ))}
            </div>

            <div className="bg-panel border border-borderc rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-ink">Supply vs Demand & Allocation by Category</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#24344D" />
                    <XAxis dataKey="category" stroke="#8FA4C0" fontSize={12} />
                    <YAxis stroke="#8FA4C0" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#101A2B', borderColor: '#24344D', color: '#F3F7FF' }}
                    />
                    <Bar dataKey="demand" fill="#FF465A" radius={[4, 4, 0, 0]} name="Demand" />
                    <Bar dataKey="stock" fill="#21C7F3" radius={[4, 4, 0, 0]} name="Confirmed Stock" />
                    <Bar dataKey="allocated" fill="#21D6A0" radius={[4, 4, 0, 0]} name="Allocated" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">Loading analytics...</p>
        )}
      </div>
    </AppShell>
  );
}

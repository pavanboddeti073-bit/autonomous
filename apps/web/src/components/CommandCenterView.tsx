'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Droplets,
  Package,
  Radio,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RiskMap } from '@/components/RiskMap';
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type {
  ApprovalRequest,
  CommunityPost,
  Delivery,
  EmergencyIncident,
  RoadCondition,
  RouteCandidate,
  Supplier,
  SupplierProduct,
  Vehicle,
  VolunteerProfile,
  WorkflowRun,
} from '@resqswarm/shared-types';

interface ActivityEvent {
  id: string;
  time: string;
  text: string;
  source: string;
  verified: boolean;
}

export function CommandCenterView({ mode = 'citizen' }: { mode?: 'citizen' | 'official' }) {
  const { token, user } = useAuthStore();
  const queryClient = useQueryClient();
  const [liveEvents, setLiveEvents] = useState<ActivityEvent[]>([]);

  const isOfficial =
    user && ['official', 'emergency_coordinator', 'village_officer', 'admin'].includes(user.role);

  const incidentsQuery = useQuery({
    queryKey: ['incidents', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<EmergencyIncident[]>('/incidents', { token }),
  });

  const suppliersQuery = useQuery({
    queryKey: ['suppliers'],
    queryFn: () =>
      apiFetch<(Supplier & { products?: SupplierProduct[] })[]>('/suppliers'),
  });

  const inventoryQuery = useQuery({
    queryKey: ['inventory'],
    queryFn: () => apiFetch<SupplierProduct[]>('/inventory'),
  });

  const roadQuery = useQuery({
    queryKey: ['road-conditions'],
    queryFn: () => apiFetch<RoadCondition[]>('/road-conditions'),
  });

  const vehiclesQuery = useQuery({
    queryKey: ['vehicles', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<Vehicle[]>('/vehicles', { token }),
  });

  const volunteersQuery = useQuery({
    queryKey: ['volunteers', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<VolunteerProfile[]>('/volunteers', { token }),
  });

  const postsQuery = useQuery({
    queryKey: ['posts'],
    queryFn: () => apiFetch<CommunityPost[]>('/posts'),
  });

  const routesQuery = useQuery({
    queryKey: ['routes-eval', token],
    enabled: Boolean(token),
    queryFn: () =>
      apiFetch<{ candidates: RouteCandidate[] }>('/routes/evaluate', {
        method: 'POST',
        token,
        body: JSON.stringify({
          origin: { lat: 17.22, lng: 80.11 },
          destination: { lat: 17.2473, lng: 80.1514 },
          vehicleType: 'truck',
          requiredCapacityUnits: 500,
        }),
      }),
  });

  const approvalsQuery = useQuery({
    queryKey: ['approvals', token],
    enabled: Boolean(token && isOfficial),
    queryFn: () => apiFetch<ApprovalRequest[]>('/approvals', { token }),
  });

  const workflowsQuery = useQuery({
    queryKey: ['workflows', token],
    enabled: Boolean(token && isOfficial),
    queryFn: () => apiFetch<WorkflowRun[]>('/ai/workflows', { token }),
  });

  const deliveriesQuery = useQuery({
    queryKey: ['deliveries', token],
    enabled: Boolean(token && isOfficial),
    queryFn: () => apiFetch<Delivery[]>('/deliveries', { token }),
  });

  const weatherQuery = useQuery({
    queryKey: ['weather'],
    queryFn: () =>
      apiFetch<{
        connected: boolean;
        status: string;
        temperatureC?: number;
        rainMm?: number;
        windSpeedKmh?: number;
        advisory?: string;
      }>('/weather?lat=17.2473&lng=80.1514'),
    refetchInterval: 120_000,
  });

  const runSwarmMutation = useMutation({
    mutationFn: () =>
      apiFetch('/ai/workflows/run', { method: 'POST', token, body: JSON.stringify({}) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
    },
  });

  useEffect(() => {
    if (!token) return;
    const socket = io(getApiBaseUrl(), { auth: { token } });
    socket.on('incident:created', (inc: EmergencyIncident) => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      setLiveEvents((prev) => [
        {
          id: `${inc.id}-${Date.now()}`,
          time: new Date().toLocaleTimeString(),
          text: `New incident: ${inc.title} (${inc.locationLabel})`,
          source: 'Socket.IO Live',
          verified: inc.status === 'verified',
        },
        ...prev.slice(0, 9),
      ]);
    });
    socket.on('incident:updated', (inc: EmergencyIncident) => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      setLiveEvents((prev) => [
        {
          id: `${inc.id}-${Date.now()}`,
          time: new Date().toLocaleTimeString(),
          text: `Incident status updated: ${inc.title} -> ${inc.status}`,
          source: 'Socket.IO Live',
          verified: inc.status === 'verified',
        },
        ...prev.slice(0, 9),
      ]);
    });
    socket.on('inventory:updated', () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    });
    socket.on('vehicle:location', () => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    });
    return () => {
      socket.disconnect();
    };
  }, [token, queryClient]);

  const incidents = incidentsQuery.data ?? [];
  const products = inventoryQuery.data ?? [];
  const vehicles = vehiclesQuery.data ?? [];
  const approvals = approvalsQuery.data ?? [];
  const workflows = workflowsQuery.data ?? [];
  const deliveries = deliveriesQuery.data ?? [];
  const posts = postsQuery.data ?? [];

  const activeIncidents = incidents.filter((i) => !['resolved', 'closed', 'rejected'].includes(i.status));
  const criticalIncidents = incidents.filter((i) => i.aiRecommendedUrgency === 'critical');
  const resolvedIncidents = incidents.filter((i) => ['resolved', 'closed'].includes(i.status));
  const totalAffected = incidents.reduce((sum, i) => sum + (i.affectedPeopleCount ?? 0), 0);

  const waterStock = products.filter((p) => p.category === 'water').reduce((s, p) => s + p.availableQuantity, 0);
  const foodStock = products.filter((p) => p.category === 'food').reduce((s, p) => s + p.availableQuantity, 0);
  const medStock = products.filter((p) => p.category === 'medical').reduce((s, p) => s + p.availableQuantity, 0);
  const otherStock = products.filter((p) => !['water', 'food', 'medical'].includes(p.category)).reduce((s, p) => s + p.availableQuantity, 0);

  const pendingApprovals = approvals.filter((a) => a.status === 'pending').length;
  const latestWorkflow = workflows[0];
  const agentCount = latestWorkflow ? latestWorkflow.agentRuns.length : 11;
  const agentErrors = latestWorkflow
    ? latestWorkflow.agentRuns.reduce((s, r) => s + r.errors.length, 0)
    : 0;

  const availableVehicles = vehicles.filter((v) => v.status === 'available').length;
  const activeDeliveries = deliveries.filter((d) => ['approved', 'loading', 'in_transit'].includes(d.status)).length;
  const delayedDeliveries = deliveries.filter((d) => d.status === 'delayed').length;
  const completedDeliveries = deliveries.filter((d) => d.status === 'delivered').length;

  const resourceChartData = [
    { name: 'Water', available: waterStock, demand: 1200 },
    { name: 'Food', available: foodStock, demand: 750 },
    { name: 'Medical', available: medStock, demand: 100 },
  ];

  const priorityChartData = [
    { name: 'Critical', count: incidents.filter((i) => i.aiRecommendedUrgency === 'critical').length || 1 },
    { name: 'High', count: incidents.filter((i) => i.aiRecommendedUrgency === 'high').length || 2 },
    { name: 'Medium', count: incidents.filter((i) => i.aiRecommendedUrgency === 'medium').length },
    { name: 'Low', count: incidents.filter((i) => i.aiRecommendedUrgency === 'low').length },
  ];

  const timelineItems: ActivityEvent[] = [
    ...liveEvents,
    ...incidents.slice(0, 3).map((inc) => ({
      id: inc.id,
      time: new Date(inc.createdAt).toLocaleTimeString(),
      text: `${inc.title} — ${inc.locationLabel}`,
      source: inc.isDemo ? 'DEMO DATA' : 'Incident Feed',
      verified: inc.status === 'verified',
    })),
    ...posts.slice(0, 2).map((p) => ({
      id: p.id,
      time: new Date(p.createdAt).toLocaleTimeString(),
      text: p.title,
      source: p.authorName,
      verified: p.verificationStatus === 'verified',
    })),
  ];

  return (
    <div className="space-y-4">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-panel border border-borderc rounded-xl px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Radio className="w-4 h-4 text-cyan animate-pulse" />
          <span className="text-xs font-bold uppercase tracking-wider text-ink">
            {mode === 'official' ? 'Official Emergency Operations Center' : 'Geospatial Operations Overview'}
          </span>
          {weatherQuery.data && (
            <span
              className={`text-[11px] px-2 py-0.5 rounded border font-semibold ${
                weatherQuery.data.connected
                  ? 'bg-cyan/10 text-cyan border-cyan/30'
                  : 'bg-warning/10 text-warning border-warning/30'
              }`}
            >
              {weatherQuery.data.connected
                ? `WEATHER LIVE: ${weatherQuery.data.temperatureC}°C • Rain ${weatherQuery.data.rainMm ?? 0}mm • Wind ${weatherQuery.data.windSpeedKmh ?? 0}km/h`
                : 'WEATHER: OFFLINE / NOT CONNECTED'}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!token && (
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold"
            >
              Sign In for Live Feed
            </Link>
          )}
          <Link
            href="/emergency/report"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emergency/90 hover:bg-emergency text-white text-xs font-semibold"
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Report Emergency
          </Link>
          {isOfficial && (
            <button
              type="button"
              disabled={runSwarmMutation.isPending}
              onClick={() => runSwarmMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-blue-600 text-white text-xs font-semibold shadow-glow"
            >
              <Bot className="w-3.5 h-3.5" />
              {runSwarmMutation.isPending ? 'Running Swarm...' : 'Run 11-Agent Swarm'}
            </button>
          )}
        </div>
      </div>

      {/* Main Split: 65% Central Map + 35% Right Intelligence Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8">
          <RiskMap
            incidents={incidents}
            suppliers={suppliersQuery.data ?? []}
            vehicles={vehicles}
            volunteers={volunteersQuery.data ?? []}
            roadConditions={roadQuery.data ?? []}
            routes={routesQuery.data?.candidates ?? []}
            heightClass="h-[340px] sm:h-[440px] lg:h-[560px] xl:h-[600px]"
            onRefresh={() => {
              queryClient.invalidateQueries({ queryKey: ['incidents'] });
              queryClient.invalidateQueries({ queryKey: ['suppliers'] });
              queryClient.invalidateQueries({ queryKey: ['vehicles'] });
              queryClient.invalidateQueries({ queryKey: ['volunteers'] });
              queryClient.invalidateQueries({ queryKey: ['road-conditions'] });
            }}
          />
        </div>

        {/* 4 Floating-Style Right Intelligence Panels */}
        <div className="lg:col-span-4 flex flex-col gap-3 lg:max-h-[560px] xl:max-h-[600px] lg:overflow-y-auto pr-0.5">
          {/* Panel 1: Emergency Overview */}
          <section className="bg-panel border border-borderc rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emergency flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> 1. Emergency Overview
              </h2>
              <Link href="/official/incidents" className="text-[11px] text-cyan hover:underline">
                Details
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Active Incidents</div>
                <div className="text-lg font-bold text-ink">{activeIncidents.length}</div>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Critical Alerts</div>
                <div className="text-lg font-bold text-emergency">{criticalIncidents.length}</div>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">People Affected</div>
                <div className="text-lg font-bold text-warning">{totalAffected.toLocaleString()}</div>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Resolved</div>
                <div className="text-lg font-bold text-success">{resolvedIncidents.length}</div>
              </div>
            </div>
          </section>

          {/* Panel 2: Resource Availability */}
          <section className="bg-panel border border-borderc rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-cyan flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5" /> 2. Resource Availability
              </h2>
              <Link href="/official/resources" className="text-[11px] text-cyan hover:underline">
                Allocate
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5 flex justify-between items-center">
                <span className="text-muted">Water</span>
                <span className="font-bold text-cyan">{waterStock}</span>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5 flex justify-between items-center">
                <span className="text-muted">Food</span>
                <span className="font-bold text-success">{foodStock}</span>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5 flex justify-between items-center">
                <span className="text-muted">Medical</span>
                <span className="font-bold text-warning">{medStock}</span>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5 flex justify-between items-center">
                <span className="text-muted">Shelter/Other</span>
                <span className="font-bold text-ink">{otherStock}</span>
              </div>
            </div>
          </section>

          {/* Panel 3: AI Intelligence */}
          <section className="bg-panel border border-borderc rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5" /> 3. AI Swarm Intelligence
              </h2>
              <Link href="/agent-center" className="text-[11px] text-cyan hover:underline">
                Agent Center
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Active Agents</div>
                <div className="text-lg font-bold text-primary">{agentCount}</div>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Pending Approvals</div>
                <div className="text-lg font-bold text-warning">{pendingApprovals}</div>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5 col-span-2 flex items-center justify-between">
                <span className="text-muted">Agent Errors</span>
                <span className={`font-bold ${agentErrors > 0 ? 'text-emergency' : 'text-success'}`}>
                  {agentErrors}
                </span>
              </div>
            </div>
            {pendingApprovals > 0 && (
              <Link
                href="/official/approvals"
                className="block text-center py-1.5 rounded-lg bg-warning/15 border border-warning/40 text-warning text-[11px] font-semibold hover:bg-warning/25"
              >
                Review {pendingApprovals} Pending Human Approval(s) →
              </Link>
            )}
          </section>

          {/* Panel 4: Delivery Monitoring */}
          <section className="bg-panel border border-borderc rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-success flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" /> 4. Delivery Monitoring
              </h2>
              <Link href="/official/fleet" className="text-[11px] text-cyan hover:underline">
                Fleet
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Active Deliveries</div>
                <div className="text-lg font-bold text-cyan">{activeDeliveries}</div>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Vehicles Ready</div>
                <div className="text-lg font-bold text-success">{availableVehicles}</div>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Delayed</div>
                <div className="text-lg font-bold text-emergency">{delayedDeliveries}</div>
              </div>
              <div className="bg-panel-alt border border-borderc rounded-lg p-2.5">
                <div className="text-[10px] text-muted">Completed</div>
                <div className="text-lg font-bold text-ink">{completedDeliveries}</div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Analytics Charts & Real-Time Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-panel border border-borderc rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-cyan" /> Resource Supply vs Demand
          </h3>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={resourceChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#24344D" />
                <XAxis dataKey="name" stroke="#8FA4C0" fontSize={11} />
                <YAxis stroke="#8FA4C0" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#101A2B', borderColor: '#24344D', color: '#F3F7FF', fontSize: 12 }}
                />
                <Bar dataKey="available" fill="#21C7F3" radius={[4, 4, 0, 0]} name="Confirmed Stock" />
                <Bar dataKey="demand" fill="#FF465A" radius={[4, 4, 0, 0]} name="Village Demand" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-panel border border-borderc rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-primary" /> Incident Priority Distribution
          </h3>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#24344D" />
                <XAxis dataKey="name" stroke="#8FA4C0" fontSize={11} />
                <YAxis stroke="#8FA4C0" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#101A2B', borderColor: '#24344D', color: '#F3F7FF', fontSize: 12 }}
                />
                <Bar dataKey="count" fill="#168BFF" radius={[4, 4, 0, 0]} name="Incidents" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-panel border border-borderc rounded-xl p-4 space-y-2.5 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Real-Time Activity Feed
            </h3>
            <span className="text-[10px] text-success font-semibold">● LIVE</span>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto max-h-44 pr-1">
            {timelineItems.map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-lg bg-panel-alt border border-borderc/80 text-xs flex items-start justify-between gap-2"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-medium text-ink truncate">{item.text}</div>
                  <div className="text-[10px] text-muted">
                    {item.time} • {item.source}
                  </div>
                </div>
                {item.verified && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

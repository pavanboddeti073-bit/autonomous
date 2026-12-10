'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Cpu, Play, ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import type { WorkflowRun } from '@resqswarm/shared-types';

const SPECIALIZED_AGENTS = [
  { id: 'emergency_intake', name: 'Emergency Agent', role: 'Multilingual intake & extraction' },
  { id: 'weather_monitoring', name: 'Weather Agent', role: 'Basin rainfall & hazard advisories' },
  { id: 'supplier_discovery', name: 'Supply Agent', role: 'Regional depot & stock freshness' },
  { id: 'fleet_management', name: 'Vehicle Agent', role: 'Fleet capacity & conflict checks' },
  { id: 'route_optimisation', name: 'Route Agent', role: 'Closure rejection & risk scoring' },
  { id: 'resource_allocation', name: 'Allocation Agent', role: 'Deterministic stock optimization' },
  { id: 'delivery_coordination', name: 'Delivery Agent', role: 'Dispatch & transit coordination' },
  { id: 'central_coordinator', name: 'Central Coordinator', role: 'Human approval gatekeeper' },
];

export default function AgentCenterPage() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const workflowsQuery = useQuery({
    queryKey: ['workflows', token],
    enabled: Boolean(token),
    queryFn: () => apiFetch<WorkflowRun[]>('/ai/workflows', { token }),
  });

  const runMutation = useMutation({
    mutationFn: () => apiFetch('/ai/workflows/run', { method: 'POST', token, body: JSON.stringify({}) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workflows'] }),
  });

  const latestWf = workflowsQuery.data?.[0];

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-panel border border-borderc rounded-xl p-4">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2 text-ink">
              <Cpu className="w-5 h-5 text-cyan" /> LangGraph Multi-Agent Intelligence Center
            </h1>
            <p className="text-xs text-muted mt-0.5">
              11-node LangGraph StateGraph with deterministic inventory/routing constraints and mandatory human approval gates.
            </p>
          </div>
          <button
            type="button"
            disabled={!token || runMutation.isPending}
            onClick={() => runMutation.mutate()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-blue-600 text-white rounded-lg text-xs font-bold shadow-glow disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {runMutation.isPending ? 'Executing Swarm...' : 'Execute 11-Agent Workflow'}
          </button>
        </div>

        {/* Agent Roster Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SPECIALIZED_AGENTS.map((agent) => {
            const run = latestWf?.agentRuns.find((r) => r.agentId === agent.id);
            return (
              <div key={agent.id} className="bg-panel border border-borderc rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-ink flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-cyan" /> {agent.name}
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded font-semibold uppercase ${
                      run?.status === 'warning'
                        ? 'bg-warning/15 text-warning'
                        : run?.status === 'needs_approval'
                        ? 'bg-primary/15 text-primary'
                        : 'bg-success/15 text-success'
                    }`}
                  >
                    {run?.status?.replace('_', ' ') ?? 'READY'}
                  </span>
                </div>
                <div className="text-[11px] text-muted">{agent.role}</div>
              </div>
            );
          })}
        </div>

        {/* Execution Timeline */}
        {(workflowsQuery.data ?? []).map((wf) => (
          <div key={wf.id} className="bg-panel rounded-xl border border-borderc p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc pb-3">
              <div>
                <div className="font-bold text-sm text-ink">Workflow #{wf.id.slice(0, 8)} ({wf.triggerType})</div>
                <div className="text-[11px] text-muted">Updated: {new Date(wf.updatedAt).toLocaleString()}</div>
              </div>
              <span className="px-3 py-1 rounded-full bg-warning/15 text-warning border border-warning/30 text-[11px] font-bold uppercase">
                {wf.status.replace('_', ' ')}
              </span>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {wf.agentRuns.map((run) => (
                <div key={run.taskId} className="p-3 rounded-xl bg-panel-alt border border-borderc space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan uppercase">{run.agentId.replace(/_/g, ' ')}</span>
                    <span className="px-2 py-0.5 rounded bg-panel text-[10px] font-semibold uppercase text-ink">
                      {run.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-muted text-[11px]">{run.inputSummary}</div>
                  {run.uncertaintyNote && (
                    <div className="flex items-start gap-1.5 text-warning bg-warning/10 border border-warning/30 p-2 rounded text-[11px]">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{run.uncertaintyNote}</span>
                    </div>
                  )}
                  <pre className="bg-bg border border-borderc text-slate-200 p-2 rounded overflow-x-auto text-[10px]">
                    {JSON.stringify(run.output, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}

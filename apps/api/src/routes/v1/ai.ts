import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { approvalDecisionSchema } from '@resqswarm/validation';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { env } from '../../config/env.js';
import { store } from '../../store/dataStore.js';
import { allocateResources, evaluateRoutes } from '../../services/logistics.js';
import { fetchLiveWeather } from '../../services/weather.js';

export const aiRouter = Router();

async function callAiEngine(path: string, payload: unknown): Promise<Record<string, unknown> | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const targetUrl = new URL(path, env.AI_SERVICE_URL);
    const resp = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': env.AI_SERVICE_SECRET,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!resp.ok) return null;
    return (await resp.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

aiRouter.post('/ai/chat', authenticate, async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const language = req.body?.language ?? 'en';
  if (!message) {
    res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Message is required' } });
    return;
  }

  const aiResp = await callAiEngine('/api/ai/chat', {
    message,
    language,
    userRole: req.user!.role,
    context: {
      activeIncidentsCount: store.incidents.length,
      verifiedSuppliersCount: store.suppliers.filter((s) => s.verified).length,
      closedRoads: store.roadConditions.filter((r) => r.status === 'closed').map((r) => r.segmentName),
    },
  });

  if (aiResp) {
    res.json({ success: true, data: aiResp });
    return;
  }

  // Safe deterministic fallback if AI microservice is not started
  const lower = message.toLowerCase();
  const closedRoads = store.roadConditions.filter((r) => r.status === 'closed').map((r) => r.segmentName);
  let reply =
    'I am the ResQSwarm Emergency Assistant. Please note: AI responses are advisory and not official emergency instructions. In immediate life-threatening danger, contact local emergency services directly.';

  if (lower.includes('water') || lower.includes('నీరు') || lower.includes('पानी')) {
    reply =
      'Verified relief suppliers currently list drinking water stock at Depot A, Depot B, and Depot C (DEMO DATA), and a volunteer distribution camp is active at Khammam Relief Hub. You can also submit a formal Emergency Report so coordinators can allocate supplies.';
  } else if (lower.includes('road') || lower.includes('route')) {
    reply = `Current verified road closures: ${
      closedRoads.length > 0 ? closedRoads.join(', ') : 'None confirmed'
    }. Unknown road segments are NOT assumed safe — always check the Risk-Aware Map before travel.`;
  }

  res.json({
    success: true,
    data: {
      reply,
      provider: 'local-safe-fallback',
      disclaimer: 'Advisory only. Not an official emergency dispatch confirmation.',
      suggestedActions: [
        { label: 'Report Emergency', href: '/emergency/report' },
        { label: 'View Live Risk Map', href: '/map' },
      ],
    },
  });
});

aiRouter.post('/ai/classify-report', authenticate, async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const language = req.body?.language ?? 'en';
  if (!text) {
    res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Text is required' } });
    return;
  }

  const aiResp = await callAiEngine('/api/ai/intake', { text, language });
  if (aiResp) {
    res.json({ success: true, data: aiResp });
    return;
  }

  // Fallback multilingual keyword extraction (English, Telugu, Hindi)
  const lower = text.toLowerCase();
  let category = 'other';
  if (lower.includes('flood') || text.includes('వరద') || text.includes('बाढ़')) category = 'flood';
  else if (lower.includes('water') || text.includes('నీరు') || text.includes('पानी')) category = 'drinking_water_shortage';
  else if (lower.includes('food') || text.includes('ఆహారం') || text.includes('खाना')) category = 'food_shortage';
  else if (lower.includes('medical') || text.includes('వైద్యం') || text.includes('दवा')) category = 'medical_emergency';
  else if (lower.includes('road') || text.includes('రోడ్డు') || text.includes('सड़क')) category = 'road_blockage';

  res.json({
    success: true,
    data: {
      category,
      detectedLanguage: language,
      extractedResources: {
        waterNeeded: lower.includes('water') || text.includes('నీరు') || text.includes('पानी'),
        foodNeeded: lower.includes('food') || text.includes('ఆహారం') || text.includes('खाना'),
        medicalNeeded: lower.includes('medical') || text.includes('వైద్యం') || text.includes('दवा'),
      },
      recommendedUrgency: 'high',
      uncertaintyNote: 'AI urgency estimate is a recommendation, not an official severity classification.',
    },
  });
});

aiRouter.get(
  '/ai/workflows',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'village_officer', 'admin'),
  (_req, res) => {
    res.json({ success: true, data: store.workflows });
  }
);

aiRouter.post(
  '/ai/workflows/run',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'admin'),
  async (req, res) => {
    const incidentId = req.body?.incidentId ?? store.incidents[0]?.id;
    const incident = store.incidents.find((i) => i.id === incidentId);
    if (!incident) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found' } });
      return;
    }

    const allocationSummary = allocateResources(store.supplyRequests, store.suppliers, store.products);
    const routeCandidates = evaluateRoutes({
      origin: store.suppliers[0]?.coordinates ?? { lat: 17.22, lng: 80.11 },
      destination: incident.coordinates ?? { lat: 17.2473, lng: 80.1514 },
      vehicleType: 'truck',
      requiredCapacityUnits: 500,
      roadConditions: store.roadConditions,
    });

    const liveWeather = await fetchLiveWeather(
      incident.coordinates?.lat ?? 17.2473,
      incident.coordinates?.lng ?? 80.1514
    );

    const aiWorkflowResp = await callAiEngine('/api/ai/workflow/run', {
      incident,
      supplyRequests: store.supplyRequests,
      suppliers: store.suppliers,
      products: store.products,
      vehicles: store.vehicles,
      roadConditions: store.roadConditions,
      volunteers: store.volunteers,
      allocationSummary,
      routeCandidates,
      liveWeather,
    });

    const now = new Date().toISOString();
    const workflowId = uuidv4();
    const approvalId = uuidv4();

    const agentRuns = Array.isArray(aiWorkflowResp?.agentRuns)
      ? (aiWorkflowResp.agentRuns as typeof store.workflows[0]['agentRuns'])
      : [
          {
            agentId: 'emergency_intake' as const,
            taskId: `intake-${workflowId.slice(0, 6)}`,
            status: 'completed' as const,
            inputSummary: incident.title,
            output: { category: incident.category, affectedPeople: incident.affectedPeopleCount },
            evidenceRefs: [incident.id],
            confidence: 0.9,
            timestamp: now,
            errors: [],
          },
          {
            agentId: 'resource_allocation' as const,
            taskId: `alloc-${workflowId.slice(0, 6)}`,
            status: 'completed' as const,
            inputSummary: `${store.supplyRequests.length} active village supply requests`,
            output: allocationSummary.totalsByCategory,
            evidenceRefs: store.suppliers.map((s) => s.id),
            confidence: 1.0,
            timestamp: now,
            errors: [],
          },
          {
            agentId: 'route_optimisation' as const,
            taskId: `route-${workflowId.slice(0, 6)}`,
            status: 'warning' as const,
            inputSummary: 'Evaluate delivery corridors with road hazard checks',
            output: { candidates: routeCandidates.map((c) => ({ id: c.id, feasible: c.feasible, recommended: c.recommended })) },
            evidenceRefs: store.roadConditions.map((r) => r.id),
            uncertaintyNote: 'Bypass route contains UNKNOWN road segment.',
            timestamp: now,
            errors: [],
          },
          {
            agentId: 'central_coordinator' as const,
            taskId: `coord-${workflowId.slice(0, 6)}`,
            status: 'needs_approval' as const,
            inputSummary: 'Aggregate all agent outputs and gate consequential actions',
            output: { requiresHumanApproval: true, approvalId },
            evidenceRefs: [incident.id],
            timestamp: now,
            errors: [],
          },
        ];

    const workflow = {
      id: workflowId,
      incidentId: incident.id,
      triggerType: 'coordinator_triggered',
      status: 'awaiting_approval' as const,
      agentRuns,
      approvalRequestId: approvalId,
      createdAt: now,
      updatedAt: now,
    };
    store.workflows.unshift(workflow);

    const approval = {
      id: approvalId,
      workflowId,
      actionType: 'supply_reservation' as const,
      title: `Approve AI Swarm Plan for ${incident.locationLabel}`,
      summary: `Reserve allocated supplies, assign vehicle ${store.vehicles[0]?.registrationId ?? 'TS-04-DEMO-101'}, and use Route B (Bypass).`,
      payload: {
        incidentId: incident.id,
        supplyRequestId: store.supplyRequests[0]?.id,
        productId: store.products[0]?.id,
        quantity: 100,
        vehicleId: store.vehicles[0]?.id,
        routeId: routeCandidates.find((r) => r.recommended)?.id ?? 'route-b-bypass',
      },
      status: 'pending' as const,
      createdAt: now,
      updatedAt: now,
    };
    store.approvals.unshift(approval);
    store.addAuditLog(req.user!.id, 'AI_WORKFLOW_EXECUTED', 'ai_workflow', workflowId);

    res.status(201).json({ success: true, data: { workflow, approval } });
  }
);

aiRouter.get(
  '/approvals',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'admin'),
  (_req, res) => {
    res.json({ success: true, data: store.approvals });
  }
);

aiRouter.post(
  '/approvals/:id/decide',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'admin'),
  async (req, res) => {
    const parsed = approvalDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid approval decision' },
      });
      return;
    }

    const approval = store.approvals.find((a) => a.id === req.params.id);
    if (!approval) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Approval request not found' } });
      return;
    }
    if (approval.status !== 'pending') {
      res.status(409).json({ success: false, error: { code: 'ALREADY_DECIDED', message: 'Approval already processed' } });
      return;
    }

    approval.status = parsed.data.decision;
    approval.reviewedBy = req.user!.id;
    approval.reviewNote = parsed.data.note;
    approval.updatedAt = new Date().toISOString();

    const wf = store.workflows.find((w) => w.id === approval.workflowId);
    if (wf) {
      wf.status = parsed.data.decision === 'rejected' ? 'failed' : 'completed';
      wf.updatedAt = approval.updatedAt;
    }

    store.addAuditLog(req.user!.id, 'APPROVAL_DECIDED', 'approval_request', approval.id, {
      decision: parsed.data.decision,
      note: parsed.data.note,
    });

    res.json({ success: true, data: approval });
  }
);

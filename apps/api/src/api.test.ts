import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { allocateResources, evaluateRoutes } from './services/logistics.js';
import { store } from './store/dataStore.js';

const app = createApp();

describe('ResQSwarm API & Critical Acceptance Tests', () => {
  it('prevents privilege escalation when registering as official', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: `test.official.${Date.now()}@example.com`,
      password: 'StrongPassword123!',
      fullName: 'Test Official Applicant',
      requestedRole: 'official',
      preferredLanguage: 'en',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('citizen');
    expect(res.body.data.user.requestedRole).toBe('official');
    expect(res.body.data.user.verificationStatus).toBe('pending');
  });

  it('allows citizen to login, submit an emergency report, and retrieve it', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen.demo@resqswarm.local',
      password: 'DemoPass123!',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token as string;

    const createRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Test Flood Report',
        description: 'Drinking water needed near school shelter',
        originalLanguage: 'te',
        category: 'drinking_water_shortage',
        affectedPeopleCount: 150,
        waterRequirementUnits: 100,
        locationLabel: 'Village A',
        coordinates: { lat: 17.2473, lng: 80.1514 },
      });

    expect(createRes.status).toBe(201);
    const incidentId = createRes.body.data.id as string;

    const getRes = await request(app)
      .get(`/api/v1/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data.incident.title).toBe('Test Flood Report');
  });

  it('blocks unauthorized citizen from official analytics and admin endpoints', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'citizen.demo@resqswarm.local',
      password: 'DemoPass123!',
    });
    const citizenToken = loginRes.body.data.token as string;

    const analyticsRes = await request(app)
      .get('/api/v1/analytics')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(analyticsRes.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(adminRes.status).toBe(403);
  });

  it('prevents concurrent stock reservations from exceeding available stock', async () => {
    const officialLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'official.demo@resqswarm.local',
      password: 'DemoPass123!',
    });
    const token = officialLogin.body.data.token as string;

    // Product 44444444-4444-4444-4444-444444444403 has 30 medical kits
    const productId = '44444444-4444-4444-4444-444444444403';
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/inventory/reservations')
        .set('Authorization', `Bearer ${token}`)
        .send({ productId, supplyRequestId: 'req-1', quantity: 20 }),
      request(app)
        .post('/api/v1/inventory/reservations')
        .set('Authorization', `Bearer ${token}`)
        .send({ productId, supplyRequestId: 'req-2', quantity: 20 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('deterministic resource allocation never exceeds confirmed available stock', () => {
    const summary = allocateResources(store.supplyRequests, store.suppliers, store.products);
    for (const [, totals] of Object.entries(summary.totalsByCategory)) {
      expect(totals.totalAllocated).toBeLessThanOrEqual(totals.confirmedAvailableStock);
    }
  });

  it('route evaluation rejects confirmed closed road and flags unknown road with warning', () => {
    const candidates = evaluateRoutes({
      origin: { lat: 17.22, lng: 80.11 },
      destination: { lat: 17.2473, lng: 80.1514 },
      vehicleType: 'truck',
      requiredCapacityUnits: 500,
      roadConditions: store.roadConditions,
    });

    const routeA = candidates.find((c) => c.id === 'route-a-direct')!;
    const routeB = candidates.find((c) => c.id === 'route-b-bypass')!;

    expect(routeA.feasible).toBe(false);
    expect(routeA.rejectedReason).toContain('HARD REJECTED');
    expect(routeB.feasible).toBe(true);
    expect(routeB.recommended).toBe(true);
    expect(routeB.uncertaintyWarning).toContain('UNKNOWN');
  });

  it('enforces conversation membership authorization', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      email: `outsider.${Date.now()}@example.com`,
      password: 'Password123!',
      fullName: 'Outsider User',
      requestedRole: 'citizen',
    });
    const outsiderToken = regRes.body.data.token as string;

    const msgRes = await request(app)
      .get('/api/v1/conversations/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/messages')
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(msgRes.status).toBe(403);
  });

  it('executes AI workflow with human approval gate and records decision', async () => {
    const officialLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'official.demo@resqswarm.local',
      password: 'DemoPass123!',
    });
    const token = officialLogin.body.data.token as string;

    const wfRes = await request(app)
      .post('/api/v1/ai/workflows/run')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(wfRes.status).toBe(201);
    expect(wfRes.body.data.workflow.status).toBe('awaiting_approval');
    const approvalId = wfRes.body.data.approval.id as string;

    const decideRes = await request(app)
      .post(`/api/v1/approvals/${approvalId}/decide`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'approved', note: 'Verified by coordinator' });
    expect(decideRes.status).toBe(200);
    expect(decideRes.body.data.status).toBe('approved');
  });
});

# ResQSwarm — Seven-Parameter Hackathon Audit Checklist

## 1. Code Quality
- Monorepo with shared `@resqswarm/shared-types` and `@resqswarm/validation` packages.
- Strict TypeScript across packages, API, and Next.js frontend; Pydantic models in Python AI Engine.
- Deterministic logistics logic separated cleanly from LLM orchestration.

## 2. Security
- Role-based access control (`requireRole`) and sensitive-role verification queue on registration (`official`, `admin`, `village_officer`, `emergency_coordinator` start as `citizen` until verified).
- Supabase RLS policies in `supabase/migrations/0002_rls_and_transactions.sql`.
- Driver IDOR protection on `/api/v1/deliveries` and conversation membership enforcement on `/api/v1/conversations/:id/messages`.
- Private `X-Internal-Secret` authentication between Express API and FastAPI AI Engine.
- Real `.env` / `.env.local` excluded from Git via `.gitignore`.

## 3. Efficiency
- Spatial GIST indexes on PostGIS `GEOGRAPHY(POINT, 4326)` columns (`supabase/migrations/0001_initial_schema.sql`).
- Atomic mutex-locked / `FOR UPDATE` transactional stock reservations preventing double-booking.
- Lightweight PWA static asset caching and offline report queue for low-connectivity zones.

## 4. Testing
- `apps/api/src/api.test.ts`: 8 Supertest/Vitest tests (privilege escalation, emergency report CRUD, RBAC 403s, concurrent stock reservation race condition, deterministic allocation bounds, closed-road hard rejection + unknown-road warning, chat membership isolation, AI workflow + human approval).
- `apps/web/src/web.test.ts`: 2 Vitest validation tests.
- `services/ai-engine/tests/test_swarm.py`: Pytest suite verifying health, Telugu multilingual intake, and 11-agent LangGraph execution.

## 5. Accessibility
- Semantic HTML landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), ARIA labels on navigation controls and alert banners, high-contrast navy/light surface palette, mobile-first responsive layout.

## 6. Alignment
- Full end-to-end pipeline: Citizen emergency report -> AI Intake/Triage -> Supplier Inventory -> Deterministic Allocation -> Risk-Aware Route Evaluation -> Human Approval Gate -> Delivery Tracking.

## 7. Google Services
- Google Gemini (`google-genai`) provider abstraction in `services/ai-engine/app/llm_provider.py`.
- Google Cloud Run, Cloud Build (`cloudbuild.yaml`), Artifact Registry, Secret Manager, and Cloud Logging configurations in `infrastructure/cloud-run/`.

# ResQSwarm

**Tagline:** *"One Community. One Network. Faster Help. Smarter Response."*

ResQSwarm is an autonomous emergency response, community assistance, and intelligent supply chain logistics platform designed for floods, cyclones, earthquakes, fires, and local community emergencies.

## Architecture Overview

- **`apps/web`**: Next.js (App Router, React 19, TypeScript, Tailwind CSS, Leaflet, Socket.IO client, PWA offline queue).
- **`apps/api`**: Express.js + TypeScript + Socket.IO + Zod + Deterministic Resource Allocation & Risk-Aware Route Optimisation + Atomic Stock Reservations.
- **`services/ai-engine`**: Python 3.12 + FastAPI + LangGraph 11-agent swarm + Google Gemini provider abstraction (with safe deterministic fallback).
- **`packages/shared-types` & `packages/validation`**: Shared TypeScript contracts and Zod validation schemas.
- **`supabase/`**: PostgreSQL + PostGIS migrations, RLS policies, transactional `reserve_supplier_stock()` function, and clearly-labelled `DEMO DATA` seed.

## Local Quick Start

1. **Install Node.js dependencies:**
   ```powershell
   npm.cmd install
   npm.cmd run build:packages
   ```
2. **Install Python AI Engine dependencies:**
   ```powershell
   python -m pip install -r services/ai-engine/requirements.txt
   ```
3. **Start all 3 services (in separate terminals):**
   - AI Engine: `cd services/ai-engine; python -m uvicorn app.main:app --port 8000`
   - Backend API: `npm.cmd run dev:api`
   - Frontend Web: `npm.cmd run dev:web`
4. **Open:** `http://localhost:3000`

## Demo Credentials (Clearly Labelled DEMO DATA)

All seeded accounts use password `DemoPass123!`:
- Citizen: `citizen.demo@resqswarm.local`
- Official Coordinator: `official.demo@resqswarm.local`
- Supplier: `supplier.demo@resqswarm.local`
- Driver: `driver.demo@resqswarm.local`
- Volunteer: `volunteer.demo@resqswarm.local`
- Admin: `admin.demo@resqswarm.local`

## Automated Testing

- API & Logistics Integration Tests: `npm.cmd run test:api`
- Frontend Validation Tests: `npm.cmd run test:web`
- AI Engine LangGraph Tests: `cd services/ai-engine; python -m pytest`
- Next.js Production Build: `npm.cmd run build:web`

## Known Limitations

- When `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are left blank, the Express API runs against a local in-memory store seeded with `DEMO DATA` (including mutex-locked atomic stock reservations). Supplying Supabase credentials enables PostgreSQL + PostGIS persistence.
- When `AI_API_KEY` (Gemini) is left blank, the LangGraph AI Engine uses a safe deterministic fallback provider so all 11 agent nodes remain testable without leaking secrets.
- External government dispatch webhooks are not connected; official alerts route to the internal Official Command Dashboard.

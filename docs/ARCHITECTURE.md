# ResQSwarm System Architecture

## Services
1. **Frontend (`apps/web`)**: Next.js 15 App Router, React 19, Tailwind CSS, Leaflet + OpenStreetMap, Socket.IO client, PWA offline queue.
2. **Backend API (`apps/api`)**: Express.js, TypeScript, Socket.IO, Zod validation, JWT/Supabase Auth, deterministic resource allocation and risk-aware route scoring.
3. **AI Engine (`services/ai-engine`)**: Python 3.12, FastAPI, LangGraph 11-agent StateGraph, Google Gemini provider abstraction (`google-genai`).
4. **Database (`supabase/`)**: PostgreSQL + PostGIS (`GEOGRAPHY(POINT, 4326)`), Row Level Security, transactional `reserve_supplier_stock()` function.

## Communication Flow
- Browser <-> Express API via HTTPS REST (`/api/v1/*`) and Socket.IO (`/socket.io`).
- Express API <-> AI Engine via private HTTP authenticated with `X-Internal-Secret`.
- Express API <-> Supabase PostgreSQL via `@supabase/supabase-js` (service role on server only; never exposed to frontend).

# Local Setup & Credential Guide

1. **Environment Files**:
   - `apps/web/.env.local`
   - `apps/api/.env`
   - `services/ai-engine/.env`
2. **Optional External Credentials**:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: Obtain from Supabase Project Settings -> API.
   - `AI_API_KEY`: Obtain a Google Gemini API key from Google AI Studio.
3. **Run Locally**:
   - `npm.cmd run dev:api`
   - `npm.cmd run dev:web`
   - `cd services/ai-engine; python -m uvicorn app.main:app --port 8000`

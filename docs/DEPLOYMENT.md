# Google Cloud Run Deployment Guide

1. Ensure `gcloud` CLI is authenticated and billing is enabled.
2. Create Secret Manager secrets:
   - `resqswarm-gemini-key`
   - `resqswarm-supabase-service-key`
   - `resqswarm-jwt-secret`
   - `resqswarm-internal-secret`
3. Run:
   ```powershell
   .\infrastructure\cloud-run\deploy.ps1 -ProjectId YOUR_GCP_PROJECT_ID -Region asia-south1
   ```
4. `services/ai-engine` is deployed with `--no-allow-unauthenticated` for private service-to-service access.

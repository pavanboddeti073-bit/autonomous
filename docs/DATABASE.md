# Database Schema & Migrations

Migrations live in `supabase/migrations/`:
- `0001_initial_schema.sql`: Creates all 35 relational tables with UUID primary keys, foreign keys, PostGIS geography columns, and GIST spatial indexes.
- `0002_rls_and_transactions.sql`: Enables Row Level Security on sensitive tables, defines `is_official_or_admin()` and least-privilege policies, and creates `reserve_supplier_stock()` using `SELECT ... FOR UPDATE` to prevent concurrent over-reservation.
- `supabase/seed.sql`: Seeds clearly-labelled `DEMO DATA` (`is_demo = TRUE`) for the 3-village flood scenario.

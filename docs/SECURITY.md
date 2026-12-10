# Security & Privacy Controls

- **Privilege Escalation Prevention**: Self-registration as `official`, `emergency_coordinator`, `village_officer`, or `admin` assigns `citizen` and creates a `pending` verification request.
- **IDOR & Membership Protection**: Drivers can only view/update their own deliveries; users can only read/send messages in conversations they belong to.
- **Supabase Key Isolation**: `SUPABASE_SERVICE_ROLE_KEY` is only used on the backend API and AI Engine; never exposed to `apps/web`.
- **Transactional Integrity**: Concurrent stock reservations are serialized via mutex locks (local store) and `SELECT ... FOR UPDATE` (PostgreSQL).
- **AI Safety**: AI cannot bypass inventory constraints, cannot dispatch vehicles without human approval, and never treats unknown roads as safe.

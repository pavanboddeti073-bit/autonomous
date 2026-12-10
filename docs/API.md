# REST API Reference (`/api/v1`)

- **Auth & Profiles**: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/reset-password`, `PATCH /profiles/me`
- **Community**: `GET /posts`, `GET /posts/:id`, `POST /posts`, `POST /posts/:id/like`, `POST /posts/:id/comments`, `POST /posts/:id/flag`, `DELETE /posts/:id`
- **Incidents**: `GET /incidents`, `GET /incidents/:id`, `POST /incidents`, `PATCH /incidents/:id/status`
- **Volunteers**: `GET /volunteers`, `POST /volunteers`
- **Chat**: `GET /conversations`, `POST /conversations`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages`
- **Suppliers & Inventory**: `GET /suppliers`, `GET /inventory`, `POST /suppliers/:id/products`, `PATCH /inventory/:productId`, `POST /inventory/reservations`
- **Supply Requests & Allocation**: `GET /supply-requests`, `POST /supply-requests`, `POST /resource-allocations/compute`, `GET /resource-allocations`
- **Fleet & Deliveries**: `GET /vehicles`, `PATCH /vehicles/:id/status`, `GET /deliveries`, `POST /deliveries`, `PATCH /deliveries/:id/status`
- **Routes & Road Conditions**: `GET /road-conditions`, `POST /road-conditions`, `POST /routes/evaluate`
- **AI & Approvals**: `POST /ai/chat`, `POST /ai/classify-report`, `GET /ai/workflows`, `POST /ai/workflows/run`, `GET /approvals`, `POST /approvals/:id/decide`
- **Notifications & Analytics**: `GET /notifications`, `PATCH /notifications/:id/read`, `GET /analytics`
- **Admin**: `GET /admin/users`, `GET /admin/role-verifications`, `POST /admin/role-verifications/:id/decide`, `GET /admin/audit-logs`

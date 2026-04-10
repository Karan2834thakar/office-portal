# Office Portal (Production-Ready Foundation)

This repository scaffolds an industry-style office portal with a modular MERN architecture and clear separation of concerns.

## Stack
- Backend: Node.js, Express, MongoDB, Socket.io
- Frontend: React + Vite
- Shared package: common constants/types starter

## Monorepo Structure
- `apps/backend` -> API, RBAC, audit, business modules
- `apps/frontend` -> role-aware portal UI shell
- `packages/shared` -> shared constants and future DTO/types
- `docs` -> architecture and phased delivery docs

## Modules Included
- Auth
- Users / Employee lifecycle
- Roles + granular permissions
- Projects
- Tasks
- Attendance
- Leaves
- Clients / CRM
- Chat (realtime-ready)
- Reports
- Notifications
- Tickets
- Worklogs
- Calendar
- Audit logs

## Quick Start
1. Install dependencies:
```bash
npm install
```
2. Setup backend env:
```bash
copy apps/backend/.env.example apps/backend/.env
```
3. Start both apps:
```bash
npm run dev
```
4. Login (seeded):
- Email: `master.admin@office.local`
- Password: `ChangeMeNow123!`

## API Base
- `http://localhost:5000/api/v1`

## Notes
- RBAC is permission-driven (`resource:action`), not role-name checks.
- Default roles are auto-seeded on backend startup.
- Audit trail middleware is wired on mutating routes.
- Socket.io events are included for chat and notifications channels.
- Supabase migration + realtime toggle docs: `docs/supabase-migration.md`

## Next Implementation Layers
- Workflow validators and approval matrices
- File storage for attachments/documents
- Payroll and finance module integration
- Test suites (unit/integration/e2e)
- CI/CD + infra provisioning

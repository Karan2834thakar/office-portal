# Architecture Blueprint

## Backend Design

### Module-First Vertical Slices
Each domain owns its model and routes:
- `modules/<domain>/<domain>.model.js`
- `modules/<domain>/<domain>.routes.js`

### Core Layers
- `config/` -> environment, database, seeding
- `middlewares/` -> auth, authorization, error handling, audit
- `shared/` -> cross-cutting helpers
- `utils/` -> reusable CRUD handlers and pagination

### RBAC Design
- Permissions are granular (`tasks:create`, `leaves:approve`, etc.)
- Roles are permission bundles stored in DB
- Access checks run via `authorize(...permissions)` middleware

### Auditability
- Mutating routes attach `auditTrail(action, resource)` middleware
- Captures actor, action, resource, payload, and IP

### Realtime
Socket channels:
- `join-conversation`
- `chat-message`
- `notify-user`

## Frontend Design

### Structure
- `context/` -> auth state and permission checks
- `services/` -> API clients
- `layouts/` -> app shell
- `pages/` -> module-level screens
- `components/` -> reusable UI building blocks

### Access Model
- Login acquires JWT from backend
- Auth context exposes `can(permission)` for permission-aware UI controls

## Data Model (Core Collections)
- `users`, `roles`
- `projects`, `tasks`
- `attendance`, `leaves`, `worklogs`
- `clients`
- `conversations`, `messages`
- `tickets`, `notifications`, `calendar_events`, `audit_logs`

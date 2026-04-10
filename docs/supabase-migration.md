# Supabase Database Toggle + Migration

This repo now supports a database provider toggle via `apps/backend/.env`.

## Toggle

Use:

```env
DB_PROVIDER=mongo
```

or

```env
DB_PROVIDER=supabase
```

## Required Supabase env vars

```env
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_DB_URL=
SUPABASE_REALTIME_ENABLED=true
```

## Migrations

Migration SQL files are in:

- `apps/backend/supabase/migrations/0001_init_schema.sql`
- `apps/backend/supabase/migrations/0002_realtime.sql`
- `apps/backend/supabase/migrations/0003_seed.sql`

Run:

```bash
npm run supabase:migrate
```

## Realtime

When `SUPABASE_REALTIME_ENABLED=true`, backend publishes:

- `conversation:<conversationId>` / `chat-message`
- `conversation:<conversationId>` / `message-seen`
- `user:<userId>` / `notification-created`

## Compatibility note

The current route layer is Mongoose-based, so Mongo remains connected for full feature compatibility while Supabase schema and realtime are enabled in parallel. This keeps all current portal features unchanged and lets you validate Supabase setup safely.

# Stellina Admin repository guidance

This is the frontend repository for Stellina Admin. Do not add backend source,
database migrations, or server credentials here.

The canonical backend is the shared `unoventi-api` repository. Resolve it from
the current workspace or the Harness repository map:

- Stellina business routes: `app/modules/stellina`
- Shared platform routes: `app/modules/core`
- Stellina API prefix: `/api/v1/stellina`
- Shared API prefix: `/api/v1/core`
- Stellina database schema: `uno_stellina`

Local development expects the shared API at `http://127.0.0.1:3301` and the
frontend at `http://127.0.0.1:3401`. Production same-origin API routes are
rewritten to `https://api.unoventi.ai`.

From the workspace root, prefer
`python3 unoventi-agents/ops/local_dev.py start stellina-admin`; it validates
the tracked local contract, starts the API through `python -m app` on `3301`,
and refuses the legacy incorrect API port. This guard is local-only and does
not replace the production rewrite.

When a task changes an API contract, inspect and update both this repository and
`unoventi-api`. Stellina code may depend on shared core contracts; it must not
depend on another product's module or schema.

After Supabase establishes identity, exchange its token at
`/api/v1/core/auth/session/stellina` and use only the returned Stellina-scoped
token for protected API calls. Never send a raw Supabase token to a protected
product route or call another product's API prefix.

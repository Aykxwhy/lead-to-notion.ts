# AGENTS.md

## Project overview

`lead-to-notion` is a single **Vercel serverless function** (`api/lead-to-notion.ts`) that
acts as a proxy for the Studio Nara landing-page contact form: it accepts a lead via `POST`
and creates a page in a Notion database through the Notion REST API. A `GET` to the same
route is a health check returning `{ ok: true, message: 'API up' }`.

- Language/runtime: TypeScript on Node.js, targeting the Vercel `@vercel/node` runtime.
- The only external dependency is the **Notion API** (`https://api.notion.com/v1/pages`).

## Cursor Cloud specific instructions

- Dependencies are plain npm packages; the startup update script runs `npm install`.
- Standard commands live in `package.json` `scripts` — use those rather than reinventing:
  - `npm run dev` — run the function locally (see dev-server note below).
  - `npm run lint` / `npm run typecheck` / `npm run build` / `npm test`.
- **There is no Vercel CLI / `vercel dev` here on purpose.** `vercel dev` requires a Vercel
  login that isn't available in this environment. Instead, `dev/server.ts` is a tiny local
  HTTP harness that emulates the Vercel runtime (parses the JSON body and shims
  `res.status().json()`) and mounts the real handler at `/api/lead-to-notion`. This is dev
  tooling only — it is not deployed; Vercel serves `api/lead-to-notion.ts` directly in prod.
- The dev server listens on `PORT` (default `3000`). Health check: `GET http://localhost:3000/api/lead-to-notion`.
- **Notion credentials are required for a real lead write.** Set `NOTION_TOKEN` and
  `NOTION_DATABASE_ID` (env vars / Secrets). Without them a valid `POST` still reaches Notion
  but returns `500` wrapping Notion's `401 unauthorized` — that's expected, not a bug.
- `npm test` (Node's built-in test runner via `tsx`) covers the handler logic, including the
  happy-path lead→Notion mapping with `globalThis.fetch` mocked, so tests pass without creds.
- ESM gotcha: the package is `"type": "module"`; intra-repo imports use a `.js` extension
  (e.g. `../api/lead-to-notion.js`) which `tsx`/TS resolve to the `.ts` source.

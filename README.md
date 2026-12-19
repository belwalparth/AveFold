# AveFold profile

Implementation of the developer profile in [PLAN.md](PLAN.md).

Live: **https://avefold-five.vercel.app/**. The profile, day/night themes, resume chat interface and copy-email action are deployed and verified. See [REVIEW.md](REVIEW.md) for release evidence and device/browser coverage limits.

Security hardening and the latest verification record are in [SECURITY.md](SECURITY.md). The deployed policy allows only the exact approved inline code hashes; builds reject stale hashes. API failures use redacted structured logs and support request IDs. A project-scoped Vercel anomaly monitor has owner notifications enabled; delivery has not been end-to-end tested.

## Preview

```sh
npm run dev
```

Open http://localhost:3000. The page includes the requested role and three featured skills, selected projects, education, email/phone/social links, a resume download, copy-email feedback, a resume assistant, and a persistent day/night toggle. The Auto action follows the system theme. Profile content and contact links work without JavaScript; interactive controls appear after initialization. All frontend markup, styles and browser JavaScript live in `index.html`.

Get in touch moves to the contact section, where visitors can copy the email address, use the email/phone links, or open a social profile. The email link opens a configured email app; copying the address works without one.

Use **Ask about Parth** to open the nonmodal chat panel. Enter sends a question, Shift+Enter adds a line, and Escape closes the panel. Closing preserves the conversation; clearing it cancels a pending request and discards late replies. Reloading resets history. The visitor's questions are sent to OpenAI; messages are rendered as plain text. Errors are displayed with a retry action, without inventing an answer.

## Backend checks

Requires Node.js 22.9 or newer. There are no runtime dependencies.

```sh
npm test
```

These tests use mocked provider responses and do not spend API credits.

With `agent-browser` installed and `npm run dev` running, run the browser behavior suite in a separate terminal:

```sh
npm run test:browser
```

This runs 21 checks in an isolated browser session, including delayed/failed responses, retry, timeout, clear/abort races, safe text rendering, bounded Unicode history, clipboard success and fallback failures. All chat and clipboard operations in that suite are mocked; it makes no paid requests and does not change the actual clipboard. The runner closes its own browser session afterward. It does not replace the responsive, accessibility or manual grounding checks recorded in REVIEW.md.

Keep `OPENAI_API_KEY` in the ignored `.env` file. Use `.env.example` for configuration names. To make one small paid request against the real OpenAI service:

```sh
npm run test:live
```

The model defaults to `gpt-5.4-nano`, with reasoning disabled, at most seven conversation messages, 600 characters per question, 6,000 total conversation characters, and 240 output tokens. The trusted resume is sent from the server. Responses request `store: false`; this does not change the provider's account-level data policies. The application does not log chats or provider error bodies.

## Local development and hosting

`npm run dev` serves the profile and `/api/chat` at `http://localhost:3000`. The development server binds to loopback and serves only explicitly allowed frontend files. It loads `.env` without displaying its values. In-memory limits are allowed only through this local adapter. Chat uses the same-origin `/api/chat` endpoint, a 25-second client timeout and a 20-second provider timeout. Up to three completed exchanges are included as context; older pairs are dropped as needed to respect character and UTF-8 byte budgets.

The hosted Vercel function is [api/chat.js](api/chat.js). It uses the shared handler in `lib/chat.mjs`. Configure `OPENAI_API_KEY`, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the hosting environment, or use the Vercel Marketplace's injected `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Hosted chat returns an unavailable response until shared Redis limits are configured. Never expose the local development server as a public deployment.

Shared limits reserve six requests per IP per minute and 100 total requests per UTC day using one atomic Redis Lua command. `CHAT_DAILY_LIMIT` can change the daily ceiling; `RATE_LIMIT_PREFIX` isolates this site's counters in a shared database. Failed provider calls still consume a reservation. Fixed windows can allow bursts near boundaries. Origin checks supplement these limits and are not visitor authentication.

`npm run build` copies only `index.html` and the supplied PDF into `public/`. Hosting configuration publishes this directory and the separate serverless endpoint. `.vercelignore` excludes credentials, local artifacts and review material from source uploads.

Run `npm run security:headers` after editing inline CSS or JavaScript, then run tests and the build before uploading a release. The generated CSP stays in `vercel.json` so Vercel receives it before its build starts. Do not add broad inline/eval permissions to work around a hash mismatch.

Production is the `avefold` project in the `belwalparth` team, backed by the `avefold-limits` Upstash Redis free-plan resource in `iad1`. Automatic paid upgrades were disabled during provisioning. The server uses `gpt-5.4-nano`; the configured site-wide limit is 100 requests per UTC day, with six requests per IP per minute.

For a subsequent manual release, verify the project and stage a production build before promoting the tested deployment URL:

```sh
vercel project inspect --scope belwalparth --non-interactive
vercel deploy --prod --skip-domain --scope belwalparth --yes
vercel curl / --deployment <deployment-url> --scope belwalparth
vercel promote <deployment-url> --scope belwalparth --yes
```

Git-based automatic deployment is not connected. Local deployment source includes the working-tree changes; do not assume a Git push updates this site. Protected unique deployment URLs can be checked with `vercel curl`; the public production alias above does not need authentication.

The explicit shared-storage check is `scripts/check-redis.mjs`. Load the Redis environment through an ignored local env file when running it. It uses expiring, isolated counter namespaces, tests concurrent minute/day ceilings, makes no OpenAI calls, and does not log credentials. Never commit pulled environment files.

## Content maintenance

The original PDF is the source of truth. Update `lib/resume.mjs` and the visible profile in `index.html` together when the resume changes. Preserve the evaluation context of project metrics and explicitly qualify them as resume-reported. Do not add unsupported employment, availability, or salary claims. Run automated checks and a small manual grounding review after content changes.

For security checks, `npm run test:security:public` makes bounded production validation requests with no LLM calls. `npm run test:security:live` makes six small paid evaluations using the configured minimal model. Browser reviews accept `AVEFOLD_REVIEW_URL`; restart the local development server after backend changes.

API integration follows the [OpenAI Responses quickstart](https://developers.openai.com/api/docs/quickstart); the function uses the [Vercel Node.js Web handler](https://vercel.com/docs/functions/runtimes/node-js). Shared limits use the [Upstash Redis REST API](https://upstash.com/docs/redis/features/restapi).

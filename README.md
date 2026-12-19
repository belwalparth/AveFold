# AveFold profile

Implementation of the developer profile in [PLAN.md](PLAN.md).

Current checkpoint: the single-file profile page, responsive layout and day/night themes are ready for user review. The chatbot backend foundation is implemented; the chat interface is the next stage. See [REVIEW.md](REVIEW.md) for evidence and remaining checks.

## Preview

```sh
npm run dev
```

Open http://localhost:3000. The page includes the requested role and three featured skills, selected projects, education, email/phone/social links, a resume download, and a persistent day/night toggle. The Auto action follows the system theme. Profile content and contact links work without JavaScript. All frontend markup, styles and browser JavaScript live in `index.html`.

## Backend checks

Requires Node.js 22.9 or newer. There are no runtime dependencies.

```sh
npm test
```

These tests use mocked provider responses and do not spend API credits.

Keep `OPENAI_API_KEY` in the ignored `.env` file. Use `.env.example` for configuration names. To make one small paid request against the real OpenAI service:

```sh
npm run test:live
```

The model defaults to `gpt-5.4-nano`, with reasoning disabled, at most seven conversation messages, 600 characters per question, 6,000 total conversation characters, and 240 output tokens. The trusted resume is sent from the server. Responses request `store: false`; this does not change the provider's account-level data policies. The application does not log chats or provider error bodies.

## Local development and hosting

`npm run dev` serves the profile and `/api/chat` at `http://localhost:3000`. The development server binds to loopback and serves only explicitly allowed frontend files. It loads `.env` without displaying its values. In-memory limits are allowed only through this local adapter. The page does not call the chat endpoint yet.

The hosted Vercel function is [api/chat.mjs](api/chat.mjs). It uses the shared handler in `lib/chat.mjs`. Configure `OPENAI_API_KEY`, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the hosting environment. Hosted chat returns an unavailable response until shared Redis limits are configured. Never expose the local development server as a public deployment.

Shared limits reserve six requests per IP per minute and 100 total requests per UTC day using one atomic Redis Lua command. `CHAT_DAILY_LIMIT` can change the daily ceiling; `RATE_LIMIT_PREFIX` isolates this site's counters in a shared database. Failed provider calls still consume a reservation. Fixed windows can allow bursts near boundaries. Origin checks supplement these limits and are not visitor authentication.

`npm run build` copies only `index.html` and the supplied PDF into `public/`. Hosting configuration publishes this directory and the separate serverless endpoint. No deployment has been performed.

## Content maintenance

The original PDF is the source of truth. Update `lib/resume.mjs` and the visible profile in `index.html` together when the resume changes. Preserve the evaluation context of project metrics and explicitly qualify them as resume-reported. Do not add unsupported employment, availability, or salary claims. Run automated checks and a small manual grounding review after content changes.

API integration follows the [OpenAI Responses quickstart](https://developers.openai.com/api/docs/quickstart); the function uses the [Vercel Node.js Web handler](https://vercel.com/docs/functions/runtimes/node-js). Shared limits use the [Upstash Redis REST API](https://upstash.com/docs/redis/features/restapi).

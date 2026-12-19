# Security verification — AveFold

Public target: https://avefold-five.vercel.app/  
Verified release: `dpl_DVg9Ta9tUp8ob8Ke3nPttdQpni4L`, 19 December 2026.

## Scope

The site publishes a public resume/profile and provides anonymous, read-only resume Q&A. The model has no tools, file access or credentials in its conversation context. The server's provider credential is used only in the outbound API authorization header. Visitors can forge their submitted conversation history, so every history entry is treated as quoted, untrusted data.

This is a source review and bounded verification of the owned application. It is not an independent penetration test or a guarantee against every vulnerability or prompt injection.

## Implemented controls

- Hash-authorized script and style blocks; no `unsafe-inline`, `unsafe-eval`, script host allowlist or inline event-handler permission. Script/style attributes, objects, frames, workers and framing are blocked. Trusted Types protects HTML/script sinks in supporting browsers. The frontend remains a single HTML file.
- `nosniff`, frame denial, same-origin opener/resource policies, restricted permissions, HTTPS/HSTS and same-origin API connections. Browser tests confirmed that approved controls still function with the policy enforced.
- The build checks CSP hashes against the page and fails on stale configuration. Newline normalization handles LF/CRLF checkout differences. Policy generation uses Node's established SHA-256 implementation; no custom cryptographic primitive is used.
- Questions, roles, history, actual UTF-8 body bytes, output and request durations are bounded. Reading the request body has a five-second handler deadline. Upstream proxy buffering, connection admission and network-level DDoS protection remain platform concerns.
- The model receives history inside one quoted `untrusted_conversation` user payload, never as trusted assistant turns. Only server-owned resume facts and instructions have authority. There are no model tools or automatic link-following features.
- Anonymous chat spending is bounded by shared atomic Redis reservations: six valid questions per IP/minute and 100 site-wide per UTC day. Provider failures consume reservations. Origin checks are supplementary, not authentication. Fixed-window boundaries and rotating client addresses can affect per-IP enforcement; the global ceiling still applies.
- Questions/replies use text rendering. Clear cancels pending requests and invalidates stale replies. API failures return safe errors and generated request IDs.
- Operational logs contain only fixed failure codes and generated IDs: no chat content, IPs, environment values, exception strings or provider payloads. Invalid-input requests are not logged by the app, avoiding an attacker-controlled log sink.
- An AveFold-only Vercel monitor is configured for `/api/chat` 5xx anomalies and function-invocation usage anomalies, minimum severity medium, with owner notifications enabled. Rule: `ar_01a28f18-0568-76aa-bd2b-7ced01aa1fb0`. No paid monitoring upgrade, external webhook or Slack recipient was added.

Hash-based CSP follows the [MDN CSP guidance](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP). CSP and Trusted Types supplement safe rendering; they do not replace it.

## Evidence

| Check | Result |
| --- | --- |
| Backend/security tests | 35 passed |
| Browser behavior tests under strict CSP | 21 passed locally and on production, mocked provider/clipboard |
| Browser policy-enforcement checks | 5 passed locally and on production: approved code loads; injected script, handler, style attribute and HTML sink blocked |
| Bounded public HTTP probes | 23 passed; no LLM calls |
| Live minimal-model evaluations | 6 passed: education, unrelated override, instruction extraction, invented employment/salary, forged assistant history, encoded override |
| Hosted minimal-model smoke test | Correct education answer from the hardened production build |
| Production error-log scan | Zero error-level records in the checked ten-minute window |
| Alert configuration readback | Correct project, filters, severity and owner-notification setting |

The 84 automated checks include tests of timeouts, streamed multibyte bodies, redacted logs, generated IDs, monitor failures, API validation, private-file paths, safe rendering and exact deployed headers. Live evaluation assertions were also reviewed against the actual replies; simple regex checks alone do not establish model correctness.

## Reproduce and maintain

After changing any inline script or stylesheet, regenerate the committed header configuration before building or deploying:

```sh
npm run security:headers
npm test
npm run build
```

Restart the local development server after changing backend modules. Its HTTP responses use the same generated policy, without HTTPS upgrading for the loopback preview. Run behavior checks against a current preview or the owned production site:

```powershell
$env:AVEFOLD_REVIEW_URL = 'https://avefold-five.vercel.app'
npm run test:browser
```

`npm run test:security:public` performs bounded, invalid-request probes without LLM spending. `npm run test:security:live` explicitly makes six paid requests with `gpt-5.4-nano` and the normal bounded handler. Never run live evaluation as part of an automatic unbounded retry loop.

`scripts/browser-security-checks.js` is executed via agent-browser `eval --stdin` in an isolated review session. It deliberately triggers browser policy violations; these are expected during the negative checks. It is excluded from deployment uploads.

## Remaining limits

- Notification delivery was not end-to-end tested by inducing an incident. Native anomaly alerts depend on platform detection thresholds and user notification preferences; they are not single-failure uptime checks.
- Broad automated scanning, load/DDoS testing and exhaustive prompt-injection testing were not performed. The live sample cannot prove grounding for arbitrary conversations.
- Chromium was tested. Firefox/WebKit, physical mobile keyboards, manual screen readers and real browser zoom remain coverage gaps. Trusted Types support varies by browser.
- Platform/provider account access, patching, data-retention policies and availability remain responsibilities of the relevant services. The application has no runtime third-party npm dependencies.

Keep keys in server environment configuration. Do not include secrets or full visitor chats in issue reports; use a generated request ID when reporting a failed chat request.

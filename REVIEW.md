# Implementation reviews

## Checkpoint 1 — resume content and backend foundation

Status: internally reviewed; user authorized the next stage with “start.” This section records the first checkpoint; see checkpoint 2 for the current state.

### Implemented

- Extracted the supplied PDF and normalized its profile, education, skills, projects, research and achievements into `lib/resume.mjs`.
- Preserved the requested Software Engineer role and Python, FastAPI and LLM Engineering featured skills.
- Added a server-side OpenAI Responses handler using the verified `gpt-5.4-nano` model, limited history, short answers, a 20-second provider timeout, and no chat logging.
- Added request validation, safe client errors, same-origin checks and shared rate/usage limits. Hosted chat fails closed without Redis; local-only development has separate in-memory counters.
- Added a Vercel adapter, loopback development adapter, environment template and an explicit static publication allowlist.

### Review evidence

- `npm test`: 25 passed, 0 failed. Covers resume facts, input validation, method/origin/content-type handling, body limits, missing configuration, provider failures, bounded provider requests, local usage ceilings, the atomic Redis command shape and fail-closed behavior.
- `npm run test:live`: HTTP 200 with `gpt-5.4-nano`. One education question returned the correct B.E. Electronics and Instrumentation Engineering degree and BITS Pilani, with an Education section reference. This is a smoke test, not a full grounding evaluation.
- Syntax checks passed for the handler, limits, adapter, build script, development script and smoke script.
- `git diff --check` passed for tracked changes; new files remain untracked for user review. Source inspection found environment-key references only; no actual credentials were added to source.

### Findings addressed

- Routed every HTTP method through validation so unsupported methods receive a predictable 405 response.
- Limited publication to explicit static assets instead of exposing server source as static files.
- Required shared counters on hosted environments, even if a caller attempts to enable local counters.
- Added provider cancellation wiring and enabled cancellation in the hosting configuration.

### Remaining work and limits

- `index.html` is not implemented. The homepage and production build cannot pass until the next stage.
- Real Redis execution, deployed Vercel routing/cancellation, and cross-instance rate-limit integration have not been exercised. Redis tests currently use mocked REST responses.
- Project link destinations remain unverified; web lookups of the repository links were unavailable. The supplied plan's destinations are preserved in server context.
- Full resume grounding/instruction-override evaluation, browser behavior, accessibility, responsive layouts and release checks remain pending.
- No external deployment was created. No real device or screen-reader checks have been performed.

Next reviewable stage: semantic single-file profile page and responsive day/night design, followed by browser interactions and chat UI.

## Checkpoint 2 — profile page, responsive design and themes

Status: internally reviewed; user authorized the next stage with “go ahead.” This section records checkpoint 2; see checkpoint 3 for the current state.

### Implemented

- Created `index.html` with all frontend markup, CSS, inline SVG illustrations and browser JavaScript in one file, with no external font or UI dependency.
- Added semantic profile content, exactly three featured skills, three selected projects, education, direct contact links, social links and a download of the original resume.
- Added a mountain landscape with PB initials, day/night palettes, system preference detection, persistent theme override, Auto reset, and accessible theme state announcements.
- Added keyboard focus styles, a skip link, reduced-motion handling, print styles, responsive layouts and wrapping email text.
- Kept core content usable without JavaScript. Chat remains a separate upcoming stage; there is no inactive chat control on the page.

### Review evidence

- `npm run build`: passed; output consists of `public/index.html` and `public/resume.pdf`.
- `npm test`: 25 passed, 0 failed. No additional paid API calls were made during this stage.
- Chromium layout checks: no horizontal overflow or clipped headings, skills or links at 320, 375, 390, 768, 1024, 1440 and 1920 CSS pixels, in both themes. A short landscape viewport (844 × 390) was also audited.
- Theme checks passed: initial system preference, saved override, reload persistence, override retained across system changes, reset, and subsequent system changes. Toggle/reset worked with storage operations blocked; no page errors were reported.
- Keyboard checks passed for Enter/Space on the theme toggle and the skip link moving focus to main content. Visible focus outline was confirmed.
- Browser with page JavaScript disabled retained the profile, projects, resume download and contact links, while hiding theme buttons that would otherwise be inactive.
- Reduced-motion emulation produced a zero-second theme transition.
- axe-core 4.12.1 reported zero automatic violations in both themes. Its incomplete SVG contrast results were reviewed using palette contrast calculations: large initials have at least 3.42:1 against their day backgrounds and 4.83:1 at night; the small landscape caption has 7.19:1/11.67:1; the caption below has 5.33:1/7.85:1. A scan alone does not establish full accessibility.
- Local HTTP checks: homepage and resume returned 200; `.env` and backend-source paths returned 404. Frontend size is approximately 28 KB uncompressed and contains no API key literal.
- Public link HEAD checks: all three repositories, GitHub profile and both live projects returned 200. LinkedIn returned 405 to HEAD; its profile destination remains unverified.

### Findings addressed

- Changed the day-mode initials from pale text to the theme foreground after manual contrast review of the SVG landscape.
- Hid theme controls until JavaScript initializes, preserving a usable static page when JavaScript is disabled.
- Used text wrapping and a single-column mobile layout to keep email and project content inside the 320px viewport.

### Remaining work and limits

- Chat open/close, composer, starter questions, request states, retry/clear and live endpoint integration remain pending, as does copy-email feedback.
- Real Redis execution, deployed routing/cancellation, comprehensive grounding evaluation and hosted release checks remain pending from checkpoint 1.
- Chromium 158 was used. Firefox, WebKit, real mobile devices, real browser zoom, manual screen-reader testing and Lighthouse were not covered at this checkpoint. The 320px checks cover narrow reflow but do not substitute for all zoom/device checks.
- No external deployment was created. Preview is available locally at http://localhost:3000 while `npm run dev` is running.

Next reviewable stage: accessible chat UI and copy-email interaction, validated with mocked responses before a minimal live integration check.

## Checkpoint 3 — resume chat UI and copy email

Status: internally reviewed; awaiting user review before final release verification and hosting setup.

### Implemented

- Connected the Ask about Parth launcher to a labeled nonmodal panel with three starter questions, a scrollable conversation, composer, loading indicator, error/retry state and clear action.
- Added Enter to send, Shift+Enter for a newline, Escape to close, focus return to the launcher, and focused composition when using a starter or retry action.
- Preserved history and pending replies while closed; clear aborts requests and invalidates stale results. Reload resets all page history.
- Sent only bounded conversation history to the same-origin backend; at most three completed exchanges are kept for context, dropping pairs as necessary for the 6,000-character and 12,000-byte payload limits. Client requests time out after 25 seconds; server provider requests after 20.
- Rendered questions and answers using textContent. Added an announcement for the latest response without re-reading the entire log, and clear disclosure that questions are sent to OpenAI.
- Added a copy-email action with clipboard/selection fallbacks, focus restoration, and accessible success or manual-copy guidance.
- Followed visualViewport resize/scroll events for on-screen keyboard positioning; provided panel scrolling for very short viewports. Hidden interactive controls remain absent with page JavaScript disabled.

### Review evidence

- `npm test`: 25 backend tests passed. Backend logic was unchanged in this stage.
- `npm run test:browser`: 21 browser behavior checks passed, with 28 mocked chat requests and zero paid requests. Covers open/close/focus, question validation, starter/reply rendering, loading/duplicate prevention, 429/503/502 and network failures, malformed/empty/null responses, retries, timeouts, clear/late-response races, closed-panel replies, inert HTML, Unicode history budgets, failed-exchange exclusion and clipboard paths.
- One live UI question using `gpt-5.4-nano` returned B.E. Electronics and Instrumentation Engineering, BITS Pilani, 2021–2025, identifying the Education section. This verifies the browser-to-local-handler-to-provider path; it is not a full grounding evaluation.
- Actual keyboard checks confirmed Shift+Enter creates a newline without sending, Enter sends, and Escape closes with focus on the launcher. Reload removed the prior conversation.
- With long unbroken questions/answers and a visible rate-limit error, open-panel layout checks passed at 320, 375, 390, 768, 1024, 1440 and 1920px widths in both themes. Additional 844×390, 320×400 and 320×240 checks confirmed panel bounds and scroll access to the composer, with no horizontal overflow in the page, panel or log.
- axe-core 4.12.1 reported zero automatic violations for open chat and error states in the tested mobile/desktop views and themes. Incomplete overlapping-text contrast results were reviewed against the palette: intro/hint/input border 5.33:1 light and 7.85:1 dark; message labels 4.85:1/6.65:1; error text 10.41:1/10.31:1. Prior illustration contrast checks still apply.
- With JavaScript disabled, the profile and email/phone/social links remained in the accessibility tree; chat and copy buttons stayed hidden.
- Production build passed. All three inline scripts compiled successfully. The frontend is approximately 45 KB uncompressed; the built page matches source, contains no actual API key and uses no HTML-insertion APIs for messages.

### Findings addressed

- Dropped old conversation pairs by UTF-8 byte budget as well as character count so multibyte questions/replies cannot exceed the server's body limit.
- Kept failed questions out of provider history and reused the existing user message on retry, avoiding invalid role sequences and duplicate questions.
- Guarded against late JSON parsing after timeout or clear, and prevented closed-panel replies from reopening chat or stealing focus.
- Allowed outer-panel scrolling on very short screens so error and composer controls remain reachable.
- Strengthened the textarea boundary contrast and ensured closing chat scrolls its focus target into view.
- Fixed the Get in touch action after user feedback: it now navigates to and focuses the contact section instead of relying on a configured mail app. Browser verification confirmed `#contact`, contact focus and the available copy-email action; the production build passed.
- Replaced a PowerShell-file test runner, blocked by the machine's execution policy, with a Node runner. No execution-policy setting was changed.

### Remaining work and limits

- Full resume grounding and instruction-override evaluation is still pending; the one live education answer and mocked tests do not establish broader model correctness.
- Shared Redis integration, cross-instance rate-limit testing, hosted environment setup, deployed routing/cancellation and HTTPS release verification are pending. Hosted chat deliberately remains unavailable without shared limits.
- Firefox, WebKit, physical mobile keyboard behavior, real browser zoom, manual screen-reader testing and Lighthouse remain unverified. Chromium viewport checks do not replace those checks.
- No external deployment was created. Local review is available at http://localhost:3000 while the development server runs.

Next reviewable stage: final release verification and hosting preparation; provide a concrete deployment result for approval before publishing.

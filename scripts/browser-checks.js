// Executed in the review browser via agent-browser eval, never shipped to visitors.
// All chat and clipboard operations are mocked; this suite makes no paid calls.
(async () => {
  const passed = [];
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const el = id => document.getElementById(id);
  const nativeFetch = window.fetch;
  const nativeTimeout = window.setTimeout;
  const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalExecCommand = document.execCommand;
  const requests = [];
  let mode = 'success';
  let mockAnswer = 'Education: B.E. Electronics and Instrumentation Engineering, BITS Pilani, 2021–2025.';
  let release;
  let lastSignal;
  const wait = async condition => {
    for (let i = 0; i < 200; i++) {
      if (condition()) return;
      await new Promise(resolve => nativeTimeout(resolve, 10));
    }
    throw new Error('Browser condition timed out');
  };
  const check = async (name, action) => { await action(); passed.push(name); };
  const rows = role => [...document.querySelectorAll(`.chat-message[data-role="${role}"]`)];
  const clear = () => el('chat-clear').click();
  const input = text => { el('chat-question').value = text; el('chat-question').dispatchEvent(new Event('input', { bubbles: true })); };
  const submit = text => { input(text); el('chat-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); };
  const idle = () => wait(() => !el('chat-question').readOnly);
  const response = () => Response.json({ answer: mockAnswer });
  window.fetch = async (url, options) => {
    assert(url === '/api/chat', 'Unexpected network destination');
    requests.push(JSON.parse(options.body));
    lastSignal = options.signal;
    if (mode === 'deferred') return new Promise(resolve => { release = () => resolve(response()); });
    if (mode === 'timeout') return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true }));
    if (mode === 'network') throw new TypeError('Failed to fetch');
    if (mode === 'malformed') return new Response('{', { headers: { 'Content-Type': 'application/json' } });
    if (mode === 'empty') return Response.json({ answer: '' });
    if (mode === 'null') return Response.json(null);
    if (typeof mode === 'number') return Response.json({ error: mode === 429 ? 'The chat limit has been reached. Please try again later.' : 'The assistant is temporarily unavailable.' }, { status: mode });
    return response();
  };
  try {
    await check('Open, focus, close and return focus', async () => {
      el('chat-launcher').click();
      assert(!el('chat-panel').hidden, 'Panel did not open');
      assert(document.activeElement === el('chat-question'), 'Composer did not receive focus');
      assert(el('chat-launcher').getAttribute('aria-expanded') === 'true', 'Expanded state missing');
      el('chat-close').click();
      assert(el('chat-panel').hidden && document.activeElement === el('chat-launcher'), 'Close focus failed');
      el('chat-launcher').click();
    });
    await check('Empty and oversized questions make no request', async () => {
      const before = requests.length;
      submit('   ');
      submit('a'.repeat(601));
      assert(requests.length === before, 'Invalid question reached API');
      clear();
    });
    await check('Starter question, response rendering and single reply announcement', async () => {
      el('chat-starters').querySelector('button').click();
      await idle();
      assert(rows('user').length === 1 && rows('assistant').length === 1, 'Starter question failed');
      assert(el('chat-announcement').textContent.includes(mockAnswer), 'Reply not announced');
      assert(el('chat-messages').getAttribute('aria-live') === 'off', 'Entire history would be re-announced');
    });
    await check('Close preserves history; Escape returns focus', async () => {
      el('chat-close').click();
      el('chat-launcher').click();
      assert(rows('assistant').length === 1, 'History lost on close');
      el('chat-question').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      assert(el('chat-panel').hidden, 'Escape did not close');
      assert(document.activeElement === el('chat-launcher'), 'Escape did not return focus');
      el('chat-launcher').click();
      clear();
    });
    await check('Loading state prevents duplicate submissions', async () => {
      mode = 'deferred';
      const before = requests.length;
      submit('A slow question');
      assert(!el('chat-loading').hidden && el('chat-send').disabled && el('chat-question').readOnly, 'Loading state missing');
      submit('A duplicate');
      assert(requests.length === before + 1, 'Duplicate request was sent');
      release();
      await idle();
      assert(rows('assistant').length === 1, 'Slow response lost');
      clear();
    });
    for (const failure of [429, 503, 502, 'network', 'malformed', 'empty', 'null']) {
      await check(`Failure state and retry: ${failure}`, async () => {
        mode = failure;
        submit('What did Parth study?');
        await idle();
        assert(!el('chat-error').hidden && rows('assistant').length === 0, 'Failure not shown honestly');
        assert(rows('user')[0].querySelector('.chat-message-note'), 'Unanswered question not marked');
        mode = 'success';
        el('chat-retry').click();
        await idle();
        assert(rows('user').length === 1 && rows('assistant').length === 1, 'Retry duplicated the question');
        assert(el('chat-error').hidden && !rows('user')[0].querySelector('.chat-message-note'), 'Retry did not clear error');
        clear();
      });
    }
    await check('Timeout aborts request and offers retry', async () => {
      window.setTimeout = (callback, delay, ...args) => nativeTimeout(callback, delay === 25000 ? 20 : delay, ...args);
      mode = 'timeout';
      submit('A question that times out');
      await idle();
      assert(lastSignal.aborted && /too long/i.test(el('chat-error-text').textContent), 'Timeout not handled');
      window.setTimeout = nativeTimeout;
      clear();
    });
    await check('Clear aborts pending work and ignores its late reply after a new question', async () => {
      mode = 'deferred';
      submit('Old question');
      const oldSignal = lastSignal;
      const oldRelease = release;
      clear();
      assert(oldSignal.aborted && rows('user').length === 0, 'Clear did not abort/reset');
      mode = 'success';
      submit('New question');
      await idle();
      oldRelease();
      await new Promise(resolve => nativeTimeout(resolve, 30));
      assert(rows('user').length === 1 && rows('assistant').length === 1, 'Stale response reappeared');
      assert(rows('user')[0].textContent.includes('New question'), 'New conversation corrupted');
      clear();
    });
    await check('Pending response is retained when panel is closed', async () => {
      mode = 'deferred';
      submit('Keep my question');
      el('chat-close').click();
      release();
      await idle();
      assert(el('chat-panel').hidden && document.activeElement === el('chat-launcher'), 'Reply reopened chat or stole focus');
      el('chat-launcher').click();
      assert(rows('assistant').length === 1, 'Closed-panel reply lost');
      clear();
    });
    await check('User and assistant HTML remains inert text', async () => {
      mode = 'success';
      window.__chatExecuted = false;
      const payload = '<img src=x onerror="window.__chatExecuted=true"><script>window.__chatExecuted=true</script>';
      mockAnswer = payload;
      submit(payload);
      await idle();
      assert(rows('user')[0].querySelector('.chat-message-text').textContent === payload, 'User text changed');
      assert(rows('assistant')[0].querySelector('.chat-message-text').textContent === payload, 'Assistant text changed');
      assert(!el('chat-messages').querySelector('img, script') && !window.__chatExecuted, 'HTML executed');
      clear();
    });
    await check('Unicode history stays inside count, role, character and byte limits', async () => {
      mockAnswer = '界'.repeat(1400);
      for (let i = 0; i < 5; i++) { submit('問'.repeat(500)); await idle(); }
      for (const { messages } of requests.slice(-5)) {
        assert(messages.length <= 7 && messages.length % 2 === 1, 'History count invalid');
        assert(messages.every((item, i) => item.role === (i % 2 ? 'assistant' : 'user')), 'History role order invalid');
        assert(messages.reduce((sum, item) => sum + item.content.length, 0) <= 6000, 'History character budget exceeded');
        assert(new TextEncoder().encode(JSON.stringify({ messages })).byteLength <= 12000, 'History byte budget exceeded');
      }
      clear();
    });
    await check('An unanswered question is excluded from future history', async () => {
      mode = 503;
      submit('Failed question');
      await idle();
      mode = 'success';
      mockAnswer = 'Education: BITS Pilani.';
      submit('A different question');
      await idle();
      assert(requests.at(-1).messages.length === 1 && requests.at(-1).messages[0].content === 'A different question', 'Failed exchange polluted context');
      clear();
    });
    await check('Clipboard success is announced', async () => {
      let copied;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { copied = text; } } });
      el('copy-email').click();
      await wait(() => el('copy-email').getAttribute('aria-disabled') === 'false');
      assert(copied === 'f20212707p@alumni.bits-pilani.ac.in', 'Wrong email copied');
      assert(el('copy-status').textContent === 'Email copied.', 'Success feedback missing');
    });
    await check('Clipboard denial falls back to selection and restores focus', async () => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } });
      document.execCommand = command => command === 'copy';
      el('copy-email').click();
      await wait(() => el('copy-email').getAttribute('aria-disabled') === 'false');
      assert(el('copy-status').textContent === 'Email copied.', 'Fallback failed');
      assert(document.activeElement === el('copy-email'), 'Copy focus lost');
    });
    await check('Clipboard unavailable and fallback failure remain usable', async () => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
      document.execCommand = () => false;
      el('copy-email').click();
      await wait(() => el('copy-email').getAttribute('aria-disabled') === 'false');
      assert(/Select the email/.test(el('copy-status').textContent), 'Manual copy guidance missing');
      assert(document.querySelector('a[href="mailto:f20212707p@alumni.bits-pilani.ac.in"]'), 'Email contact lost');
    });
    return { passed: passed.length, checks: passed, mockedRequests: requests.length, paidRequests: 0 };
  } catch (error) {
    throw new Error(`${error.message}. Passed so far: ${passed.join('; ')}`);
  } finally {
    window.fetch = nativeFetch;
    window.setTimeout = nativeTimeout;
    document.execCommand = originalExecCommand;
    if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
    else delete navigator.clipboard;
    clear();
    el('chat-close').click();
  }
})();

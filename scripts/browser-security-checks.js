(async () => {
  const passed = [];
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const violations = [];
  const listen = event => violations.push(event.effectiveDirective);
  document.addEventListener('securitypolicyviolation', listen);
  try {
    assert(!document.getElementById('chat-launcher').hidden, 'Approved page scripts did not initialize');
    assert(getComputedStyle(document.querySelector('.hero')).display === 'grid', 'Approved page styles did not apply');
    passed.push('Exact page scripts/styles load under the enforced policy');
    window.__unapprovedScript = false;
    const script = document.createElement('script');
    try { script.textContent = 'window.__unapprovedScript=true'; document.body.append(script); } catch (error) { assert(error instanceof TypeError, 'Unexpected script rejection'); }
    await new Promise(resolve => setTimeout(resolve, 20));
    assert(!window.__unapprovedScript, 'Unapproved inline script ran');
    script.remove();
    passed.push('Unapproved inline script is blocked');
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.className = 'sr-only';
    try { button.setAttribute('onclick', 'window.__unapprovedScript=true'); } catch (error) { assert(error instanceof TypeError, 'Unexpected handler rejection'); }
    document.body.append(button);
    button.click();
    assert(!window.__unapprovedScript, 'Inline event handler ran');
    button.remove();
    passed.push('Inline event handler is blocked');
    const paragraph = document.createElement('p');
    paragraph.className = 'sr-only';
    paragraph.setAttribute('style', 'color:rgb(1,2,3)');
    document.body.append(paragraph);
    assert(getComputedStyle(paragraph).color !== 'rgb(1, 2, 3)', 'Unapproved style attribute applied');
    paragraph.remove();
    passed.push('Inline style attribute is blocked');
    assert(Boolean(window.trustedTypes), 'This check requires Chromium Trusted Types support');
    const target = document.createElement('div');
    let blocked = false;
    try { target.innerHTML = '<img src=x onerror="window.__unapprovedScript=true">'; } catch (error) { blocked = error instanceof TypeError; }
    assert(blocked && !target.children.length, 'Unsafe HTML sink was not blocked');
    passed.push('Trusted Types blocks raw HTML insertion');
    await new Promise(resolve => setTimeout(resolve, 20));
    return { passed: passed.length, checks: passed, deliberatePolicyViolations: [...new Set(violations)] };
  } finally { document.removeEventListener('securitypolicyviolation', listen); }
})();

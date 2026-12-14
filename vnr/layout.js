// Keep the same reading location when rotation or the on-screen keyboard resizes the viewer.
(function () {
  const pages = [...document.querySelectorAll('.page')];
  if (!pages.length) return;
  const size = () => [document.documentElement.clientWidth, innerHeight];
  let viewport = size(),
    anchor,
    pending = 0;
  const line = () =>
    (document.querySelector('.vnr-position')?.getBoundingClientRect().bottom || 162) + 8;

  function capture() {
    const top = line();
    const page = pages.find((node) => node.getBoundingClientRect().bottom > top) || pages.at(-1);
    const rect = page.getBoundingClientRect();
    return {
      page,
      fraction: Math.max(0, Math.min(1, (top - rect.top) / rect.height)),
      horizontal: rect.width ? scrollX / rect.width : 0,
    };
  }
  function remember() {
    const current = size();
    // A scroll event can arrive after CSS reflow but before the resize event.
    if (pending || current.some((value, i) => value !== viewport[i])) return;
    anchor = capture();
    const number = Number(anchor.page.id.slice(5));
    if (viewerPage !== number) {
      viewerPage = number;
      const input = document.getElementById('vnr-page');
      if (document.activeElement !== input) input.value = number;
      persistViewer();
    }
  }
  window.addEventListener('scroll', remember, { passive: true });
  window.addEventListener('resize', () => {
    if (pending) cancelAnimationFrame(pending);
    const saved = anchor || capture();
    pending = requestAnimationFrame(() => {
      const rect = saved.page.getBoundingClientRect();
      window.scrollTo({
        top: scrollY + rect.top + saved.fraction * rect.height - line(),
        left: saved.horizontal * rect.width,
        behavior: 'auto',
      });
      viewport = size();
      pending = 0;
      remember();
    });
  });
  document.addEventListener('click', () => requestAnimationFrame(remember));
  window.addEventListener('load', remember);
  remember();

  // Move the document controls and the parent application header out of the way while reading.
  const controls = document.querySelector('.vnr-position');
  if (!controls) return;
  const controlBars = [
    controls,
    document.querySelector('.vnr-tools'),
    document.querySelector('.vnr-page-tools'),
  ].filter(Boolean);
  const panels = [
    document.querySelector('.vnr-bookmarks'),
    document.querySelector('.vnr-offline'),
  ].filter(Boolean);
  const pointers = new Set();
  let idleTimer = null,
    touchingControls = false,
    mouseInRevealZone = false,
    keyboardInput = true;
  const inControls = (target) =>
    target instanceof Element &&
    (controlBars.some((bar) => bar.contains(target)) ||
      panels.some((panel) => panel.contains(target)));
  const inRevealZone = (clientY) =>
    Number.isFinite(clientY) && clientY <= Math.min(180, Math.max(96, innerHeight * 0.18));
  function setReadingIdle(idle) {
    document.body.classList.toggle('vnr-reading-idle', idle);
    if (window.parent !== window)
      window.parent.postMessage({ type: 'vnr-reading-idle', idle }, location.origin);
  }
  function pinned() {
    return (
      pointers.size > 0 ||
      touchingControls ||
      mouseInRevealZone ||
      (keyboardInput && controlBars.some((bar) => bar.contains(document.activeElement))) ||
      panels.some((panel) => !panel.hidden)
    );
  }
  function showControls() {
    clearTimeout(idleTimer);
    idleTimer = null;
    controls.classList.remove('vnr-position-idle');
    setReadingIdle(false);
    if (document.hidden || pinned()) return;
    idleTimer = setTimeout(() => {
      idleTimer = null;
      if (!pinned()) {
        controls.classList.add('vnr-position-idle');
        setReadingIdle(true);
      }
    }, 1500);
  }
  document.addEventListener(
    'pointerdown',
    (event) => {
      keyboardInput = false;
      if (
        inControls(event.target) ||
        (event.pointerType !== 'mouse' && inRevealZone(event.clientY))
      ) pointers.add(event.pointerId);
      if (pointers.has(event.pointerId) || inRevealZone(event.clientY)) showControls();
    },
    { capture: true, passive: true },
  );
  document.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const next = inRevealZone(event.clientY);
      if (next === mouseInRevealZone) return;
      mouseInRevealZone = next;
      if (!controls.classList.contains('vnr-position-idle')) showControls();
    },
    { capture: true, passive: true },
  );
  window.addEventListener(
    'pointerout',
    (event) => {
      if (event.pointerType !== 'mouse' || event.relatedTarget || !mouseInRevealZone) return;
      mouseInRevealZone = false;
      if (!controls.classList.contains('vnr-position-idle')) showControls();
    },
    { capture: true, passive: true },
  );
  for (const type of ['pointerup', 'pointercancel'])
    window.addEventListener(
      type,
      (event) => {
        const wasInControls = pointers.delete(event.pointerId);
        if (wasInControls) showControls();
      },
      { capture: true, passive: true },
    );
  // Touch events also support WebViews that do not provide pointer events.
  document.addEventListener(
    'touchstart',
    (event) => {
      keyboardInput = false;
      const touch = event.touches[0];
      if (inControls(event.target) || inRevealZone(touch?.clientY)) touchingControls = true;
      if (touchingControls || inRevealZone(touch?.clientY)) showControls();
    },
    { capture: true, passive: true },
  );
  for (const type of ['touchend', 'touchcancel'])
    window.addEventListener(
      type,
      (event) => {
        const wasTouchingControls = touchingControls;
        if (!event.touches.length) touchingControls = false;
        if (wasTouchingControls) showControls();
      },
      { capture: true, passive: true },
    );
  // Scrolling, swiping and mouse movement in the document do not reopen the
  // interface. It is revealed only by a press in the top zone or by keyboard use.
  document.addEventListener('keydown', () => {
    keyboardInput = true;
    showControls();
  }, true);
  document.addEventListener('input', () => {
    keyboardInput = true;
    showControls();
  }, true);
  document.addEventListener('focusin', (event) => {
    if (
      event.target instanceof Element &&
      event.target.matches('input, textarea, select, [contenteditable="true"]')
    ) keyboardInput = true;
    showControls();
  }, true);
  document.addEventListener('focusout', () => Promise.resolve().then(showControls), true);
  const observer = new MutationObserver(showControls);
  for (const panel of panels)
    observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', showControls);
  window.addEventListener('pageshow', showControls);
  window.addEventListener('blur', () => {
    pointers.clear();
    touchingControls = false;
    mouseInRevealZone = false;
    showControls();
  });
  window.addEventListener('pagehide', () => {
    clearTimeout(idleTimer);
    pointers.clear();
    touchingControls = false;
    mouseInRevealZone = false;
    setReadingIdle(false);
  });
  showControls();
})();

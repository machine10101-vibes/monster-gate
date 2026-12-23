// Render only visible cards. A pending thumbnail cannot outlive a search, closed group or page.
export function watchPreviews(root, renderer) {
  const waiting = new Set();
  let frame = 0;
  const visible = new Set();
  const observer = typeof IntersectionObserver !== 'undefined' && new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && root.contains(target)) {
        if (!target.dataset.done) visible.add(target);
      } else {
        visible.delete(target);
        // Keep the letter placeholder, not a second canvas for every item ever scrolled past.
        if (target.dataset.done) {
          target.textContent = target.dataset.initial;
          delete target.dataset.done;
        }
      }
    }
    schedule();
  }, { rootMargin: '96px 0px' });

  function schedule() {
    if (visible.size && !frame && root.isConnected) frame = requestAnimationFrame(paint);
  }
  function forget(el) {
    visible.delete(el);
    waiting.delete(el);
    observer?.unobserve?.(el);
  }
  function paint() {
    frame = 0;
    if (!root.isConnected) return;
    const start = performance.now();
    for (const el of visible) {
      visible.delete(el);
      if (!root.contains(el) || el.dataset.done) continue;
      const { k, i, px } = el.dataset;
      try {
        const canvas = renderer().renderThumbNow({ kind: k || 'monster', id: i }, Number(px) || 96, 128);
        el.replaceChildren(canvas);
        el.dataset.done = '1';
      } catch (error) {
        el.title = 'Preview unavailable';
        console.warn('admin preview', i, error);
      }
      if (performance.now() - start >= 7) break;
    }
    schedule();
  }
  const cleanup = new MutationObserver(() => {
    if (root.isConnected) return;
    cancelAnimationFrame(frame);
    observer?.disconnect?.();
    cleanup.disconnect();
    visible.clear();
    waiting.clear();
  });
  cleanup.observe(root.parentElement, { childList: true });
  return (scope = root) => {
    if (!renderer()?.renderThumbNow || !root.isConnected) return;
    for (const el of waiting) if (!root.contains(el)) forget(el);
    for (const el of scope.querySelectorAll('.ct-thumb:not([data-done]), .bal-thumb:not([data-done])')) {
      if (waiting.has(el)) continue;
      el.dataset.initial = el.textContent;
      waiting.add(el);
      if (observer) observer.observe(el);
      else visible.add(el);
    }
    schedule();
  };
}

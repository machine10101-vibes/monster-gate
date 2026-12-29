/** Shared, visible work queue for smithing actions. */
export const SMITHING_UNIT_MS = 1800;

/** One bar-sized operation takes 1.8s; larger forged pieces scale by bars used. */
export function smithingDurationMs(units = 1) {
  return Math.max(SMITHING_UNIT_MS, Math.round(SMITHING_UNIT_MS * Math.max(1, Number(units) || 1)));
}

/**
 * Run one operation at a time and keep a compact progress indicator in the UI.
 * The operation is only committed when its timer completes, never up front.
 */
const liveQueues = new Set();

/** Fainting stops every bar that is still running, and does not finish the piece. */
export function cancelSmithingQueues() {
  for (const cancel of [...liveQueues]) cancel();
}

/**
 * Action bars run on wall time, independent of the world step. Nothing queued for a hunter
 * may finish behind a connection card or after another hunter takes over the same player.
 */
export function interruptHuntWork(game) {
  cancelSmithingQueues();
  game?.cancelPoseJob?.();
  game?.cancelDisenchant?.();
  game?.stopWork?.();
  game?.gather?.cancel?.();
}

export function startSmithingQueue({
  container,
  label,
  count,
  durationMs = SMITHING_UNIT_MS,
  processOne,
  buttons = [],
  onStep = () => {},
  onDone = () => {},
}) {
  const total = Math.max(0, count | 0);
  if (!container || total < 1 || typeof processOne !== 'function') return () => {};

  const doc = container.ownerDocument || document;
  const wrap = doc.createElement('div');
  wrap.className = 'smith-progress';
  wrap.setAttribute('role', 'status');
  const caption = doc.createElement('div');
  caption.className = 'smith-progress-label';
  const track = doc.createElement('div');
  track.className = 'smith-progress-track';
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', String(total));
  const fill = doc.createElement('i');
  track.appendChild(fill);
  wrap.append(caption, track);
  container.appendChild(wrap);

  const controls = [...buttons];
  controls.forEach((button) => { button.disabled = true; });
  const stepMs = Math.max(250, durationMs | 0);
  let completed = 0;
  let startedAt = Date.now();
  let interval = 0;
  let stopped = false;
  let cancel = () => {};

  const paint = (fraction = 0) => {
    const pct = Math.max(0, Math.min(1, fraction));
    fill.style.width = `${pct * 100}%`;
    track.setAttribute('aria-valuenow', String(Math.min(total, completed + pct)));
    caption.textContent = `${label} · ${completed}/${total}`;
  };

  const finish = () => {
    if (stopped) return;
    stopped = true;
    liveQueues.delete(cancel);
    if (interval) clearInterval(interval);
    wrap.remove();
    controls.forEach((button) => { button.disabled = false; });
    onDone(completed);
  };

  paint();
  interval = setInterval(() => {
    if (stopped) return;
    const elapsed = Date.now() - startedAt;
    paint(elapsed / stepMs);
    if (elapsed < stepMs) return;
    const result = processOne();
    if (!result) {
      finish();
      return;
    }
    completed += 1;
    startedAt += stepMs;
    onStep(completed, total, result);
    if (completed >= total) finish();
    else paint(0);
  }, 40);

  cancel = () => {
    if (stopped) return;
    stopped = true;
    liveQueues.delete(cancel);
    if (interval) clearInterval(interval);
    wrap.remove();
    controls.forEach((button) => { button.disabled = false; });
  };
  liveQueues.add(cancel);
  return cancel;
}

// Publish one coherent snapshot per refresh. A missing feed must never look like zero sales or zero codes.
export async function readSnapshot(session, { loadLedger, loadPassCodes, loadSubscriptions }) {
  const ledger = await loadLedger(session);
  const canPromote = ledger.role === 'master';
  const snapshot = {
    ledger, role: ledger.role, canPromote, passCodes: [], subscriptions: null,
    warning: '', passCodesError: '', subscriptionsError: '', refreshError: '',
  };
  if (!canPromote) return snapshot;
  const [passes, sales] = await Promise.allSettled([loadPassCodes(session), loadSubscriptions(session)]);
  for (const result of [passes, sales]) {
    if (result.status === 'rejected' && ['denied', 'taken'].includes(result.reason?.code)) throw result.reason;
  }
  if (passes.status === 'fulfilled') snapshot.passCodes = passes.value;
  else snapshot.passCodesError = 'Free pass history unavailable.';
  if (sales.status === 'fulfilled') snapshot.subscriptions = sales.value;
  else snapshot.subscriptionsError = 'Subscriptions and sales unavailable.';
  const sub = snapshot.subscriptions;
  if (sub) {
    const warnings = [];
    if (sub.unpriced) warnings.push(`USD totals exclude ${sub.unpriced} purchases without a price.`);
    if (!Array.isArray(sub.referralPayouts)) warnings.push('Referral balances unavailable.');
    const byUser = new Map(sub.subscribers.map(row => [row.userId, row]));
    const mismatch = ledger.players.some(p => {
      if (p.kind !== 'account') return false;
      const row = byUser.get(p.userId);
      return (p.membershipExpiresAt > ledger.at) !== (row?.status === 'active')
        || (row?.status === 'active' && (p.paidExpiresAt > ledger.at) !== (row.kind === 'paid'));
    });
    if (mismatch) warnings.push('Account and subscription status differ. Refresh before acting.');
    snapshot.warning = warnings.join(' ');
  }
  return snapshot;
}

// Coalesce repeat clicks. An edit invalidates every read that began before it.
export function refreshQueue(read, commit, failed, busy) {
  let pending = false;
  let running = false;
  let version = 0;
  async function refresh() {
    pending = true;
    if (running) return;
    running = true;
    busy(true);
    try {
      while (pending) {
        pending = false;
        const start = version;
        try {
          const data = await read();
          if (start === version) commit(data);
        } catch (err) {
          if (start === version) failed(err);
        }
      }
    } finally {
      running = false;
      busy(false);
    }
  }
  function invalidate() { version++; pending = false; }
  return { refresh, invalidate };
}

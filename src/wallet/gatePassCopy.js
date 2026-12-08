/**
 * Gate Pass account states shown on the restyled overlay and in Settings.
 * Distinguishes active / expired / never-had so a signed-in hunter can always
 * reach the 10-day code box and the subscribe path — World 1 is what refuses
 * the join, not login.
 */

export function gatePassKind(status, now = Date.now()) {
  const expires = Date.parse(status?.expiresAt);
  if (status?.active && Number.isFinite(expires) && expires > now) return 'active';
  if (status?.expiresAt && Number.isFinite(expires)) return 'expired';
  return 'never';
}

export function gatePassAccountCopy(status, now = Date.now()) {
  const kind = gatePassKind(status, now);
  const when = status?.expiresAt ? new Date(status.expiresAt) : null;
  const stamp = when && Number.isFinite(when.getTime()) ? when.toLocaleString() : '';
  const dayStamp = when && Number.isFinite(when.getTime()) ? when.toLocaleDateString() : '';

  if (kind === 'active') {
    const days = Math.max(1, Math.ceil((Date.parse(status.expiresAt) - now) / 86_400_000));
    return {
      kind,
      kicker: 'GATE PASS',
      title: 'Your Gate Pass is active',
      status: `Active until ${stamp}`,
      daysLine: `${days} ${days === 1 ? 'day' : 'days'} remaining · expires ${dayStamp}`,
      lede: 'Redeem a 10-day code or subscribe to add time on top of what you already have. World 1 stays open until the date above.',
      codeLabel: 'Enter a 10-day code',
      buyLabel: 'Extend pass',
    };
  }

  if (kind === 'expired') {
    return {
      kind,
      kicker: 'GATE PASS',
      title: 'Your Gate Pass has expired',
      status: `Expired ${stamp}`,
      daysLine: `Ended ${dayStamp}`,
      lede: 'You can still sign in. World 1 will not let you hunt until you extend. Redeem a 10-day code or subscribe — time starts from now.',
      codeLabel: 'Enter a 10-day code',
      buyLabel: 'Buy Membership',
    };
  }

  return {
    kind,
    kicker: 'GATE PASS',
    title: 'You need a Gate Pass',
    status: 'No Gate Pass on this account',
    daysLine: 'Never activated',
    lede: 'You can still sign in. World 1 will not let you hunt until a pass is active. Redeem a 10-day code or subscribe.',
    codeLabel: 'Enter a 10-day code',
    buyLabel: 'Buy Membership',
  };
}

export function previewStatusFor(kind, now = Date.now()) {
  if (kind === 'gate-active' || kind === 'active') {
    return { active: true, expiresAt: new Date(now + 10 * 86_400_000).toISOString() };
  }
  if (kind === 'gate-expired' || kind === 'expired') {
    return { active: false, expiresAt: new Date(now - 3 * 86_400_000).toISOString() };
  }
  return { active: false, expiresAt: null };
}

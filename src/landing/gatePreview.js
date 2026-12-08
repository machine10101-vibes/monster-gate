import { gatePassAccountCopy } from '../wallet/gatePassCopy.js';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

/** Static Gate Pass overlay for the three account states (screenshots / QA). No backend. */
export function mountGatePassPreview(host, status, { onClose } = {}) {
  const copy = gatePassAccountCopy(status);
  const overlay = el('div', 'mg-gatepass-overlay mg-gatepass-preview');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'mg-gate-preview-title');
  overlay.dataset.kind = copy.kind;

  const card = el('section', 'mg-gatepass-card');
  const close = el('button', 'mg-gatepass-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close Gate Pass preview');
  close.addEventListener('click', () => {
    overlay.remove();
    onClose?.();
  });

  const head = el('div', 'mg-gatepass-head');
  const mark = el('div', 'mg-gatepass-mark', 'MG');
  mark.setAttribute('aria-hidden', 'true');
  const brand = el('div');
  brand.append(el('p', 'mg-gatepass-kicker', copy.kicker), el('p', 'mg-gatepass-brand', 'OFFICIAL WORLD ACCESS'));
  head.append(mark, brand);

  const title = el('h2', 'mg-gatepass-title', copy.title);
  title.id = 'mg-gate-preview-title';
  const statusBox = el('aside', 'mg-gatepass-status');
  statusBox.dataset.kind = copy.kind;
  statusBox.setAttribute('aria-live', 'polite');
  statusBox.append(
    el('strong', 'mg-gatepass-status-kicker', copy.status),
    el('p', 'mg-gatepass-status-lede', copy.daysLine),
  );
  const lede = el('p', 'mg-gatepass-lede', copy.lede);

  const code = el('section', 'mg-gatepass-code-panel open');
  const codeLabel = el('button', 'mg-gatepass-sectionlabel mg-gatepass-code-toggle', copy.codeLabel);
  codeLabel.type = 'button';
  codeLabel.setAttribute('aria-expanded', 'true');
  const body = el('div', 'mg-gatepass-code-body');
  const row = el('div', 'mg-gatepass-code-row');
  const input = el('input', 'mg-gatepass-code-input');
  input.type = 'text';
  input.placeholder = 'MG-XXXX-XXXX-XXXX-XXXX';
  input.setAttribute('aria-label', copy.codeLabel);
  const redeem = el('button', 'mg-gatepass-redeem', 'Redeem code');
  redeem.type = 'button';
  row.append(input, redeem);
  body.append(row, el('p', 'mg-gatepass-code-feedback', 'Each code can be used once. Codes add ten days to whatever time is left.'));
  code.append(codeLabel, body);

  const buy = el('button', 'mg-gatepass-pay', copy.buyLabel);
  buy.type = 'button';

  card.append(close, head, title, statusBox, lede, code, buy);
  overlay.append(card);
  host.append(overlay);
  input.focus({ preventScroll: true });
  return overlay;
}

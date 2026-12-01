/**
 * The Klever (KLV) token logo, the real one shown on KleverScan (public/brand/klv-logo.png, 280 x 280).
 * Used by the Gate Pass window and the guild ledger.
 */
export function klvLogoSrc() {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
  return `${base.endsWith('/') ? base : `${base}/`}brand/klv-logo.png`;
}

/** An <img> for the logo (DOM). `size` is the drawn width and height in px. */
export function klvLogoImg(size = 20, cls = 'klv-logo') {
  const img = document.createElement('img');
  img.className = cls;
  img.src = klvLogoSrc();
  img.alt = 'KLV';
  img.width = size;
  img.height = size;
  img.decoding = 'async';
  return img;
}

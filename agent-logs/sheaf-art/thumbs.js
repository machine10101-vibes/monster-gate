// Page side of thumbs.mjs: the menu pictures of the Last Sheaf's monsters, as the catalog draws them.
import { renderThumbNow } from '/src/ui/catalog.js';

export function thumbs() {
  const out = document.createElement('canvas');
  out.width = 512;
  out.height = 256;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#20242c';
  ctx.fillRect(0, 0, 512, 256);
  ['grimthresh', 'strawling'].forEach((id, i) => {
    const r = renderThumbNow({ kind: 'monster', id }, 256);
    const img = r?.canvas || r;
    if (img && img.width) ctx.drawImage(img, i * 256, 0, 256, 256);
    else if (typeof r === 'string') out.dataset[`u${i}`] = r;
  });
  return { url: out.toDataURL('image/jpeg', 0.85), extra: { ...out.dataset } };
}

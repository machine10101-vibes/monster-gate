import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import '../wallet/membership.css';
import './style.css';
import { LANDING } from './content.js';
import { mountLanding } from './page.js';
import { previewKindFromSearch } from '../prelaunch.js';
import { previewStatusFor } from '../wallet/gatePassCopy.js';
import { mountGatePassPreview } from './gatePreview.js';

if (typeof document !== 'undefined') {
  document.documentElement.classList.add('mg-prelaunch');
  document.body?.classList.add('mg-prelaunch');
  if (LANDING.meta?.title) document.title = LANDING.meta.title;
  const desc = document.querySelector('meta[name="description"]');
  if (desc && LANDING.meta?.description) desc.setAttribute('content', LANDING.meta.description);
  mountLanding(document.body, LANDING);
  const kind = previewKindFromSearch();
  if (kind) mountGatePassPreview(document.body, previewStatusFor(kind));
}

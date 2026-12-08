import { shouldShowLanding } from './prelaunch.js';

if (shouldShowLanding()) {
  import('./landing/boot.js');
} else {
  import('./main.js');
}

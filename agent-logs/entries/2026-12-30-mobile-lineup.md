# Mobile lineup checks
All times UTC, 2026-12-30. Iteration 1.
- 13:24. Git mirror discovery failed with "could not read Username for 'https://git.chatgpt-team.site'". That route needed credentials. Regular authorized Git checkout succeeded on 1a084a4.
- 13:28. First isolated browser run failed "Failed to resolve import ./style.css", then "Failed to resolve import ../../supabase/functions/_shared/statBounds.js". The fixture was one directory higher than main and lacked the shared modules. Corrected both in the scratch fixture and retried on a frozen copy.
- 13:30. Reproduced with five local hunters. At 390×698 the panel started at y=241, while feet reached 306 and turn controls 340. Only 31 pixels of a 46-pixel first row fit. At 320×568 Back ended at x=108 and Choose world started at x=73. Fixed bottom offsets, a more specific theme rule forcing right alignment, and camera framing independent of the list were the causes.

## Implementation and verification

- 13:32, iteration 2. The new portrait grid alone left the turn bar ending at 337 with the list starting at 332, and the first turn control started at x=-14 at 320 wide. The old camera still used the full screen. Used the measured stage height, reserved space for the labels and turns and adjusted the lens framing at the ends of the arc. A second fixture capture hit "page.screenshot: Timeout 30000ms exceeded." during rasterization. The cause is unknown. Retried with geometry checks.
- 13:33, iteration 2. System Chromium returned "/usr/bin/chromium: 153: exec: /usr/lib/chromium/chromium: not found". The wrapper lacked a binary. Packaged Chromium completed the DOM and projection check.
- 13:36, iteration 3. Clearing the search rebuilt the list with its last selected row at y=610–656, below its visible end at 500. Restored selection scrolling after refresh and clearing the filter. The full selected row now fits at y=454–500.
- 13:37, iteration 4. "page.goto: Timeout 30000ms exceeded." at fixture startup alongside the build, cause unconfirmed. Retried in isolation with a longer startup budget. All actions passed.
- 13:40, iteration 5. At 844×390 the chosen plate began at x=-22 because the side panel left too little room for the end hunter. Gave short landscape screens extra camera clearance. The plate now begins at x=27. Rechecked both directions of rotation.
- 13:41, iteration 5. The separate full game scratch preview returned 'Failed to resolve import "../../server/overworld-posts.js"' and "504 (Outdated Optimize Dep)". The copy had omitted the shared server module and HTML entries. Stopped the blocked page and copied those files for a fresh isolated dev build with explicit play entry.

Implementation c8ddab4. The panel now occupies a dedicated row below the 3D stage in portrait, with search on its header and separate Back and Choose world targets. Creation uses its existing layout. No art, gameplay state, server, or persistence changes.

- Frozen Chromium mobile fixture with five synthetic characters at 390×698, 320×568, 360×640, 412×915, 768×1024 plus 844×390 and 1440×900. At 390 the boots end at 281, turns at 316 and panel starts at 332. Both smallest layouts have 12 px between navigation actions. Folding and restoring, filtering, selecting the last row, clearing, turning, opening and closing world selection, and returning from creation passed.
- New camera regression test exercises 1, 2, 5 and 8 characters in six frames. All 102 focused tests passed. Production build passed with existing chunk warnings. Two local clients synchronized movement and chat and health passed. Whitespace check passed.
- Review of recent failure history suggests adding a fixture that checks the actual projected boots and button bounds at 320×568 and 390×698 after switching first and last hunters, folding and rotating. This would catch conflicts between CSS specificity and camera code. No workflow rule changes.
- Full checks tracked on the PR. Awaiting merge approval. No deployment or live player writes.

# Mobile character selection
- Branch fix/mobile-lineup-1039, base 1a084a4. Sequential design, implementation, test and review.
- Portrait selection needs an unobstructed 3D lineup with names and turns, then the centered scrollable character list, then separate Back and Choose world targets. Preserve search, folding, character management, creation, and landscape.
- Client layout and framing only. Verification and review notes in [the audit](2026-12-30-mobile-lineup.md). Hold deployment for merge approval.
- Implemented by c8ddab4. Touch fixture, focused tests, production build and local server smoke passed. QA used synthetic characters. Physical phone verification remains outstanding.
- Review the character selection layout and camera together. The selected character stays in frame, with the existing horizontal camera pan for long lineups. No art or data updates. Release pending review.

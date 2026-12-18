# Metal maces

Branch codex/metal-maces. Iteration 1. Replace only the nine smithable one-handed metal heads with a shared flanged die, distinct metal inlays and bound grips. Preserve hip carry, shields, placement, two-handed and monster gear, recipes and stats. Verify production build, server smoke, framing, other weapon models and targeted tests. Parent checks browser and full suite. Cosmetic change, pending visual review. No deployment.
# Mace verification · 127c8d4

Production build passed with Vite warnings and the optional Git revision diagnostic. The two-client smoke passed movement, chat and health checks. All 30 focused tests passed. All nine metal maces have a single connected component with all 4,692 cells accessible from the grip by face contact. The model scale and longitudinal grip offset remain unchanged. Each weapon passed eight weapon views and eight hunter views for 144 framing checks, with worst normalized extents of 0.6641 and 0.8859 respectively. Held triangles fell from 25,428 to 23,056–24,626. No phone timing was measured.

All hammer gear records are unchanged. The nine target grids changed and 57 remaining distinct models match. The Squire War Hammer references irononehammer and therefore shows the new Iron design.

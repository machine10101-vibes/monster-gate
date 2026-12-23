# Hunter campfires · 23 December 2026

Player-lit fire on art/hunter-tinderbox-flames. Keep the existing camp and trainer mesh API for the other callers. Local working snapshot with both edited source files based on 2445b98. Production build, 43 targeted tests and two-client World 1 smoke passed. All 20 woods tested. Checked a six-second matched oak comparison using a GLES offscreen context with the game's flame shader, meshes and simplified surroundings. Browser gameplay not exercised. Publication tracked by the merge commit's Pages and World 1 workflows.

## Review and retries

- 00:18 PT, iteration 1. Preview link AssertionError in the staging material from mismatched mode precision. Matched its integer precision between stages. Both shaders linked. The first comparison exposed coplanar pixels in the old log/flame overlap. Applied polygon offset to that overlapping surface in the preview.
- 00:19 PT, iteration 2. Caller review found static camps also use buildCampfire(). Retained the original function and gave the hunter effect its own entry point. Covered both interfaces and fire cleanup in tests.

For future shared model changes, check all consumers before replacing a return type.

- 00:27 PT, iteration 3. PR #802 published as 6df1f91. World 1 failed 1 of 2593 tests on “every GLSL pow() base is guarded against negative values” at campfireFx.js line 68. Replaced cubic pow with clamped multiplication. The shader rendered with the same appearance. All 14 guard, fire and gathering tests, build and two-client smoke passed on retry.

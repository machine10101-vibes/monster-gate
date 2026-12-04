# Gilantre Exchange reconnect — 2026-12-04

The panel captured the current transport and rendered its offline placeholder only at mount. Opening it between socket connection and an authenticated welcome, or across a client replacement, left it telling a World 1 hunter to sign in until manually reopened.

The open panel now follows the current authenticated transport. It shows a connecting state while waiting for welcome, clears stale vault and listing data when the connection changes, and re-reads both after reconnection. It does not retry trades or change permissions, balances, or database code.

Regression coverage includes welcome, disconnect, replacement, and hold states. Chromium desktop and mobile-size smoke used the actual panel and socket client against an isolated World 1 server and confirmed Browse and vault load, disconnect, automatic reconnect, and client replacement. No production character used.

Browser tooling retries: the bundled launcher symlink did not resolve; direct Playwright headless download returned Site Unavailable. An isolated npm Chromium build ran the complete smoke successfully.

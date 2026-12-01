# Dead click after back navigation on a rewritten URL (Next.js 16.4.1)

## Summary

On a rewritten URL with a query string, `router.prefetch()` followed by `router.push()`
always ends in a route tree mismatch and a soft retry. The retry renders the page, but the
mismatch leaves an empty (`null`) page segment in the client cache. A later `router.push()`
to the same URL is served from that cache without any request, and the page segment
suspends forever (`LayoutRouter` → `use(unresolvedThenable)`). The URL does not change, nothing
renders, no error is logged.

- Works: Next 16.1.7. Broken: 16.2.0-canary.62 and later (16.2.0, 16.3.x, 16.4.1, 16.4.5).
  Before canary.62 the same mismatch broke the back button instead (fixed by #90533).
- Only with `next.config` rewrites. The same flow on the direct (non-rewritten) URLs works.
- Only with `router.prefetch()` before the push. Without it, the flow works.

## App

- `next.config.ts`: `rewrites: [{ source: '/pretty/:step', destination: '/real/:step' }]`
- `app/real/[step]/page.tsx`: server page, reads `params.step` only (no `searchParams`).
- `app/real/[step]/steps.tsx` (client):
  - option buttons write the choice to the query string with a native
    `history.replaceState` (no navigation);
  - "Continue" calls `router.prefetch(next)` on hover and `router.push(next)` on click,
    where `next` is the next step's URL with the current query string;
  - a sidebar renders a `<Link prefetch={true}>` "Edit step" link for each completed step,
    with the current query string.

## Steps

```
npm install
npm run build && npm start        # http://localhost:3210
```

Open `http://localhost:3210` and pick "Start with rewritten URLs". Each step page shows the
current step (A B C D), the current URL, and a "Reproduction steps" checklist that highlights
what to do next:

1. Step A: click "option 1", then "Continue → Step B" → `/pretty/b?a=1`
2. Step B: click "option 1", then "Continue → Step C" → `/pretty/c?a=1&b=1`
3. Step C: click "option 2", then "Continue → Step D" → `/pretty/d?a=1&b=1&c=2`
4. Step D: browser Back twice → `/pretty/b?a=1&b=1`
5. Step B: click "Continue → Step C" → **nothing happens** (expected `/pretty/c?a=1&b=1`).
   After 3 s a red banner confirms the push did not navigate.

Move the mouse over "Continue" before clicking (the hover triggers `router.prefetch`), and
pause about a second between actions. "Start over" resets the guide with a full reload.

Controls (no bug): "Start with direct URLs" on the home page (no rewrite), or tick
"disable the hover prefetch" at the bottom of a step page before starting.

Automated (needs `npm i -D playwright && npx playwright install chromium`):
`node repro.mjs pretty prefetch 2` reproduces; `node repro.mjs real prefetch 2` and
`node repro.mjs pretty noprefetch 2` do not.

## What happens (from instrumenting `render-tree.js`)

- Every hover-prefetched push on `/pretty/*`: `writeDynamicDataIntoNavigationTask` sees the
  `__PAGE__` child with `compareParams(...) === ParamsChange.SearchParams` (client predicted
  search `""`, server returned `?a=1…`), the page task stays pending, `abortRemainingPendingTasks`
  resolves its deferred rsc to `null`, exit status 1, `dispatchRetryDueToTreeMismatch` soft retry.
- Step 5: the navigation has `dynamicRequestTree === null` ("fully cached"), so
  `spawnDynamicRequests` returns early: no request, no mismatch detection, no retry.
  The `__PAGE__` rsc is a deferred resolved to `null`, so `LayoutRouter` suspends indefinitely.
  Its comment says the router is responsible for triggering an update in that case; it never does.

Related: #101831, #101868 (pending prefetch resolving to `null` for the page segment).

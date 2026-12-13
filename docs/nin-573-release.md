# NIN-573 staging handoff (AP-200)

## Change and scope

The shared-header booking link uses one decorative plus at every width, with
`Booking` below 1024 CSS pixels and `Create New Booking` from 1024px. Its height
is 44px. The accessible name, title, green treatment and `/bookings/new` target
are preserved. The form's submit action is unchanged.

The existing logo width (`clamp(5.5rem, 18vw, 6.5rem)`) and aspect ratio remain
unchanged. It no longer flex-shrinks. Header padding and gaps tighten below
375px so the full logo and all actions fit even at 320px with a scrollbar.
This is the only addition to Prep's starting guidance, required by the narrow
viewport check; it stays within the shared-header scope. No epic architecture
or prior child brief was supplied in this handoff.

This remains the app-owned TailAdmin admin foundation. Applicable change checks
cover FUX-ARC-003, FUX-TYP-001, FUX-ACC-001, FUX-RSP-001 and AP-200 FUX-TST-001;
production output is recorded for FUX-PER-002 and VFA-TST-001. No API, identity,
authority, configuration, storage, package or shared-platform boundary changes.
Table, filter, remote-state and framework-migration rules have no changed
surface here. AP-300/AP-400 escalations are outside this AP-200 scope. No
additional assurance uplift was identified.

## Implementation verification

Passed using existing dependencies, with no installation or app/database
service started:

- Focused production-mode Chrome fixture:
  `node --import ./test/register.mjs --test --test-name-pattern='shared header booking action' test/login-state-browser.test.js`
  from `frontend`. Covers 320, 360, 374, 375, 390, 440, 768, 844, 1023, 1024,
  1280 and 1440 CSS pixels; both themes; dashboard, booking-list and invoice
  shell routes; plus icon, label, 44px height, green/white styles, logo dimensions,
  non-overlapping controls, overflow, visible focus retained across live resize,
  stable metadata, link navigation and unchanged submit/saving behavior.
- Existing TailAdmin desktop/mobile booking and CRM workflow browser regression
  also passed. Run both with
  `node --import ./test/register.mjs --test --test-name-pattern='shared header booking action|TailAdmin routes preserve' test/login-state-browser.test.js`.
  Its prior 40px header/icon assertions now reflect the 44px plus action;
  independent category-add buttons retain their existing 40px contract.
- ESLint on the two modified components and affected test files.
- `node scripts/check-import-boundaries.js`.
- TypeScript app and build-configuration projects, with incremental caches in
  temporary storage rather than the shared dependency directory.
- Production build via `vite build --mode production --configLoader runner`.

Final production output: CSS 112.64 kB (20.02 kB gzip), JavaScript 1,871.21 kB
(549.67 kB gzip), HTML 0.54 kB (0.34 kB gzip); 1,064 modules. Vite reports the
large-chunk warning, and Browserslist reports stale data. No dependencies were
added; bundle splitting is outside this header fix. Inspection of both emitted
assets found no private-key material, privileged Supabase keys, AWS/GitHub
credential patterns, database connection URLs or other product API namespace
paths. The bundle retains the relative `/api/v1` base, Stellina/Core paths and
public Supabase auth host; no source maps were emitted. This bounded scan does
not replace the Harness's complete deterministic checks.

The clone had no dependencies. Verification temporarily linked the already
installed dependency directory (link removed after checks); Vite 7.3.1, TypeScript 5.9.3, React/React DOM
19.2.3, Tailwind 3.4.19 and web-platform 0.3.3 match the lockfile. Sandboxed
Chrome exited before rendering; the passing run used sandbox escalation.
The ordinary build command could not write caches into that read-only linked
directory. The commands above use the same TypeScript project settings and
production Vite configuration while keeping writes inside the allowed area.
No dependency or lockfile change is needed.

The browser fixture uses local CSS and a system font fallback, stubbed auth,
the real shell and action, and placeholder route contents. It proves layout
and router-link behavior, not authenticated hosted flows, a real iPhone,
native keyboard activation, VoiceOver output or visual acceptance with the
loaded production logo/font. Those remain explicit staging gates below.
The Harness runs the complete deterministic repository suite.

## Required staging and release evidence (not executed here)

The Stellina Admin release owner must complete these checks on one staging
candidate before promoting it to the bounded existing user population:

| Scenario | Required evidence |
| --- | --- |
| Actual iPhone Safari, portrait then landscape, light and dark | Record device, iOS/Safari version, CSS viewport dimensions, build ID and screenshots with loaded logo/font. Confirm plus/Booking below 1024px, 44px action, readable green/white styling and no clipping, shrinkage, overlap or horizontal header overflow. Emulation is supplementary. |
| Live resize at 1023 → 1024 → 1023 CSS pixels | Capture both labels, unchanged plus and logo, no reload, same focused link and visible focus. Check 320px, 374/375px and representative desktop sizes as well. |
| Keyboard and accessibility | Tab through navigation, logo, booking action, theme and account controls. Record logical order, visible focus and Enter opening `/bookings/new`. Record VoiceOver announcing `Create New Booking` at both label sizes, unchanged title, and decorative plus excluded. Measure normal/hover text contrast (AA 4.5:1) and focus contrast (3:1) in both themes. |
| Shared-header authenticated routes | On dashboard, bookings list and invoices, activate the header action and verify the real new-booking form loads. Capture route/build, successful navigation and absence of new console/network failures; check the existing theme/account/navigation controls. Use test data only. |
| Production build and bounded health | Retain build/check output, emitted chunk sizes and bundle trust-boundary scan. Observe the first staging candidate and initial bounded users for navigation failures, header overflow, accessibility regressions and frontend errors. Stop promotion on any regression. |

No deployment, production change or release approval is performed here.

## Rollback

The release owner should retain the last healthy Stellina Admin deployment and
its environment settings. Restore that deployment on a failed health check,
or revert the NIN-573 application changes and rebuild/redeploy in explicit
production mode. This restores the former booking-label breakpoint and header
spacing; no database or service rollback is required. Repeat the route,
keyboard, theme and iPhone checks after rollback before resuming promotion.

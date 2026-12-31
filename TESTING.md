# Testing & Quality Assurance — Premier Real Estate

All tests below were executed directly against the final codebase on Windows (`Node v22.18.0`, `npm 11.2.0`).

## Automated Checks Summary

| Check | Command | Result | Scope |
|---|---|---|---|
| TypeScript strict mode | `npm run typecheck` | Pass (0 errors) | Full `src/` and `vite.config.ts` |
| ESLint | `npm run lint` | Pass (0 warnings / 0 errors) | All `src/**/*.{ts,tsx}` files |
| Unit & Store Tests | `npm test` | Pass (4 files, 14 tests) | `property.test.ts` (incl. manifest validation), `lighting.test.ts`, `store.test.ts`, `booking.test.ts` |
| Production Build | `npm run build` | Pass (~0.6–0.9 s) | Vite 8 + Rolldown bundle (`~397 kB` gzip JS, `8.94 kB` gzip CSS) |
| Release Hygiene Gate | `npm run verify:release` | Pass (0 errors) | Reference isolation, zero TODOs, zero brand drift, all 9 docs present |
| Headless Browser Visual & E2E | `npm run test:e2e` | Pass (0 console/page errors) | Desktop `1920×1080`, matrix, all 9 rooms, chaos, mobile & fallback |

## Unit & Integration Test Coverage (`src/__tests__/`)
1. **`property.test.ts` (6 tests)**:
   - Verifies runtime `validatePropertyManifest()` schema validation passes across all 33 units.
   - Verifies exactly 33 unique residences (15 in Tower A, 18 in Tower B including `PH 20`).
   - Verifies metric floor elevations (`L3 = 12 m`, `L13 = 51 m`, `PH 20 = 80 m`), areas (`344 m²` odd / `352 m²` even, `402 m²` on `18B`/`19B`, `468 m²` + `140 m²` terrace on `PH 20`), and concept availability statuses.
   - Verifies mirrored Tower A floor-plan coordinates (`x -> -x`) and mirrored compass headings.
   - Verifies all room neighbour links across both Standard (`5` rooms) and Penthouse (`4` rooms) floor plans plus `3` arrival stops.
2. **`lighting.test.ts` (2 tests)**:
   - Verifies continuous time-of-day interpolation across `15:30`, `17:40`, `19:45`, `21:40`, and `22:00` hold plateau, plus moon shadow handoff after dusk.
   - Verifies `12h` formatting and URL slug parsing (`19-45` ↔ `1185 min`) with invalid input rejection.
3. **`store.test.ts` (4 tests)**:
   - Verifies full state journey (`tower -> floor -> room -> cycleRoom -> booking -> Escape stack`).
   - Verifies rapid interrupted sequence `13A -> 13B -> PH20` increments `requestSeq` cleanly with `PH20` winning.
   - Verifies sold units (`15B`) are excluded from booking pre-selection.
   - Verifies shareable URL hydration (`/?unit=13B&room=kitchen&time=17-40`) and safe rejection of invalid unit/time parameters.
4. **`booking.test.ts` (2 tests)**:
   - Verifies client validation errors (name, email format, phone format, past dates, sold residences).
   - Verifies honest simulated preview receipt (`mode: 'preview'`, `PREVIEW-*` code, first-name greeting, no network call).

## Browser End-to-End & Visual Verification (`e2e/capture-and-verify.mjs`)
- **Environment**: Playwright Chromium running `ANGLE D3D11` on `Intel(R) UHD Graphics`.
- **Measured Frame Rate (1920×1080 Dusk Hero)**: `avgFrameMs: 16.5 ms`, `p95FrameMs: 22.4 ms` (~`60.8 FPS`), cold initial transfer `477,358` bytes across `8` resources, and zero runtime `console.error` or uncaught `pageerror` exceptions.
- **Verified Flows**:
  - Continuous white-to-navbar preloader reveal and logo flight.
  - Dragging 160 px across the towers orbits smoothly without accidentally triggering a floor click (`dragDidNotSelectFloor: true`).
  - Time slider transitions (`3:30 PM` afternoon, `5:40 PM` golden hour, `7:45 PM` dusk, `9:40 PM` night).
  - Floor hover card (`13B The Tamarind`), grouped floor directory (`PH 20`, `Residences B`, `Residences A`), mirrored Tower A (`13A`), and physical storey lifting + glass retraction + furniture reveal on `13B` with mid-flight drag test.
  - All 5 standard rooms (`Living room`, `Master bedroom`, `Kitchen & dining`, `Guest suite`, `Spa bath`) in `13B` and all 4 penthouse rooms (`Grand salon`, `Sky spa`, `Dining gallery`, `Master suite`) in `PH 20`.
  - Keyboard shortcuts (`3` -> `kitchen`, `Escape` -> `floor` -> `tower`).
  - Rude interrupted navigation jumping `13A -> 13B -> PH20` (`afterJump.opening` cleanly settled on `PH20`).
  - All 3 arrival hotspots (`Fountain court`, `Entrance` canopy, `Porte-cochère`).
  - Viewing dialog validation, fictional concept disclosure, and `Escape` dismissal.
  - Responsive viewport matrix (`1440×900`, `1366×768`, `768×1024`, `430×932`, `390×844` DPR 2, `375×812`, `360×800`, `844×390` landscape) with zero horizontal overflow.
  - Reduced-motion deep link (`/?unit=13B&room=living&time=17-40`) and non-WebGL `LightTourFallback` rendering all 33 residences.

## Known Environment Scope & Remaining Production Steps
- **Offline Cycles Panoramas**: Blender (`blender`) is not installed in this workstation environment, so the 56 offline 4K equirectangular Cycles renders were not rendered here. Rooms run cleanly as genuine real-time 3D interiors at the exact same manifest eye poses, and `pipeline/blender/*.py` + `src/panorama/PanoramaManager.ts` are included ready for batch rendering on a Blender workstation.
- **Physical Mobile Hardware & Multi-Browser Matrix**: Verified in Playwright desktop Chromium and Playwright mobile touch viewport (`390×844`); WebKit/Firefox and physical phone hardware telemetry were not run on this Windows workstation.
- **Live Booking Persistence**: Concept preview mode sends no network requests; connecting to a production CRM requires setting up a server endpoint behind `src/services/booking.ts`.

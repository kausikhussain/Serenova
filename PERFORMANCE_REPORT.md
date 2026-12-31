# Performance Report — Premier Real Estate

All figures below were **directly measured** on the production Vite build (`vite preview`) using Playwright (`e2e/capture-and-verify.mjs`). Nothing is extrapolated.

## 1. Test Environment
- **OS**: Windows
- **Browser**: Headless Chromium (`Playwright 1.66.1`)
- **WebGL Backend**: `ANGLE (Intel, Intel(R) UHD Graphics (0x000046A3) Direct3D11 vs_5_0 ps_5_0, D3D11)`
- **Viewport**: `1920 × 1080` (`DPR = 1`)

## 2. Measured Production Bundle & Initial Cold Transfer
- **Cold resource requests to first interactive view**: `8` requests
- **Cold network transfer (`transferSize`)**: **`477,356` bytes (~`466 KiB`)**
- **Cold decoded payload (`decodedBodySize`)**: **`1,535,967` bytes (~`1.46 MiB`)**
- **Full `dist/` assets breakdown**:
  - `r3f` chunk: `939.57 kB` (`248.90 kB` gzip)
  - `index` app chunk: `406.01 kB` (`120.42 kB` gzip)
  - `gsap` chunk: `69.97 kB` (`27.33 kB` gzip)
  - `rolldown-runtime`: `0.77 kB` (`0.44 kB` gzip)
  - CSS bundle: `47.50 kB` (`8.94 kB` gzip)
  - Self-hosted Latin `@fontsource` fonts loaded selectively by unicode-range on demand.

## 3. Measured Runtime Frame Timing (1920 × 1080)
- **Average frame time (45-frame rolling sample, Hero 7:45 PM)**: **`16.7 ms`**
- **95th percentile frame time (`p95`)**: **`22.0 ms`**
- **Effective frame rate**: **`60.1 FPS`** on integrated `Intel(R) UHD Graphics`

## 4. Applied Optimisations
- **Instancing & Shared Geometries**: City skyline (`420` towers + stepped setback crowns + roof beacons), organic tree groves (`230` trunks, multi-puff canopies, grounded shadow disks), curved perimeter mullions, and shared tower slab/rail/LED geometry modules.
- **Ray-Box Occupied Windows**: Closed residential floors use a fragment shader sampling an `8`-cell room atlas rather than mounting 33 sets of interior furniture.
- **Fixed 5-Light Interior Pool**: [`FloorInterior.tsx`](src/scene/FloorInterior.tsx) maintains a fixed pool of 5 point lights moved between active open rooms to eliminate mid-session WebGL shader recompilations.
- **Adaptive DPR**: [`ExperienceCanvas.tsx`](src/scene/ExperienceCanvas.tsx) maintains crisp full DPR at rest and steps pixel ratio down during motion only if rolling frame time exceeds `34 ms`.
- **Zero Per-Frame React State**: Camera flights, damped clock, and opening choreography execute in mutable refs inside `useFrame`.

## 5. Unmeasured Targets (Honest Gaps)
- **Physical mobile device frame rate**: Verified layout and rendering on emulated `390 × 844` DPR 2 Chromium; physical mid-range smartphone GPU FPS (`>= 30 FPS` target) was not directly instrumented on physical phone hardware in this session.
- **Fast-4G throttled LCP/INP field metrics**: Local `vite preview` cold transfer is ~`466 KiB` (well under the `8 MB` cap); field Core Web Vitals (`LCP <= 2.5 s`, `INP <= 200 ms`) await real CDN deployment telemetry.

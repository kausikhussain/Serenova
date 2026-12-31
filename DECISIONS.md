# Engineering & Design Decisions — Premier Real Estate

This file records the major technical and creative decisions made during the autonomous build of the **PREMIER REAL ESTATE** 3D architectural explorer.

## 1. Brand Identity
- **Decision**: Preserve **PREMIER REAL ESTATE** across the entire application, matching all 17 supplied screenshots (`screenshots/01-hero.jpg` through `screenshots/17-phone.jpg`), `README.md`, `how-we-made.md`, `prompts.md`, and `pseudocode.md`.
- **Rationale**: The primary mission and supplied reference kit explicitly mandate `PREMIER REAL ESTATE` and prohibit renaming to `AURELIA` or using any unrelated fictional brand.
- **Disclosure**: The company, towers, residences, pricing-free availability statuses, and site location are strictly fictional concept demonstration data.

## 2. Reference Assets Isolation
- **Decision**: Keep `screenshots/` strictly outside `public/` and `dist/`.
- **Rationale**: Reference images serve solely as visual targets for layout, lighting, architecture, typography, and visual QA comparisons. No reference image is bundled, served, cropped, texture-mapped onto geometry, or used as a fake backdrop. All runtime textures, interior views, window-view cubemaps, arrival thumbnails, and booking preview images are generated procedurally in-engine or captured live from the 3D WebGL scene.

## 3. Technology Stack
- **Decision**: Vite + React + TypeScript (strict) + Three.js + React Three Fiber + Drei + Zustand + GSAP + Tailwind CSS v4 + Vitest + Playwright.
- **Rationale**: Matches the workspace greenfield setup cleanly, keeps one unified WebGL renderer and render loop inside React Three Fiber, avoids server-runtime overhead for a frontend-only concept build, and provides fast HMR and strict type safety. Fonts (`Cormorant Garamond` and `Inter`) are self-hosted via `@fontsource/*` packages so typography never blocks or fails offline.
- **Backend adapter**: Viewing requests default to an honest local preview mode (`Concept experience — no booking request is transmitted.`) behind a typed `submitViewingRequest()` interface with idempotency key generation and validation, ready to wire to a real API + PostgreSQL later without pretending a backend exists.

## 4. 3D Architecture & Offline Blender Panorama Strategy
- **Decision**: Build **both** the complete exterior world **and** both furnished interior floor plans (Standard Residence B, mirrored Standard Residence A, and Penthouse PH 20 / penthouse family) as genuine, high-craft real-time 3D architectural geometry in Three.js, sharing one metric coordinate manifest (`src/data/property.ts`).
- **Blender availability**: Blender is not installed in this build environment (`blender` not found on `PATH` or under `C:\Program Files\Blender Foundation`). Therefore:
  1. We **do not** fabricate or pretend the 56 offline Cycles equirectangular panoramas exist.
  2. Entering a room performs the exact documented camera flight (arc over the open floor, dive smoothly down to eye height `1.55 m` above finished floor) into the **live real-time 3D interior** at the exact manifest eye pose — giving authentic 360° look, dynamic time-of-day lighting outside AND inside, animated fireplace flames, animated sky-spa water, and live skyline/golf views through the curved glazing with zero positional jump.
  3. We also build the complete `src/panorama/` module (async loader, LRU cache, 16-strip progressive uploader, dual-panorama eye-warp transition shader, and equirectangular viewer) so pre-rendered `4096 × 2048` Cycles panoramas drop straight in once generated.
  4. We ship all 7 resumable Blender Python scripts under `pipeline/blender/` plus exact execution instructions in `README.md`.

## 5. Single Metric Coordinate System (`+Y` up, metres)
- **Origin**: `(0, 0, 0)` at ground plane center between Tower A and Tower B along the spine midpoint.
- **Forward axis**: `+Z` points south/front toward the arrival fountain court and opening hero camera; `-Z` points north toward the distant city skyline and rear golf course fairways.
- **Tower placement**:
  - Dark structural spine centered at `x = 0, z = 0`, width `2.6 m`, spanning from ground podium to Tower B's lower crown line.
  - **Tower A** (west / left in hero): center `x = -8.6, z = 0`, Levels 3–17 (15 homes), roof deck + pergola + plunge pool at `70.5 m` (wait: level 17 floor = `12 + 14 * 3.9 = 66.6 m`, slab height = `3.9 m`, roof deck = `70.5 m`).
  - **Tower B** (east / right in hero): center `x = +8.6, z = 0`, Levels 3–17 (15 homes) + `18B` (`70.5 m`), `19B` (`74.4 m`), `PH 20` (`80.0 m` explicit elevation override, taller slab height `4.6 m`, open bronze finned crown spanning `84.6 m`–`91.0 m`).
- **Exact tower dimensions**:
  - Rounded rectangle floor plate (`14.6 m` wide × `19.6 m` deep, corner radius `4.8 m`), balcony overhang `1.25 m`, interior glazing recessed behind slab edge with slim vertical bronze mullions, horizontal bronze transoms, glass balustrades, dark bronze handrail, and inset warm LED cove strip beneath every slab.
  - Note: matching `01-hero.jpg` closely, the pair of towers sits tightly flanking the dark ribbed vertical spine (`gap ≈ 2.6 m`), creating that iconic tall, slender, sculptural twin-tower silhouette against the expansive skyline and golf course.
- **Floor elevations**:
  - Podium: Ground Arrival `0.0 m` to `12.0 m` (double-height glazed lobby + mezzanine + landscaped pool deck roof at `12.0 m` on Tower A side and stepped garden terraces on Tower B side).
  - Level 3: `12.0 m`
  - Standard floor-to-floor: `3.9 m` (`Level N = 12.0 + (N - 3) * 3.9`), so **Level 13 = `12.0 + 10 * 3.9 = 51.0 m`** (exact match!).
  - Level 17: `66.6 m`; Level 18B: `70.5 m`; Level 19B: `74.4 m`; **PH 20 = `80.0 m`** (explicit override per spec, creating a slightly grander double-height/tall soffit expression below PH 20).

## 6. Inventory Naming & Status (33 Concept Residences)
- Preserved verbatim from `screenshots/06-floor-list.jpg`:
  - `PH 20` — The Zenith (468 m², 140 m² terrace, 4 bed + sky spa, 80 m, available)
  - `19B` — The Meridian (402 m², 72 m² terrace, 3 bed + study, 74.4 m, reserved)
  - `18B` — The Lumière (402 m², 72 m² terrace, 3 bed + study, 70.5 m, available)
  - `17B` — The Sirocco (344 m², reserved)
  - `16B` — The Aurora (352 m², available)
  - `15B` — The Galleria (344 m², sold)
  - `14B` — The Belvedere (352 m², available)
  - `13B` — The Tamarind (344 m², 72 m² terrace, 2 + study, 51 m, available)
  - `12B` — The Orchard (352 m², reserved)
  - `11B` — The Sky Majlis (344 m², available — initial chooser suggestion)
  - `10B` — The Mirage (352 m², available)
  - `9B` — The Laurel (344 m², available)
- Lower Tower B (`8B`–`3B`) and all Tower A (`17A`–`3A`) residences receive original, restrained architectural names with realistic mixed availability statuses. Odd levels = `344 m²`, even levels = `352 m²`.

## 7. Procedural Graphics & Shaders (Zero External Runtime Failures)
- **Occupied glass**: Custom GLSL ray-box interior mapping shader sampling a procedurally synthesized multi-room atlas texture (day/night luminance rows, curtains, ceiling coves, warm lamps, dark unlit rooms, deterministic per-window seed, horizon fallthrough on corner rays) combined with Fresnel sky reflection and subtle architectural bronze tint.
- **Sky & Time of Day**: Continuous damped clock from `15:30` (`930 min`) to `22:00` (`1320 min`), default `19:45` (`1185 min`), anchored to 4 presets (`15:30`, `17:40`, `19:45`, `21:40`, holding `21:40` look through `22:00`). Custom atmospheric GLSL sky dome with sun azimuth matching directional light, layered twilight cloud bands, Mie scattering haze, night stars, and moon shadow-caster handoff after dusk. Single `ACESFilmicToneMapping` pipeline — never double tone-mapped and never a dark tint overlay over the viewport.
- **Golf Course**: Procedural 1024×1024 distance-field canvas map baked once at startup encoding 18 holes (fairways, greens, sand bunkers, lakes, cart paths) with mowing stripes, subtle rough variation, specular water lakes reflecting the sky, and exact exclusion queries so trees never spawn on fairways, greens, bunkers, lakes, or paths.
- **City Skyline**: ~420 batched/instanced procedural skyscrapers in a full 360° ring at 240–720 m distance with stepped setbacks, spires, antenna tips, custom GLSL illuminated irregular windows, blinking red aviation lights, and distance atmospheric haze.
- **Trees**: Detailed branching 3D trees and fan palms near the Arrival court, podium, and roof garden; multi-layered normal-shaded organic instanced canopy clusters (avoiding flat cones) across the golf course clearings, relit dynamically by sun direction and sky color.
- **Fountain**: 16 instanced ballistic arc jets driven purely by `uTime` in GLSL with droplet breakup, central vertical plume, falling cylindrical water veil/curtain, concentric stone basin rims, time-driven ripple rings at jet landing positions, and submerged warm LED lighting.
- **Vehicles**: Unbranded sculpted pearl white SUV, bronze metallic saloon, and dark evening saloon constructed from smooth extruded/lofted automotive body profiles, tinted reflective glazing, spoked wheels grounded precisely on `y = 0`, LED light bars, and soft contact shadows.

## 8. Shared State & Non-Jumping Camera Choreography
- Single Zustand store (`src/store/experience-store.ts`) owns `view`, `tower`, `selectedResidenceId`, `suggestedResidenceId`, `hoveredResidenceId`, `roomId`, `arrivalSpot`, `timeMinutes`, `overlay`, `isFloorListOpen`, `isTransitioning`, `reducedMotion`, `qualityTier`, `lightTourMode`, `audioEnabled`, and `requestSeq`.
- All navigation inputs (3D raycast picks, floor list, top nav, keyboard shortcuts, URL query params, Back/Forward history, room pills, doorway markers, arrival cards) dispatch through store actions.
- Camera transitions record the live rendered pose on interruption, fly on smooth collision-aware cubic/arc paths, and compose user orbit yaw/pitch/zoom offsets on **every** frame including landing so nothing ever snaps.
- Dynamic adaptive pixel ratio steps down only during active motion if rolling frame times degrade and restores full crisp resolution at rest.

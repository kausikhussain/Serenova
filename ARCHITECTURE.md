# System Architecture — Premier Real Estate

## 1. Single-Renderer & Single-Store Philosophy
The application runs inside a single fixed `100dvh` viewport (`overflow: hidden`) with **one** WebGL renderer (`@react-three/fiber` `<Canvas>`) and **one** authoritative Zustand store ([`src/store/experience-store.ts`](src/store/experience-store.ts)).

- **State ownership**: Every navigation input (3D slab raycast click, hover card, grouped floor list, top navbar, room pills, doorway markers, arrival thumbnail cards, keyboard shortcuts `Arrow` / `1`–`5` / `Escape`, and deep URL query parameters `/?unit=13B&room=living&time=19-45`) dispatches actions through the Zustand store.
- **Zero per-frame React re-renders**: Transient 60 FPS state (damped clock minutes, camera orbit yaw/pitch/distance, flight splines, floor lift progress, glass retraction, furniture stagger, and rolling frame-time windows) lives inside mutable refs inside [`SceneRig`](src/scene/ExperienceCanvas.tsx) rather than triggering React reconciliation on every frame.
- **Cancellation & Interruption Safety**: Every view transition increments `requestSeq`. Re-entering a new state mid-flight captures the current rendered camera pose, rebases user drag offsets on every frame (including landing), and reverses open-floor geometry before launching the next floor.

## 2. Single Metric Property Manifest
All spatial coordinates use **metres**, with **`+Y` up**, origin `(0, 0, 0)` centered between Tower A and Tower B at ground elevation `y = 0`, `+Z` toward the south fountain arrival court, and `-Z` toward the north skyline:

- [`src/data/property.ts`](src/data/property.ts): Defines `ARCHITECTURE`, `FLOOR_PLANS`, `RESIDENCES` (33 units), and `ARRIVAL_SPOTS` (3 stops), plus `localToWorld()` mirroring Tower A coordinates across `X` and `getRoomHeadingForTower()` mirroring compass bearings.
- [`src/validation/validatePropertyData.ts`](src/validation/validatePropertyData.ts): Runs at startup in [`src/main.tsx`](src/main.tsx) and in Vitest to verify count, unique IDs/labels, positive areas, valid status enums, valid room neighbours, and exact reference elevations (`L3 = 12 m`, `L13 = 51 m`, `PH 20 = 80 m`).

## 3. Module Boundaries
```text
src/
├── app/
│   ├── App.tsx                 # Top-level composition, URL sync, WebGL detection
│   └── ErrorBoundary.tsx       # React error recovery -> LightTourFallback
├── config/
│   ├── brand.ts                # Brand identity & exact fictional concept disclosure
│   └── design-tokens.ts        # Palette, easing, time range, status metadata
├── data/
│   ├── property.ts             # Single source of truth for 33 residences & plans
│   └── lighting.ts             # Linear-space 4-preset lighting & clock math
├── panorama/
│   └── PanoramaManager.ts      # Progressive 16-strip equirectangular uploader & LRU cache
├── scene/
│   ├── ExperienceCanvas.tsx    # Shared R3F Canvas, CameraDirector, Adaptive DPR, Snapshots
│   ├── TowerWorld.tsx          # Twin towers, spine, podium, crown, roof garden, ray-box glass
│   ├── FloorInterior.tsx       # Standard & Penthouse furnished plans + 5-light fixed pool
│   ├── ArrivalScene.tsx        # Fountain (16 jets + plume + ripples), canopy, cars
│   ├── Sky.tsx                 # Procedural atmospheric dome, clouds, sun/moon, stars
│   ├── Landscape.tsx           # 18-hole golf course SDF terrain & lake reflections
│   ├── golfCourseMap.ts        # Offscreen SDF baking & shared tree exclusion query
│   ├── City.tsx                # 420 instanced skyline towers, setback crowns, beacons
│   ├── Trees.tsx               # Multi-cluster instanced canopies & sculpted 3D palms
│   ├── geometryUtils.ts        # Shared rounded-rectangle spline slabs & ribbons
│   └── textures.ts             # Procedural stone, wood, onyx, bouclé & window atlases
├── services/
│   └── booking.ts              # Validation, idempotency key, honest concept preview adapter
├── store/
│   └── experience-store.ts     # Central ExperienceState store
├── ui/
│   ├── PremierLogo.tsx         # Separately animatable SVG brand mark
│   ├── Navigation.tsx          # Floating white bar, animated gold roof, door CTA
│   ├── Preloader.tsx           # Shared-formula white-to-navbar morph & tile intro
│   ├── FloorPicker.tsx         # Grouped residence list with legend
│   ├── HoverCard.tsx           # Screen-clamped floor preview card
│   ├── ResidenceCard.tsx       # Desktop side panel / mobile bottom sheet
│   ├── RoomOverlay.tsx         # 360° compass, room tabs, keyboard/arrow nav, time popover
│   ├── ArrivalOverlay.tsx      # Arrival title, live thumbnail cards, compact time slider
│   ├── TimeSlider.tsx          # 3:30 PM – 10:00 PM slider with floating bubble
│   ├── BookingDialog.tsx       # Focus-trapped viewing form & concept disclosure
│   └── LightTourFallback.tsx   # Accessible static fallback when WebGL is unavailable
└── validation/
    └── validatePropertyData.ts # Runtime property consistency guard
```

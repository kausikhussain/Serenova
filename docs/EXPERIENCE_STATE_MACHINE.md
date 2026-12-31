# Experience State Machine & Transition Ownership

## 1. Central Store State ([`src/store/experience-store.ts`](../src/store/experience-store.ts))
The single Zustand store models every user-facing state and transition:

```text
PRELOADING (isLoaded -> Preloader morph -> isPreloaderDone = true)
   │
   ▼
TOWERS (view = 'tower', residenceId = null, roomId = null)
   ├─ Hover floor slab ─────────► hoveredResidenceId set (never touches committed unit)
   ├─ Open directory ───────────► isFloorListOpen = true
   ├─ Select unit / PH ─────────► FLOOR_OPENING -> FLOOR_INSPECTION (view = 'floor')
   └─ Click Arrival ────────────► ARRIVAL (view = 'arrival', spot = 'fountain')

FLOOR_INSPECTION (view = 'floor', residenceId = '13B' | ...)
   ├─ Click room dot / button ──► ROOM_VIEWING (view = 'room', roomId = 'living' | ...)
   ├─ Select another unit ──────► Reverses current floor -> opens next floor
   └─ Escape / Back / Residences ► Reverses floor -> TOWERS

ROOM_VIEWING (view = 'room', residenceId, roomId)
   ├─ Tab / Marker / Arrow / 1-5 ► Camera glides to next room eye pose
   ├─ Escape / Close × ─────────► Returns to FLOOR_INSPECTION
   └─ Book a viewing ───────────► Opens focus-trapped BookingDialog overlay

ARRIVAL (view = 'arrival', arrivalSpot = 'entrance' | 'fountain' | 'porte-cochere')
   ├─ Hotspot / Thumbnail ──────► Smooth camera flight to target stop
   └─ Escape / Back / Residences ► Returns to TOWERS
```

## 2. Cancellation, Interruption & Escape Rules
- **Monotonic `requestSeq`**: Every view transition increments `requestSeq`. In-flight animations and delayed texture callbacks compare against the latest `requestSeq` so stale work never overwrites the newest navigation intent.
- **Reversible Building Opening**: Switching floors mid-opening (`13A -> 13B -> PH20`) closes furniture -> glazing -> upper floors before raising the new stack, ensuring zero suspended storeys or duplicate interiors.
- **Priority Escape Stack**: `handleEscape()` closes `BookingDialog` first -> `FloorList` second -> `room -> floor` third -> `floor/arrival -> tower` fourth.
- **URL Synchronization**: Deep links (`/?unit=13B&room=living&time=19-45`) hydrate on initial mount and `popstate`; slider scrubs use `history.replaceState` without appending history entries or personal form data.

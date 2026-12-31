import { create } from 'zustand';
import {
  DEFAULT_PENTHOUSE_ID,
  INITIAL_SUGGESTED_RESIDENCE_ID,
  getResidence,
  getRoomDefinition,
  type ArrivalSpotId,
  type ExperienceView,
  type TowerId,
} from '../data/property';
import { TIME_RANGE } from '../config/design-tokens';
import { formatTimeSlug, parseTimeSlug } from '../data/lighting';

export type QualityTier = 'high' | 'medium' | 'low';

export interface ExperienceState {
  view: ExperienceView;
  tower: TowerId;
  /** Committed residence ID (when in 'floor' or 'room' view, or last visited). */
  residenceId: string | null;
  /** Suggested residence shown on the floor chooser pill before a home is committed ('11B'). */
  suggestedResidenceId: string;
  /** Transient hovered floor (never mutates booking unit or committed view). */
  hoveredResidenceId: string | null;
  /** Room ID active in 'room' view (or highlighted in 'floor' view). */
  roomId: string | null;
  /** Active arrival court camera stop. */
  arrivalSpot: ArrivalSpotId;
  /** Target time of day in minutes (930..1320, default 1185 = 7:45 PM). */
  timeMinutes: number;
  /** Whether the floor list popover is expanded. */
  isFloorListOpen: boolean;
  /** Whether the booking dialog overlay is open. */
  isBookingOpen: boolean;
  /** Residence ID pre-selected inside the booking dialog ('help' if user wants advice). */
  bookingResidenceId: string | null;
  /** Whether an animated camera flight or floor-open sequence is actively running. */
  isTransitioning: boolean;
  /** Monotonic request token so interrupted tasks cancel cleanly and stale callbacks cannot win. */
  requestSeq: number;
  /** Active preloader phase completion flag. */
  isLoaded: boolean;
  /** Preloader overlay finished and retired. */
  isPreloaderDone: boolean;
  /** True when user prefers reduced motion. */
  reducedMotion: boolean;
  /** Adaptive graphics quality tier. */
  qualityTier: QualityTier;
  /** Light non-WebGL accessible tour fallback mode. */
  lightTourMode: boolean;
  /** Optional ambient breeze audio toggle (off by default). */
  audioEnabled: boolean;
  /** Live screen-reader status announcement. */
  announcement: string;
  /** Mobile floor sheet collapsed/expanded state. */
  mobileFloorSheetOpen: boolean;
  /** Live captured snapshot data URLs for booking modal & arrival thumbnails (generated from WebGL). */
  liveSnapshots: Record<string, string>;

  // Actions
  setHoveredResidence: (id: string | null) => void;
  setFloorListOpen: (open: boolean) => void;
  setTimeMinutes: (minutes: number) => void;
  selectTowerOverview: (tower?: TowerId) => void;
  selectFloor: (residenceId: string) => void;
  selectPenthouse: () => void;
  enterRoom: (roomId: string, residenceId?: string) => void;
  cycleRoom: (delta: 1 | -1) => void;
  enterArrival: (spot?: ArrivalSpotId) => void;
  openBooking: (residenceId?: string | null) => void;
  closeBooking: () => void;
  setBookingResidenceId: (id: string | null) => void;
  handleEscape: () => boolean;
  setIsTransitioning: (active: boolean) => void;
  setLoaded: (loaded: boolean) => void;
  setPreloaderDone: (done: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setQualityTier: (tier: QualityTier) => void;
  setLightTourMode: (enabled: boolean) => void;
  toggleAudio: () => void;
  setMobileFloorSheetOpen: (open: boolean) => void;
  setLiveSnapshot: (key: string, dataUrl: string) => void;
  hydrateFromUrl: (search: string) => void;
  announce: (msg: string) => void;
}

const getInitialReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

const clampMinutes = (m: number): number =>
  Math.max(TIME_RANGE.minMinutes, Math.min(TIME_RANGE.maxMinutes, m));

export const useExperienceStore = create<ExperienceState>((set, get) => ({
  view: 'tower',
  tower: 'B',
  residenceId: null,
  suggestedResidenceId: INITIAL_SUGGESTED_RESIDENCE_ID,
  hoveredResidenceId: null,
  roomId: null,
  arrivalSpot: 'fountain',
  timeMinutes: TIME_RANGE.defaultMinutes,
  isFloorListOpen: false,
  isBookingOpen: false,
  bookingResidenceId: null,
  isTransitioning: false,
  requestSeq: 0,
  isLoaded: false,
  isPreloaderDone: false,
  reducedMotion: getInitialReducedMotion(),
  qualityTier: 'high',
  lightTourMode: false,
  audioEnabled: false,
  announcement: '',
  mobileFloorSheetOpen: true,
  liveSnapshots: {},

  setHoveredResidence: (id) => {
    if (get().hoveredResidenceId === id) return;
    const valid = id ? getResidence(id)?.id ?? null : null;
    set({ hoveredResidenceId: valid });
  },

  setFloorListOpen: (open) => set({ isFloorListOpen: open }),

  setTimeMinutes: (minutes) => {
    const next = clampMinutes(minutes);
    set({ timeMinutes: next });
  },

  selectTowerOverview: (tower) => {
    const prev = get();
    set({
      view: 'tower',
      tower: tower ?? prev.tower,
      residenceId: null,
      roomId: null,
      hoveredResidenceId: null,
      isFloorListOpen: false,
      isTransitioning: !prev.reducedMotion,
      requestSeq: prev.requestSeq + 1,
      announcement: 'Viewing twin towers exterior.',
    });
  },

  selectFloor: (rawId) => {
    const res = getResidence(rawId);
    if (!res) return;
    const prev = get();
    set({
      view: 'floor',
      tower: res.tower,
      residenceId: res.id,
      suggestedResidenceId: res.id,
      hoveredResidenceId: null,
      roomId: null,
      isFloorListOpen: false,
      mobileFloorSheetOpen: true,
      isTransitioning: !prev.reducedMotion,
      requestSeq: prev.requestSeq + 1,
      announcement: `Opened residence ${res.displayLevel}, ${res.name}. ${res.interiorArea} square metres.`,
    });
  },

  selectPenthouse: () => {
    get().selectFloor(DEFAULT_PENTHOUSE_ID);
  },

  enterRoom: (roomId, rawResId) => {
    const prev = get();
    const targetRes = getResidence(rawResId ?? prev.residenceId ?? prev.suggestedResidenceId);
    if (!targetRes) return;
    const room = getRoomDefinition(targetRes, roomId);
    if (!room) return;
    set({
      view: 'room',
      tower: targetRes.tower,
      residenceId: targetRes.id,
      suggestedResidenceId: targetRes.id,
      roomId: room.id,
      hoveredResidenceId: null,
      isFloorListOpen: false,
      isTransitioning: !prev.reducedMotion,
      requestSeq: prev.requestSeq + 1,
      announcement: `Inside ${targetRes.displayLevel} ${targetRes.name}, ${room.name}.`,
    });
  },

  cycleRoom: (delta) => {
    const prev = get();
    const res = getResidence(prev.residenceId ?? prev.suggestedResidenceId);
    if (!res) return;
    const rooms = res.rooms;
    const idx = prev.roomId ? rooms.indexOf(prev.roomId) : 0;
    const nextIdx = (idx + delta + rooms.length) % rooms.length;
    const nextRoomId = rooms[nextIdx];
    if (nextRoomId) get().enterRoom(nextRoomId, res.id);
  },

  enterArrival: (spot) => {
    const prev = get();
    const nextSpot = spot ?? 'fountain';
    set({
      view: 'arrival',
      arrivalSpot: nextSpot,
      hoveredResidenceId: null,
      isFloorListOpen: false,
      isTransitioning: !prev.reducedMotion,
      requestSeq: prev.requestSeq + 1,
      announcement: `Arrival court: ${nextSpot.replace('-', ' ')}.`,
    });
  },

  openBooking: (rawId) => {
    const prev = get();
    const candidate = rawId !== undefined ? rawId : prev.residenceId;
    const valid = candidate ? getResidence(candidate) : undefined;
    // If the currently viewed residence is sold, pre-select null ('help me choose') so user never submits a sold home
    const safeId = valid && valid.status !== 'sold' ? valid.id : null;
    set({
      isBookingOpen: true,
      bookingResidenceId: safeId,
      isFloorListOpen: false,
      announcement: 'Private viewing request dialog opened.',
    });
  },

  closeBooking: () => set({ isBookingOpen: false, announcement: 'Booking dialog closed.' }),

  setBookingResidenceId: (id) => {
    if (!id) {
      set({ bookingResidenceId: null });
      return;
    }
    const valid = getResidence(id);
    if (valid && valid.status !== 'sold') {
      set({ bookingResidenceId: valid.id });
    }
  },

  handleEscape: () => {
    const s = get();
    if (s.isBookingOpen) {
      s.closeBooking();
      return true;
    }
    if (s.isFloorListOpen) {
      s.setFloorListOpen(false);
      return true;
    }
    if (s.view === 'room') {
      const resId = s.residenceId ?? s.suggestedResidenceId;
      s.selectFloor(resId);
      return true;
    }
    if (s.view === 'floor' || s.view === 'arrival') {
      s.selectTowerOverview();
      return true;
    }
    return false;
  },

  setIsTransitioning: (active) => set({ isTransitioning: active }),
  setLoaded: (loaded) => set({ isLoaded: loaded }),
  setPreloaderDone: (done) => set({ isPreloaderDone: done }),
  setReducedMotion: (reduced) => set({ reducedMotion: reduced }),
  setQualityTier: (tier) => set({ qualityTier: tier }),
  setLightTourMode: (enabled) => set({ lightTourMode: enabled }),
  toggleAudio: () => set((s) => ({ audioEnabled: !s.audioEnabled })),
  setMobileFloorSheetOpen: (open) => set({ mobileFloorSheetOpen: open }),
  setLiveSnapshot: (key, dataUrl) =>
    set((s) => ({
      liveSnapshots: { ...s.liveSnapshots, [key]: dataUrl },
    })),

  hydrateFromUrl: (search) => {
    const params = new URLSearchParams(search);
    const parsedTime = parseTimeSlug(params.get('time'));
    const unitParam = params.get('unit');
    const roomParam = params.get('room');
    const viewParam = params.get('view');
    const spotParam = params.get('spot');

    if (parsedTime !== null) {
      set({ timeMinutes: parsedTime });
    }

    if (viewParam === 'arrival') {
      const validSpot: ArrivalSpotId =
        spotParam === 'entrance' || spotParam === 'fountain' || spotParam === 'porte-cochere'
          ? spotParam
          : 'fountain';
      set({ view: 'arrival', arrivalSpot: validSpot, isFloorListOpen: false });
      return;
    }

    if (unitParam) {
      const res = getResidence(unitParam);
      if (res) {
        if (roomParam) {
          const room = getRoomDefinition(res, roomParam);
          if (room) {
            set({
              view: 'room',
              tower: res.tower,
              residenceId: res.id,
              suggestedResidenceId: res.id,
              roomId: room.id,
              isFloorListOpen: false,
            });
            return;
          }
        }
        set({
          view: 'floor',
          tower: res.tower,
          residenceId: res.id,
          suggestedResidenceId: res.id,
          roomId: null,
          isFloorListOpen: false,
        });
      }
    }
  },

  announce: (msg) => set({ announcement: msg }),
}));

export function serializeExperienceToSearch(state: Pick<ExperienceState, 'view' | 'residenceId' | 'roomId' | 'arrivalSpot' | 'timeMinutes'>): string {
  const params = new URLSearchParams();
  if (state.view === 'arrival') {
    params.set('view', 'arrival');
    if (state.arrivalSpot !== 'fountain') {
      params.set('spot', state.arrivalSpot);
    }
  } else if (state.view === 'floor' && state.residenceId) {
    params.set('unit', state.residenceId);
  } else if (state.view === 'room' && state.residenceId && state.roomId) {
    params.set('unit', state.residenceId);
    params.set('room', state.roomId);
  }
  const timeSlug = formatTimeSlug(state.timeMinutes);
  if (timeSlug !== '19-45') {
    params.set('time', timeSlug);
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

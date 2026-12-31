import { beforeEach, describe, expect, it } from 'vitest';
import {
  serializeExperienceToSearch,
  useExperienceStore,
} from '../store/experience-store';

describe('Central experience store transitions', () => {
  beforeEach(() => {
    useExperienceStore.setState({
      view: 'tower',
      tower: 'B',
      residenceId: null,
      suggestedResidenceId: '11B',
      hoveredResidenceId: null,
      roomId: null,
      arrivalSpot: 'fountain',
      timeMinutes: 1185,
      isFloorListOpen: false,
      isBookingOpen: false,
      bookingResidenceId: null,
      isTransitioning: false,
      requestSeq: 0,
    });
  });

  it('handles full continuous journey: tower -> floor -> room -> next room -> escape stack', () => {
    const store = useExperienceStore.getState();
    store.selectFloor('13B');
    expect(useExperienceStore.getState().view).toBe('floor');
    expect(useExperienceStore.getState().residenceId).toBe('13B');

    store.enterRoom('living');
    expect(useExperienceStore.getState().view).toBe('room');
    expect(useExperienceStore.getState().roomId).toBe('living');

    store.cycleRoom(1);
    expect(useExperienceStore.getState().roomId).toBe('master');

    store.openBooking('13B');
    expect(useExperienceStore.getState().isBookingOpen).toBe(true);

    // Escape closes top overlay first, then room -> floor -> tower
    expect(useExperienceStore.getState().handleEscape()).toBe(true);
    expect(useExperienceStore.getState().isBookingOpen).toBe(false);
    expect(useExperienceStore.getState().view).toBe('room');

    expect(useExperienceStore.getState().handleEscape()).toBe(true);
    expect(useExperienceStore.getState().view).toBe('floor');

    expect(useExperienceStore.getState().handleEscape()).toBe(true);
    expect(useExperienceStore.getState().view).toBe('tower');
  });

  it('handles interrupted rapid floor switching A -> B -> PH20 with increasing requestSeq', () => {
    const s = useExperienceStore.getState();
    s.selectFloor('13A');
    const q1 = useExperienceStore.getState().requestSeq;
    s.selectFloor('13B');
    const q2 = useExperienceStore.getState().requestSeq;
    s.selectPenthouse();
    const q3 = useExperienceStore.getState().requestSeq;

    expect(q2).toBeGreaterThan(q1);
    expect(q3).toBeGreaterThan(q2);
    expect(useExperienceStore.getState().residenceId).toBe('PH20');
    expect(useExperienceStore.getState().tower).toBe('B');
  });

  it('refuses sold residence in booking pre-selection', () => {
    useExperienceStore.getState().openBooking('15B');
    expect(useExperienceStore.getState().bookingResidenceId).toBeNull();
  });

  it('hydrates and serializes valid shareable deep links safely', () => {
    useExperienceStore.getState().hydrateFromUrl('?unit=13B&room=kitchen&time=17-40');
    const st = useExperienceStore.getState();
    expect(st.view).toBe('room');
    expect(st.residenceId).toBe('13B');
    expect(st.roomId).toBe('kitchen');
    expect(st.timeMinutes).toBe(1060);
    expect(serializeExperienceToSearch(st)).toBe('?unit=13B&room=kitchen&time=17-40');

    // Ignores invalid unit IDs safely
    st.hydrateFromUrl('?unit=99Z&time=invalid');
    expect(useExperienceStore.getState().residenceId).toBe('13B');
  });
});

import { ARRIVAL_SPOTS, FLOOR_PLANS, RESIDENCES, getResidence } from '../data/property';
import { BRAND } from '../config/brand';
import { STATUS_META } from '../config/design-tokens';
import { useExperienceStore } from '../store/experience-store';

/**
 * Accessible static architectural tour fallback for devices without WebGL
 * or after unrecoverable GPU context loss.
 */
export function LightTourFallback({ reason }: { reason?: string }) {
  const residenceId = useExperienceStore((s) => s.residenceId);
  const selectFloor = useExperienceStore((s) => s.selectFloor);
  const openBooking = useExperienceStore((s) => s.openBooking);
  const setLightTourMode = useExperienceStore((s) => s.setLightTourMode);

  const active = getResidence(residenceId ?? '13B')!;
  const plan = FLOOR_PLANS[active.floorPlanId];

  return (
    <div
      className="fixed inset-0 z-10 premier-scroll px-5 pb-20"
      style={{
        paddingTop: '112px',
        background:
          'radial-gradient(ellipse at top, #35303f 0%, #171414 58%, #0d0b09 100%)',
        color: 'var(--cream)',
      }}
    >
      <div className="max-w-[1040px] mx-auto flex flex-col gap-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b pb-6" style={{ borderColor: 'rgba(239,233,223,0.14)' }}>
          <div>
            <span className="label-tracked" style={{ color: 'var(--gold)' }}>
              {BRAND.name} · Light Architectural Mode
            </span>
            <h1 className="font-serif-display text-[42px] md:text-[56px] leading-none mt-2">
              {active.displayLevel} — <em className="italic">{active.name}</em>
            </h1>
            <p className="text-[13.5px] mt-2 max-w-[540px]" style={{ color: 'var(--muted)' }}>
              {reason ??
                'Reduced visual mode is active. Browse all 33 concept residences, explore both floor plans, and preview a viewing request.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLightTourMode(false)}
              className="cursor-pointer rounded-full px-5 h-[42px] text-[13px] border"
              style={{ borderColor: 'rgba(239,233,223,0.28)', color: 'var(--cream)' }}
            >
              Retry 3D view
            </button>
            <button
              type="button"
              onClick={() => openBooking(active.id)}
              className="cursor-pointer rounded-full px-5 h-[42px] text-[13px] font-semibold"
              style={{ background: 'var(--cream)', color: '#16120e' }}
            >
              Book a viewing
            </button>
          </div>
        </div>

        {/* Rooms breakdown */}
        <section aria-label="Floor plan rooms">
          <h2 className="label-tracked mb-3" style={{ color: 'var(--gold)' }}>
            {plan.label} plan · {active.interiorArea} m² interior · {active.terraceArea} m² terrace · {Math.round(active.elevation)} m elevation
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {plan.rooms.map((room) => (
              <div key={room.id} className="glass-panel rounded-[16px] p-5">
                <div className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--gold)' }}>
                  ROOM {room.indexLabel}
                </div>
                <div className="font-serif-display text-[26px] mt-1">{room.name}</div>
                <div className="text-[12.5px] mt-1" style={{ color: 'var(--gold)' }}>
                  {room.subtitle}
                </div>
                <p className="text-[12.5px] leading-relaxed mt-2" style={{ color: 'var(--muted)' }}>
                  {room.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Arrival highlights */}
        <section aria-label="Arrival court highlights">
          <h2 className="label-tracked mb-3" style={{ color: 'var(--gold)' }}>
            Arrival · Premier
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {ARRIVAL_SPOTS.map((s) => (
              <div key={s.id} className="glass-panel rounded-[14px] p-4">
                <div className="text-[11px]" style={{ color: 'var(--gold)' }}>
                  {s.indexLabel} · {s.subtitle}
                </div>
                <div className="font-serif-display text-[24px] mt-0.5">{s.name}</div>
                <p className="text-[12px] mt-1" style={{ color: 'var(--muted)' }}>
                  {s.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* All 33 residences table */}
        <section aria-label="All 33 residences">
          <h2 className="label-tracked mb-3" style={{ color: 'var(--gold)' }}>
            All 33 concept residences
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {RESIDENCES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => selectFloor(r.id)}
                className="cursor-pointer glass-panel rounded-[12px] px-4 py-3 flex items-center justify-between text-left"
                style={{
                  borderColor: r.id === active.id ? 'rgba(216,185,138,0.8)' : undefined,
                }}
              >
                <div>
                  <span className="font-semibold text-[14px]">{r.displayLevel}</span>
                  <span className="text-[13px] ml-2" style={{ color: 'var(--muted)' }}>
                    {r.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[12px] tabular-nums">
                  <span>{r.interiorArea} m²</span>
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: STATUS_META[r.status].color }}
                    title={STATUS_META[r.status].label}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

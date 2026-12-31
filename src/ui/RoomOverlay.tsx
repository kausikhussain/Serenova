import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { FLOOR_PLANS, getResidence, getRoomDefinition } from '../data/property';
import { useExperienceStore } from '../store/experience-store';
import { TimeSlider } from './TimeSlider';

/**
 * Overlay for the 360° room viewer matching 08-living-room.jpg .. 13-sky-spa.jpg
 * and the phone layout in 17-phone.jpg.
 */
export function RoomOverlay() {
  const view = useExperienceStore((s) => s.view);
  const residenceId = useExperienceStore((s) => s.residenceId);
  const roomId = useExperienceStore((s) => s.roomId);
  const isPreloaderDone = useExperienceStore((s) => s.isPreloaderDone);
  const enterRoom = useExperienceStore((s) => s.enterRoom);
  const cycleRoom = useExperienceStore((s) => s.cycleRoom);
  const selectFloor = useExperienceStore((s) => s.selectFloor);
  const openBooking = useExperienceStore((s) => s.openBooking);

  const [heading, setHeading] = useState(0);
  const [clockOpen, setClockOpen] = useState(false);

  useEffect(() => {
    const onHeading = (e: Event) => {
      const val = (e as CustomEvent<number>).detail;
      if (typeof val === 'number' && Number.isFinite(val)) {
        setHeading(Math.round(((val % 360) + 360) % 360));
      }
    };
    window.addEventListener('premier:room-heading', onHeading);
    return () => window.removeEventListener('premier:room-heading', onHeading);
  }, []);

  if (view !== 'room' || !isPreloaderDone) return null;
  const res = getResidence(residenceId);
  if (!res || !roomId) return null;
  const plan = FLOOR_PLANS[res.floorPlanId];
  const room = getRoomDefinition(res, roomId);
  if (!room) return null;

  const isSold = res.status === 'sold';

  return (
    <div className="fixed inset-0 z-30 pointer-events-none">
      {/* Subtle edge scrims for crisp readability against bright marble/sky ceilings */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[36vh] pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(10, 8, 7, 0.72) 0%, rgba(10, 8, 7, 0.28) 46%, rgba(10, 8, 7, 0) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute left-0 top-0 w-[340px] h-[190px] pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at top left, rgba(10, 8, 7, 0.45) 0%, rgba(10, 8, 7, 0) 70%)',
        }}
      />

      {/* Top-left compass + compact time popover toggle */}
      <div className="absolute left-4 top-[calc(var(--safe-top)+78px)] md:left-[24px] md:top-[90px] flex items-center gap-3 pointer-events-auto">
        <button
          type="button"
          onClick={() => setClockOpen((v) => !v)}
          aria-expanded={clockOpen}
          aria-label={`Compass heading ${heading} degrees. Toggle time of day slider.`}
          className="cursor-pointer group flex items-center gap-3 rounded-full focus-visible:outline-offset-4"
        >
          {/* Compass dial */}
          <span
            className="relative w-[56px] h-[56px] md:w-[62px] md:h-[62px] rounded-full flex items-center justify-center glass-panel"
            style={{ background: 'rgba(13, 11, 9, 0.62)' }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              className="absolute inset-0 w-full h-full"
            >
              {Array.from({ length: 24 }).map((_, i) => {
                const a = (i / 24) * Math.PI * 2;
                const r1 = i % 6 === 0 ? 23 : 26;
                const r2 = 28.5;
                return (
                  <line
                    key={i}
                    x1={32 + Math.sin(a) * r1}
                    y1={32 - Math.cos(a) * r1}
                    x2={32 + Math.sin(a) * r2}
                    y2={32 - Math.cos(a) * r2}
                    stroke={i % 6 === 0 ? 'rgba(216,185,138,0.85)' : 'rgba(239,233,223,0.3)'}
                    strokeWidth={i % 6 === 0 ? 1.4 : 0.9}
                  />
                );
              })}
              <g transform={`rotate(${heading} 32 32)`}>
                <polygon points="32,7 29.5,14 34.5,14" fill="#d45c44" />
              </g>
            </svg>
            <span className="relative text-[14px] md:text-[15px] font-medium tabular-nums" style={{ color: 'var(--cream)' }}>
              {heading}°
            </span>
          </span>

          <span className="hidden sm:flex flex-col items-start text-left">
            <span className="label-tracked" style={{ color: 'rgba(239,233,223,0.8)', fontSize: '9.5px' }}>
              OF 360°
            </span>
            <span className="flex items-center gap-1.5 mt-1 label-tracked" style={{ color: 'var(--cream)', fontSize: '9.5px' }}>
              <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: '#d45c44' }} />
              INSIDE {res.displayLevel}
            </span>
            <span className="flex items-center gap-1 mt-1 text-[10px] opacity-75 group-hover:opacity-100" style={{ color: 'var(--gold)' }}>
              <Clock size={10} /> Adjust hour
            </span>
          </span>
        </button>

        {clockOpen && (
          <div className="panel-enter w-[240px] sm:w-[270px] mt-1">
            <TimeSlider variant="compact" />
          </div>
        )}
      </div>

      {/* Top-right Close button returning to open floor */}
      <button
        type="button"
        onClick={() => selectFloor(res.id)}
        aria-label={`Exit ${room.name} back to ${res.displayLevel} floor plan`}
        className="glass-panel cursor-pointer pointer-events-auto absolute right-4 top-[calc(var(--safe-top)+82px)] md:right-[28px] md:top-[92px] w-[44px] h-[44px] rounded-full flex items-center justify-center transition-colors hover:bg-[rgba(239,233,223,0.16)]"
        style={{ color: 'var(--cream)' }}
      >
        <X size={18} strokeWidth={1.6} />
      </button>

      {/* Side previous / next room arrows */}
      <button
        type="button"
        onClick={() => cycleRoom(-1)}
        aria-label="Previous room"
        className="glass-panel cursor-pointer pointer-events-auto hidden md:flex absolute left-[24px] top-1/2 -translate-y-1/2 w-[44px] h-[44px] rounded-full items-center justify-center transition-colors hover:bg-[rgba(239,233,223,0.16)]"
        style={{ color: 'var(--cream)' }}
      >
        <ChevronLeft size={18} strokeWidth={1.6} />
      </button>
      <button
        type="button"
        onClick={() => cycleRoom(1)}
        aria-label="Next room"
        className="glass-panel cursor-pointer pointer-events-auto hidden md:flex absolute right-[24px] top-1/2 -translate-y-1/2 w-[44px] h-[44px] rounded-full items-center justify-center transition-colors hover:bg-[rgba(239,233,223,0.16)]"
        style={{ color: 'var(--cream)' }}
      >
        <ChevronRight size={18} strokeWidth={1.6} />
      </button>

      {/* Bottom bar: Room title, Room pills (above title on phone), Book CTA */}
      <div
        className="absolute inset-x-0 bottom-0 flex flex-col md:flex-row md:items-end md:justify-between gap-4 px-4 md:px-[38px]"
        style={{ paddingBottom: 'calc(var(--safe-bottom) + 22px)' }}
      >
        {/* Mobile room pills above title matching 17-phone.jpg */}
        <div className="flex md:hidden items-center gap-2 premier-scroll-x pointer-events-auto pb-1">
          {plan.rooms.map((item) => {
            const active = item.id === room.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => enterRoom(item.id, res.id)}
                className="cursor-pointer shrink-0 flex items-center gap-1.5 rounded-full px-3.5 h-[38px] text-[12px] font-medium transition-colors"
                style={{
                  background: active ? 'var(--cream)' : 'rgba(13, 11, 9, 0.72)',
                  color: active ? '#181410' : 'var(--cream)',
                  border: active
                    ? '1px solid var(--cream)'
                    : '1px solid rgba(239, 233, 223, 0.16)',
                  backdropFilter: 'blur(12px)',
                }}
              >
                <span className="tabular-nums opacity-70 text-[10.5px]">{item.indexLabel}</span>
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        {/* Lower-left editorial room title */}
        <div className="max-w-[440px]">
          <div className="label-tracked" style={{ color: 'rgba(239, 233, 223, 0.82)', fontSize: '9.5px' }}>
            {res.displayLevel} · {res.name.toUpperCase()} · ROOM {room.indexLabel}
          </div>
          <h1
            className="font-serif-display text-[42px] md:text-[58px] leading-[0.95] font-normal mt-1.5"
            style={{ color: 'var(--cream)', textShadow: '0 2px 18px rgba(0,0,0,0.35)' }}
          >
            {room.name}
          </h1>
          <p className="text-[13.5px] mt-1.5" style={{ color: 'rgba(239, 233, 223, 0.86)' }}>
            {room.subtitle}
          </p>
        </div>

        {/* Desktop center room pills */}
        <div className="hidden md:flex items-center gap-2 pointer-events-auto mb-1">
          {plan.rooms.map((item) => {
            const active = item.id === room.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => enterRoom(item.id, res.id)}
                aria-current={active ? 'true' : undefined}
                className="cursor-pointer flex items-center gap-2 rounded-full px-4 h-[38px] text-[12.5px] font-medium transition-all"
                style={{
                  background: active ? 'var(--cream)' : 'rgba(13, 11, 9, 0.68)',
                  color: active ? '#181410' : 'var(--cream)',
                  border: active
                    ? '1px solid var(--cream)'
                    : '1px solid rgba(239, 233, 223, 0.16)',
                  backdropFilter: 'blur(14px)',
                }}
              >
                <span
                  className="tabular-nums text-[10.5px]"
                  style={{ color: active ? '#877867' : 'var(--gold)' }}
                >
                  {item.indexLabel}
                </span>
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        {/* Lower-right Book CTA (desktop) */}
        <div className="hidden md:flex items-center pointer-events-auto mb-1">
          <button
            type="button"
            onClick={() => openBooking(res.id)}
            className="cursor-pointer flex items-center gap-2.5 rounded-full px-5 h-[42px] text-[11px] font-semibold tracking-[0.14em] uppercase transition-transform active:scale-[0.98]"
            style={{
              background: 'var(--cream)',
              color: '#181410',
              boxShadow: '0 10px 26px rgba(0, 0, 0, 0.3)',
            }}
          >
            <span>{isSold ? 'Explore available' : 'Book a viewing'}</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

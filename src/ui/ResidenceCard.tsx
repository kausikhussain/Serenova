import { ArrowLeft, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { STATUS_META } from '../config/design-tokens';
import { FLOOR_PLANS, getResidence } from '../data/property';
import { useExperienceStore } from '../store/experience-store';
import { ambientAudio } from '../utils/ambientAudio';

export function ResidenceCard() {
  const view = useExperienceStore((s) => s.view);
  const residenceId = useExperienceStore((s) => s.residenceId);
  const isPreloaderDone = useExperienceStore((s) => s.isPreloaderDone);
  const selectTowerOverview = useExperienceStore((s) => s.selectTowerOverview);
  const enterRoom = useExperienceStore((s) => s.enterRoom);
  const openBooking = useExperienceStore((s) => s.openBooking);
  const selectFloor = useExperienceStore((s) => s.selectFloor);
  const audioEnabled = useExperienceStore((s) => s.audioEnabled);
  const toggleAudio = useExperienceStore((s) => s.toggleAudio);

  if (view !== 'floor' || !isPreloaderDone) return null;
  const res = getResidence(residenceId);
  if (!res) return null;

  const plan = FLOOR_PLANS[res.floorPlanId];
  const status = STATUS_META[res.status];
  const isSold = res.status === 'sold';

  const handleToggleAudio = () => {
    if (audioEnabled) {
      ambientAudio.stop();
    } else {
      ambientAudio.start();
    }
    toggleAudio();
  };

  return (
    <aside
      aria-label={`Residence ${res.displayLevel} details`}
      className="fixed z-30 pointer-events-auto panel-enter-left
                 left-3 right-3 bottom-[calc(var(--safe-bottom)+84px)]
                 md:left-[24px] md:right-auto md:bottom-auto md:top-[152px] md:w-[327px]"
    >
      <div className="glass-panel rounded-[20px] p-4 md:p-[22px] flex flex-col gap-3 md:gap-4">
        {/* Top metadata + status chip */}
        <div className="flex items-center justify-between gap-2">
          <span className="label-tracked" style={{ color: 'var(--muted)', fontSize: '9.5px' }}>
            {res.isPenthouseGroup ? 'PENTHOUSE' : 'RESIDENCE'} · TOWER {res.tower} · L{res.floorNumber}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border"
            style={{
              borderColor: `${status.color}55`,
              background: `${status.color}18`,
              color: res.status === 'available' ? '#c8e4c1' : status.color,
            }}
          >
            <span
              className="w-[6px] h-[6px] rounded-full"
              style={{ backgroundColor: status.color }}
            />
            {status.label}
          </span>
        </div>

        {/* Title row */}
        <div className="flex items-baseline gap-3 -mt-1">
          <span
            className="font-serif-display text-[38px] md:text-[42px] leading-none font-normal tracking-[-0.02em]"
            style={{ color: 'var(--cream)' }}
          >
            {res.displayLevel}
          </span>
          <span
            className="font-serif-display italic text-[20px] md:text-[22px] leading-tight truncate"
            style={{ color: 'rgba(239, 233, 223, 0.9)' }}
          >
            {res.name}
          </span>
        </div>

        {/* Four stats row */}
        <div
          className="grid grid-cols-4 gap-2 py-3 border-y"
          style={{ borderColor: 'rgba(239, 233, 223, 0.12)' }}
        >
          <div>
            <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
              Interior
            </div>
            <div className="mt-0.5 text-[15px] font-medium tabular-nums" style={{ color: 'var(--cream)' }}>
              {res.interiorArea}
              <span className="text-[10.5px] opacity-65 ml-0.5">m²</span>
            </div>
          </div>
          <div>
            <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
              Terrace
            </div>
            <div className="mt-0.5 text-[15px] font-medium tabular-nums" style={{ color: 'var(--cream)' }}>
              {res.terraceArea}
              <span className="text-[10.5px] opacity-65 ml-0.5">m²</span>
            </div>
          </div>
          <div>
            <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
              Bedrooms
            </div>
            <div className="mt-0.5 text-[15px] font-medium leading-tight" style={{ color: 'var(--cream)' }}>
              {res.bedrooms.split(' ')[0]}
              <span className="text-[10px] opacity-75 ml-0.5">
                {res.bedrooms.split(' ').slice(1).join(' ')}
              </span>
            </div>
          </div>
          <div>
            <div className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
              Height
            </div>
            <div className="mt-0.5 text-[15px] font-medium tabular-nums" style={{ color: 'var(--cream)' }}>
              {Math.round(res.elevation)}
              <span className="text-[10.5px] opacity-65 ml-0.5">m</span>
            </div>
          </div>
        </div>

        {/* Step inside rooms list (horizontal swipe on mobile, 2-col grid on desktop) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--gold)' }}>
              <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: 'var(--gold)' }} />
              Step inside
            </span>
            <button
              type="button"
              onClick={handleToggleAudio}
              aria-label={audioEnabled ? 'Mute ambient breeze sound' : 'Enable ambient breeze sound'}
              title={audioEnabled ? 'Ambient audio on' : 'Ambient audio off'}
              className="cursor-pointer p-1 rounded-full opacity-65 hover:opacity-100 transition-opacity"
              style={{ color: 'var(--cream)' }}
            >
              {audioEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            </button>
          </div>

          <div className="flex md:grid md:grid-cols-2 gap-1.5 premier-scroll-x md:overflow-visible pb-0.5">
            {plan.rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => enterRoom(room.id, res.id)}
                className="cursor-pointer shrink-0 flex items-center gap-2 rounded-full md:rounded-[10px] px-3 py-2 md:px-2 md:py-1.5 min-h-[38px] md:min-h-0 text-left transition-colors border md:border-transparent"
                style={{
                  borderColor: 'rgba(239, 233, 223, 0.14)',
                  background: 'rgba(239, 233, 223, 0.04)',
                  color: 'var(--cream)',
                }}
              >
                <span className="text-[10.5px] font-medium tabular-nums" style={{ color: 'var(--gold)' }}>
                  {room.indexLabel}
                </span>
                <span className="text-[12.5px] whitespace-nowrap md:whitespace-normal md:leading-tight">
                  {room.name}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Footer action bar */}
        <div className="flex items-center gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => selectTowerOverview()}
            aria-label="Back to twin towers overview"
            className="cursor-pointer w-[42px] h-[42px] shrink-0 rounded-full flex items-center justify-center border transition-colors hover:bg-[rgba(239,233,223,0.1)]"
            style={{
              borderColor: 'rgba(239, 233, 223, 0.2)',
              color: 'var(--cream)',
            }}
          >
            <ArrowLeft size={16} />
          </button>

          {isSold ? (
            <button
              type="button"
              onClick={() => selectFloor('13B')}
              className="cursor-pointer flex-1 h-[42px] rounded-full flex items-center justify-between px-4 text-[13px] font-medium border transition-colors hover:bg-[rgba(239,233,223,0.12)]"
              style={{
                borderColor: 'rgba(216, 185, 138, 0.35)',
                color: 'var(--cream)',
              }}
            >
              <span>Sold · View available</span>
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openBooking(res.id)}
              className="cursor-pointer flex-1 h-[42px] rounded-full flex items-center justify-between pl-4 pr-1.5 text-[13px] font-semibold transition-transform active:scale-[0.98]"
              style={{
                background: 'var(--cream)',
                color: '#16120e',
              }}
            >
              <span>Book a viewing</span>
              <span
                className="w-[30px] h-[30px] rounded-full flex items-center justify-center"
                style={{ background: '#16120e', color: 'var(--cream)' }}
              >
                <ArrowRight size={14} />
              </span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

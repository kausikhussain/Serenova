import { ArrowLeft } from 'lucide-react';
import { ARRIVAL_SPOTS, type ArrivalSpotId } from '../data/property';
import { useExperienceStore } from '../store/experience-store';
import { TimeSlider } from './TimeSlider';

function SpotThumbFallback({ id }: { id: ArrivalSpotId }) {
  // Architectural vector miniature shown ONLY until the live WebGL camera snapshot is captured.
  const accent = id === 'fountain' ? '#d8b98a' : id === 'entrance' ? '#c39a49' : '#9fb8a8';
  return (
    <svg
      viewBox="0 0 120 80"
      className="w-full h-full block"
      aria-hidden="true"
      style={{ background: 'linear-gradient(180deg, #3f3c4e 0%, #1c1917 70%)' }}
    >
      <rect x="0" y="54" width="120" height="26" fill="#232229" />
      <rect x="14" y="24" width="92" height="30" fill="#2d2621" stroke={accent} strokeOpacity="0.45" />
      <line x1="20" y1="30" x2="100" y2="30" stroke={accent} strokeWidth="2" strokeOpacity="0.8" />
      {id === 'fountain' && (
        <>
          <ellipse cx="60" cy="63" rx="30" ry="8" fill="#5e5964" stroke="#efe9df" strokeOpacity="0.5" />
          <path d="M 38 62 Q 49 34 60 54 Q 71 34 82 62" stroke="#efe9df" strokeWidth="1.2" fill="none" strokeOpacity="0.8" />
          <line x1="60" y1="54" x2="60" y2="32" stroke="#efe9df" strokeWidth="1.6" strokeOpacity="0.85" />
        </>
      )}
      {id === 'entrance' && (
        <>
          <rect x="12" y="22" width="96" height="6" fill="#8f5c39" />
          <rect x="48" y="34" width="24" height="20" rx="12" fill="none" stroke={accent} strokeWidth="1.5" />
          {[28, 44, 60, 76, 92].map((cx) => (
            <circle key={cx} cx={cx} cy="32" r="1.4" fill="#ffe3b5" />
          ))}
        </>
      )}
      {id === 'porte-cochere' && (
        <>
          <path d="M 18 32 Q 60 18 102 32 L 102 38 L 18 38 Z" fill="#8f5c39" />
          <line x1="34" y1="38" x2="34" y2="56" stroke="#c39a49" strokeWidth="2" />
          <line x1="86" y1="38" x2="86" y2="56" stroke="#c39a49" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

export function ArrivalOverlay() {
  const view = useExperienceStore((s) => s.view);
  const arrivalSpot = useExperienceStore((s) => s.arrivalSpot);
  const isPreloaderDone = useExperienceStore((s) => s.isPreloaderDone);
  const enterArrival = useExperienceStore((s) => s.enterArrival);
  const selectTowerOverview = useExperienceStore((s) => s.selectTowerOverview);
  const liveSnapshots = useExperienceStore((s) => s.liveSnapshots);

  if (view !== 'arrival' || !isPreloaderDone) return null;

  return (
    <div className="fixed inset-0 z-30 pointer-events-none">
      {/* Subtle lower scrim for Arrival title legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[34vh] pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(9, 8, 8, 0.72) 0%, rgba(9, 8, 8, 0.25) 55%, transparent 100%)',
        }}
      />

      {/* Bottom-left title + thumbnail hotspot cards */}
      <div
        className="absolute left-3 right-3 md:right-auto md:left-[38px] bottom-[calc(var(--safe-bottom)+84px)] md:bottom-[30px] flex flex-col gap-3 pointer-events-auto"
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => selectTowerOverview()}
            aria-label="Return to twin towers overview"
            className="glass-panel cursor-pointer w-[40px] h-[40px] rounded-full flex items-center justify-center transition-colors hover:bg-[rgba(239,233,223,0.16)]"
            style={{ color: 'var(--cream)' }}
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="label-tracked" style={{ color: 'rgba(239,233,223,0.78)', fontSize: '9.5px' }}>
              ARRIVAL
            </div>
            <h1
              className="font-serif-display text-[34px] md:text-[48px] leading-[0.95] font-normal"
              style={{ color: 'var(--cream)', textShadow: '0 2px 16px rgba(0,0,0,0.4)' }}
            >
              Arrival · Premier
            </h1>
          </div>
        </div>

        {/* Horizontal thumbnail rail */}
        <div className="flex items-stretch gap-2.5 premier-scroll-x pb-0.5">
          {ARRIVAL_SPOTS.map((spot) => {
            const active = spot.id === arrivalSpot;
            const thumbUrl = liveSnapshots[`arrival-${spot.id}`];
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => enterArrival(spot.id)}
                aria-current={active ? 'true' : undefined}
                className="glass-panel cursor-pointer shrink-0 flex items-center gap-3 rounded-[14px] p-2 pr-4 text-left transition-all"
                style={{
                  minWidth: '188px',
                  borderColor: active
                    ? 'rgba(216, 185, 138, 0.85)'
                    : 'rgba(239, 233, 223, 0.14)',
                  background: active
                    ? 'rgba(26, 21, 16, 0.86)'
                    : 'rgba(13, 11, 9, 0.72)',
                }}
              >
                <div className="relative w-[68px] h-[48px] rounded-[9px] overflow-hidden shrink-0">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={spot.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <SpotThumbFallback id={spot.id} />
                  )}
                  <span
                    className="absolute left-1 top-1 w-[17px] h-[17px] rounded-full flex items-center justify-center text-[10px] font-semibold"
                    style={{
                      background: active ? 'var(--cream)' : 'rgba(13, 11, 9, 0.75)',
                      color: active ? '#181410' : 'var(--cream)',
                    }}
                  >
                    {spot.indexLabel}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[13.5px] font-semibold leading-tight" style={{ color: 'var(--cream)' }}>
                    {spot.name}
                  </span>
                  <span className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--muted)' }}>
                    {spot.subtitle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom-right compact TimeSlider matching 14-fountain-court.jpg */}
      <TimeSlider variant="arrival" />
    </div>
  );
}

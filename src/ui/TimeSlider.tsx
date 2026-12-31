import { Moon, Sun } from 'lucide-react';
import { TIME_RANGE } from '../config/design-tokens';
import { formatTimeMinutes } from '../data/lighting';
import { useExperienceStore } from '../store/experience-store';

interface TimeSliderProps {
  /** Compact variant used inside room view compass menu or arrival bottom-right. */
  variant?: 'default' | 'arrival' | 'compact';
}

export function TimeSlider({ variant = 'default' }: TimeSliderProps) {
  const timeMinutes = useExperienceStore((s) => s.timeMinutes);
  const setTimeMinutes = useExperienceStore((s) => s.setTimeMinutes);
  const isPreloaderDone = useExperienceStore((s) => s.isPreloaderDone);

  if (!isPreloaderDone) return null;

  const span = TIME_RANGE.maxMinutes - TIME_RANGE.minMinutes;
  const pct = Math.max(0, Math.min(100, ((timeMinutes - TIME_RANGE.minMinutes) / span) * 100));
  const formatted = formatTimeMinutes(timeMinutes);

  const isArrival = variant === 'arrival';
  const isCompact = variant === 'compact';

  const positionClass = isCompact
    ? 'relative w-full'
    : isArrival
      ? 'fixed z-30 pointer-events-auto bottom-[calc(var(--safe-bottom)+18px)] right-[16px] md:bottom-[30px] md:right-[32px] w-[min(360px,calc(100vw-32px))] md:w-[340px]'
      : 'fixed z-30 pointer-events-auto left-1/2 -translate-x-1/2 bottom-[calc(var(--safe-bottom)+18px)] md:bottom-[30px] w-[min(440px,calc(100vw-32px))]';

  return (
    <div className={positionClass}>
      <div
        className="glass-panel relative flex items-center gap-3 rounded-full px-4 md:px-5"
        style={{ height: isCompact ? '44px' : '54px' }}
      >
        <button
          type="button"
          onClick={() => setTimeMinutes(TIME_RANGE.minMinutes)}
          aria-label="Set time to 3:30 PM afternoon"
          className="cursor-pointer p-1.5 rounded-full opacity-75 hover:opacity-100 transition-opacity shrink-0"
          style={{ color: 'var(--cream)' }}
        >
          <Sun size={16} strokeWidth={1.6} />
        </button>

        <div className="relative flex-1 flex items-center">
          {/* Gradient track behind native accessible input */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 h-[2px] rounded-full pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, rgba(235, 193, 118, 0.85) 0%, rgba(216, 173, 108, 0.9) 34%, rgba(154, 130, 170, 0.65) 66%, rgba(84, 114, 176, 0.6) 100%)',
            }}
          />

          {/* Tick notches for the 4 lighting presets */}
          {TIME_RANGE.presets.map((p) => {
            const tickPct = ((p.minutes - TIME_RANGE.minMinutes) / span) * 100;
            return (
              <span
                key={p.minutes}
                aria-hidden="true"
                className="absolute w-[1px] h-[6px] pointer-events-none"
                style={{
                  left: `${tickPct}%`,
                  background: 'rgba(239, 233, 223, 0.25)',
                }}
              />
            );
          })}

          {/* Floating cream time bubble following thumb */}
          <div
            aria-hidden="true"
            className="absolute -top-[42px] -translate-x-1/2 pointer-events-none whitespace-nowrap rounded-full px-3 py-1 text-[11.5px] font-semibold tabular-nums shadow-lg"
            style={{
              left: `clamp(26px, ${pct}%, calc(100% - 26px))`,
              background: 'var(--cream)',
              color: '#1b1612',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.36)',
            }}
          >
            {formatted}
            <span
              className="absolute left-1/2 -bottom-[3px] -translate-x-1/2 w-[7px] h-[7px] rotate-45"
              style={{ background: 'var(--cream)' }}
            />
          </div>

          <input
            type="range"
            min={TIME_RANGE.minMinutes}
            max={TIME_RANGE.maxMinutes}
            step={1}
            value={Math.round(timeMinutes)}
            onChange={(e) => setTimeMinutes(Number(e.target.value))}
            aria-label="Time of day lighting"
            aria-valuetext={formatted}
            className="time-slider-input relative z-10"
          />
        </div>

        <button
          type="button"
          onClick={() => setTimeMinutes(TIME_RANGE.presets[3].minutes)}
          aria-label="Set time to 9:40 PM night"
          className="cursor-pointer p-1.5 rounded-full opacity-75 hover:opacity-100 transition-opacity shrink-0"
          style={{ color: 'var(--cream)' }}
        >
          <Moon size={15} strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
}

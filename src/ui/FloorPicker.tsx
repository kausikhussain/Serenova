import { useEffect, useMemo, useRef } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { STATUS_META } from '../config/design-tokens';
import { RESIDENCES, getResidence, type Residence } from '../data/property';
import { useExperienceStore } from '../store/experience-store';

export function FloorPicker() {
  const view = useExperienceStore((s) => s.view);
  const residenceId = useExperienceStore((s) => s.residenceId);
  const suggestedResidenceId = useExperienceStore((s) => s.suggestedResidenceId);
  const isFloorListOpen = useExperienceStore((s) => s.isFloorListOpen);
  const setFloorListOpen = useExperienceStore((s) => s.setFloorListOpen);
  const selectFloor = useExperienceStore((s) => s.selectFloor);
  const setHoveredResidence = useExperienceStore((s) => s.setHoveredResidence);
  const isPreloaderDone = useExperienceStore((s) => s.isPreloaderDone);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const groups = useMemo(() => {
    const penthouses = RESIDENCES.filter((r) => r.isPenthouseGroup);
    const towerB = RESIDENCES.filter((r) => r.tower === 'B' && !r.isPenthouseGroup);
    const towerA = RESIDENCES.filter((r) => r.tower === 'A');
    return [
      { id: 'penthouse', label: 'PENTHOUSES', range: '18 – 20', items: penthouses },
      { id: 'tower-b', label: 'RESIDENCES B', range: '3 – 17', items: towerB },
      { id: 'tower-a', label: 'RESIDENCES A', range: '3 – 17', items: towerA },
    ];
  }, []);

  const currentRes = getResidence(residenceId ?? suggestedResidenceId);
  const pillLabel =
    view === 'arrival' ? 'G' : currentRes?.displayLevel ?? '11B';

  // Close when clicking outside
  useEffect(() => {
    if (!isFloorListOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFloorListOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [isFloorListOpen, setFloorListOpen]);

  // Hide desktop top-left floor picker inside full-screen room viewer; on mobile, show only in tower view so bottom sheets stay clean
  if (view === 'room' || !isPreloaderDone) return null;

  const handleSelect = (res: Residence) => {
    selectFloor(res.id);
    triggerRef.current?.focus();
  };

  return (
    <div
      ref={containerRef}
      className={`fixed z-30 pointer-events-auto
                 left-1/2 -translate-x-1/2 bottom-[calc(var(--safe-bottom)+84px)]
                 md:left-[24px] md:translate-x-0 md:bottom-auto md:top-[90px]
                 ${view !== 'tower' ? 'hidden md:block' : ''}`}
    >
      {/* Trigger pill */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setFloorListOpen(!isFloorListOpen)}
        aria-expanded={isFloorListOpen}
        aria-haspopup="listbox"
        aria-label={`Choose a floor, currently ${pillLabel}`}
        className="glass-panel cursor-pointer flex items-center justify-between gap-4 rounded-full px-5 h-[46px] min-w-[228px] transition-colors hover:border-[rgba(239,233,223,0.34)]"
        style={{ color: 'var(--cream)' }}
      >
        <span className="label-tracked" style={{ color: 'var(--muted)' }}>
          Choose a floor
        </span>
        <span className="flex items-center gap-2 text-[15px] font-semibold tracking-[0.02em]">
          {pillLabel}
          {isFloorListOpen ? (
            <ChevronUp size={15} className="opacity-75" aria-hidden="true" />
          ) : (
            <ChevronDown size={15} className="opacity-75" aria-hidden="true" />
          )}
        </span>
      </button>

      {/* Expanded grouped floor list matching 06-floor-list.jpg */}
      {isFloorListOpen && (
        <div
          role="listbox"
          aria-label="Residences directory"
          className="glass-panel-strong panel-enter rounded-[16px] overflow-hidden flex flex-col
                     mt-2 md:mt-2.5
                     fixed md:static left-3 right-3 bottom-[calc(var(--safe-bottom)+140px)] md:left-auto md:right-auto md:bottom-auto
                     w-auto md:w-[352px] max-h-[58dvh] md:max-h-[calc(100dvh-210px)]"
        >
          <div className="premier-scroll flex-1 py-2.5">
            {groups.map((group) => (
              <div key={group.id} className="mb-2 last:mb-0">
                <div className="flex items-center justify-between px-4 py-1.5">
                  <span className="label-tracked" style={{ color: 'var(--gold)' }}>
                    {group.label}
                  </span>
                  <span
                    className="label-tracked"
                    style={{ color: 'rgba(175, 167, 156, 0.7)' }}
                  >
                    {group.range}
                  </span>
                </div>

                <div className="flex flex-col">
                  {group.items.map((res) => {
                    const isSelected = residenceId === res.id || (view === 'tower' && suggestedResidenceId === res.id);
                    const status = STATUS_META[res.status];
                    return (
                      <button
                        key={res.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHoveredResidence(res.id)}
                        onMouseLeave={() => setHoveredResidence(null)}
                        onFocus={() => setHoveredResidence(res.id)}
                        onBlur={() => setHoveredResidence(null)}
                        onClick={() => handleSelect(res)}
                        className="cursor-pointer w-full flex items-center justify-between px-4 py-2.5 min-h-[42px] text-left transition-colors"
                        style={{
                          background: isSelected
                            ? 'rgba(239, 233, 223, 0.1)'
                            : 'transparent',
                          color: 'var(--cream)',
                        }}
                      >
                        <div className="flex items-baseline gap-3 min-w-0">
                          <span className="w-[50px] shrink-0 text-[13.5px] font-semibold tracking-[0.02em]">
                            {res.displayLevel}
                          </span>
                          <span
                            className="truncate text-[13.5px]"
                            style={{ color: 'rgba(239, 233, 223, 0.86)' }}
                          >
                            {res.name}
                            {res.id === 'PH20' ? (
                              <span style={{ color: 'var(--muted)' }}> · Full floor</span>
                            ) : null}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 ml-2">
                          <span
                            className="text-[12.5px] tabular-nums"
                            style={{ color: 'var(--muted)' }}
                          >
                            {res.interiorArea} m²
                          </span>
                          <span
                            title={status.label}
                            aria-label={status.label}
                            className="w-[7px] h-[7px] rounded-full shrink-0"
                            style={{
                              backgroundColor: status.color,
                              boxShadow:
                                res.status === 'available'
                                  ? `0 0 8px ${status.color}`
                                  : undefined,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Status legend */}
          <div
            className="flex items-center gap-4 px-4 py-2.5 border-t shrink-0"
            style={{
              borderColor: 'rgba(239, 233, 223, 0.1)',
              background: 'rgba(13, 11, 9, 0.55)',
            }}
          >
            {(['available', 'reserved', 'sold'] as const).map((key) => (
              <span key={key} className="flex items-center gap-1.5 label-tracked" style={{ fontSize: '9px', color: 'var(--muted)' }}>
                <span
                  className="w-[6px] h-[6px] rounded-full"
                  style={{ backgroundColor: STATUS_META[key].color }}
                />
                {STATUS_META[key].upper}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

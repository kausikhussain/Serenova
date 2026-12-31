import { useEffect, useState } from 'react';
import { STATUS_META } from '../config/design-tokens';
import { getResidence } from '../data/property';
import { useExperienceStore } from '../store/experience-store';

/**
 * Floating dark hover card matching 05-choose-a-floor.jpg.
 * Follows the projected screen coordinate of the hovered tower slab while staying safely inside viewport margins.
 */
export interface HoverScreenPos {
  x: number;
  y: number;
  side: 'left' | 'right';
}

export function HoverCard() {
  const view = useExperienceStore((s) => s.view);
  const hoveredResidenceId = useExperienceStore((s) => s.hoveredResidenceId);
  const isFloorListOpen = useExperienceStore((s) => s.isFloorListOpen);
  const isPreloaderDone = useExperienceStore((s) => s.isPreloaderDone);

  const [pos, setPos] = useState<HoverScreenPos>({ x: 1240, y: 420, side: 'right' });

  useEffect(() => {
    const onPos = (e: Event) => {
      const detail = (e as CustomEvent<HoverScreenPos>).detail;
      if (detail) setPos(detail);
    };
    window.addEventListener('premier:hover-pos', onPos);
    return () => window.removeEventListener('premier:hover-pos', onPos);
  }, []);

  if (view !== 'tower' || !hoveredResidenceId || isFloorListOpen || !isPreloaderDone) {
    return null;
  }

  const res = getResidence(hoveredResidenceId);
  if (!res) return null;

  const status = STATUS_META[res.status];
  const cardW = 264;
  const cardH = 220;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1920;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 1080;

  let left = pos.side === 'right' ? pos.x + 28 : pos.x - cardW - 28;
  if (left + cardW > vw - 24) left = pos.x - cardW - 28;
  if (left < 24) left = Math.min(vw - cardW - 24, pos.x + 28);
  left = Math.max(20, Math.min(vw - cardW - 20, left));

  const top = Math.max(110, Math.min(vh - cardH - 110, pos.y - cardH * 0.45));

  return (
    <div
      aria-hidden="true"
      className="fixed z-25 pointer-events-none hidden md:block"
      style={{
        left: `${Math.round(left)}px`,
        top: `${Math.round(top)}px`,
        width: `${cardW}px`,
        transition: 'left 110ms ease-out, top 110ms ease-out',
      }}
    >
      <div className="glass-panel rounded-[18px] p-5 flex flex-col gap-3">
        <span className="label-tracked" style={{ color: 'var(--muted)', fontSize: '9.5px' }}>
          Choose your floor
        </span>

        <div>
          <div
            className="font-serif-display text-[56px] leading-[0.88] font-normal tracking-[-0.02em]"
            style={{ color: 'var(--cream)' }}
          >
            {res.displayLevel}
          </div>
          <div
            className="font-serif-display italic text-[22px] leading-snug mt-1"
            style={{ color: 'rgba(239, 233, 223, 0.88)' }}
          >
            {res.name}
          </div>
        </div>

        <div
          className="pt-3 border-t text-[12.5px] leading-relaxed"
          style={{
            borderColor: 'rgba(239, 233, 223, 0.14)',
            color: 'rgba(239, 233, 223, 0.86)',
          }}
        >
          <div>
            <span className="font-semibold">{res.summaryTag}</span> · {res.interiorArea} m² + balcony
          </div>
          <div style={{ color: 'var(--muted)' }}>
            {Math.round(res.elevation)} m up · {res.bedrooms}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <span
            className="w-[6.5px] h-[6.5px] rounded-full shrink-0"
            style={{
              backgroundColor: status.color,
              boxShadow: res.status === 'available' ? `0 0 8px ${status.color}` : undefined,
            }}
          />
          <span
            className="label-tracked"
            style={{ fontSize: '9.5px', color: 'var(--cream)' }}
          >
            {status.upper} · CLICK TO ENTER
          </span>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { BRAND } from '../config/brand';
import { serializeExperienceToSearch, useExperienceStore } from '../store/experience-store';
import { ErrorBoundary } from './ErrorBoundary';
import { Navigation } from '../ui/Navigation';
import { Preloader } from '../ui/Preloader';
import { FloorPicker } from '../ui/FloorPicker';
import { TimeSlider } from '../ui/TimeSlider';
import { HoverCard } from '../ui/HoverCard';
import { ResidenceCard } from '../ui/ResidenceCard';
import { RoomOverlay } from '../ui/RoomOverlay';
import { ArrivalOverlay } from '../ui/ArrivalOverlay';
import { BookingDialog } from '../ui/BookingDialog';
import { LightTourFallback } from '../ui/LightTourFallback';
import { ExperienceCanvas } from '../scene/ExperienceCanvas';
import { DevDiagnostics } from '../ui/DevDiagnostics';

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

export function App() {
  const view = useExperienceStore((s) => s.view);
  const residenceId = useExperienceStore((s) => s.residenceId);
  const roomId = useExperienceStore((s) => s.roomId);
  const arrivalSpot = useExperienceStore((s) => s.arrivalSpot);
  const timeMinutes = useExperienceStore((s) => s.timeMinutes);
  const isPreloaderDone = useExperienceStore((s) => s.isPreloaderDone);
  const lightTourMode = useExperienceStore((s) => s.lightTourMode);
  const setLightTourMode = useExperienceStore((s) => s.setLightTourMode);
  const setReducedMotion = useExperienceStore((s) => s.setReducedMotion);
  const hydrateFromUrl = useExperienceStore((s) => s.hydrateFromUrl);
  const announcement = useExperienceStore((s) => s.announcement);

  const [webglLost, setWebglLost] = useState(false);

  // Hydrate initial URL deep link (/?unit=13B&room=living&time=19-45) & detect WebGL
  useEffect(() => {
    hydrateFromUrl(window.location.search);
    if (!detectWebGLSupport()) {
      setLightTourMode(true);
    }

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq?.addEventListener?.('change', onMq);

    const onPop = () => hydrateFromUrl(window.location.search);
    window.addEventListener('popstate', onPop);

    return () => {
      mq?.removeEventListener?.('change', onMq);
      window.removeEventListener('popstate', onPop);
    };
  }, [hydrateFromUrl, setLightTourMode, setReducedMotion]);

  // Keep URL query cleanly synchronized without polluting history on slider drag
  useEffect(() => {
    const search = serializeExperienceToSearch({
      view,
      residenceId,
      roomId,
      arrivalSpot,
      timeMinutes,
    });
    const nextUrl = `${window.location.pathname}${search}`;
    if (window.location.search !== search) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [view, residenceId, roomId, arrivalSpot, timeMinutes]);

  const handleContextLost = useCallback(() => {
    setWebglLost(true);
    setLightTourMode(true);
  }, [setLightTourMode]);

  return (
    <ErrorBoundary>
      <div className="relative w-full h-[100dvh] overflow-hidden select-none">
        {/* Live screen-reader status announcements */}
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>

        {/* Continuous 3D world (or honest accessible Light Tour fallback if WebGL unavailable) */}
        {lightTourMode || webglLost ? (
          <LightTourFallback
            reason={
              webglLost
                ? 'The WebGL graphics context was interrupted. You can continue exploring all 33 residences here or retry 3D.'
                : undefined
            }
          />
        ) : (
          <ExperienceCanvas onWebGLContextLost={handleContextLost} />
        )}

        {/* Shared floating white navigation bar & hanging logo */}
        <Navigation />

        {/* Floor chooser & grouped list */}
        <FloorPicker />

        {/* Hover floor preview card (desktop tower view) */}
        <HoverCard />

        {/* Selected residence info panel (desktop left / mobile bottom sheet) */}
        <ResidenceCard />

        {/* Full-screen 360° room viewer overlay */}
        <RoomOverlay />

        {/* Arrival court overlay & thumbnails */}
        <ArrivalOverlay />

        {/* Bottom time-of-day slider (tower & floor views; arrival embeds compact right variant) */}
        {(view === 'tower' || view === 'floor') && <TimeSlider variant="default" />}

        {/* Bottom-left subtle interaction hint in tower view matching 01-hero.jpg */}
        {view === 'tower' && isPreloaderDone && !lightTourMode && (
          <div
            aria-hidden="true"
            className="fixed left-[28px] bottom-[36px] z-20 pointer-events-none hidden lg:flex items-center gap-2 label-tracked"
            style={{ color: 'rgba(239, 233, 223, 0.72)', fontSize: '9.5px' }}
          >
            <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: 'var(--gold)' }} />
            HOVER A FLOOR · CLICK TO STEP INSIDE
            <span className="sr-only">{BRAND.shortConceptNote}</span>
          </div>
        )}

        {/* Private viewing request dialog (over preserved live scene) */}
        <BookingDialog />

        {/* Development-only HUD (excluded from production views) */}
        {import.meta.env.DEV && <DevDiagnostics />}

        {/* Continuous vector logo preloader folding directly into navbar */}
        {!lightTourMode && <Preloader />}
      </div>
    </ErrorBoundary>
  );
}

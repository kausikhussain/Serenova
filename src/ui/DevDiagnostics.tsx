import { useEffect, useState } from 'react';
import { formatTimeMinutes } from '../data/lighting';
import { useExperienceStore } from '../store/experience-store';

interface DiagnosticsSnapshot {
  camPos: number[];
  fov: number;
  opening: {
    activeResId: string | null;
    liftProgress: number;
    glassOpen: number;
    furnitureReveal: number;
  };
  fps: number;
}

/**
 * Development-only spatial & rendering diagnostics overlay (Section 27).
 * Strictly omitted from production bundles via `import.meta.env.DEV`.
 * Toggle in dev mode with Ctrl+Shift+D or `?debug=1`.
 */
export function DevDiagnostics() {
  const [visible, setVisible] = useState<boolean>(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('debug') === '1';
  });

  const state = useExperienceStore();
  const [snap, setSnap] = useState<DiagnosticsSnapshot>({
    camPos: [0, 0, 0],
    fov: 34,
    opening: { activeResId: null, liftProgress: 0, glassOpen: 0, furnitureReveal: 0 },
    fps: 0,
  });

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setVisible((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV || !visible) return;
    let rafId = 0;
    let frames = 0;
    let lastReport = performance.now();

    const tick = () => {
      frames++;
      const now = performance.now();
      if (now - lastReport >= 500) {
        const fps = Math.round((frames * 1000) / (now - lastReport));
        frames = 0;
        lastReport = now;
        const dbg = (window as unknown as {
          __PREMIER_DEBUG__?: {
            getCamera: () => { pos: number[]; fov: number };
            getOpening: () => DiagnosticsSnapshot['opening'];
          };
        }).__PREMIER_DEBUG__;
        const cam = dbg?.getCamera?.() ?? { pos: [0, 0, 0], fov: 34 };
        const opening = dbg?.getOpening?.() ?? {
          activeResId: null,
          liftProgress: 0,
          glassOpen: 0,
          furnitureReveal: 0,
        };
        setSnap({ camPos: cam.pos, fov: Number(cam.fov.toFixed(1)), opening, fps });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  if (!import.meta.env.DEV || !visible) return null;

  return (
    <aside
      aria-label="Developer diagnostics"
      className="fixed right-4 top-[92px] z-[80] pointer-events-auto rounded-xl p-3.5 text-[11px] font-mono leading-relaxed w-[268px]"
      style={{
        background: 'rgba(10, 12, 16, 0.88)',
        border: '1px solid rgba(216, 185, 138, 0.35)',
        color: '#efe9df',
      }}
    >
      <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-white/10">
        <span style={{ color: '#d8b98a' }}>DEV DIAGNOSTICS</span>
        <button
          type="button"
          onClick={() => setVisible(false)}
          className="cursor-pointer opacity-75 hover:opacity-100"
        >
          [×]
        </button>
      </div>
      <div>view: {state.view} | tower: {state.tower}</div>
      <div>unit: {state.residenceId ?? 'none'} | room: {state.roomId ?? 'none'}</div>
      <div>arrival: {state.arrivalSpot} | seq: #{state.requestSeq}</div>
      <div>time: {formatTimeMinutes(state.timeMinutes)} ({Math.round(state.timeMinutes)}m)</div>
      <div>transition: {state.isTransitioning ? 'active' : 'idle'} | fps: {snap.fps}</div>
      <div>cam: [{snap.camPos.join(', ')}] fov {snap.fov}°</div>
      <div>
        open: {snap.opening.activeResId ?? '-'} L:{snap.opening.liftProgress.toFixed(2)} G:
        {snap.opening.glassOpen.toFixed(2)} F:{snap.opening.furnitureReveal.toFixed(2)}
      </div>
      <div>quality: {state.qualityTier} | reduced: {String(state.reducedMotion)}</div>
    </aside>
  );
}

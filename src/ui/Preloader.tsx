import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { COLORS } from '../config/design-tokens';
import { useExperienceStore } from '../store/experience-store';
import { PremierLogo } from './PremierLogo';
import { buildNavSilhouettePath, lerpNavRect, type NavBarRect } from '../utils/sharedNavOutline';

const SESSION_FLAG = 'premier_preloader_seen_v1';

/**
 * White full-screen preloader matching 02-preloader.jpg:
 * 1. A single gold tile drops softly, turns, and splits into four window panes.
 * 2. The view pulls back as the navy double-peak roof, gold wing, and chimney draw in.
 * 3. The serif wordmark and spaced subtitle rise cleanly.
 * 4. Window panes cycle subtly ONLY while assets are genuinely loading (with 4s safety timeout).
 * 5. The white canvas morphs directly into the exact measured navbar silhouette while
 *    the same SVG logo flies straight into the nav slot — zero swap or flash.
 */
export function Preloader() {
  const isLoaded = useExperienceStore((s) => s.isLoaded);
  const reducedMotion = useExperienceStore((s) => s.reducedMotion);
  const setPreloaderDone = useExperienceStore((s) => s.setPreloaderDone);

  const [shouldShow, setShouldShow] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    try {
      if (sessionStorage.getItem(SESSION_FLAG) === '1') return false;
    } catch {
      // Ignore storage access errors in private contexts
    }
    return true;
  });

  const [introComplete, setIntroComplete] = useState(false);
  const [forceReady, setForceReady] = useState(false);

  const overlayRef = useRef<HTMLDivElement>(null);
  const whitePathRef = useRef<SVGPathElement>(null);
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const logoSvgRef = useRef<SVGSVGElement>(null);
  const bgSvgRef = useRef<SVGSVGElement>(null);

  // Skip immediately on reduced motion or repeat visits
  useEffect(() => {
    if (!shouldShow || reducedMotion) {
      setShouldShow(false);
      setPreloaderDone(true);
    }
  }, [shouldShow, reducedMotion, setPreloaderDone]);

  // Safety timeout: never trap visitor indefinitely even on slow/stalled WebGL
  useEffect(() => {
    if (!shouldShow) return;
    const t = window.setTimeout(() => setForceReady(true), 4200);
    return () => window.clearTimeout(t);
  }, [shouldShow]);

  // Stage 1-3: Logo builds itself on pure white canvas
  useLayoutEffect(() => {
    if (!shouldShow || !logoSvgRef.current || !logoWrapRef.current) return;
    const svg = logoSvgRef.current;
    const q = (part: string) => svg.querySelector<SVGElement>(`[data-logo-part="${part}"]`);

    const p0 = q('pane-0');
    const p1 = q('pane-1');
    const p2 = q('pane-2');
    const p3 = q('pane-3');
    const navyRoof = q('navy-roof');
    const navyShadow = q('navy-roof-shadow');
    const goldWing = q('gold-wing');
    const chimney = q('chimney');
    const chimneyCap = q('chimney-cap');
    const wordmark = q('wordmark');
    const subtitleGroup = q('subtitle-group');
    const wrap = logoWrapRef.current;

    const tl = gsap.timeline({
      onComplete: () => setIntroComplete(true),
    });

    // Initial close-up framing on the single dropping gold tile
    gsap.set(wrap, { scale: 2.35, y: 12, transformOrigin: 'center center' });
    gsap.set([p1, p2, p3], { opacity: 0, scale: 0.72, transformOrigin: 'center center' });
    gsap.set(p0, {
      y: -48,
      x: 5,
      rotation: -16,
      scale: 1.9,
      opacity: 1,
      transformOrigin: 'center center',
    });
    gsap.set([navyRoof, navyShadow, goldWing, chimney, chimneyCap], {
      opacity: 0,
      y: -8,
      scaleY: 0.6,
      transformOrigin: 'center bottom',
    });
    gsap.set(wordmark, { opacity: 0, y: 18 });
    gsap.set(subtitleGroup, { opacity: 0, y: 10 });

    // 1. Gold tile drops, rotates softly, splits into four window panes
    tl.to(p0, { y: 4.5, rotation: 6, duration: 0.48, ease: 'power3.out' })
      .to(p0, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.34, ease: 'power3.inOut' })
      .to(
        [p1, p2, p3],
        {
          opacity: 1,
          scale: 1,
          duration: 0.28,
          stagger: 0.05,
          ease: 'power3.out',
        },
        '-=0.22',
      )
      // 2. Pull back as the navy roof & gold gable + chimney paint around the window
      .to(wrap, { scale: 1.0, y: 0, duration: 0.56, ease: 'power3.inOut' }, '-=0.06')
      .to(
        [navyRoof, navyShadow],
        { opacity: 1, y: 0, scaleY: 1, duration: 0.42, ease: 'power3.out' },
        '-=0.4',
      )
      .to(
        [goldWing, chimney, chimneyCap],
        { opacity: 1, y: 0, scaleY: 1, duration: 0.38, stagger: 0.05, ease: 'power3.out' },
        '-=0.28',
      )
      // 3. Wordmark and subtitle rise into place
      .to(wordmark, { opacity: 1, y: 0, duration: 0.42, ease: 'power3.out' }, '-=0.24')
      .to(subtitleGroup, { opacity: 1, y: 0, duration: 0.32, ease: 'power3.out' }, '-=0.22');

    return () => {
      tl.kill();
    };
  }, [shouldShow]);

  // Subtle pane cycling ONLY while still genuinely loading after intro ends
  useEffect(() => {
    if (!shouldShow || !introComplete || isLoaded || forceReady || !logoSvgRef.current) return;
    const svg = logoSvgRef.current;
    const panes = ['pane-0', 'pane-1', 'pane-3', 'pane-2'].map((name) =>
      svg.querySelector<SVGElement>(`[data-logo-part="${name}"]`),
    );
    const tl = gsap.timeline({ repeat: -1 });
    panes.forEach((pane, idx) => {
      if (!pane) return;
      tl.to(pane, { opacity: 0.36, duration: 0.24, ease: 'sine.inOut' }, idx * 0.14).to(
        pane,
        { opacity: 1, duration: 0.28, ease: 'sine.inOut' },
        idx * 0.14 + 0.18,
      );
    });
    return () => {
      tl.kill();
      panes.forEach((p) => p && gsap.set(p, { opacity: 1 }));
    };
  }, [shouldShow, introComplete, isLoaded, forceReady]);

  // Stage 4: Fold white canvas directly into the exact measured nav bar outline & fly logo into slot
  useEffect(() => {
    if (!shouldShow || !introComplete || (!isLoaded && !forceReady)) return;
    const whitePath = whitePathRef.current;
    const logoWrap = logoWrapRef.current;
    const bgSvg = bgSvgRef.current;
    if (!whitePath || !logoWrap || !bgSvg) {
      setPreloaderDone(true);
      setShouldShow(false);
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    bgSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);

    const navEl = document.getElementById('premier-main-nav');
    const logoSlotEl = document.getElementById('premier-nav-logo-slot');

    const isMobile = vw < 768;
    const navRect = navEl?.getBoundingClientRect();
    const targetNav: NavBarRect = navRect && navRect.width > 80
      ? {
          left: navRect.left,
          top: navRect.top,
          width: navRect.width,
          height: navRect.height,
          radius: isMobile ? 22 : 20,
          signWidth: isMobile ? 116 : 168,
          signDip: isMobile ? 18 : 26,
          shoulderWidth: isMobile ? 22 : 34,
        }
      : {
          left: (vw - Math.min(900, vw - 48)) * 0.5,
          top: 14,
          width: Math.min(900, vw - 48),
          height: isMobile ? 54 : 62,
          radius: 20,
          signWidth: isMobile ? 116 : 168,
          signDip: isMobile ? 18 : 26,
          shoulderWidth: isMobile ? 22 : 34,
        };

    const fullRect: NavBarRect = {
      left: -40,
      top: -40,
      width: vw + 80,
      height: vh + 80,
      radius: 0,
      signWidth: 0,
      signDip: 0,
      shoulderWidth: 0,
    };

    const wrapRect = logoWrap.getBoundingClientRect();
    const slotRect = logoSlotEl?.getBoundingClientRect();
    const targetCenterX = slotRect ? slotRect.left + slotRect.width * 0.5 : vw * 0.5;
    const targetCenterY = slotRect ? slotRect.top + slotRect.height * 0.5 : targetNav.top + targetNav.height * 0.5 + 8;
    const targetScale = slotRect
      ? Math.max(0.32, Math.min(1, (isMobile ? 98 : 142) / Math.max(1, wrapRect.width)))
      : 0.45;
    const currentCenterX = wrapRect.left + wrapRect.width * 0.5;
    const currentCenterY = wrapRect.top + wrapRect.height * 0.5;

    const morph = { t: 0 };
    whitePath.setAttribute('d', buildNavSilhouettePath(fullRect));

    const tl = gsap.timeline({
      onComplete: () => {
        try {
          sessionStorage.setItem(SESSION_FLAG, '1');
        } catch {
          // Ignore storage errors
        }
        setPreloaderDone(true);
        // Wait two animation frames after revealing the real navbar before removing overlay
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setShouldShow(false);
          });
        });
      },
    });

    tl.to(morph, {
      t: 1,
      duration: 0.72,
      ease: 'power3.inOut',
      onUpdate: () => {
        const cur = lerpNavRect(fullRect, targetNav, morph.t);
        whitePath.setAttribute('d', buildNavSilhouettePath(cur));
      },
    }).to(
      logoWrap,
      {
        x: targetCenterX - currentCenterX,
        y: targetCenterY - currentCenterY,
        scale: targetScale,
        duration: 0.72,
        ease: 'power3.inOut',
      },
      '<',
    );

    return () => {
      tl.kill();
    };
  }, [shouldShow, introComplete, isLoaded, forceReady, setPreloaderDone]);

  if (!shouldShow) return null;

  return (
    <div
      ref={overlayRef}
      role="status"
      aria-live="polite"
      aria-label="Loading Premier Real Estate 3D experience"
      className="fixed inset-0 z-[90] flex items-center justify-center pointer-events-auto"
    >
      {/* White backdrop path that morphs seamlessly into the real nav silhouette */}
      <svg
        ref={bgSvgRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
      >
        <path
          ref={whitePathRef}
          fill={COLORS.white}
          d="M 0 0 L 1920 0 L 1920 1080 L 0 1080 Z"
        />
      </svg>

      {/* Centered vector Premier logo (flies continuously into navbar slot) */}
      <div
        ref={logoWrapRef}
        className="relative z-10 pointer-events-none"
        style={{ width: 'min(320px, 66vw)' }}
      >
        <PremierLogo ref={logoSvgRef} style={{ width: '100%', height: 'auto' }} />
      </div>
    </div>
  );
}

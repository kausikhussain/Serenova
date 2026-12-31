import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { BRAND } from '../config/brand';
import { COLORS } from '../config/design-tokens';
import { useExperienceStore } from '../store/experience-store';
import { PremierLogo } from './PremierLogo';
import { buildNavSilhouettePath } from '../utils/sharedNavOutline';

type ActiveTab = 'residences' | 'penthouse' | 'arrival';

export function Navigation() {
  const view = useExperienceStore((s) => s.view);
  const residenceId = useExperienceStore((s) => s.residenceId);
  const reducedMotion = useExperienceStore((s) => s.reducedMotion);
  const isPreloaderDone = useExperienceStore((s) => s.isPreloaderDone);
  const selectTowerOverview = useExperienceStore((s) => s.selectTowerOverview);
  const selectPenthouse = useExperienceStore((s) => s.selectPenthouse);
  const enterArrival = useExperienceStore((s) => s.enterArrival);
  const openBooking = useExperienceStore((s) => s.openBooking);

  const isPenthouseActive =
    (view === 'floor' || view === 'room') && residenceId === 'PH20';

  const activeTab: ActiveTab =
    view === 'arrival'
      ? 'arrival'
      : isPenthouseActive
        ? 'penthouse'
        : 'residences';

  const [hoveredTab, setHoveredTab] = useState<ActiveTab | null>(null);
  const visualTab: ActiveTab = hoveredTab ?? activeTab;

  const navContainerRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<Partial<Record<ActiveTab, HTMLButtonElement | null>>>({});
  const roofRef = useRef<HTMLDivElement>(null);
  const roofLinePathRef = useRef<SVGPathElement>(null);
  const chimneyRef = useRef<SVGRectElement>(null);
  const [navBounds, setNavBounds] = useState<{ w: number; h: number }>({ w: 900, h: 62 });
  const prevTabRef = useRef<ActiveTab>(visualTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useLayoutEffect(() => {
    const el = navContainerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setNavBounds({ w: Math.round(rect.width), h: Math.round(rect.height) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isMobile]);

  const silhouettePath = useMemo(() => {
    const signWidth = isMobile ? 116 : 168;
    const signDip = isMobile ? 18 : 26;
    const shoulderWidth = isMobile ? 22 : 34;
    return buildNavSilhouettePath({
      left: 0,
      top: 0,
      width: navBounds.w,
      height: navBounds.h,
      radius: isMobile ? 22 : 20,
      signWidth,
      signDip,
      shoulderWidth,
    });
  }, [navBounds, isMobile]);

  // Animate the gold roof indicator: flatten → slide → rise → chimney last
  useLayoutEffect(() => {
    const container = navContainerRef.current;
    const roof = roofRef.current;
    const targetBtn = tabRefs.current[visualTab];
    const linePath = roofLinePathRef.current;
    const chimney = chimneyRef.current;
    if (!container || !roof || !targetBtn || !linePath || !chimney) return;

    const cRect = container.getBoundingClientRect();
    const bRect = targetBtn.getBoundingClientRect();
    const targetX = bRect.left - cRect.left + bRect.width * 0.5 - 32;
    const targetY = Math.max(4, bRect.top - cRect.top - 10);

    const peakedD = 'M 2 10 L 32 2 L 62 10';
    const flatD = 'M 2 10 L 32 10 L 62 10';

    if (reducedMotion || prevTabRef.current === visualTab) {
      gsap.set(roof, { x: targetX, y: targetY, opacity: 1 });
      linePath.setAttribute('d', peakedD);
      gsap.set(chimney, { scaleY: 1, opacity: 1, transformOrigin: 'center bottom' });
      prevTabRef.current = visualTab;
      return;
    }

    prevTabRef.current = visualTab;
    gsap.killTweensOf([roof, linePath, chimney]);
    const morphState = { fold: 1 };

    const applyFold = (f: number) => {
      const peakY = 10 - 8 * f;
      linePath.setAttribute('d', `M 2 10 L 32 ${peakY.toFixed(2)} L 62 10`);
    };

    const tl = gsap.timeline();
    tl.to(chimney, { scaleY: 0, opacity: 0, duration: 0.08, ease: 'power2.in' })
      .to(
        morphState,
        {
          fold: 0,
          duration: 0.1,
          ease: 'power2.in',
          onUpdate: () => applyFold(morphState.fold),
        },
        '<',
      )
      .to(roof, { x: targetX, y: targetY, duration: 0.28, ease: 'power3.out' })
      .to(
        morphState,
        {
          fold: 1,
          duration: 0.18,
          ease: 'power3.out',
          onUpdate: () => applyFold(morphState.fold),
        },
        '-=0.06',
      )
      .to(
        chimney,
        {
          scaleY: 1,
          opacity: 1,
          duration: 0.14,
          ease: 'power3.out',
          transformOrigin: 'center bottom',
        },
        '-=0.04',
      );

    return () => {
      tl.kill();
      linePath.setAttribute('d', flatD);
      applyFold(1);
    };
  }, [visualTab, navBounds, isMobile, reducedMotion]);

  return (
    <header
      className="fixed inset-x-0 top-0 z-40 pointer-events-none flex justify-center"
      style={{
        paddingTop: `calc(var(--safe-top) + ${isMobile ? '10px' : '14px'})`,
        paddingLeft: 'calc(var(--safe-left) + 12px)',
        paddingRight: 'calc(var(--safe-right) + 12px)',
        opacity: isPreloaderDone ? 1 : 0,
        transition: reducedMotion ? 'none' : 'opacity 220ms ease',
      }}
    >
      <nav
        ref={navContainerRef}
        id="premier-main-nav"
        aria-label="Primary navigation"
        onMouseLeave={() => setHoveredTab(null)}
        className="pointer-events-auto relative flex items-center justify-between"
        style={{
          width: isMobile ? '100%' : 'min(900px, calc(100vw - 48px))',
          maxWidth: isMobile ? '460px' : '900px',
          height: isMobile ? '54px' : '62px',
          paddingLeft: isMobile ? '12px' : '46px',
          paddingRight: isMobile ? '8px' : '14px',
        }}
      >
        {/* Shared SVG white silhouette with soft hanging logo shoulders */}
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${navBounds.w} ${navBounds.h + 30}`}
          className="absolute inset-0 pointer-events-none"
          style={{
            width: '100%',
            height: `${navBounds.h + 30}px`,
            overflow: 'visible',
            filter: 'drop-shadow(0 12px 28px rgba(8, 14, 28, 0.22)) drop-shadow(0 2px 5px rgba(8, 14, 28, 0.1))',
          }}
        >
          <path d={silhouettePath} fill={COLORS.white} />
        </svg>

        {/* Animated gold roof indicator above active/hovered tab */}
        {!isMobile && (
          <div
            ref={roofRef}
            aria-hidden="true"
            className="absolute left-0 top-0 pointer-events-none"
            style={{ width: '64px', height: '12px', zIndex: 3 }}
          >
            <svg viewBox="0 0 64 12" width="64" height="12" fill="none">
              <path
                ref={roofLinePathRef}
                d="M 2 10 L 32 2 L 62 10"
                stroke={COLORS.logoGold}
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                ref={chimneyRef}
                x="41"
                y="2.6"
                width="3.2"
                height="4.6"
                rx="0.5"
                fill={COLORS.logoGold}
              />
            </svg>
          </div>
        )}

        {/* Left links */}
        <div
          className="relative z-10 flex items-center"
          style={{ gap: isMobile ? '4px' : '54px' }}
        >
          {!isMobile && (
            <button
              ref={(el) => {
                tabRefs.current.residences = el;
              }}
              type="button"
              onMouseEnter={() => setHoveredTab('residences')}
              onFocus={() => setHoveredTab('residences')}
              onBlur={() => setHoveredTab(null)}
              onClick={() => selectTowerOverview()}
              aria-current={activeTab === 'residences' ? 'page' : undefined}
              className="relative cursor-pointer px-2 py-2 text-[14.5px] font-medium tracking-[0.01em] transition-colors whitespace-nowrap"
              style={{
                color:
                  activeTab === 'residences'
                    ? COLORS.logoNavy
                    : 'rgba(10, 28, 58, 0.78)',
              }}
            >
              {BRAND.nav.residences}
            </button>
          )}

          <button
            ref={(el) => {
              tabRefs.current.penthouse = el;
            }}
            type="button"
            onMouseEnter={() => setHoveredTab('penthouse')}
            onFocus={() => setHoveredTab('penthouse')}
            onBlur={() => setHoveredTab(null)}
            onClick={() => {
              setMobileMenuOpen(false);
              selectPenthouse();
            }}
            aria-current={activeTab === 'penthouse' ? 'page' : undefined}
            className="relative cursor-pointer px-2 py-2 text-[13px] md:text-[14.5px] font-medium tracking-[0.01em] transition-colors whitespace-nowrap min-h-[44px] flex items-center"
            style={{
              color:
                activeTab === 'penthouse'
                  ? COLORS.logoNavy
                  : 'rgba(10, 28, 58, 0.78)',
            }}
          >
            {BRAND.nav.penthouse}
          </button>
        </div>

        {/* Center hanging logo button — returns home */}
        <button
          id="premier-nav-logo-slot"
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            selectTowerOverview();
          }}
          aria-label="Premier Real Estate — return to twin towers overview"
          className="absolute left-1/2 -translate-x-1/2 z-20 cursor-pointer flex items-center justify-center focus-visible:rounded-xl"
          style={{
            top: isMobile ? '2px' : '4px',
            width: isMobile ? '108px' : '156px',
            height: isMobile ? '66px' : '78px',
          }}
        >
          <PremierLogo
            compact={isMobile}
            style={{
              width: isMobile ? '98px' : '142px',
              height: 'auto',
            }}
          />
        </button>

        {/* Right links + Book CTA */}
        <div
          className="relative z-10 flex items-center"
          style={{ gap: isMobile ? '6px' : '46px' }}
        >
          <button
            ref={(el) => {
              tabRefs.current.arrival = el;
            }}
            type="button"
            onMouseEnter={() => setHoveredTab('arrival')}
            onFocus={() => setHoveredTab('arrival')}
            onBlur={() => setHoveredTab(null)}
            onClick={() => {
              setMobileMenuOpen(false);
              enterArrival('fountain');
            }}
            aria-current={activeTab === 'arrival' ? 'page' : undefined}
            className="relative cursor-pointer px-2 py-2 text-[13px] md:text-[14.5px] font-medium tracking-[0.01em] transition-colors whitespace-nowrap min-h-[44px] flex items-center"
            style={{
              color:
                activeTab === 'arrival'
                  ? COLORS.logoNavy
                  : 'rgba(10, 28, 58, 0.78)',
            }}
          >
            {isMobile && activeTab === 'arrival' && (
              <span
                aria-hidden="true"
                className="absolute left-1/2 -translate-x-1/2 top-1 w-9 h-1.5 rounded-t-full border-t-[1.5px] border-x-[1.5px]"
                style={{ borderColor: COLORS.logoGold, opacity: 0.9 }}
              />
            )}
            {BRAND.nav.arrival}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              openBooking();
            }}
            className="cta-book-btn relative cursor-pointer flex items-center gap-3 rounded-full font-medium whitespace-nowrap transition-transform active:scale-[0.98] min-h-[40px]"
            style={{
              background: COLORS.logoNavy,
              color: '#fdfbf7',
              height: isMobile ? '38px' : '44px',
              paddingLeft: isMobile ? '14px' : '20px',
              paddingRight: isMobile ? '14px' : '16px',
              fontSize: isMobile ? '13px' : '14px',
              letterSpacing: '0.01em',
            }}
          >
            <span>{isMobile ? BRAND.nav.bookShort : BRAND.nav.book}</span>
            {!isMobile && (
              <span
                aria-hidden="true"
                className="relative inline-flex items-center justify-center w-[15px] h-[22px] border-l pl-2 ml-0.5"
                style={{ borderColor: 'rgba(216, 185, 138, 0.35)' }}
              >
                <span
                  className="block w-[11px] h-[20px] border rounded-[1px] relative overflow-visible"
                  style={{ borderColor: 'rgba(195, 154, 73, 0.72)' }}
                >
                  <span
                    className="cta-door-leaf absolute inset-0 block rounded-[1px]"
                    style={{
                      background: 'linear-gradient(135deg, rgba(195, 154, 73, 0.25), rgba(10, 28, 58, 0.95))',
                      border: '1px solid rgba(195, 154, 73, 0.78)',
                    }}
                  >
                    <span
                      className="absolute left-[2px] top-1/2 -translate-y-1/2 w-[2px] h-[2px] rounded-full"
                      style={{ background: COLORS.logoGold }}
                    />
                  </span>
                </span>
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Optional mobile quick menu sheet unused when core links fit; kept clean */}
      {mobileMenuOpen && (
        <div className="sr-only" aria-hidden="true" />
      )}
    </header>
  );
}

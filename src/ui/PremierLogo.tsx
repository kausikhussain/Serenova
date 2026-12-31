import type { SVGProps } from 'react';
import { forwardRef } from 'react';
import { COLORS } from '../config/design-tokens';

export interface PremierLogoProps extends SVGProps<SVGSVGElement> {
  compact?: boolean;
  /** Optional class prefixes or data attributes are already attached for GSAP targeting. */
}

/**
 * Original editable vector Premier Real Estate mark.
 * All parts (window panes, navy roof, gold wing, chimney, wordmark, subtitle, flanking rules)
 * are exposed separately so the preloader and navbar share one continuous vector geometry.
 */
export const PremierLogo = forwardRef<SVGSVGElement, PremierLogoProps>(
  ({ compact = false, className, style, ...rest }, ref) => {
    return (
      <svg
        ref={ref}
        viewBox="0 0 240 112"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Premier Real Estate"
        className={className}
        style={{ display: 'block', overflow: 'visible', ...style }}
        {...rest}
      >
        <g data-logo-part="house-group">
          {/* Left secondary peak + main tall gable navy roofline */}
          <path
            data-logo-part="navy-roof"
            d="M27 52.5 L42 46.5 L66.5 29.5 L81.5 39.5 L118 11.5 L154 44 L161 48.5 L147.5 48.5 L118 22.8 L83 51.2 L66.5 39.8 L48 52.5 Z"
            fill={COLORS.logoNavy}
          />
          {/* Subtle navy architectural return on far left */}
          <path
            data-logo-part="navy-roof-shadow"
            d="M52 50 L66.5 40.2 L74 45.2 L66.5 43.2 Z"
            fill={COLORS.logoNavy}
            opacity="0.72"
          />

          {/* Gold right gable wing */}
          <path
            data-logo-part="gold-wing"
            d="M126 17.5 L165 44.5 L186 50.5 L199 52.5 L162.5 52.5 L126 24 Z"
            fill={COLORS.logoGold}
          />
          {/* Gold chimney rising cleanly from right slope */}
          <path
            data-logo-part="chimney"
            d="M148 21.5 L157.5 21.5 L157.5 38 L148 31.2 Z"
            fill={COLORS.logoGold}
          />
          {/* Chimney cap lip */}
          <rect
            data-logo-part="chimney-cap"
            x="146.5"
            y="20.5"
            width="12.5"
            height="2.4"
            rx="0.6"
            fill={COLORS.logoGold}
          />

          {/* Four-pane gold window centered beneath main navy gable */}
          <g data-logo-part="window-group">
            <rect
              data-logo-part="pane-0"
              x="108.8"
              y="33.8"
              width="7.8"
              height="7.6"
              rx="1.2"
              fill={COLORS.logoGold}
            />
            <rect
              data-logo-part="pane-1"
              x="118.4"
              y="33.8"
              width="7.8"
              height="7.6"
              rx="1.2"
              fill={COLORS.logoGold}
            />
            <rect
              data-logo-part="pane-2"
              x="108.8"
              y="43.2"
              width="7.8"
              height="7.6"
              rx="1.2"
              fill={COLORS.logoGold}
            />
            <rect
              data-logo-part="pane-3"
              x="118.4"
              y="43.2"
              width="7.8"
              height="7.6"
              rx="1.2"
              fill={COLORS.logoGold}
            />
          </g>
        </g>

        {/* Wordmark mask group for clean upward rise in preloader */}
        <g data-logo-part="wordmark-group">
          <text
            data-logo-part="wordmark"
            x="120"
            y={compact ? 81 : 82}
            textAnchor="middle"
            fill={COLORS.logoNavy}
            style={{
              fontFamily: '"Cormorant Garamond", Georgia, serif',
              fontSize: compact ? '34px' : '36px',
              fontWeight: 600,
              letterSpacing: '0.075em',
            }}
          >
            PREMIER
          </text>
        </g>

        {/* Subtitle & flanking tapered gold lines */}
        <g data-logo-part="subtitle-group">
          <path
            data-logo-part="line-left"
            d="M42 94.5 L73 94 L73 95.3 L42 94.9 Z"
            fill={COLORS.logoGold}
            opacity="0.88"
          />
          <text
            data-logo-part="subtitle"
            x="120"
            y="98.2"
            textAnchor="middle"
            fill={COLORS.logoNavy}
            style={{
              fontFamily: '"Inter", sans-serif',
              fontSize: '10.6px',
              fontWeight: 500,
              letterSpacing: '0.26em',
            }}
          >
            REAL ESTATE
          </text>
          <path
            data-logo-part="line-right"
            d="M167 94 L198 94.5 L198 94.9 L167 95.3 Z"
            fill={COLORS.logoGold}
            opacity="0.88"
          />
        </g>
      </svg>
    );
  },
);

PremierLogo.displayName = 'PremierLogo';

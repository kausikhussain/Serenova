export interface NavBarRect {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
  signWidth: number;
  signDip: number;
  shoulderWidth: number;
}

/**
 * Single parametric SVG outline function shared between the floating white navbar
 * shoulders and the closing preloader morph, ensuring zero visual jump or logo swap.
 */
export function buildNavSilhouettePath(r: NavBarRect): string {
  const { left, top, width, height, radius, signWidth, signDip, shoulderWidth } = r;
  const right = left + width;
  const bottom = top + height;
  const cx = left + width * 0.5;
  const sLeft = cx - signWidth * 0.5;
  const sRight = cx + signWidth * 0.5;
  const shLeft = Math.max(left + radius, sLeft - shoulderWidth);
  const shRight = Math.min(right - radius, sRight + shoulderWidth);
  const dipBottom = bottom + signDip;
  const sRad = Math.min(18, signDip * 0.72, signWidth * 0.16);
  const rad = Math.min(radius, height * 0.5);

  return [
    `M ${left + rad} ${top}`,
    `L ${right - rad} ${top}`,
    `Q ${right} ${top} ${right} ${top + rad}`,
    `L ${right} ${bottom - rad}`,
    `Q ${right} ${bottom} ${right - rad} ${bottom}`,
    `L ${shRight} ${bottom}`,
    `C ${sRight + shoulderWidth * 0.4} ${bottom}, ${sRight + shoulderWidth * 0.25} ${dipBottom}, ${sRight - sRad} ${dipBottom}`,
    `L ${sLeft + sRad} ${dipBottom}`,
    `C ${sLeft - shoulderWidth * 0.25} ${dipBottom}, ${sLeft - shoulderWidth * 0.4} ${bottom}, ${shLeft} ${bottom}`,
    `L ${left + rad} ${bottom}`,
    `Q ${left} ${bottom} ${left} ${bottom - rad}`,
    `L ${left} ${top + rad}`,
    `Q ${left} ${top} ${left + rad} ${top}`,
    'Z',
  ].join(' ');
}

export function lerpNavRect(a: NavBarRect, b: NavBarRect, t: number): NavBarRect {
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    left: mix(a.left, b.left),
    top: mix(a.top, b.top),
    width: mix(a.width, b.width),
    height: mix(a.height, b.height),
    radius: mix(a.radius, b.radius),
    signWidth: mix(a.signWidth, b.signWidth),
    signDip: mix(a.signDip, b.signDip),
    shoulderWidth: mix(a.shoulderWidth, b.shoulderWidth),
  };
}

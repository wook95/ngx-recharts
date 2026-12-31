/**
 * Polar coordinate utilities
 */

export interface PolarPoint {
  x: number;
  y: number;
}

/**
 * Convert polar coordinates to cartesian coordinates.
 * Angles are degrees as in recharts: 0 points to the right and they grow counterclockwise.
 */
export function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angle: number
): PolarPoint {
  const radian = (-angle * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(radian),
    y: cy + radius * Math.sin(radian)
  };
}

/**
 * Get the sign of a number
 */
export function mathSign(value: number): number {
  return value === 0 ? 0 : value > 0 ? 1 : -1;
}

/**
 * Calculate delta angle between start and end angles
 */
export function getDeltaAngle(startAngle: number, endAngle: number): number {
  const sign = mathSign(endAngle - startAngle);
  const deltaAngle = Math.min(Math.abs(endAngle - startAngle), 360);
  return sign * deltaAngle;
}

/** '50%' of the total or the number itself, the fallback for anything else */
export function resolvePercent(value: number | string | undefined, total: number, fallback: number): number {
  if (typeof value === 'number') return isNaN(value) ? fallback : value;
  const number = parseFloat(value ?? '');
  if (isNaN(number)) return fallback;
  return value!.trim().endsWith('%') ? (total * number) / 100 : number;
}

/**
 * Center and radii of a polar chart, measured from its plot area.
 * The center is a place in the whole chart, the radii are percent of the largest circle that fits the plot area.
 */
export function polarView(
  given: { cx: number | string; cy: number | string; innerRadius: number | string; outerRadius: number | string },
  chart: { width: number; height: number },
  offset: { top: number; right: number; bottom: number; left: number },
) {
  const maxRadius = Math.max(0, Math.min(chart.width - offset.left - offset.right, chart.height - offset.top - offset.bottom)) / 2;
  return {
    cx: resolvePercent(given.cx, chart.width, chart.width / 2) - offset.left,
    cy: resolvePercent(given.cy, chart.height, chart.height / 2) - offset.top,
    innerRadius: resolvePercent(given.innerRadius, maxRadius, 0),
    outerRadius: resolvePercent(given.outerRadius, maxRadius, maxRadius * 0.8),
  };
}

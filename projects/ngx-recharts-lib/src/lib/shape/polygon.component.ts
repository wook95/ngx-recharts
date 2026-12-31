import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

interface Point {
  x: number;
  y: number;
}

@Component({
  selector: 'svg:g[ngx-polygon]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hasBaseLinePoints()) {
      <svg:path
        [attr.d]="areaPathData()"
        [attr.fill]="fill()"
        [attr.fill-opacity]="fillOpacity()"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="strokeWidth()"
        [class]="className()"
        [style]="animationStyle()" />
    } @else {
      <svg:path
        [attr.d]="pathData()"
        [attr.fill]="fill()"
        [attr.fill-opacity]="fillOpacity()"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="strokeWidth()"
        [class]="className()"
        [style]="animationStyle()" />
    }
  `,
})
export class PolygonComponent {
  points = input<Point[]>([]);
  baseLinePoints = input<Point[] | undefined>(undefined);
  connectNulls = input<boolean>(false);
  fill = input<string>('none');
  fillOpacity = input<number>(1);
  stroke = input<string>('#333');
  strokeWidth = input<number>(1);
  className = input<string>('');

  // Animation inputs
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(300);
  animationEasing = input<string>('ease');

  animationStyle = computed(() => {
    if (!this.isAnimationActive()) return {};
    const delay = `${this.animationBegin()}ms`;
    const duration = `${this.animationDuration()}ms`;
    const easing = this.animationEasing();
    return { transition: `all ${duration} ${easing} ${delay}` };
  });

  hasBaseLinePoints = computed(() => {
    const base = this.baseLinePoints();
    return base !== undefined && base.length > 0;
  });

  /** Path for plain polygon (outline or filled without baseline). */
  pathData = computed(() => (this.points().length ? polygonPath(this.points(), this.connectNulls()) : ''));

  /** Path for filled area between points and baseLinePoints. */
  areaPathData = computed(() => {
    const base = this.baseLinePoints();
    if (!this.points().length || !base?.length) return '';
    return `${this.pathData().replace(/Z$/, '')}L${polygonPath([...base].reverse(), this.connectNulls()).slice(1)}`;
  });
}

/** Closed line through the points. A missing one leaves a gap, unless the gaps are connected. */
export function polygonPath(points: { x: number; y: number }[], connectNulls: boolean): string {
  const isDrawn = (point?: { x: number }) => !!point && !isNaN(point.x);
  let parts: { x: number; y: number }[][] = [[]];
  for (const point of points) {
    if (isDrawn(point)) parts[parts.length - 1].push(point);
    else if (parts[parts.length - 1].length) parts.push([]);
  }
  if (isDrawn(points[0])) parts[parts.length - 1].push(points[0]);
  if (!parts[parts.length - 1].length) parts = parts.slice(0, -1);
  if (connectNulls) parts = [parts.flat()];
  const path = parts.map(part => (part.length ? `M${part.map(({ x, y }) => `${x},${y}`).join('L')}` : '')).join('');
  return parts.length === 1 ? `${path}Z` : path;
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { mathSign, polarToCartesian, resolvePercent } from '../util/polar-utils';

@Component({
  selector: 'svg:g[ngx-sector]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isRenderable()) {
      <svg:path
        [attr.d]="pathData()"
        [attr.transform]="transform()"
        [attr.fill]="fill()"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="strokeWidth()"
        [attr.opacity]="opacity()"
        [class]="className()"
        [style]="animationStyle()"
        (click)="sectorClick.emit($event)"
        (mousedown)="sectorMouseDown.emit($event)"
        (mouseup)="sectorMouseUp.emit($event)"
        (mousemove)="sectorMouseMove.emit($event)"
        (mouseover)="sectorMouseOver.emit($event)"
        (mouseout)="sectorMouseOut.emit($event)"
        (mouseenter)="sectorMouseEnter.emit($event)"
        (mouseleave)="sectorMouseLeave.emit($event)" />
    }
  `,
})
export class SectorComponent {
  cx = input<number>(0);
  cy = input<number>(0);
  innerRadius = input<number>(0);
  outerRadius = input.required<number>();
  /** Degrees, 0 points to the right and they grow counterclockwise */
  startAngle = input<number>(0);
  endAngle = input<number>(0);
  /** Pixels, or percent of the thickness */
  cornerRadius = input<number | string>(0);
  /** Rounds corners outwards instead of inwards */
  cornerIsExternal = input<boolean>(false);
  forceCornerRadius = input<boolean>(false);
  fill = input<string>('#ccc');
  stroke = input<string>('none');
  strokeWidth = input<number>(1);
  opacity = input<number | undefined>(undefined);
  className = input<string>('');

  sectorClick = output<MouseEvent>();
  sectorMouseDown = output<MouseEvent>();
  sectorMouseUp = output<MouseEvent>();
  sectorMouseMove = output<MouseEvent>();
  sectorMouseOver = output<MouseEvent>();
  sectorMouseOut = output<MouseEvent>();
  sectorMouseEnter = output<MouseEvent>();
  sectorMouseLeave = output<MouseEvent>();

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

  isRenderable = computed(() => {
    return this.outerRadius() >= this.innerRadius()
      && this.startAngle() !== this.endAngle();
  });

  transform = computed(() => `translate(${this.cx()}, ${this.cy()})`);

  pathData = computed(() => {
    const outerRadius = this.outerRadius();
    const innerRadius = this.innerRadius();
    const startAngle = this.startAngle();
    const endAngle = this.endAngle();
    const cornerRadius = this.cornerRadius();

    if (![outerRadius, innerRadius, startAngle, endAngle].every(Number.isFinite)
      || outerRadius <= 0
      || innerRadius < 0
      || outerRadius < innerRadius) {
      return '';
    }

    const thickness = outerRadius - innerRadius;
    const corner = Math.min(resolvePercent(cornerRadius, thickness, 0), thickness / 2);
    return corner > 0 && Math.abs(endAngle - startAngle) < 360
      ? this.roundedPath(innerRadius, outerRadius, startAngle, endAngle, corner)
      : sectorPath(innerRadius, outerRadius, startAngle, endAngle);
  });

  private roundedPath(inner: number, outer: number, start: number, end: number, corner: number): string {
    const sign = mathSign(end - start);
    const external = this.cornerIsExternal();
    /** Where the circle that rounds a corner touches the arc and the straight side */
    const touch = (radius: number, angle: number, direction: number, isInner: boolean) => {
      const center = radius + (isInner ? corner : -corner);
      const theta = (Math.asin(corner / center) * 180) / Math.PI;
      return {
        arc: point(polarToCartesian(0, 0, radius, external ? angle : angle + direction * theta)),
        side: point(polarToCartesian(0, 0, center * Math.cos((theta * Math.PI) / 180), external ? angle - direction * theta : angle)),
        theta,
      };
    };
    const left = (a: { theta: number }, b: { theta: number }) => Math.abs(end - start) - (external ? 0 : a.theta + b.theta);

    const outerStart = touch(outer, start, sign, false);
    const outerEnd = touch(outer, end, -sign, false);
    const outerAngle = left(outerStart, outerEnd);
    if (!(outerAngle >= 0)) {
      return this.forceCornerRadius()
        ? `M${outerStart.side}a${corner},${corner},0,0,1,${corner * 2},0a${corner},${corner},0,0,1,${-corner * 2},0`
        : sectorPath(inner, outer, start, end);
    }
    const turn = +(sign < 0);
    const round = `A${corner},${corner},0,0,${turn},`;
    const outside = `M${outerStart.side}${round}${outerStart.arc}A${outer},${outer},0,${+(outerAngle > 180)},${turn},${outerEnd.arc}${round}${outerEnd.side}`;
    if (inner <= 0) return `${outside}L0,0Z`;

    const innerStart = touch(inner, start, sign, true);
    const innerEnd = touch(inner, end, -sign, true);
    return `${outside}L${innerEnd.side}${round}${innerEnd.arc}A${inner},${inner},0,${+(left(innerStart, innerEnd) > 180)},${+(sign > 0)},${innerStart.arc}${round}${innerStart.side}Z`;
  }
}

/** Sector around a center, from angle to angle in degrees */
export function sectorPath(inner: number, outer: number, start: number, end: number, cx = 0, cy = 0): string {
  // A whole circle would start and end in the same point, which draws nothing
  const angle = mathSign(end - start) * Math.min(Math.abs(end - start), 359.999);
  const large = +(Math.abs(angle) > 180);
  const at = (radius: number, degrees: number) => point(polarToCartesian(cx, cy, radius, degrees));
  const outside = `M${at(outer, start)}A${outer},${outer},0,${large},${+(angle < 0)},${at(outer, start + angle)}`;
  return inner > 0
    ? `${outside}L${at(inner, start + angle)}A${inner},${inner},0,${large},${+(angle >= 0)},${at(inner, start)}Z`
    : `${outside}L${cx},${cy}Z`;
}

const point = ({ x, y }: { x: number; y: number }) => `${x},${y}`;

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import {
  symbol,
  symbolCircle,
  symbolCross,
  symbolDiamond,
  symbolSquare,
  symbolStar,
  symbolTriangle,
  symbolWye,
  SymbolType as D3SymbolType,
} from 'd3-shape';

export type SymbolType = 'circle' | 'cross' | 'diamond' | 'square' | 'star' | 'triangle' | 'wye';

const SYMBOL_TYPES: Record<string, D3SymbolType> = {
  circle: symbolCircle,
  cross: symbolCross,
  diamond: symbolDiamond,
  square: symbolSquare,
  star: symbolStar,
  triangle: symbolTriangle,
  wye: symbolWye,
};

/** Area of a symbol that is as big as its diameter says, the numbers come from recharts */
const areaOf = (type: string, size: number): number => {
  const angle = Math.PI / 10;
  switch (type) {
    case 'cross': return (5 * size * size) / 9;
    case 'diamond': return (0.5 * size * size) / Math.sqrt(3);
    case 'square': return size * size;
    case 'star': return 1.25 * size * size * (Math.tan(angle) - Math.tan(angle * 2) * Math.tan(angle) ** 2);
    case 'triangle': return (Math.sqrt(3) * size * size) / 4;
    case 'wye': return ((21 - 10 * Math.sqrt(3)) * size * size) / 8;
    default: return (Math.PI * size * size) / 4;
  }
};

/** Path around 0,0. Unknown types are circles. */
export function getSymbolPath(type: string, size: number, sizeType: 'area' | 'diameter' = 'area'): string {
  return symbol().type(SYMBOL_TYPES[type] ?? symbolCircle).size(sizeType === 'area' ? size : areaOf(type, size))() ?? '';
}

@Component({
  selector: 'svg:g[ngx-symbols]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isRenderable()) {
    <svg:path
      [class]="className()"
      [attr.d]="symbolPath()"
      [attr.fill]="fill()"
      [attr.stroke]="stroke()"
      [attr.stroke-width]="strokeWidth()"
      [attr.opacity]="opacity()"
      [attr.transform]="transform()"
      [style]="animationStyle()"
      (click)="symbolClick.emit($event)"
      (mousedown)="symbolMouseDown.emit($event)"
      (mouseup)="symbolMouseUp.emit($event)"
      (mousemove)="symbolMouseMove.emit($event)"
      (mouseover)="symbolMouseOver.emit($event)"
      (mouseout)="symbolMouseOut.emit($event)"
      (mouseenter)="symbolMouseEnter.emit($event)"
      (mouseleave)="symbolMouseLeave.emit($event)" />
    }
  `,
})
export class SymbolsComponent {
  type = input<SymbolType>('circle');
  size = input<number>(64);
  cx = input<number>(0);
  cy = input<number>(0);
  fill = input<string>('#ccc');
  stroke = input<string>('none');
  strokeWidth = input<number>(1);
  opacity = input<number | undefined>(undefined);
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

  symbolClick = output<MouseEvent>();
  symbolMouseDown = output<MouseEvent>();
  symbolMouseUp = output<MouseEvent>();
  symbolMouseMove = output<MouseEvent>();
  symbolMouseOver = output<MouseEvent>();
  symbolMouseOut = output<MouseEvent>();
  symbolMouseEnter = output<MouseEvent>();
  symbolMouseLeave = output<MouseEvent>();

  isRenderable = computed(() => {
    return Number.isFinite(this.cx()) && Number.isFinite(this.cy())
      && Number.isFinite(this.size());
  });

  symbolPath = computed(() => {
    const path = getSymbolPath(this.type(), this.size());
    return path ?? '';
  });

  transform = computed(() => `translate(${this.cx()}, ${this.cy()})`);
}

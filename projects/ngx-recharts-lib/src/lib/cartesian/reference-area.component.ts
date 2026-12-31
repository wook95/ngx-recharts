import { ChangeDetectionStrategy, Component, computed, inject, input, output, effect, OnDestroy } from '@angular/core';
import { ChartMouseEvent } from '../core/event-types';
import { AxisId } from '../services/cartesian-axis.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ClipPathService } from '../services/clip-path.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { RectangleComponent } from '../shape/rectangle.component';

@Component({
  selector: 'svg:g[ngx-reference-area]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'recharts-reference-area',
    '[attr.clip-path]': "ifOverflow() === 'hidden' ? clipPathService?.clipPathUrl() : null",
  },
  imports: [RectangleComponent],
  template: `
    @if (rectCoords(); as coords) {
      <svg:g
        (click)="handleClick($event)"
        (mousedown)="handleMouseDown($event)"
        (mouseup)="handleMouseUp($event)"
        (mousemove)="handleMouseMove($event)"
        (mouseover)="handleMouseOver($event)"
        (mouseout)="handleMouseOut($event)"
        (mouseenter)="handleMouseEnter($event)"
        (mouseleave)="handleMouseLeave($event)"
      >
        <svg:g
          ngx-rectangle
          [x]="coords.x"
          [y]="coords.y"
          [width]="coords.width"
          [height]="coords.height"
          [fill]="fill()"
          [stroke]="stroke()"
          [strokeWidth]="1"
          [attr.fill-opacity]="fillOpacity()"
          [attr.stroke-opacity]="strokeOpacity()"
        />
        @if (label()) {
          <svg:text
            class="recharts-label"
            [attr.x]="coords.x + coords.width / 2"
            [attr.y]="coords.y + coords.height / 2"
            text-anchor="middle"
            dominant-baseline="central"
            fill="#666"
          >{{ label() }}</svg:text>
        }
      </svg:g>
    }
  `,
})
export class ReferenceAreaComponent implements OnDestroy {
  private static nextId = 0;

  private readonly id = `reference-area-${ReferenceAreaComponent.nextId++}`;
  private readonly axisService = inject(CartesianAxisService, { optional: true });
  protected readonly clipPathService = inject(ClipPathService, { optional: true });
  private responsiveService = inject(ResponsiveContainerService, { optional: true });

  x1 = input<any>(undefined);
  x2 = input<any>(undefined);
  y1 = input<any>(undefined);
  y2 = input<any>(undefined);
  xAxisId = input<AxisId>(0);
  yAxisId = input<AxisId>(0);
  fill = input<string>('#ccc');
  fillOpacity = input<number>(0.5);
  stroke = input<string>('none');
  strokeOpacity = input<number>(1);
  label = input<string | undefined>(undefined);
  /** What happens outside of the axes: not drawn, cut off, drawn anyway, or the axes grow */
  ifOverflow = input<'discard' | 'hidden' | 'visible' | 'extendDomain'>('discard');

  // Event outputs
  refAreaClick = output<ChartMouseEvent>();
  refAreaMouseDown = output<ChartMouseEvent>();
  refAreaMouseUp = output<ChartMouseEvent>();
  refAreaMouseMove = output<ChartMouseEvent>();
  refAreaMouseOver = output<ChartMouseEvent>();
  refAreaMouseOut = output<ChartMouseEvent>();
  refAreaMouseEnter = output<ChartMouseEvent>();
  refAreaMouseLeave = output<ChartMouseEvent>();

  private emitEvent(event: MouseEvent): ChartMouseEvent {
    return {
      nativeEvent: event,
      payload: { x1: this.x1(), x2: this.x2(), y1: this.y1(), y2: this.y2() },
      index: 0,
    };
  }

  handleClick(event: MouseEvent) { this.refAreaClick.emit(this.emitEvent(event)); }
  handleMouseDown(event: MouseEvent) { this.refAreaMouseDown.emit(this.emitEvent(event)); }
  handleMouseUp(event: MouseEvent) { this.refAreaMouseUp.emit(this.emitEvent(event)); }
  handleMouseMove(event: MouseEvent) { this.refAreaMouseMove.emit(this.emitEvent(event)); }
  handleMouseOver(event: MouseEvent) { this.refAreaMouseOver.emit(this.emitEvent(event)); }
  handleMouseOut(event: MouseEvent) { this.refAreaMouseOut.emit(this.emitEvent(event)); }
  handleMouseEnter(event: MouseEvent) { this.refAreaMouseEnter.emit(this.emitEvent(event)); }
  handleMouseLeave(event: MouseEvent) { this.refAreaMouseLeave.emit(this.emitEvent(event)); }

  private plotWidth = computed(() => this.responsiveService?.plotWidth() ?? 400);
  private plotHeight = computed(() => this.responsiveService?.plotHeight() ?? 300);

  constructor() {
    effect(() => {
      const extent = { xAxisId: this.xAxisId(), yAxisId: this.yAxisId(), x: [this.x1(), this.x2()], y: [this.y1(), this.y2()] };
      this.axisService?.setExtent(this.id, this.ifOverflow() === 'extendDomain' ? extent : undefined);
    });
  }

  ngOnDestroy(): void {
    this.axisService?.setExtent(this.id);
  }

  /** Coordinate inside the plot area, null when it cannot or should not be drawn */
  private place(axis: 'x' | 'y', value: unknown, position: 'start' | 'middle' | 'end'): number | null {
    // Without a chart numbers are pixels
    if (!this.axisService) return typeof value === 'number' ? value : null;
    const id = axis === 'x' ? this.xAxisId() : this.yAxisId();
    const at = this.axisService.referencePosition(axis, id, value, position);
    const range = this.axisService.axis(axis, id)?.range;
    if (at === null || !range) return null;
    const outside = at < Math.min(...range) || at > Math.max(...range);
    return outside && this.ifOverflow() === 'discard' ? null : at;
  }

  rectCoords = computed((): { x: number; y: number; width: number; height: number } | null => {
    const [x1, x2, y1, y2] = [this.x1(), this.x2(), this.y1(), this.y2()];
    if (x1 == null && x2 == null && y1 == null && y2 == null) return null;

    // Sides without a value reach the end of the axis
    const [left, right] = this.axisService?.axis('x', this.xAxisId())?.range ?? [0, this.plotWidth()];
    const [bottom, top] = this.axisService?.axis('y', this.yAxisId())?.range ?? [this.plotHeight(), 0];
    const fromX = x1 == null ? left : this.place('x', x1, 'start');
    const toX = x2 == null ? right : this.place('x', x2, 'end');
    const fromY = y1 == null ? bottom : this.place('y', y1, 'start');
    const toY = y2 == null ? top : this.place('y', y2, 'end');
    if (fromX === null || toX === null || fromY === null || toY === null || fromX === toX || fromY === toY) return null;

    return { x: Math.min(fromX, toX), y: Math.min(fromY, toY), width: Math.abs(toX - fromX), height: Math.abs(toY - fromY) };
  });
}

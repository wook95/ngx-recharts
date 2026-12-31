import { ChangeDetectionStrategy, Component, computed, inject, input, output, effect, OnDestroy } from '@angular/core';
import { LabelInput, OwnLabelComponent } from '../component/own-label.component';
import { ChartMouseEvent } from '../core/event-types';
import { AxisId } from '../services/cartesian-axis.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ClipPathService } from '../services/clip-path.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';

export interface ReferenceLineSegmentPoint {
  x?: any;
  y?: any;
}

@Component({
  selector: 'svg:g[ngx-reference-line]',
  standalone: true,
  imports: [OwnLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'recharts-reference-line',
    '[attr.clip-path]': "ifOverflow() === 'hidden' ? clipPathService?.clipPathUrl() : null",
  },
  template: `
    @if (lineCoords(); as coords) {
      <svg:line
        class="recharts-reference-line-line"
        [attr.x1]="coords.x1"
        [attr.y1]="coords.y1"
        [attr.x2]="coords.x2"
        [attr.y2]="coords.y2"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="strokeWidth()"
        [attr.stroke-dasharray]="strokeDasharray() || null"
        [attr.fill]="fill()"
        [attr.fill-opacity]="fillOpacity()"
        (click)="handleClick($event)"
        (mousedown)="handleMouseDown($event)"
        (mouseup)="handleMouseUp($event)"
        (mousemove)="handleMouseMove($event)"
        (mouseover)="handleMouseOver($event)"
        (mouseout)="handleMouseOut($event)"
        (mouseenter)="handleMouseEnter($event)"
        (mouseleave)="handleMouseLeave($event)"
      />
      @if (label(); as text) {
        <svg:g ngx-own-label [label]="text" [viewBox]="{ x: min(coords.x1, coords.x2), y: min(coords.y1, coords.y2), width: abs(coords.x2 - coords.x1), height: abs(coords.y2 - coords.y1) }"></svg:g>
      }
    }
  `,
})
export class ReferenceLineComponent implements OnDestroy {
  private static nextId = 0;

  private readonly id = `reference-line-${ReferenceLineComponent.nextId++}`;
  private readonly axisService = inject(CartesianAxisService, { optional: true });
  protected readonly clipPathService = inject(ClipPathService, { optional: true });
  private responsiveService = inject(ResponsiveContainerService, { optional: true });

  x = input<any>(undefined);
  y = input<any>(undefined);
  xAxisId = input<AxisId>(0);
  yAxisId = input<AxisId>(0);
  stroke = input<string>('#ccc');
  strokeWidth = input<number>(1);
  strokeDasharray = input<string>('');
  fill = input<string>('none');
  fillOpacity = input<number>(1);
  /** A text, or a text (value) with the inputs of a label */
  label = input<LabelInput | undefined>(undefined);
  /** What happens outside of the axes: not drawn, cut off, drawn anyway, or the axes grow */
  ifOverflow = input<'discard' | 'hidden' | 'visible' | 'extendDomain'>('discard');
  /** Place inside the band of a category */
  position = input<'start' | 'middle' | 'end'>('middle');
  segment = input<[ReferenceLineSegmentPoint, ReferenceLineSegmentPoint] | undefined>(undefined);

  // Event outputs
  refLineClick = output<ChartMouseEvent>();
  refLineMouseDown = output<ChartMouseEvent>();
  refLineMouseUp = output<ChartMouseEvent>();
  refLineMouseMove = output<ChartMouseEvent>();
  refLineMouseOver = output<ChartMouseEvent>();
  refLineMouseOut = output<ChartMouseEvent>();
  refLineMouseEnter = output<ChartMouseEvent>();
  refLineMouseLeave = output<ChartMouseEvent>();

  private emitEvent(event: MouseEvent): ChartMouseEvent {
    return {
      nativeEvent: event,
      payload: { x: this.x(), y: this.y() },
      index: 0,
    };
  }

  handleClick(event: MouseEvent) { this.refLineClick.emit(this.emitEvent(event)); }
  handleMouseDown(event: MouseEvent) { this.refLineMouseDown.emit(this.emitEvent(event)); }
  handleMouseUp(event: MouseEvent) { this.refLineMouseUp.emit(this.emitEvent(event)); }
  handleMouseMove(event: MouseEvent) { this.refLineMouseMove.emit(this.emitEvent(event)); }
  handleMouseOver(event: MouseEvent) { this.refLineMouseOver.emit(this.emitEvent(event)); }
  handleMouseOut(event: MouseEvent) { this.refLineMouseOut.emit(this.emitEvent(event)); }
  handleMouseEnter(event: MouseEvent) { this.refLineMouseEnter.emit(this.emitEvent(event)); }
  handleMouseLeave(event: MouseEvent) { this.refLineMouseLeave.emit(this.emitEvent(event)); }

  private plotWidth = computed(() => this.responsiveService?.plotWidth() ?? 400);
  private plotHeight = computed(() => this.responsiveService?.plotHeight() ?? 300);

  constructor() {
    effect(() => {
      const extent = { xAxisId: this.xAxisId(), yAxisId: this.yAxisId(), x: [this.x()], y: [this.y()] };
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

  lineCoords = computed((): { x1: number; y1: number; x2: number; y2: number } | null => {
    const position = this.position();
    const [x, y, segment] = [this.x(), this.y(), this.segment()];
    if (y != null) {
      const at = this.place('y', y, position);
      return at === null ? null : { x1: 0, y1: at, x2: this.plotWidth(), y2: at };
    }
    if (x != null) {
      const at = this.place('x', x, position);
      return at === null ? null : { x1: at, y1: 0, x2: at, y2: this.plotHeight() };
    }
    if (!segment) return null;
    const [x1, y1, x2, y2] = segment.flatMap(point => [this.place('x', point.x, position), this.place('y', point.y, position)]);
    return x1 === null || y1 === null || x2 === null || y2 === null ? null : { x1, y1, x2, y2 };
  });

  protected readonly min = Math.min;
  protected readonly abs = Math.abs;
}

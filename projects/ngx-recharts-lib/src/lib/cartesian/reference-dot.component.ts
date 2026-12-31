import { ChangeDetectionStrategy, Component, computed, inject, input, output, effect, OnDestroy } from '@angular/core';
import { LabelInput, OwnLabelComponent } from '../component/own-label.component';
import { ChartMouseEvent } from '../core/event-types';
import { AxisId } from '../services/cartesian-axis.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ClipPathService } from '../services/clip-path.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { DotComponent } from '../shape/dot.component';

@Component({
  selector: 'svg:g[ngx-reference-dot]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'recharts-reference-dot',
    '[attr.clip-path]': "ifOverflow() === 'hidden' ? clipPathService?.clipPathUrl() : null",
  },
  imports: [DotComponent, OwnLabelComponent],
  template: `
    @if (pixelCoords(); as coords) {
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
          ngx-dot
          [cx]="coords.x"
          [cy]="coords.y"
          [r]="r()"
          [fill]="fill()"
          [stroke]="stroke()"
          [strokeWidth]="strokeWidth()"
        />
        @if (label(); as text) {
          <svg:g ngx-own-label [label]="text" [viewBox]="{ x: coords.x - r(), y: coords.y - r(), width: 2 * r(), height: 2 * r() }"></svg:g>
        }
      </svg:g>
    }
  `,
})
export class ReferenceDotComponent implements OnDestroy {
  private static nextId = 0;

  private readonly id = `reference-dot-${ReferenceDotComponent.nextId++}`;
  private readonly axisService = inject(CartesianAxisService, { optional: true });
  protected readonly clipPathService = inject(ClipPathService, { optional: true });

  x = input<any>(undefined);
  y = input<any>(undefined);
  xAxisId = input<AxisId>(0);
  yAxisId = input<AxisId>(0);
  r = input<number>(10);
  fill = input<string>('#fff');
  stroke = input<string>('#ccc');
  strokeWidth = input<number>(1);
  /** A text, or a text (value) with the inputs of a label */
  label = input<LabelInput | undefined>(undefined);
  /** What happens outside of the axes: not drawn, cut off, drawn anyway, or the axes grow */
  ifOverflow = input<'discard' | 'hidden' | 'visible' | 'extendDomain'>('discard');

  // Event outputs
  refDotClick = output<ChartMouseEvent>();
  refDotMouseDown = output<ChartMouseEvent>();
  refDotMouseUp = output<ChartMouseEvent>();
  refDotMouseMove = output<ChartMouseEvent>();
  refDotMouseOver = output<ChartMouseEvent>();
  refDotMouseOut = output<ChartMouseEvent>();
  refDotMouseEnter = output<ChartMouseEvent>();
  refDotMouseLeave = output<ChartMouseEvent>();

  private emitEvent(event: MouseEvent): ChartMouseEvent {
    return {
      nativeEvent: event,
      payload: { x: this.x(), y: this.y() },
      index: 0,
    };
  }

  handleClick(event: MouseEvent) { this.refDotClick.emit(this.emitEvent(event)); }
  handleMouseDown(event: MouseEvent) { this.refDotMouseDown.emit(this.emitEvent(event)); }
  handleMouseUp(event: MouseEvent) { this.refDotMouseUp.emit(this.emitEvent(event)); }
  handleMouseMove(event: MouseEvent) { this.refDotMouseMove.emit(this.emitEvent(event)); }
  handleMouseOver(event: MouseEvent) { this.refDotMouseOver.emit(this.emitEvent(event)); }
  handleMouseOut(event: MouseEvent) { this.refDotMouseOut.emit(this.emitEvent(event)); }
  handleMouseEnter(event: MouseEvent) { this.refDotMouseEnter.emit(this.emitEvent(event)); }
  handleMouseLeave(event: MouseEvent) { this.refDotMouseLeave.emit(this.emitEvent(event)); }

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

  pixelCoords = computed((): { x: number; y: number } | null => {
    const [x, y] = [this.place('x', this.x(), 'middle'), this.place('y', this.y(), 'middle')];
    return x === null || y === null ? null : { x, y };
  });
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  OnDestroy,
  output,
} from '@angular/core';
import { LABEL_LIST_HOST, labelEntry, LabelListHost } from '../component/label-list-host';
import { OwnLabelsComponent } from '../component/own-label.component';
import { LabelListEntry } from '../context/label-list-context.service';
import { HoveredPoint, TooltipService } from '../services/tooltip.service';
import { ChartMouseEvent } from '../core/event-types';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { createChartDimensions } from '../shared/chart-dimensions';
import { TrapezoidComponent } from '../shape/trapezoid.component';
import { CellComponent, CellLook, cellLook } from '../component/cell.component';

export interface FunnelSegment {
  x: number;
  y: number;
  upperWidth: number;
  lowerWidth: number;
  height: number;
  fill: string;
  stroke: string;
  value: number;
  name?: string;
  /** Row of the segment */
  payload: any;
  /** Color of a cell or row, the labels take it but not the color of the whole funnel */
  look?: CellLook;
}

@Component({
  selector: 'svg:g[ngx-funnel]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OwnLabelsComponent, TrapezoidComponent],
  providers: [{ provide: LABEL_LIST_HOST, useExisting: FunnelComponent }],
  template: `
    @if (!hide()) {
      <svg:g class="recharts-trapezoids">
        @for (segment of segments(); track $index) {
          <svg:g class="recharts-funnel-trapezoid">
            <svg:g ngx-trapezoid className="recharts-trapezoid" [x]="segment.x" [y]="segment.y" [upperWidth]="segment.upperWidth" [lowerWidth]="segment.lowerWidth" [height]="segment.height"
              [fill]="segment.fill" [stroke]="segment.stroke" [strokeWidth]="segment.look?.strokeWidth ?? 1" [opacity]="segment.look?.opacity" [class]="segment.look?.className" [isAnimationActive]="isAnimationActive()" [animationBegin]="animationBegin()" [animationDuration]="animationDuration()" [animationEasing]="animationEasing()"
              (trapezoidClick)="handleFunnelClick($event, segment, $index)"
              (trapezoidMouseDown)="handleFunnelMouseDown($event, segment, $index)"
              (trapezoidMouseUp)="handleFunnelMouseUp($event, segment, $index)"
              (trapezoidMouseMove)="handleFunnelMouseMove($event, segment, $index)"
              (trapezoidMouseOver)="handleFunnelMouseOver($event, segment, $index)"
              (trapezoidMouseOut)="handleFunnelMouseOut($event, segment, $index)"
              (trapezoidMouseEnter)="handleFunnelMouseEnter($event, segment, $index)"
              (trapezoidMouseLeave)="handleFunnelMouseLeave($event, segment, $index)" />
          </svg:g>
        }
      </svg:g>
      @if (label(); as look) {
        <svg:g ngx-own-labels [label]="look"></svg:g>
      }
      <ng-content select="[ngx-label-list]" />
    }
  `,
})
export class FunnelComponent implements OnDestroy, LabelListHost {
  private readonly tooltipService = inject(TooltipService, { optional: true });
  private chartDataService = inject(ChartDataService, { optional: true });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private responsiveService = inject(ResponsiveContainerService, { optional: true });

  private static nextId = 0;
  private readonly itemId = `funnel-${FunnelComponent.nextId++}`;

  // Inputs
  data = input<any[] | undefined>([]);
  dataKey = input.required<string>();
  nameKey = input<string>('name');
  fill = input<string>('#808080');
  stroke = input<string>('#fff');
  /** Names on the segments, an object gives the inputs of a label */
  label = input<boolean | Record<string, any>>(false);
  /** A triangle runs to a point, a rectangle keeps its width */
  lastShapeType = input<'rectangle' | 'triangle'>('triangle');
  /** Puts the first row at the bottom */
  reversed = input<boolean>(false);
  /** Width in pixels or percent, the whole plot area by default */
  width = input<number | string | undefined>(undefined);
  hide = input<boolean>(false);
  name = input<string>('');

  // Animation inputs
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(300);
  animationEasing = input<string>('ease');

  // Event outputs
  funnelClick = output<ChartMouseEvent>();
  funnelMouseDown = output<ChartMouseEvent>();
  funnelMouseUp = output<ChartMouseEvent>();
  funnelMouseMove = output<ChartMouseEvent>();
  funnelMouseOver = output<ChartMouseEvent>();
  funnelMouseOut = output<ChartMouseEvent>();
  funnelMouseEnter = output<ChartMouseEvent>();
  funnelMouseLeave = output<ChartMouseEvent>();

  handleFunnelClick(event: MouseEvent, segment: FunnelSegment, index: number) {
    this.funnelClick.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: segment,
      index,
      value: segment.value,
    });
  }

  private hover(index: number): void {
    this.tooltipService?.hoveredPoint.set(this.pointAt(index));
  }

  private pointAt(index: number): HoveredPoint {
    const segment = () => this.segments()[index];
    return {
      itemId: this.itemId,
      index,
      center: () => {
        const it = segment();
        return !it || this.hide() ? null : { x: it.x + it.upperWidth / 2, y: it.y + it.height / 2 };
      },
      payload: () => (segment() ? [{ name: segment().name, value: segment().value, dataKey: this.dataKey(), color: this.fill(), payload: segment().payload }] : []),
    };
  }

  handleFunnelMouseEnter(event: MouseEvent, segment: FunnelSegment, index: number) {
    this.hover(index);
    this.funnelMouseEnter.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: segment,
      index,
      value: segment.value,
    });
  }

  handleFunnelMouseDown(event: MouseEvent, segment: FunnelSegment, index: number) {
    this.funnelMouseDown.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: segment,
      index,
      value: segment.value,
    });
  }

  handleFunnelMouseUp(event: MouseEvent, segment: FunnelSegment, index: number) {
    this.funnelMouseUp.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: segment,
      index,
      value: segment.value,
    });
  }

  handleFunnelMouseMove(event: MouseEvent, segment: FunnelSegment, index: number) {
    this.funnelMouseMove.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: segment,
      index,
      value: segment.value,
    });
  }

  handleFunnelMouseOver(event: MouseEvent, segment: FunnelSegment, index: number) {
    this.funnelMouseOver.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: segment,
      index,
      value: segment.value,
    });
  }

  handleFunnelMouseOut(event: MouseEvent, segment: FunnelSegment, index: number) {
    this.funnelMouseOut.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: segment,
      index,
      value: segment.value,
    });
  }

  handleFunnelMouseLeave(event: MouseEvent, segment: FunnelSegment, index: number) {
    this.tooltipService?.hoveredPoint.set(null);
    this.funnelMouseLeave.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: segment,
      index,
      value: segment.value,
    });
  }

  // Chart dimensions (for plot area calculation)
  chartWidth = input<number>(400);
  chartHeight = input<number>(300);
  margin = input<{ top: number; right: number; bottom: number; left: number }>({
    top: 20, right: 30, bottom: 20, left: 30,
  });

  // Cell children for per-segment fill overrides
  cells = contentChildren(CellComponent);

  private dims = createChartDimensions(
    this.responsiveService,
    this.chartWidth,
    this.chartHeight,
    this.margin,
  );

  constructor() {
    this.tooltipService?.pointAt.set(this.itemId, index => this.pointAt(index));
    effect(() => {
      this.registryService?.replace(this.itemId, {
        id: this.itemId,
        type: 'funnel',
        dataKey: this.dataKey(),
        name: this.name() || this.dataKey(),
        fill: this.fill(),
        hide: this.hide(),
        // recharts has no legend entries for funnels
        legendType: 'none',
      });
    });
  }

  ngOnDestroy(): void {
    this.registryService?.unregister(this.itemId);
    if (this.tooltipService?.hoveredPoint()?.itemId === this.itemId) this.tooltipService.hoveredPoint.set(null);
  }

  resolvedData = computed(() => {
    const explicit = this.data();
    return explicit?.length ? explicit : (this.chartDataService?.data() ?? []);
  });

  /** One segment for every row, as wide as its value at the top and as the next value at the bottom */
  segments = computed((): FunnelSegment[] => {
    const rows = this.resolvedData();
    const { width: plotWidth, height: plotHeight } = this.dims.plotArea();
    if (!rows.length || plotWidth <= 0 || plotHeight <= 0) return [];

    const { top, right, bottom, left } = this.responsiveService?.totalOffset() ?? this.margin();
    const given = this.width();
    const wide = given === undefined ? plotWidth : typeof given === 'number' ? given : (plotWidth * parseFloat(given)) / 100;
    const fullWidth = wide - left - right - 50;
    const height = plotHeight - bottom - top;
    const values = rows.map(row => row[this.dataKey()] ?? 0);
    const max = Math.max(...values.map(Number));
    if (!(max > 0) || fullWidth <= 0) return [];

    const cells = this.cells();
    const last = rows.length - 1;
    const rowHeight = height / rows.length;
    return rows.map((row, index) => {
      const value = Number(values[index]);
      const next = index < last ? Number(values[index + 1]) : this.lastShapeType() === 'rectangle' ? value : 0;
      const [upper, lower] = [(value / max) * fullWidth, (next / max) * fullWidth];
      const look = cellLook(cells[index], row);
      const isReversed = this.reversed();
      const place = isReversed ? last - index : index;
      // recharts adds the top margin to x and the left one to y, plus 25 pixels on both sides
      const x = (fullWidth - upper) / 2 + top + 25 + (plotWidth - wide) / 2 - left;
      return {
        x: isReversed ? x - (lower - upper) / 2 : x,
        y: rowHeight * place + left - top,
        upperWidth: isReversed ? lower : upper,
        lowerWidth: isReversed ? upper : lower,
        height: rowHeight,
        fill: String(look.fill ?? this.fill()),
        stroke: String(look.stroke ?? this.stroke()),
        look,
        value,
        name: textOf(row[this.nameKey()]),
        payload: row,
      };
    });
  });

  readonly labelEntries = computed<LabelListEntry[]>(() => this.segments().map(({ x, y, upperWidth, height, name, payload, look }) =>
    ({ ...labelEntry(payload['name'] ?? name, payload, { x, y, width: upperWidth, height }), fill: look?.fill })));
}

const textOf = (name: unknown) => (name === null || name === undefined ? undefined : String(name));

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output, contentChildren } from '@angular/core';
import { CellComponent, CellLook, cellLook } from '../component/cell.component';
import { LABEL_LIST_HOST, LabelListHost } from '../component/label-list-host';
import { LabelListEntry } from '../context/label-list-context.service';
import { OwnLabelsComponent } from '../component/own-label.component';
import { PolarAxisService } from '../services/polar-axis.service';
import { getBarSlot } from '../util/bar-slots';
import { HoveredPoint, TooltipService } from '../services/tooltip.service';
import { mathSign, polarToCartesian } from '../util/polar-utils';
import { ChartMouseEvent } from '../core/event-types';
import { SectorComponent } from '../shape/sector.component';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { PolarCoordinateService } from '../services/polar-coordinate.service';

export interface RadialBarEntry {
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
  fill: string;
  name: string;
  value: number;
  stroke?: string;
  payload?: any;
  /** Color of a cell or row, the labels take it but not the color of the whole bar */
  look?: CellLook;
}

@Component({
  selector: 'svg:g[ngx-radial-bar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OwnLabelsComponent, SectorComponent],
  providers: [{ provide: LABEL_LIST_HOST, useExisting: RadialBarComponent }],
  template: `
    @if (!hide()) {
      @if (background()) {
        <svg:g class="recharts-radial-bar-background">
          @for (bar of bars(); track $index) {
            <svg:g ngx-sector className="recharts-radial-bar-background-sector" [cx]="centerX()" [cy]="centerY()" [innerRadius]="bar.innerRadius" [outerRadius]="bar.outerRadius"
              [startAngle]="fullRange()[0]" [endAngle]="fullRange()[1]" [cornerRadius]="cornerRadius()" [fill]="backgroundLook().fill ?? '#eee'" [stroke]="backgroundLook().stroke ?? 'none'"
              [isAnimationActive]="isAnimationActive()" [animationBegin]="animationBegin()" [animationDuration]="animationDuration()" [animationEasing]="animationEasing()" />
          }
        </svg:g>
      }
      <svg:g class="recharts-radial-bar-sectors">
        @for (bar of bars(); track $index) {
          <svg:g ngx-sector className="recharts-radial-bar-sector" [cx]="centerX()" [cy]="centerY()" [innerRadius]="bar.innerRadius" [outerRadius]="bar.outerRadius"
            [startAngle]="bar.startAngle" [endAngle]="bar.endAngle" [cornerRadius]="cornerRadius()" [forceCornerRadius]="forceCornerRadius()" [cornerIsExternal]="cornerIsExternal()"
            [fill]="bar.fill" [stroke]="bar.stroke ?? 'none'" [strokeWidth]="bar.look?.strokeWidth ?? 1" [opacity]="bar.look?.opacity" [class]="bar.look?.className"
            [isAnimationActive]="isAnimationActive()" [animationBegin]="animationBegin()" [animationDuration]="animationDuration()" [animationEasing]="animationEasing()"
            (sectorClick)="handleRadialBarClick($event, bar, $index)"
            (sectorMouseDown)="handleRadialBarMouseDown($event, bar, $index)"
            (sectorMouseUp)="handleRadialBarMouseUp($event, bar, $index)"
            (sectorMouseMove)="handleRadialBarMouseMove($event, bar, $index)"
            (sectorMouseOver)="handleRadialBarMouseOver($event, bar, $index)"
            (sectorMouseOut)="handleRadialBarMouseOut($event, bar, $index)"
            (sectorMouseEnter)="handleRadialBarMouseEnter($event, bar, $index)"
            (sectorMouseLeave)="handleRadialBarMouseLeave($event, bar, $index)" />
        }
      </svg:g>
      @if (label(); as look) {
        <svg:g ngx-own-labels [label]="look"></svg:g>
      }
      <ng-content select="[ngx-label-list]" />
    }
  `,
})
export class RadialBarComponent implements OnDestroy, LabelListHost {
  private readonly tooltipService = inject(TooltipService, { optional: true });
  private readonly axes = inject(PolarAxisService, { optional: true });
  private readonly polarService = inject(PolarCoordinateService, { optional: true });
  private readonly registryService = inject(GraphicalItemRegistryService, { optional: true });
  private readonly chartDataService = inject(ChartDataService, { optional: true });

  private static nextId = 0;
  private readonly itemId = `radialBar-${RadialBarComponent.nextId++}`;

  constructor() {
    this.tooltipService?.pointAt.set(this.itemId, index => this.pointAt(index));
    effect(() => {
      this.registryService?.replace(this.itemId, {
        id: this.itemId,
        type: 'radialBar',
        dataKey: this.dataKey(),
        name: this.name(),
        fill: this.fill(),
        hide: this.hide(),
        stackId: this.stackId(),
        barSize: this.barSize(),
        angleAxisId: this.angleAxisId(),
        radiusAxisId: this.radiusAxisId(),
        legendType: this.legendType(),
        // One entry for every row, with the color of the row itself like in recharts
        legendEntries: this.rows().map(({ row }) => ({ value: String(row.name ?? ''), color: row.fill ?? '#000' })),
      });
    });
  }

  ngOnDestroy(): void {
    this.registryService?.unregister(this.itemId);
    if (this.tooltipService?.hoveredPoint()?.itemId === this.itemId) this.tooltipService.hoveredPoint.set(null);
  }

  cells = contentChildren(CellComponent);

  dataKey = input.required<string>();
  data = input<any[]>([]);
  name = input<string>('');
  /** Smallest angle of a bar in degrees */
  minPointSize = input<number>(0);
  legendType = input<string>('rect');
  /** Values on the bars, an object gives the inputs of a label */
  label = input<boolean | Record<string, any>>(false);
  stackId = input<string | undefined>(undefined);
  barSize = input<number | undefined>(undefined);
  maxBarSize = input<number | undefined>(undefined);
  angleAxisId = input<string | number>(0);
  radiusAxisId = input<string | number>(0);
  /** Whole ring behind every bar, an object gives it colors */
  background = input<boolean | { fill?: string; stroke?: string }>(false);
  forceCornerRadius = input<boolean>(false);
  /** Pixels, or percent of the thickness */
  cornerRadius = input<number | string>(0);
  cornerIsExternal = input<boolean>(false);
  fill = input<string>('#8884d8');
  stroke = input<string>('none');
  hide = input<boolean>(false);

  // Animation inputs
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(300);
  animationEasing = input<string>('ease');

  // Event outputs
  radialBarClick = output<ChartMouseEvent>();
  radialBarMouseDown = output<ChartMouseEvent>();
  radialBarMouseUp = output<ChartMouseEvent>();
  radialBarMouseMove = output<ChartMouseEvent>();
  radialBarMouseOver = output<ChartMouseEvent>();
  radialBarMouseOut = output<ChartMouseEvent>();
  radialBarMouseEnter = output<ChartMouseEvent>();
  radialBarMouseLeave = output<ChartMouseEvent>();

  handleRadialBarClick(event: MouseEvent, barData: RadialBarEntry, index: number) {
    this.radialBarClick.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: barData,
      index,
      value: barData.value,
    });
  }

  /** Tells the chart about the bar under the pointer, for tooltips with shared=false */
  private hover(index: number): void {
    this.tooltipService?.hoveredPoint.set(this.pointAt(index));
  }

  private pointAt(index: number): HoveredPoint {
    const bar = () => this.bars()[index];
    return {
      itemId: this.itemId,
      index,
      center: () => {
        const it = bar();
        return !it || this.hide() ? null : polarToCartesian(this.centerX(), this.centerY(), (it.innerRadius + it.outerRadius) / 2, (it.startAngle + it.endAngle) / 2);
      },
      payload: () => (bar() ? [{ name: this.name() || this.dataKey(), value: bar().payload[this.dataKey()], dataKey: this.dataKey(), color: this.fill(), payload: bar().payload }] : []),
    };
  }

  handleRadialBarMouseEnter(event: MouseEvent, barData: RadialBarEntry, index: number) {
    this.hover(index);
    this.radialBarMouseEnter.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: barData,
      index,
      value: barData.value,
    });
  }

  handleRadialBarMouseDown(event: MouseEvent, barData: RadialBarEntry, index: number) {
    this.radialBarMouseDown.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: barData,
      index,
      value: barData.value,
    });
  }

  handleRadialBarMouseUp(event: MouseEvent, barData: RadialBarEntry, index: number) {
    this.radialBarMouseUp.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: barData,
      index,
      value: barData.value,
    });
  }

  handleRadialBarMouseMove(event: MouseEvent, barData: RadialBarEntry, index: number) {
    this.radialBarMouseMove.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: barData,
      index,
      value: barData.value,
    });
  }

  handleRadialBarMouseOver(event: MouseEvent, barData: RadialBarEntry, index: number) {
    this.radialBarMouseOver.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: barData,
      index,
      value: barData.value,
    });
  }

  handleRadialBarMouseOut(event: MouseEvent, barData: RadialBarEntry, index: number) {
    this.radialBarMouseOut.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: barData,
      index,
      value: barData.value,
    });
  }

  handleRadialBarMouseLeave(event: MouseEvent, barData: RadialBarEntry, index: number) {
    this.tooltipService?.hoveredPoint.set(null);
    this.radialBarMouseLeave.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: barData,
      index,
      value: barData.value,
    });
  }

  protected readonly centerX = computed(() => this.polarService?.cx() ?? 0);
  protected readonly centerY = computed(() => this.polarService?.cy() ?? 0);
  protected readonly fullRange = computed(() => [this.polarService?.startAngle() ?? 0, this.polarService?.endAngle() ?? 360]);
  protected readonly backgroundLook = computed(() => { const look = this.background(); return typeof look === 'object' ? look : {}; });

  /** Rows with their colors: a cell wins over the row, the row over the bar */
  private readonly rows = computed(() => {
    const cells = this.cells();
    return (this.data().length ? this.data() : this.chartDataService?.data() ?? []).map((row: any, i: number) => {
      const look = cellLook(cells[i], row);
      return { row, look, fill: String(look.fill ?? this.fill()), stroke: String(look.stroke ?? this.stroke()) };
    });
  });

  bars = computed<RadialBarEntry[]>(() => {
    const [angles, radii] = [this.axes?.axis('angle', this.angleAxisId()), this.axes?.axis('radius', this.radiusAxisId())];
    if (!angles || !radii) return [];

    const neighbours = this.registryService?.visibleItems()
      .filter(item => item.type === 'radialBar' && String(item.radiusAxisId ?? 0) === String(this.radiusAxisId())) ?? [];
    const self = neighbours.find(({ id }) => id === this.itemId);
    if (!self) return [];
    const slot = getBarSlot(neighbours, this.itemId, radii.bandwidth, {
      barSize: this.chartDataService?.barSize(),
      barGap: this.chartDataService?.barGap() ?? 4,
      barCategoryGap: this.chartDataService?.barCategoryGap() ?? '10%',
      maxBarSize: this.maxBarSize(),
    });
    const stacked = self.stackId === undefined ? undefined : this.axes?.stackedValues(self);
    const [low, high] = angles.domain;
    const base = low > 0 ? low : high < 0 ? high : 0;

    return this.rows().flatMap(({ row, fill, stroke, look }, index): RadialBarEntry[] => {
      const center = radii.position(row, index);
      if (center === undefined) return [];
      const value = row[this.dataKey()];
      const [from, to] = stacked?.[index].map(end => Math.max(low, Math.min(high, end))) ?? (Array.isArray(value) ? value : [base, value]);
      const startAngle = angles.scale(from) ?? 0;
      let endAngle = angles.scale(to) ?? startAngle;
      const missing = Math.abs(this.minPointSize()) - Math.abs(endAngle - startAngle);
      if (this.minPointSize() && missing > 0) endAngle += mathSign(endAngle - startAngle || this.minPointSize()) * missing;
      const innerRadius = center - radii.bandwidth / 2 + slot.offset;
      return [{ innerRadius, outerRadius: innerRadius + slot.size, startAngle, endAngle, fill, stroke, look, name: String(row.name ?? index), value: stacked ? [from, to] as any : Array.isArray(value) ? value[1] : value, payload: row }];
    });
  });

  readonly labelEntries = computed<LabelListEntry[]>(() => this.bars().map(({ value, payload, look, innerRadius, outerRadius, startAngle, endAngle }) => ({
    value, payload, fill: look?.fill,
    viewBox: { cx: this.centerX(), cy: this.centerY(), innerRadius, outerRadius, startAngle, endAngle, clockWise: false },
  } as LabelListEntry)));
}

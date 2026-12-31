import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output,
} from '@angular/core';
import { LABEL_LIST_HOST, labelEntry } from '../component/label-list-host';
import { OwnLabelsComponent } from '../component/own-label.component';
import { ChartData, getValueRange } from '../core/types';
import { ChartMouseEvent } from '../core/event-types';
import { ScaleService } from '../services/scale.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { GraphicalItemInfo, GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { createChartDimensions } from '../shared/chart-dimensions';
import { ChartDataService } from '../services/chart-data.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ClipPathService } from '../services/clip-path.service';
import { area as d3Area, line as d3Line } from 'd3-shape';
import { CurveType, getCurveFactory } from '../util/curve-factory';

export interface AreaPoint {
  /** The coordinate of the value is null when the row has none */
  x: number | null;
  y: number | null;
  /** The other edge: the stack below, the start of a range or the base value */
  x0: number;
  y0: number;
  value: any;
  payload: ChartData;
}

const isDrawn = (point: AreaPoint) => point.x !== null && point.y !== null;

@Component({
  selector: 'svg:g[ngx-area]',
  standalone: true,
  imports: [OwnLabelsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: LABEL_LIST_HOST, useExisting: AreaComponent }],
  host: {
    '[attr.clip-path]': 'clipPathService?.shouldClip() ? clipPathService.clipPathUrl() : null',
  },
  template: `
    @if (!hide() && points().length > 0) {
      <!-- A single point has no area, only a dot -->
      @if (points().length > 1) {
      <!-- Area path -->
      <svg:path
        class="recharts-area-area"
        [attr.d]="areaPath()"
        [attr.fill]="fill()"
        [attr.fill-opacity]="fillOpacity()"
        stroke="none"
        (click)="handleAreaClick($event)"
        (mousedown)="handleAreaMouseDown($event)"
        (mouseup)="handleAreaMouseUp($event)"
        (mousemove)="handleAreaMouseMove($event)"
        (mouseover)="handleAreaMouseOver($event)"
        (mouseout)="handleAreaMouseOut($event)"
        (mouseenter)="handleAreaMouseEnter($event)"
        (mouseleave)="handleAreaMouseLeave($event)" />
      
      <!-- Line path -->
      @if (stroke() !== 'none') {
        <svg:path
          class="recharts-area-curve"
          [attr.d]="linePath()"
          [attr.stroke]="stroke()"
          [attr.stroke-width]="strokeWidth()"
          [attr.fill]="'none'" />
        @if (rangePath(); as path) {
          <svg:path
            class="recharts-area-curve"
            [attr.d]="path"
            [attr.stroke]="stroke()"
            [attr.stroke-width]="strokeWidth()"
            [attr.fill]="'none'" />
        }
      }
      }

      <!-- Dots -->
      @if (dot() || points().length === 1) {
        @for (point of points(); track $index) {
          @if (point.x !== null && point.y !== null) {
          <svg:circle
            class="recharts-area-dot"
            [attr.cx]="point.x"
            [attr.cy]="point.y"
            [attr.r]="dotSize()"
            [attr.fill]="fill()"
            [attr.fill-opacity]="fillOpacity()"
            [attr.stroke]="stroke()"
            [attr.stroke-width]="strokeWidth()" />
          }
        }
      }

      <!-- Active Dot (shown when tooltip is active) -->
      @if (shouldShowActiveDot() && activePointIndex() !== -1) {
        @let activePoint = points()[activePointIndex()];
        @if (activePoint && activePoint.x !== null && activePoint.y !== null) {
          <!-- Ranges have a dot at both ends -->
          @for (end of rangePath() ? [[activePoint.x, activePoint.y], [activePoint.x0, activePoint.y0]] : [[activePoint.x, activePoint.y]]; track $index) {
          <svg:circle
            class="recharts-area-active-dot"
            [attr.cx]="end[0]"
            [attr.cy]="end[1]"
            [attr.r]="activeDotProps().r || 4"
            [attr.fill]="activeDotProps().fill || stroke()"
            [attr.stroke]="activeDotProps().stroke || '#fff'"
            [attr.stroke-width]="activeDotProps().strokeWidth || 2" />
          }
        }
      }
      @if (label(); as look) {
        <svg:g ngx-own-labels [label]="look"></svg:g>
      }
      <ng-content select="[ngx-label-list]" />
    }
  `
})
export class AreaComponent implements OnDestroy {
  private scaleService = inject(ScaleService);
  private responsiveService = inject(ResponsiveContainerService, { optional: true });
  private tooltipService = inject(CHART_TOOLTIP_SERVICE, { optional: true });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private chartDataService = inject(ChartDataService, { optional: true });
  private axisService = inject(CartesianAxisService, { optional: true });
  clipPathService = inject(ClipPathService, { optional: true });

  private static nextId = 0;
  private readonly itemId = `area-${AreaComponent.nextId++}`;
  
  private readonly item = computed((): GraphicalItemInfo => ({
    id: this.itemId,
    type: 'area',
    dataKey: this.dataKey(),
    legendType: this.legendType(),
    data: this.data().length > 0 ? this.data() : undefined,
    name: this.name()?.toString(),
    unit: this.unit(),
    fill: this.fill(),
    stroke: this.stroke(),
    fillOpacity: this.fillOpacity(),
    xAxisId: this.xAxisId(),
    yAxisId: this.yAxisId(),
    hide: this.hide(),
    stackId: this.stackId(),
  }));

  constructor() {
    effect(() => {
      this.registryService?.replace(this.itemId, this.item());
    });
  }
  
  ngOnDestroy(): void {
    this.registryService?.unregister(this.itemId);
  }

  dataKey = input.required<string>();
  data = input<ChartData[]>([]);
  fill = input<string>('#3182bd');
  fillOpacity = input<number>(0.6);
  stroke = input<string>('#3182bd');
  strokeWidth = input<number>(1);
  /** Icon in the legend, 'none' leaves the item out */
  legendType = input<string>('line');
  dot = input<boolean>(false);
  /** true, or the inputs of a label list */
  label = input<boolean | Record<string, any>>(false);
  dotSize = input<number>(3);
  connectNulls = input<boolean>(false);
  baseValue = input<number | 'dataMin' | 'dataMax' | undefined>(undefined);
  activeDot = input<boolean | Record<string, any> | any>(true);
  hide = input<boolean>(false);
  type = input<CurveType>('linear');
  name = input<string | number | undefined>(undefined);
  unit = input<string | number | undefined>(undefined);
  xAxisId = input<string | number>(0);
  yAxisId = input<string | number>(0);
  stackId = input(undefined, { transform: (id?: string | number) => (id == null ? undefined : String(id)) });

  areaClick = output<ChartMouseEvent>();
  areaMouseDown = output<ChartMouseEvent>();
  areaMouseUp = output<ChartMouseEvent>();
  areaMouseMove = output<ChartMouseEvent>();
  areaMouseOver = output<ChartMouseEvent>();
  areaMouseOut = output<ChartMouseEvent>();
  areaMouseEnter = output<ChartMouseEvent>();
  areaMouseLeave = output<ChartMouseEvent>();

  // Chart dimensions
  chartWidth = input<number>(400);
  chartHeight = input<number>(300);

  // Chart margins
  margin = input<{ top: number; right: number; bottom: number; left: number }>({
    top: 20, right: 30, bottom: 40, left: 40
  });

  private dims = createChartDimensions(
    this.responsiveService,
    this.chartWidth,
    this.chartHeight,
    this.margin
  );

  actualWidth = this.dims.actualWidth;
  actualHeight = this.dims.actualHeight;
  plotArea = this.dims.plotArea;
  
  readonly labelEntries = computed(() => {
    const rows = this.resolvedData();
    const stacked = this.stackId() == null ? undefined : this.axisService?.stackedValues(this.item());
    return this.points().flatMap(({ x, y }, index) =>
      x === null || y === null || !rows[index] ? [] : labelEntry((stacked?.[index] ?? getValueRange(rows[index], this.dataKey()))?.[1], rows[index], { x, y, width: 0, height: 0 }));
  });

  resolvedData = computed(() => {
    const explicit = this.data();
    return explicit.length > 0 ? explicit : (this.chartDataService?.data() ?? []);
  });

  private readonly vertical = computed(() => this.chartDataService?.layout() === 'vertical');

  /** One point per row on the axis. Rows without a value interrupt the area. */
  points = computed((): AreaPoint[] => {
    const data = this.resolvedData();
    const dataKey = this.dataKey();
    const plotArea = this.plotArea();
    if (!data.length || plotArea.width <= 0 || plotArea.height <= 0) return [];

    const stacked = this.stackId() == null ? undefined : this.axisService?.stackedValues(this.item());
    const vertical = this.vertical();
    const [alongId, valueId] = vertical ? [this.yAxisId(), this.xAxisId()] : [this.xAxisId(), this.yAxisId()];
    const alongAxis = this.axisService?.axis(vertical ? 'y' : 'x', alongId);
    const alongScale = this.scaleService.createLinearScale([0, data.length - 1], [0, plotArea.width]);
    const sharedScale = this.axisService?.valueScale(valueId, dataKey, data, this.stackId());
    const onCategoryAxis = this.axisService?.axis(vertical ? 'x' : 'y', valueId)?.settings.type === 'category';
    // The axis has nothing to show, so neither has the area
    if (this.axisService && !sharedScale && !onCategoryAxis) return [];
    // Outside of a chart, or next to a second category axis, the area scales itself
    const valueScale = sharedScale
      ?? this.scaleService.createLinearScale(
        this.axisService?.stackDomain(this.item()) ?? this.scaleService.getLinearDomain(data, dataKey), [plotArea.height, 0]);
    const base = this.resolveBaseValue(valueScale.domain() as [number, number]);

    return data.map((item, index): AreaPoint => {
      const along = alongAxis ? alongAxis.position(item, index) : alongScale(index);

      const own = getValueRange(item, dataKey);
      const isRange = Array.isArray(item[dataKey]);
      const [from, to] = stacked?.[index] ?? (isRange ? own : null) ?? [base, own?.[1]];
      const missing = along === null || to === undefined || (own === null && !(stacked && this.connectNulls()));
      const place = Number((along ?? 0).toFixed(1));
      const start = Number(valueScale(from).toFixed(1));
      const reached = missing ? NaN : Number(valueScale(to).toFixed(1));
      // Some scales have no place for a value, like zero on a log scale
      const end = Number.isFinite(start) && Number.isFinite(reached) ? reached : null;
      return {
        ...(vertical ? { x: end, y: place, x0: start, y0: place } : { x: place, y: end, x0: place, y0: start }),
        value: isRange ? item[dataKey] : own?.[1] ?? null,
        payload: item,
      };
    });
  });

  /** Where the area ends when it is neither stacked nor a range: zero, or the end of the axis closest to it */
  private resolveBaseValue(domain: [number, number]): number {
    const baseValue = this.baseValue();
    const [min, max] = [Math.min(...domain), Math.max(...domain)];
    if (typeof baseValue === 'number') return baseValue;
    if (baseValue === 'dataMin') return min;
    if (baseValue === 'dataMax') return max;
    return max < 0 ? max : Math.max(min, 0);
  }

  private readonly drawnPoints = computed(() =>
    this.connectNulls() ? this.points().filter(isDrawn) : this.points());

  private readonly curve = computed(() => getCurveFactory(this.type(), this.vertical()));

  private curvePath(x: (point: AreaPoint) => number, y: (point: AreaPoint) => number): string {
    return d3Line<AreaPoint>().defined(isDrawn).x(x).y(y).curve(this.curve())(this.drawnPoints()) ?? '';
  }

  linePath = computed(() => this.curvePath(point => point.x!, point => point.y!));

  /** The other outline, which only ranges have */
  rangePath = computed(() =>
    this.stackId() == null && this.points().some(point => Array.isArray(point.value))
      ? this.curvePath(point => point.x0, point => point.y0)
      : null);

  areaPath = computed(() =>
    d3Area<AreaPoint>()
      .defined(isDrawn)
      .x0(point => point.x0)
      .y0(point => point.y0)
      .x1(point => point.x!)
      .y1(point => point.y!)
      .curve(this.curve())(this.drawnPoints()) ?? '');

  // Active dot configuration
  shouldShowActiveDot = computed(() => {
    return this.activeDot() !== false;
  });

  activeDotProps = computed(() => {
    const config = this.activeDot();
    if (typeof config === 'object' && config !== null) {
      return config;
    }
    return { r: 4, stroke: '#fff', strokeWidth: 2, fill: this.stroke() };
  });

  // Active point index from tooltip service
  activePointIndex = computed(() => {
    if (!this.tooltipService) return -1;

    const isActive = this.tooltipService.active();
    if (!isActive) return -1;

    const points = this.points();
    const index = this.tooltipService.activeIndexIn(this.points().map(point => point.payload));
    if (index !== undefined) return index;

    const tooltipX = this.tooltipService.coordinate().x;

    let closestIndex = -1;
    let minDistance = Infinity;

    points.forEach((point, index) => {
      const distance = Math.abs((point.x ?? Infinity) - tooltipX);
      if (distance < minDistance) {
        minDistance = distance;
        closestIndex = index;
      }
    });

    return closestIndex;
  });

  handleAreaClick(event: MouseEvent) {
    this.areaClick.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleAreaMouseEnter(event: MouseEvent) {
    this.areaMouseEnter.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleAreaMouseDown(event: MouseEvent) {
    this.areaMouseDown.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleAreaMouseUp(event: MouseEvent) {
    this.areaMouseUp.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleAreaMouseMove(event: MouseEvent) {
    this.areaMouseMove.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleAreaMouseOver(event: MouseEvent) {
    this.areaMouseOver.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleAreaMouseOut(event: MouseEvent) {
    this.areaMouseOut.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleAreaMouseLeave(event: MouseEvent) {
    this.areaMouseLeave.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    });
  }
}
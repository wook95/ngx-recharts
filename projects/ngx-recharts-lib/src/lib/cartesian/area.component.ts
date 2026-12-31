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
  x: number;
  /** null when the row has no value */
  y: number | null;
  /** y of the lower edge: the stack below, the start of a range or the base value */
  y0: number;
  value: any;
  payload: ChartData;
}

@Component({
  selector: 'svg:g[ngx-area]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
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
          @if (point.y !== null) {
          <svg:circle
            class="recharts-area-dot"
            [attr.cx]="point.x"
            [attr.cy]="point.y"
            [attr.r]="dotSize()"
            [attr.fill]="stroke()"
            [attr.stroke]="'#fff'"
            [attr.stroke-width]="1" />
          }
        }
      }

      <!-- Active Dot (shown when tooltip is active) -->
      @if (shouldShowActiveDot() && activePointIndex() !== -1) {
        @let activePoint = points()[activePointIndex()];
        @if (activePoint && activePoint.y !== null) {
          <!-- Ranges have a dot at both ends -->
          @for (y of rangePath() ? [activePoint.y, activePoint.y0] : [activePoint.y]; track $index) {
          <svg:circle
            class="recharts-area-active-dot"
            [attr.cx]="activePoint.x"
            [attr.cy]="y"
            [attr.r]="activeDotProps().r || 6"
            [attr.fill]="activeDotProps().fill || '#fff'"
            [attr.stroke]="activeDotProps().stroke || stroke()"
            [attr.stroke-width]="activeDotProps().strokeWidth || 2" />
          }
        }
      }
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
    data: this.data().length > 0 ? this.data() : undefined,
    name: this.name()?.toString(),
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
  fill = input<string>('#8884d8');
  fillOpacity = input<number>(0.6);
  stroke = input<string>('#8884d8');
  strokeWidth = input<number>(1);
  dot = input<boolean>(false);
  dotSize = input<number>(3);
  connectNulls = input<boolean>(false);
  baseValue = input<number | 'dataMin' | 'dataMax' | undefined>(undefined);
  activeDot = input<boolean | Record<string, any> | any>(true);
  hide = input<boolean>(false);
  type = input<CurveType>('linear');
  name = input<string | number | undefined>(undefined);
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
  
  resolvedData = computed(() => {
    const explicit = this.data();
    return explicit.length > 0 ? explicit : (this.chartDataService?.data() ?? []);
  });

  /** One point per row on the axis. Rows without a value have no y and interrupt the area. */
  points = computed((): AreaPoint[] => {
    const data = this.resolvedData();
    const dataKey = this.dataKey();
    const plotArea = this.plotArea();
    if (!data.length || plotArea.width <= 0 || plotArea.height <= 0) return [];

    const stacked = this.stackId() == null ? undefined : this.axisService?.stackedValues(this.item());
    const xAxis = this.axisService?.axis('x', this.xAxisId());
    const xScale = this.scaleService.createLinearScale([0, data.length - 1], [0, plotArea.width]);
    const sharedScale = this.axisService?.valueScale(this.yAxisId(), dataKey, data, this.stackId());
    const onCategoryAxis = this.axisService?.axis('y', this.yAxisId())?.settings.type === 'category';
    // The axis has nothing to show, so neither has the area
    if (this.axisService && !sharedScale && !onCategoryAxis) return [];
    // Outside of a chart, or next to a category y axis, the area scales itself
    const yScale = sharedScale
      ?? this.scaleService.createLinearScale(
        this.axisService?.stackDomain(this.item()) ?? this.scaleService.getLinearDomain(data, dataKey), [plotArea.height, 0]);
    const base = this.resolveBaseValue(yScale.domain() as [number, number]);

    return data.map((item, index): AreaPoint => {
      const x = xAxis ? xAxis.position(item, index) : xScale(index);

      const own = getValueRange(item, dataKey);
      const isRange = Array.isArray(item[dataKey]);
      const [from, to] = stacked?.[index] ?? (isRange ? own : null) ?? [base, own?.[1]];
      const missing = x === null || to === undefined || (own === null && !(stacked && this.connectNulls()));
      return {
        x: Number((x ?? 0).toFixed(1)),
        y: missing ? null : Number(yScale(to).toFixed(1)),
        y0: Number(yScale(from).toFixed(1)),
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
    this.connectNulls() ? this.points().filter(point => point.y !== null) : this.points());

  private curvePath(y: (point: AreaPoint) => number): string {
    return d3Line<AreaPoint>()
      .defined(point => point.y !== null)
      .x(point => point.x)
      .y(y)
      .curve(getCurveFactory(this.type()))(this.drawnPoints()) ?? '';
  }

  linePath = computed(() => this.curvePath(point => point.y!));

  /** Lower outline, which only ranges have */
  rangePath = computed(() =>
    this.stackId() == null && this.points().some(point => Array.isArray(point.value)) ? this.curvePath(point => point.y0) : null);

  areaPath = computed(() =>
    d3Area<AreaPoint>()
      .defined(point => point.y !== null)
      .x(point => point.x)
      .y0(point => point.y0)
      .y1(point => point.y!)
      .curve(getCurveFactory(this.type()))(this.drawnPoints()) ?? '');

  // Active dot configuration
  shouldShowActiveDot = computed(() => {
    return this.activeDot() !== false;
  });

  activeDotProps = computed(() => {
    const config = this.activeDot();
    if (typeof config === 'object' && config !== null) {
      return config;
    }
    return { r: 6, stroke: this.stroke(), strokeWidth: 2, fill: '#fff' };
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
      const distance = Math.abs(point.x - tooltipX);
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
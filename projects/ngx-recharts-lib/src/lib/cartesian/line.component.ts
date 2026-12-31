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
import { line as d3Line } from 'd3-shape';
import { CurveType, getCurveFactory } from '../util/curve-factory';
import { ChartData, getNullableNumericValue } from '../core/types';
import { ChartMouseEvent } from '../core/event-types';
import { ScaleService } from '../services/scale.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { createChartDimensions } from '../shared/chart-dimensions';
import { ChartDataService } from '../services/chart-data.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ClipPathService } from '../services/clip-path.service';
import { ERROR_BAR_HOST, ErrorBarPoint } from './error-bar-host';

export interface LinePoint {
  /** The coordinate of the value is null when the row has none */
  x: number | null;
  y: number | null;
  value: any;
  payload: ChartData;
}

@Component({
  selector: 'svg:g[ngx-line]',
  standalone: true,
  imports: [OwnLabelsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: LABEL_LIST_HOST, useExisting: LineComponent }, { provide: ERROR_BAR_HOST, useExisting: LineComponent }],
  host: {
    '[attr.clip-path]': 'clipPathService?.shouldClip() ? clipPathService.clipPathUrl() : null',
  },
  template: `
    @if (!hide() && finalPoints().length > 0) {
      <ng-content select="[ngx-error-bar]" />
      <!-- Line path, a single point has none -->
      @if (finalPoints().length > 1) {
      <svg:path
        class="recharts-line-curve"
        [attr.d]="linePath()"
        [attr.stroke]="stroke()"
        [attr.stroke-width]="strokeWidth()"
        [attr.stroke-dasharray]="strokeDasharray()"
        [attr.fill]="fill()"
        [style]="animationStyle()"
        stroke-linejoin="round"
        stroke-linecap="round"
        (click)="handleClick($event)"
        (mousedown)="handleMouseDown($event)"
        (mouseup)="handleMouseUp($event)"
        (mousemove)="handleMouseMove($event)"
        (mouseover)="handleMouseOver($event)"
        (mouseout)="handleMouseOut($event)"
        (mouseenter)="handleMouseEnter($event)"
        (mouseleave)="handleMouseLeave($event)" />
      }

      <!-- Regular Dots -->
      @if (shouldShowDots()) {
        @for (point of finalPoints(); track $index) {
          @if (point.x !== null && point.y !== null) {
          <svg:circle
            class="recharts-line-dot"
            [attr.cx]="point.x"
            [attr.cy]="point.y"
            [attr.r]="dotProps().r || 3"
            [attr.fill]="dotProps().fill || '#fff'"
            [attr.stroke]="dotProps().stroke || stroke()"
            [attr.stroke-dasharray]="dotProps().strokeDasharray || strokeDasharray()"
            [attr.stroke-width]="dotProps().strokeWidth || strokeWidth()" />
          }
        }
      }

      <!-- Active Dot (shown when tooltip is active) -->
      @if (shouldShowActiveDot() && activePointIndex() !== -1) {
        @let activePoint = finalPoints()[activePointIndex()];
        @if (activePoint && activePoint.x !== null && activePoint.y !== null) {
          <svg:circle
            class="recharts-line-active-dot"
            [attr.cx]="activePoint.x"
            [attr.cy]="activePoint.y"
            [attr.r]="activeDotProps().r || 4"
            [attr.fill]="activeDotProps().fill || stroke()"
            [attr.stroke]="activeDotProps().stroke || '#fff'"
            [attr.stroke-width]="activeDotProps().strokeWidth || 2" />
        }
      }
      @if (label(); as look) {
        <svg:g ngx-own-labels [label]="look"></svg:g>
      }
      <ng-content select="[ngx-label-list]" />
    }
  `,
})
export class LineComponent implements OnDestroy {
  private scaleService = inject(ScaleService);
  private responsiveService = inject(ResponsiveContainerService, { optional: true });
  private tooltipService = inject(CHART_TOOLTIP_SERVICE, { optional: true });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private chartDataService = inject(ChartDataService, { optional: true });
  private axisService = inject(CartesianAxisService, { optional: true });
  clipPathService = inject(ClipPathService, { optional: true });

  private static nextId = 0;
  readonly itemId = `line-${LineComponent.nextId++}`;

  constructor() {
    effect(() => {
      this.registryService?.replace(this.itemId, {
        id: this.itemId,
        type: 'line',
        dataKey: this.dataKey(),
        legendType: this.legendType(),
        strokeDasharray: this.strokeDasharray(),
        data: this.data().length > 0 ? this.data() : undefined,
        name: this.name()?.toString(),
        unit: this.unit(),
        stroke: this.stroke(),
        xAxisId: this.xAxisId(),
        yAxisId: this.yAxisId(),
        hide: this.hide(),
        strokeWidth: typeof this.strokeWidth() === 'number'
          ? this.strokeWidth() as number
          : parseInt(this.strokeWidth() as string, 10) || 1,
      });
    });
  }

  ngOnDestroy(): void {
    this.registryService?.unregister(this.itemId);
  }

  // Core recharts API inputs
  dataKey = input.required<string>();
  data = input<ChartData[]>([]);

  // Interpolation type
  type = input<CurveType>('linear');

  // Axis IDs
  xAxisId = input<string | number>(0);
  yAxisId = input<string | number>(0);

  // Legend
  legendType = input<'line' | 'plainline' | 'square' | 'rect' | 'circle' | 'cross' | 'diamond' | 'star' | 'triangle' | 'wye' | 'none'>('line');

  // Dot configuration
  dot = input<boolean | Record<string, any> | any>(true);
  activeDot = input<boolean | Record<string, any> | any>(true);

  // Label configuration
  label = input<boolean | Record<string, any> | any>(false);

  // Visibility
  hide = input<boolean>(false);

  // Points (usually calculated internally)
  points = input<LinePoint[]>([]);

  // Styling
  stroke = input<string>('#3182bd');
  strokeWidth = input<string | number>(1);
  strokeDasharray = input<string | undefined>(undefined);
  fill = input<string>('none');

  // Layout

  // Data connection
  connectNulls = input<boolean>(false);

  // Category key for band scale lookup
  categoryKey = input<string>('name');

  // Tooltip/Legend data
  unit = input<string | number | undefined>(undefined);
  name = input<string | number | undefined>(undefined);

  // Animation
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(1500);
  animationEasing = input<'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'linear'>('ease');

  animationStyle = computed(() => {
    if (!this.isAnimationActive()) return {};
    const delay = `${this.animationBegin()}ms`;
    const duration = `${this.animationDuration()}ms`;
    const easing = this.animationEasing();
    return { transition: `all ${duration} ${easing} ${delay}` };
  });

  // Unique ID
  id = input<string | undefined>(undefined);

  // Event handlers
  onAnimationStart = input<(() => void) | undefined>(undefined);
  onAnimationEnd = input<(() => void) | undefined>(undefined);
  /** @deprecated Use (lineClick) output instead */
  onClick = input<((event: Event) => void) | undefined>(undefined);
  /** @deprecated Use (lineMouseDown) output instead */
  onMouseDown = input<((event: MouseEvent) => void) | undefined>(undefined);
  /** @deprecated Use (lineMouseUp) output instead */
  onMouseUp = input<((event: MouseEvent) => void) | undefined>(undefined);
  /** @deprecated Use (lineMouseMove) output instead */
  onMouseMove = input<((event: MouseEvent) => void) | undefined>(undefined);
  /** @deprecated Use (lineMouseOver) output instead */
  onMouseOver = input<((event: MouseEvent) => void) | undefined>(undefined);
  /** @deprecated Use (lineMouseOut) output instead */
  onMouseOut = input<((event: MouseEvent) => void) | undefined>(undefined);
  /** @deprecated Use (lineMouseEnter) output instead */
  onMouseEnter = input<((event: MouseEvent) => void) | undefined>(undefined);
  /** @deprecated Use (lineMouseLeave) output instead */
  onMouseLeave = input<((event: MouseEvent) => void) | undefined>(undefined);

  // Angular output() event emitters (preferred API)
  lineClick = output<ChartMouseEvent>();
  lineMouseDown = output<ChartMouseEvent>();
  lineMouseUp = output<ChartMouseEvent>();
  lineMouseMove = output<ChartMouseEvent>();
  lineMouseOver = output<ChartMouseEvent>();
  lineMouseOut = output<ChartMouseEvent>();
  lineMouseEnter = output<ChartMouseEvent>();
  lineMouseLeave = output<ChartMouseEvent>();

  // Chart dimensions
  chartWidth = input<number>(400);
  chartHeight = input<number>(300);

  // Chart margins
  margin = input<{ top: number; right: number; bottom: number; left: number }>({
    top: 20,
    right: 30,
    bottom: 40,
    left: 40,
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

  /** Points with the numbers error bars start from */
  readonly errorPoints = computed((): ErrorBarPoint[] => {
    const rows = this.resolvedData();
    const vertical = this.chartDataService?.layout() === 'vertical';
    return this.finalPoints().flatMap((point, index) => {
      const row = rows[index];
      if (!row) return [];
      const value = getNullableNumericValue(row, this.dataKey());
      return { x: point.x, y: point.y, value: vertical ? { x: value, y: null } : { x: null, y: value }, row };
    });
  });

  readonly labelEntries = computed(() => this.errorPoints().flatMap(({ x, y, value, row }) =>
    x === null || y === null ? [] : labelEntry(value.x ?? value.y, row, { x, y, width: 0, height: 0 })));

  resolvedData = computed(() => {
    const explicit = this.data();
    return explicit.length > 0 ? explicit : (this.chartDataService?.data() ?? []);
  });

  // Computed properties
  private readonly vertical = computed(() => this.chartDataService?.layout() === 'vertical');

  calculatedPoints = computed(() => {
    const data = this.resolvedData();
    const dataKey = this.dataKey();
    const plotArea = this.plotArea();

    if (!data.length || plotArea.width <= 0 || plotArea.height <= 0) return [];

    const vertical = this.vertical();
    const [alongId, valueId] = vertical ? [this.yAxisId(), this.xAxisId()] : [this.xAxisId(), this.yAxisId()];
    const alongAxis = this.axisService?.axis(vertical ? 'y' : 'x', alongId);
    // Outside of a chart the line scales itself
    const alongScale = alongAxis ? null : this.scaleService.createLinearScale([0, data.length - 1], [0, plotArea.width]);
    const valueScale = this.axisService?.valueScale(valueId, dataKey, data)
      ?? this.scaleService.createLinearScale(this.scaleService.getLinearDomain(data, dataKey), [plotArea.height, 0]);

    return data.map((item, index): LinePoint => {
      const along = alongAxis ? alongAxis.position(item, index) : alongScale!(index);
      const value = getNullableNumericValue(item, dataKey);
      // Without a place on the category axis the row interrupts the line, like one without a value
      const place = Number((along ?? 0).toFixed(1));
      const end = value === null ? NaN : Number(valueScale(value).toFixed(1));
      // Some scales have no place for a value, like zero on a log scale
      const measure = along === null || !Number.isFinite(end) ? null : end;
      return {
        x: vertical ? measure : place,
        y: vertical ? place : measure,
        value,
        payload: item,
      };
    });
  });

  // Use provided points or calculated points
  finalPoints = computed(() => {
    const providedPoints = this.points();
    return providedPoints.length > 0 ? providedPoints : this.calculatedPoints();
  });

  linePath = computed(() => {
    const points = this.finalPoints();
    if (points.length === 0) return '';
    const lineGen = d3Line<LinePoint>()
      .x(d => d.x!)
      .y(d => d.y!)
      .curve(getCurveFactory(this.type(), this.vertical()));
    const hasValue = (d: LinePoint) => d.x !== null && d.y !== null;
    // recharts always skips missing values in vertical charts
    if (this.connectNulls() || this.vertical()) {
      return lineGen(points.filter(hasValue)) || '';
    }
    return lineGen.defined(hasValue)(points) || '';
  });

  // Dot configuration
  shouldShowDots = computed(() => {
    const dotConfig = this.dot();
    // A single point has no line, without its dot nothing would be visible
    return dotConfig !== false || this.finalPoints().length === 1;
  });

  dotProps = computed(() => {
    const dotConfig = this.dot();
    if (typeof dotConfig === 'object' && dotConfig !== null) {
      return dotConfig;
    }
    return {};
  });

  // Active dot configuration
  shouldShowActiveDot = computed(() => {
    const activeDotConfig = this.activeDot();
    return activeDotConfig !== false;
  });

  activeDotProps = computed(() => {
    const activeDotConfig = this.activeDot();
    if (typeof activeDotConfig === 'object' && activeDotConfig !== null) {
      return activeDotConfig;
    }
    return { r: 4, stroke: '#fff', strokeWidth: 2, fill: this.stroke() };
  });

  // Active point index from tooltip service
  activePointIndex = computed(() => {
    if (!this.tooltipService) {
      return -1;
    }

    const isActive = this.tooltipService.active();
    if (!isActive) {
      return -1;
    }

    const points = this.finalPoints();
    const index = this.tooltipService.activeIndexIn(points.map(point => point.payload));
    if (index !== undefined) return index;

    const tooltipCoordinate = this.tooltipService.coordinate();
    const tooltipX = tooltipCoordinate.x;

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

  // Event handler methods
  handleClick(event: Event) {
    const chartEvent: ChartMouseEvent = {
      nativeEvent: event as MouseEvent,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    };
    this.lineClick.emit(chartEvent);
    this.onClick()?.(event);
  }

  handleMouseDown(event: MouseEvent) {
    const chartEvent: ChartMouseEvent = {
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    };
    this.lineMouseDown.emit(chartEvent);
    this.onMouseDown()?.(event);
  }

  handleMouseUp(event: MouseEvent) {
    const chartEvent: ChartMouseEvent = {
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    };
    this.lineMouseUp.emit(chartEvent);
    this.onMouseUp()?.(event);
  }

  handleMouseMove(event: MouseEvent) {
    const chartEvent: ChartMouseEvent = {
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    };
    this.lineMouseMove.emit(chartEvent);
    this.onMouseMove()?.(event);
  }

  handleMouseOver(event: MouseEvent) {
    const chartEvent: ChartMouseEvent = {
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    };
    this.lineMouseOver.emit(chartEvent);
    this.onMouseOver()?.(event);
  }

  handleMouseOut(event: MouseEvent) {
    const chartEvent: ChartMouseEvent = {
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    };
    this.lineMouseOut.emit(chartEvent);
    this.onMouseOut()?.(event);
  }

  handleMouseEnter(event: MouseEvent) {
    const chartEvent: ChartMouseEvent = {
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    };
    this.lineMouseEnter.emit(chartEvent);
    this.onMouseEnter()?.(event);
  }

  handleMouseLeave(event: MouseEvent) {
    const chartEvent: ChartMouseEvent = {
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: this.resolvedData(),
      index: 0,
    };
    this.lineMouseLeave.emit(chartEvent);
    this.onMouseLeave()?.(event);
  }

  // Get active point for tooltip
  getActivePoint(): LinePoint | null {
    const index = this.activePointIndex();
    const points = this.finalPoints();
    return index >= 0 && index < points.length ? points[index] : null;
  }
}

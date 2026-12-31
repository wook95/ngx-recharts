import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  contentChildren,
} from '@angular/core';
import { CellComponent, cellLook } from '../component/cell.component';
import { LABEL_LIST_HOST, labelEntry } from '../component/label-list-host';
import { ChartMouseEvent } from '../core/event-types';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemInfo, GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { TooltipService } from '../services/tooltip.service';
import { ScaleService } from '../services/scale.service';
import { createChartDimensions } from '../shared/chart-dimensions';
import { ClipPathService } from '../services/clip-path.service';
import { SymbolsComponent, SymbolType } from '../shape/symbols.component';
import { CurveComponent, CurveType } from '../shape/curve.component';
import { getNullableNumericValue } from '../core/types';
import { ERROR_BAR_HOST, ErrorBarPoint } from './error-bar-host';

export interface ScatterPoint {
  /** Null when the row has no value on the axis, the point is not drawn then */
  x: number | null;
  y: number | null;
  size?: number;
  payload: any;
}

@Component({
  selector: 'svg:g[ngx-scatter]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: LABEL_LIST_HOST, useExisting: ScatterComponent }, { provide: ERROR_BAR_HOST, useExisting: ScatterComponent }],
  imports: [SymbolsComponent, CurveComponent],
  host: {
    '[attr.clip-path]': 'clipPathService?.shouldClip() ? clipPathService.clipPathUrl() : null',
  },
  template: `
    @if (!hide()) {
      @if (line()) {
        <svg:g ngx-curve class="recharts-scatter-line" [points]="linePoints()" [type]="lineJointType()" [stroke]="fill()" [fill]="'none'" />
      }
      <ng-content select="[ngx-error-bar]" />
      @for (point of scatterPoints(); track $index) {
        @let look = looks()[$index];
        @if (point.x !== null && point.y !== null) {
        <svg:g ngx-symbols
          [type]="shape()"
          [cx]="point.x"
          [cy]="point.y"
          [size]="point.size ?? 64"
          [class]="look.className"
          [opacity]="look.opacity"
          [fill]="look.fill ?? fill()"
          [stroke]="look.stroke ?? stroke() ?? 'none'"
          [strokeWidth]="look.strokeWidth ?? 1"
          [isAnimationActive]="isAnimationActive()"
          [animationBegin]="animationBegin()"
          [animationDuration]="animationDuration()"
          [animationEasing]="animationEasing()"
          (symbolClick)="handleScatterClick($event, point, $index)"
          (symbolMouseDown)="handleScatterMouseDown($event, point, $index)"
          (symbolMouseUp)="handleScatterMouseUp($event, point, $index)"
          (symbolMouseMove)="handleScatterMouseMove($event, point, $index)"
          (symbolMouseOver)="handleScatterMouseOver($event, point, $index)"
          (symbolMouseOut)="handleScatterMouseOut($event, point, $index)"
          (symbolMouseEnter)="handleScatterMouseEnter($event, point, $index)"
          (symbolMouseLeave)="handleScatterMouseLeave($event, point, $index)"
        />
        }
      }
      <ng-content select="[ngx-label-list]" />
    }
  `,
})
export class ScatterComponent implements OnDestroy {
  private tooltipService = inject(TooltipService, { optional: true });
  private chartDataService = inject(ChartDataService, { optional: true });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private responsiveService = inject(ResponsiveContainerService, { optional: true });
  private scaleService = inject(ScaleService);
  private axisService = inject(CartesianAxisService, { optional: true });
  clipPathService = inject(ClipPathService, { optional: true });

  private static nextId = 0;
  readonly itemId = `scatter-${ScatterComponent.nextId++}`;

  // Inputs
  data = input<any[]>([]);
  dataKey = input<string | { x: string; y: string; z?: string }>('');
  xAxisId = input<string | number>('0');
  yAxisId = input<string | number>('0');
  zAxisId = input<string | number>('0');
  line = input<boolean>(false);
  /** Connects the points, or draws the straight line that fits them best */
  lineType = input<'joint' | 'fitting'>('joint');
  lineJointType = input<CurveType>('linear');
  shape = input<SymbolType>('circle');
  legendType = input<string>('circle');
  fill = input<string>('#8884d8');
  /** Outline of the symbols, none unless given */
  stroke = input<string>();
  name = input<string>('');
  hide = input<boolean>(false);

  // Animation inputs
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(300);
  animationEasing = input<string>('ease');

  // Event outputs
  scatterClick = output<ChartMouseEvent>();
  scatterMouseDown = output<ChartMouseEvent>();
  scatterMouseUp = output<ChartMouseEvent>();
  scatterMouseMove = output<ChartMouseEvent>();
  scatterMouseOver = output<ChartMouseEvent>();
  scatterMouseOut = output<ChartMouseEvent>();
  scatterMouseEnter = output<ChartMouseEvent>();
  scatterMouseLeave = output<ChartMouseEvent>();

  // Chart dimensions (for standalone use)
  chartWidth = input<number>(400);
  chartHeight = input<number>(300);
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

  plotArea = this.dims.plotArea;

  private item = computed<GraphicalItemInfo>(() => {
    const dk = this.dataKey();
    const own = this.data();
    return {
      id: this.itemId,
      type: 'scatter',
      legendType: this.legendType(),
      dataKey: typeof dk === 'string' ? dk : `${dk.x}/${dk.y}`,
      keys: typeof dk === 'string' ? undefined : dk,
      data: own.length > 0 ? own : undefined,
      name: this.name(),
      fill: this.fill(),
      stroke: this.stroke(),
      xAxisId: this.xAxisId(),
      yAxisId: this.yAxisId(),
      zAxisId: this.zAxisId(),
      hide: this.hide(),
    };
  });

  constructor() {
    this.tooltipService?.pointAt.set(this.itemId, index => ({ itemId: this.itemId, index }));
    effect(() => this.registryService?.replace(this.itemId, this.item()));
  }

  ngOnDestroy(): void {
    this.registryService?.unregister(this.itemId);
  }

  /** Points with the numbers error bars start from */
  readonly errorPoints = computed((): ErrorBarPoint[] => this.scatterPoints().map(({ x, y, payload }) => {
    const valueOf = (axis: 'x' | 'y') => {
      const key = this.axisService?.axis(axis, axis === 'x' ? this.xAxisId() : this.yAxisId())?.settings.dataKey ?? this.item().keys?.[axis] ?? this.item().dataKey;
      return getNullableNumericValue(payload, key);
    };
    return { x, y, value: { x: valueOf('x'), y: valueOf('y') }, row: payload };
  }));

  readonly labelEntries = computed(() => this.scatterPoints().flatMap(({ x, y, size, payload }) => {
    if (x === null || y === null) return [];
    const radius = Math.sqrt((size ?? 64) / Math.PI);
    return labelEntry(undefined, payload, { x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius }, this.dims.plotArea());
  }));

  resolvedData = computed(() => {
    const explicit = this.data();
    return explicit.length > 0 ? explicit : (this.chartDataService?.data() ?? []);
  });

  handleScatterClick(event: MouseEvent, point: ScatterPoint, index: number) {
    this.scatterClick.emit({
      nativeEvent: event,
      payload: point.payload,
      index,
      value: point.payload,
      coordinate: { x: point.x!, y: point.y! },
    });
  }

  handleScatterMouseEnter(event: MouseEvent, point: ScatterPoint, index: number) {
    this.tooltipService?.hoveredPoint.set({ itemId: this.itemId, index });
    this.scatterMouseEnter.emit({
      nativeEvent: event,
      payload: point.payload,
      index,
      value: point.payload,
      coordinate: { x: point.x!, y: point.y! },
    });
  }

  handleScatterMouseDown(event: MouseEvent, point: ScatterPoint, index: number) {
    this.scatterMouseDown.emit({
      nativeEvent: event,
      payload: point.payload,
      index,
      value: point.payload,
      coordinate: { x: point.x!, y: point.y! },
    });
  }

  handleScatterMouseUp(event: MouseEvent, point: ScatterPoint, index: number) {
    this.scatterMouseUp.emit({
      nativeEvent: event,
      payload: point.payload,
      index,
      value: point.payload,
      coordinate: { x: point.x!, y: point.y! },
    });
  }

  handleScatterMouseMove(event: MouseEvent, point: ScatterPoint, index: number) {
    this.scatterMouseMove.emit({
      nativeEvent: event,
      payload: point.payload,
      index,
      value: point.payload,
      coordinate: { x: point.x!, y: point.y! },
    });
  }

  handleScatterMouseOver(event: MouseEvent, point: ScatterPoint, index: number) {
    this.scatterMouseOver.emit({
      nativeEvent: event,
      payload: point.payload,
      index,
      value: point.payload,
      coordinate: { x: point.x!, y: point.y! },
    });
  }

  handleScatterMouseOut(event: MouseEvent, point: ScatterPoint, index: number) {
    this.scatterMouseOut.emit({
      nativeEvent: event,
      payload: point.payload,
      index,
      value: point.payload,
      coordinate: { x: point.x!, y: point.y! },
    });
  }

  handleScatterMouseLeave(event: MouseEvent, point: ScatterPoint, index: number) {
    this.tooltipService?.hoveredPoint.set(null);
    this.scatterMouseLeave.emit({
      nativeEvent: event,
      payload: point.payload,
      index,
      value: point.payload,
      coordinate: { x: point.x!, y: point.y! },
    });
  }

  scatterPoints = computed((): ScatterPoint[] => {
    const data = this.resolvedData();
    const plotArea = this.plotArea();
    if (!data.length || plotArea.width <= 0 || plotArea.height <= 0) return [];

    const item = this.item();
    const axes = this.axisService;
    if (axes) {
      const sizes = axes.pointSizes(item);
      return data.map((payload, index) => ({ ...axes.pointPosition(item, payload, index), size: sizes[index], payload }));
    }

    // Used without a chart
    const { x: xKey, y: yKey } = item.keys ?? { x: item.dataKey || 'x', y: item.dataKey || 'y' };
    const xScale = this.scaleService.createLinearScale(this.scaleService.getLinearDomain(data, xKey), [0, plotArea.width]);
    const yScale = this.scaleService.createLinearScale(this.scaleService.getLinearDomain(data, yKey), [plotArea.height, 0]);
    return data.map(payload => ({ x: xScale(Number(payload[xKey] ?? 0)), y: yScale(Number(payload[yKey] ?? 0)), payload }));
  });

  private readonly cells = contentChildren(CellComponent);
  protected readonly looks = computed(() => this.resolvedData().map((row, index) => cellLook(this.cells()[index], row)));

  linePoints = computed(() =>
    this.lineType() === 'fitting' ? fittingLine(this.scatterPoints()) : this.scatterPoints());
}

/** Ends of the least squares line through the points */
function fittingLine(points: ScatterPoint[]): { x: number; y: number }[] {
  const drawn = points.filter((p): p is ScatterPoint & { x: number; y: number } => p.x !== null && p.y !== null);
  if (!drawn.length) return [];
  const sum = (value: (p: { x: number; y: number }) => number) => drawn.reduce((total, p) => total + value(p), 0);
  const [xs, ys] = [sum(p => p.x), sum(p => p.y)];
  const spread = drawn.length * sum(p => p.x * p.x) - xs * xs;
  const slope = spread !== 0 ? (drawn.length * sum(p => p.x * p.y) - xs * ys) / spread : 0;
  const at = (x: number) => ({ x, y: slope * x + (ys - slope * xs) / drawn.length });
  const all = drawn.map(p => p.x);
  return [at(Math.min(...all)), at(Math.max(...all))];
}

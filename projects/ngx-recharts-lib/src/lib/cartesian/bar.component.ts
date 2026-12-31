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
import { OwnLabelsComponent } from '../component/own-label.component';
import { ChartData, getValueRange } from '../core/types';
import { HoveredPoint, TooltipService } from '../services/tooltip.service';
import { ChartMouseEvent } from '../core/event-types';
import { ScaleService } from '../services/scale.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { GraphicalItemInfo, GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { createChartDimensions } from '../shared/chart-dimensions';
import { ChartDataService } from '../services/chart-data.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ClipPathService } from '../services/clip-path.service';
import { getBarSlot } from '../util/bar-slots';
import { ERROR_BAR_HOST, ErrorBarPoint } from './error-bar-host';

export interface BarRect {
  /** Where the value ends on the axis: the total of the stack so far, null without a value */
  end: number | null;
  /** Grows to the left or down */
  flipped: boolean;
  /** Number of the row the bar belongs to */
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  value: any;
  payload: ChartData;
}

@Component({
  selector: 'svg:g[ngx-bar]',
  standalone: true,
  imports: [OwnLabelsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: LABEL_LIST_HOST, useExisting: BarComponent }, { provide: ERROR_BAR_HOST, useExisting: BarComponent }],
  host: {
    '[attr.clip-path]': 'clipPathService?.shouldClip() ? clipPathService.clipPathUrl() : null',
  },
  template: `
    @if (!hide() && bars().length > 0) {
      @if (background(); as look) {
        @for (box of backgrounds(); track $index) {
          <svg:rect class="recharts-bar-background-rectangle" fill="#eee"
            [attr.x]="box.x" [attr.y]="box.y" [attr.width]="box.width" [attr.height]="box.height"
            [attr.rx]="resolvedRadius()" [attr.ry]="resolvedRadius()" [style]="styleOf(look)" />
        }
      }
      @for (bar of bars(); track $index) {
        @let look = looks()[bar.index];
        @if (bar.width > 0 && bar.height > 0) {
@if (hasOwnCorners()) {
        <svg:path
          [attr.d]="roundedPath(bar)"
          class="recharts-bar-rectangle"
          [attr.x]="bar.x"
          [attr.y]="bar.y"
          [attr.width]="bar.width"
          [attr.height]="bar.height"
          [class]="look.className"
          [style.opacity]="look.opacity"
          [attr.fill-opacity]="bar.payload['fillOpacity']"
          [attr.fill]="look.fill ?? fill()"
          [attr.stroke]="look.stroke ?? stroke()"
          [attr.stroke-width]="look.strokeWidth ?? strokeWidth()"
          [style]="bar.index === activeRow() ? styleOf(activeBar()) : null"
          [style.transition]="isAnimationActive() ? 'all ' + animationDuration() + 'ms ' + animationEasing() + ' ' + animationBegin() + 'ms' : null"
          (click)="handleBarClick($event, bar.payload, $index)"
          (mousedown)="handleBarMouseDown($event, bar.payload, $index)"
          (mouseup)="handleBarMouseUp($event, bar.payload, $index)"
          (mousemove)="handleBarMouseMove($event, bar.payload, $index)"
          (mouseover)="handleBarMouseOver($event, bar.payload, $index)"
          (mouseout)="handleBarMouseOut($event, bar.payload, $index)"
          (mouseenter)="hover(bar); handleBarMouseEnter($event, bar.payload, $index)"
          (mouseleave)="hover(null); handleBarMouseLeave($event, bar.payload, $index)" />
        } @else {
        <svg:rect
          class="recharts-bar-rectangle"
          [attr.x]="bar.x"
          [attr.y]="bar.y"
          [attr.width]="bar.width"
          [attr.height]="bar.height"
          [class]="look.className"
          [style.opacity]="look.opacity"
          [attr.fill-opacity]="bar.payload['fillOpacity']"
          [attr.fill]="look.fill ?? fill()"
          [attr.stroke]="look.stroke ?? stroke()"
          [attr.stroke-width]="look.strokeWidth ?? strokeWidth()"
          [attr.rx]="resolvedRadius()"
          [attr.ry]="resolvedRadius()"
          [style]="bar.index === activeRow() ? styleOf(activeBar()) : null"
          [style.transition]="isAnimationActive() ? 'all ' + animationDuration() + 'ms ' + animationEasing() + ' ' + animationBegin() + 'ms' : null"
          (click)="handleBarClick($event, bar.payload, $index)"
          (mousedown)="handleBarMouseDown($event, bar.payload, $index)"
          (mouseup)="handleBarMouseUp($event, bar.payload, $index)"
          (mousemove)="handleBarMouseMove($event, bar.payload, $index)"
          (mouseover)="handleBarMouseOver($event, bar.payload, $index)"
          (mouseout)="handleBarMouseOut($event, bar.payload, $index)"
          (mouseenter)="hover(bar); handleBarMouseEnter($event, bar.payload, $index)"
          (mouseleave)="hover(null); handleBarMouseLeave($event, bar.payload, $index)" />
        }
        }
      }
      <ng-content select="[ngx-error-bar]" />
      @if (label(); as look) {
        <svg:g ngx-own-labels [label]="look"></svg:g>
      }
      <ng-content select="[ngx-label-list]" />
    }
  `
})
export class BarComponent implements OnDestroy {
  private scaleService = inject(ScaleService);
  private responsiveService = inject(ResponsiveContainerService, { optional: true });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private chartDataService = inject(ChartDataService, { optional: true });
  private axisService = inject(CartesianAxisService, { optional: true });
  private readonly tooltipService = inject(TooltipService, { optional: true });
  clipPathService = inject(ClipPathService, { optional: true });

  private static nextId = 0;
  readonly itemId = `bar-${BarComponent.nextId++}`;

  private readonly item = computed((): GraphicalItemInfo => ({
    id: this.itemId,
    type: 'bar',
    dataKey: this.dataKey(),
    legendType: this.legendType(),
    data: this.data().length > 0 ? this.data() : undefined,
    name: this.name()?.toString(),
    unit: this.unit(),
    fill: this.fill(),
    stroke: this.stroke(),
    xAxisId: this.xAxisId(),
    yAxisId: this.yAxisId(),
    hide: this.hide(),
    stackId: this.stackId(),
    barSize: this.barSize(),
  }));

  constructor() {
    this.tooltipService?.pointAt?.set(this.itemId, index => this.pointAt(index));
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
  stroke = input<string>('none');
  strokeWidth = input<number | undefined>(undefined);
  hide = input<boolean>(false);
  name = input<string | number | undefined>(undefined);
  xAxisId = input<string | number>(0);
  yAxisId = input<string | number>(0);
  stackId = input(undefined, { transform: (id?: string | number) => (id == null ? undefined : String(id)) });
  categoryKey = input<string>('name');

  // New inputs
  barSize = input<number | undefined>(undefined);
  maxBarSize = input<number | undefined>(undefined);
  /** Smallest length of a bar in pixels, so tiny values stay visible */
  minPointSize = input<number | ((value: number | null, index: number) => number)>(0);
  background = input<boolean | Record<string, any>>(false);
  radius = input<number | [number, number, number, number]>(0);
  /** true, or the inputs of a label list */
  label = input<boolean | Record<string, any>>(false);
  legendType = input<string>('rect');
  unit = input<string | number | undefined>(undefined);
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(400);
  animationEasing = input<string>('ease');
  activeBar = input<boolean | Record<string, any>>(false);

  barClick = output<ChartMouseEvent>();
  barMouseDown = output<ChartMouseEvent>();
  barMouseUp = output<ChartMouseEvent>();
  barMouseMove = output<ChartMouseEvent>();
  barMouseOver = output<ChartMouseEvent>();
  barMouseOut = output<ChartMouseEvent>();
  barMouseEnter = output<ChartMouseEvent>();
  barMouseLeave = output<ChartMouseEvent>();

  // Chart dimensions
  chartWidth = input<number>(400);
  chartHeight = input<number>(300);
  margin = input<{top: number, right: number, bottom: number, left: number}>({
    top: 20, right: 30, bottom: 40, left: 40
  });

  // Shared dimension logic
  dims = createChartDimensions(
    this.responsiveService, this.chartWidth, this.chartHeight, this.margin
  );

  // Resolve radius to a single number for SVG rx/ry
  resolvedRadius = computed(() => {
    const radius = this.radius();
    return Array.isArray(radius) ? 0 : radius;
  });

  protected hasOwnCorners = computed(() => Array.isArray(this.radius()));

  /** Corners start at the end of the value, so they turn with negative bars */
  protected roundedPath({ x, y, width, height, value }: BarRect): string {
    const [topLeft, topRight, bottomRight, bottomLeft] = this.radius() as number[];
    const negative = (Array.isArray(value) ? value[1] - value[0] : value) < 0;
    const [a, b, c, d] = !negative ? [topLeft, topRight, bottomRight, bottomLeft]
      : this.vertical() ? [topRight, topLeft, bottomLeft, bottomRight] : [bottomLeft, bottomRight, topRight, topLeft];
    const limit = Math.min(width, height) / 2;
    const [r1, r2, r3, r4] = [a, b, c, d].map(radius => Math.min(radius ?? 0, limit));
    const corner = (radius: number, dx: number, dy: number) => (radius ? `a${radius},${radius},0,0,1,${dx},${dy}` : '');
    return `M${x},${y + r1}${corner(r1, r1, -r1)}H${x + width - r2}${corner(r2, r2, r2)}`
      + `V${y + height - r3}${corner(r3, -r3, r3)}H${x + r4}${corner(r4, -r4, -r4)}Z`;
  }

  private readonly vertical = computed(() => this.chartDataService?.layout() === 'vertical');

  /** The whole length of the plot area behind every bar */
  protected backgrounds = computed(() => {
    const { width, height } = this.dims.plotArea();
    return this.bars().map(bar => this.vertical()
      ? { x: 0, y: bar.y, width, height: bar.height }
      : { x: bar.x, y: 0, width: bar.width, height });
  });

  /** Row whose bar takes the look of activeBar */
  protected activeRow = computed(() => {
    if (!this.activeBar() || !this.tooltipService?.active()) return -1;
    const itemId = this.tooltipService.activeItemId();
    if (itemId !== undefined && itemId !== this.itemId) return -1;
    return this.tooltipService.activeIndexIn(this.resolvedData()) ?? -1;
  });

  protected styleOf(look: unknown) {
    return typeof look === 'object' ? look as Record<string, any> : null;
  }

  protected hover(bar: BarRect | null) {
    this.tooltipService?.hoveredPoint?.set(bar && this.pointAt(bar.index));
  }

  private pointAt(index: number): HoveredPoint {
    return {
      itemId: this.itemId,
      index,
      center: () => {
        const drawn = this.bars().find(bar => bar.index === index);
        return drawn ? { x: drawn.x + drawn.width / 2, y: drawn.y + drawn.height / 2 } : null;
      },
    };
  }

  /** Middle of the bars with the numbers error bars start from */
  readonly errorPoints = computed((): ErrorBarPoint[] => this.bars().map(({ x, y, width, height, end, payload }) => ({ x: x + width / 2, y: y + height / 2, value: this.vertical() ? { x: end, y: null } : { x: null, y: end }, row: payload })));

  /** The whole chart, seen from the plot area */
  private readonly chartBox = computed(() => {
    const { left, top } = this.responsiveService?.totalOffset() ?? this.margin();
    return { x: -left, y: -top, width: this.dims.actualWidth(), height: this.dims.actualHeight() };
  });

  readonly labelEntries = computed(() => this.bars().map(({ index, x, y, width, height, flipped, end, payload }) => ({ ...labelEntry(end, payload,
    !flipped ? { x, y, width, height }
      : this.vertical() ? { x: x + width, y, width: -width, height } : { x, y: y + height, width, height: -height },
    this.chartBox()), fill: this.looks()[index].fill })));

  private readonly cells = contentChildren(CellComponent);
  protected readonly looks = computed(() => this.resolvedData().map((row, index) => cellLook(this.cells()[index], row)));

  resolvedData = computed(() => {
    const explicit = this.data();
    return explicit.length > 0 ? explicit : (this.chartDataService?.data() ?? []);
  });

  handleBarClick(event: MouseEvent, data: any, index: number) {
    this.barClick.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: data,
      index,
      value: data?.[this.dataKey() as string],
    });
  }

  handleBarMouseEnter(event: MouseEvent, data: any, index: number) {
    this.barMouseEnter.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: data,
      index,
      value: data?.[this.dataKey() as string],
    });
  }

  handleBarMouseDown(event: MouseEvent, data: any, index: number) {
    this.barMouseDown.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: data,
      index,
      value: data?.[this.dataKey() as string],
    });
  }

  handleBarMouseUp(event: MouseEvent, data: any, index: number) {
    this.barMouseUp.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: data,
      index,
      value: data?.[this.dataKey() as string],
    });
  }

  handleBarMouseMove(event: MouseEvent, data: any, index: number) {
    this.barMouseMove.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: data,
      index,
      value: data?.[this.dataKey() as string],
    });
  }

  handleBarMouseOver(event: MouseEvent, data: any, index: number) {
    this.barMouseOver.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: data,
      index,
      value: data?.[this.dataKey() as string],
    });
  }

  handleBarMouseOut(event: MouseEvent, data: any, index: number) {
    this.barMouseOut.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: data,
      index,
      value: data?.[this.dataKey() as string],
    });
  }

  handleBarMouseLeave(event: MouseEvent, data: any, index: number) {
    this.barMouseLeave.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: data,
      index,
      value: data?.[this.dataKey() as string],
    });
  }

  // Computed properties
  bars = computed(() => {
    const data = this.resolvedData();
    const dataKey = this.dataKey();
    const plotArea = this.dims.plotArea();

    if (!data.length || plotArea.width <= 0 || plotArea.height <= 0) return [];

    const vertical = this.chartDataService?.layout() === 'vertical';
    const [alongId, valueId] = vertical ? [this.yAxisId(), this.xAxisId()] : [this.xAxisId(), this.yAxisId()];
    const alongAxis = this.axisService?.axis(vertical ? 'y' : 'x', alongId);
    const ck = this.axisService?.categoryKey(alongId) ?? this.registryService?.categoryKey() ?? this.categoryKey();
    const xScale = this.scaleService.createBandScale(this.scaleService.getCategoryDomain(data, ck), [0, plotArea.width]);
    const bandwidth = alongAxis
      ? this.axisService!.bandSize(alongId) ?? this.maxBarSize() ?? 0
      : xScale.bandwidth();
    // Rows beyond the end of the axis have no place, recharts skips them too
    const bandStart = (item: ChartData, index: number) => {
      if (!alongAxis) return xScale(String(item[ck] ?? '')) ?? 0;
      const center = alongAxis.position(item, index);
      return center === null ? null : center - bandwidth / 2;
    };

    const neighbours = this.registryService?.visibleItems()
      .filter(item => item.type === 'bar' && String((vertical ? item.yAxisId : item.xAxisId) ?? 0) === String(alongId)) ?? [];
    const self = neighbours.find(item => item.id === this.itemId) ?? this.item();
    const slot = getBarSlot(neighbours.includes(self) ? neighbours : [self], self.id, bandwidth, {
      barSize: this.chartDataService?.barSize(),
      barGap: this.chartDataService?.barGap() ?? 4,
      barCategoryGap: this.chartDataService?.barCategoryGap() ?? '10%',
      maxBarSize: this.maxBarSize(),
    });
    const values = self.stackId != null ? this.axisService?.stackedValues(self) : undefined;

    // Outside of a chart, or next to a second category axis, the bar scales itself
    const valueScale = this.axisService?.valueScale(valueId, dataKey, data, self.stackId)
      ?? this.scaleService.createLinearScale(
        this.axisService?.stackDomain(self) ?? this.scaleService.getLinearDomain(data, dataKey), [plotArea.height, 0]);
    const [low, high] = [...valueScale.domain()].sort((a, b) => a - b);
    const clamp = (value: number) => Math.max(low, Math.min(high, value));

    const minPointSize = this.minPointSize();
    return data.flatMap((item, index): BarRect[] => {
      const start = bandStart(item, index);
      if (start === null) return [];

      const own = getValueRange(item, dataKey);
      const range = Array.isArray(item[dataKey]) ? own : null;
      const base = clamp(0);
      // Ranges float, plain bars grow from zero, or from the end of the axis that is closest to it
      const [from, to] = values?.[index]?.map(clamp) ?? range ?? [base, own?.[1] ?? base];
      const valueStart = valueScale(from);
      let valueEnd = valueScale(to);
      // As in recharts, a missing value gets the smallest bar only in upright charts
      const least = vertical && own === null ? 0 : Math.abs(typeof minPointSize === 'function' ? minPointSize(own?.[1] ?? null, index) : minPointSize);
      // Values without a length grow in the direction of positive ones
      const direction = Math.sign(valueEnd - valueStart) || (vertical ? 1 : -1);
      if (Math.abs(valueEnd - valueStart) < least) valueEnd = valueStart + direction * least;
      // Some scales have no place for a value, like zero on a log scale
      if (!Number.isFinite(valueStart) || !Number.isFinite(valueEnd)) return [];
      const along = { at: start + slot.offset + Math.min(0, slot.size), size: Math.abs(slot.size) };
      const across = { at: Math.min(valueStart, valueEnd), size: Math.abs(valueStart - valueEnd) };
      const [horizontal, upright] = vertical ? [across, along] : [along, across];
      return [{
        end: values?.[index]?.[1] ?? own?.[1] ?? null,
        flipped: vertical ? valueEnd < valueStart : valueEnd > valueStart,
        index,
        x: Number(horizontal.at.toFixed(1)),
        y: Number(upright.at.toFixed(1)),
        width: Number(horizontal.size.toFixed(1)),
        height: Number(upright.size.toFixed(1)),
        value: range ? item[dataKey] : own?.[1] ?? 0,
        payload: item,
      }];
    });
  });
}

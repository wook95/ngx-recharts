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
import { GraphicalItemInfo, GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { createChartDimensions } from '../shared/chart-dimensions';
import { ChartDataService } from '../services/chart-data.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ClipPathService } from '../services/clip-path.service';
import { getBarSlot } from '../util/bar-slots';

export interface BarRect {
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
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.clip-path]': 'clipPathService?.shouldClip() ? clipPathService.clipPathUrl() : null',
  },
  template: `
    @if (!hide() && bars().length > 0) {
      @for (bar of bars(); track $index) {
        @if (background()) {
          <svg:rect
            class="recharts-bar-background-rectangle"
            [attr.x]="bar.x"
            [attr.y]="0"
            [attr.width]="bar.width"
            [attr.height]="dims.plotArea().height"
            [attr.fill]="'#eee'"
            [attr.opacity]="0.5" />
        }
        @if (bar.width > 0 && bar.height > 0) {
        <svg:rect
          class="recharts-bar-rectangle"
          [attr.x]="bar.x"
          [attr.y]="bar.y"
          [attr.width]="bar.width"
          [attr.height]="bar.height"
          [attr.fill]="fill()"
          [attr.stroke]="stroke()"
          [attr.stroke-width]="strokeWidth()"
          [attr.rx]="resolvedRadius()"
          [attr.ry]="resolvedRadius()"
          [style.transition]="isAnimationActive() ? 'all ' + animationDuration() + 'ms ' + animationEasing() + ' ' + animationBegin() + 'ms' : null"
          (click)="handleBarClick($event, bar.payload, $index)"
          (mousedown)="handleBarMouseDown($event, bar.payload, $index)"
          (mouseup)="handleBarMouseUp($event, bar.payload, $index)"
          (mousemove)="handleBarMouseMove($event, bar.payload, $index)"
          (mouseover)="handleBarMouseOver($event, bar.payload, $index)"
          (mouseout)="handleBarMouseOut($event, bar.payload, $index)"
          (mouseenter)="handleBarMouseEnter($event, bar.payload, $index)"
          (mouseleave)="handleBarMouseLeave($event, bar.payload, $index)" />
        }
        @if (label()) {
          <svg:text
            class="recharts-bar-label"
            [attr.x]="bar.x + bar.width / 2"
            [attr.y]="bar.y - 4"
            [attr.text-anchor]="'middle'"
            [attr.font-size]="'12'"
            [attr.fill]="'#666'">{{ bar.value }}</svg:text>
        }
      }
    }
  `
})
export class BarComponent implements OnDestroy {
  private scaleService = inject(ScaleService);
  private responsiveService = inject(ResponsiveContainerService, { optional: true });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private chartDataService = inject(ChartDataService, { optional: true });
  private axisService = inject(CartesianAxisService, { optional: true });
  clipPathService = inject(ClipPathService, { optional: true });

  private static nextId = 0;
  private readonly itemId = `bar-${BarComponent.nextId++}`;

  private readonly item = computed((): GraphicalItemInfo => ({
    id: this.itemId,
    type: 'bar',
    dataKey: this.dataKey(),
    data: this.data().length > 0 ? this.data() : undefined,
    name: this.name()?.toString(),
    fill: this.fill(),
    stroke: this.stroke(),
    xAxisId: this.xAxisId(),
    yAxisId: this.yAxisId(),
    hide: this.hide(),
    stackId: this.stackId(),
    barSize: this.barSize(),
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
  stroke = input<string>('none');
  strokeWidth = input<number>(0);
  hide = input<boolean>(false);
  name = input<string | number | undefined>(undefined);
  xAxisId = input<string | number>(0);
  yAxisId = input<string | number>(0);
  stackId = input(undefined, { transform: (id?: string | number) => (id == null ? undefined : String(id)) });
  categoryKey = input<string>('name');

  // New inputs
  barSize = input<number | undefined>(undefined);
  maxBarSize = input<number | undefined>(undefined);
  minPointSize = input<number>(0);
  background = input<boolean | Record<string, any>>(false);
  radius = input<number | [number, number, number, number]>(0);
  label = input<boolean | Record<string, any>>(false);
  legendType = input<string>('rect');
  unit = input<string>('');
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(400);
  animationEasing = input<string>('ease');
  activeBar = input<boolean | Record<string, any>>(false);
  activeIndex = input<number>(-1);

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
    const r = this.radius();
    if (Array.isArray(r)) {
      return r[0];
    }
    return r;
  });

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

    return data.flatMap((item, index): BarRect[] => {
      const start = bandStart(item, index);
      if (start === null) return [];

      const own = getValueRange(item, dataKey);
      const range = Array.isArray(item[dataKey]) ? own : null;
      const base = clamp(0);
      // Ranges float, plain bars grow from zero, or from the end of the axis that is closest to it
      const [from, to] = values?.[index]?.map(clamp) ?? range ?? [base, own?.[1] ?? base];
      const [valueStart, valueEnd] = [valueScale(from), valueScale(to)];
      // Some scales have no place for a value, like zero on a log scale
      if (!Number.isFinite(valueStart) || !Number.isFinite(valueEnd)) return [];
      const along = { at: start + slot.offset + Math.min(0, slot.size), size: Math.abs(slot.size) };
      const across = { at: Math.min(valueStart, valueEnd), size: Math.abs(valueStart - valueEnd) };
      const [horizontal, upright] = vertical ? [across, along] : [along, across];
      return [{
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

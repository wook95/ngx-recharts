import {
  ElementRef,
  signal,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
} from '@angular/core';
import { TextComponent } from '../component/text.component';
import { TickTextStyle } from '../util/visible-ticks';
import { AxisInterval, AxisScale, AxisOrientation, AxisType } from '../core/axis-types';
import { ChartData } from '../core/types';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { ScaleService } from '../services/scale.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ChartDataService } from '../services/chart-data.service';
import { AxisId, CartesianAxisService } from '../services/cartesian-axis.service';

export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

@Component({
  selector: 'svg:g[ngx-cartesian-axis]',
  standalone: true,
  imports: [TextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:g class="recharts-cartesian-axis" [attr.transform]="axisTransform()">
      @if (!hide() && axisSize() !== 0) {
      <!-- Axis line -->
      @if (axisLine()) {
      <svg:line
        class="recharts-cartesian-axis-line"
        [attr.x1]="axisLineCoords().x1"
        [attr.y1]="axisLineCoords().y1"
        [attr.x2]="axisLineCoords().x2"
        [attr.y2]="axisLineCoords().y2"
        [attr.stroke]="axisLineStyle().stroke"
        [attr.stroke-width]="axisLineStyle().strokeWidth"
        fill="none"
      />
      }

      <!-- Ticks -->
      @for (tick of filteredTicks(); track $index) {
      <svg:g
        class="recharts-cartesian-axis-tick"
        [attr.transform]="getTickTransform(tick.coordinate)"
      >
        @if (tickLine()) {
        <svg:line
          class="recharts-cartesian-axis-tick-line"
          [attr.x1]="tickLineCoords().x1"
          [attr.y1]="tickLineCoords().y1"
          [attr.x2]="tickLineCoords().x2"
          [attr.y2]="tickLineCoords().y2"
          [attr.stroke]="tickLineStyle().stroke"
          [attr.stroke-width]="tickLineStyle().strokeWidth"
          fill="none"
        />
        } @if (showTick()) {
        @let at = textPosition(tick);
        <svg:text ngx-text
          className="recharts-cartesian-axis-tick-value"
          [x]="at.x"
          [y]="at.y"
          [width]="textWidth()"
          [textAnchor]="textAnchor()"
          [verticalAnchor]="verticalAnchor()"
          [fill]="textStyle().fill"
          [angle]="angle()"
          [children]="formatTick(tick.value, $index)"
        ></svg:text>
        }
      </svg:g>
      }

      <!-- Label -->
      @if (label()) {
      <svg:text
        class="recharts-label"
        [attr.x]="labelPosition().x"
        [attr.y]="labelPosition().y"
        [attr.text-anchor]="labelTextAnchor()"
        [attr.fill]="labelStyle().fill"
        [attr.transform]="labelTransform()"
      >
        {{ label() }}
      </svg:text>
      } }
    </svg:g>
  `,
})
export class CartesianAxisComponent implements OnDestroy {
  private scaleService = inject(ScaleService);
  private responsiveService = inject(ResponsiveContainerService, {
    optional: true,
  });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private chartDataService = inject(ChartDataService, { optional: true });
  private axisService = inject(CartesianAxisService, { optional: true });

  private static nextId = 0;
  private readonly element: Element = inject(ElementRef).nativeElement;
  private readonly instanceId = `axis-${CartesianAxisComponent.nextId++}`;

  // Recharts CartesianAxis API
  x = input<number>(0);
  y = input<number>(0);
  width = input<number>(0);
  height = input<number>(0);
  orientation = input<AxisOrientation>('bottom');
  viewBox = input<ViewBox>({ x: 0, y: 0, width: 0, height: 0 });
  axisLine = input<boolean | object>(true);
  tickLine = input<boolean | object>(true);
  minTickGap = input<number>(5);
  tickSize = input<number>(6);
  interval = input<AxisInterval>('preserveEnd');
  tick = input<boolean | object>(true);
  label = input<string | number>();
  mirror = input<boolean>(false);
  tickMargin = input<number>(2);

  // Additional inputs for axis functionality
  type = input<AxisType>('category');
  dataKey = input<string>('name');
  tickCount = input<number>(5);
  /** Values to show instead of calculated ones */
  ticksInput = input<(string | number)[]>(undefined, { alias: 'ticks' });
  tickFormatter = input<(value: any, index: number) => string>();
  unit = input<string>();
  name = input<string>();
  hide = input<boolean>(false);
  data = input<ChartData[]>([]);
  chartType = input<'line' | 'area' | 'bar' | 'composed'>('bar');

  // Extended axis inputs
  axisId = input<AxisId>('0');
  /** Space the axis takes next to the plot area: width of a y axis, height of an x axis */
  axisSize = input<number | undefined>(undefined);
  /** Space inside the plot area kept free at the low and high end of the axis */
  axisPadding = input<[number, number]>([0, 0]);
  domain = input<[number | string, number | string] | undefined>(undefined);
  allowDecimals = input<boolean>(true);
  allowDataOverflow = input<boolean>(false);
  scale = input<AxisScale>('auto');
  reversed = input<boolean>(false);
  angle = input<number>(0);
  dx = input<number>(0);
  dy = input<number>(0);

  private axisDirection = computed(() => {
    const orientation = this.orientation();
    return orientation === 'top' || orientation === 'bottom' ? 'x' as const : 'y' as const;
  });

  /** Read from the first drawn text, so page styles count when the axis makes room for its texts */
  private readonly textMeasureStyle = signal<TickTextStyle | undefined>(undefined, {
    equal: (a, b) => a?.fontSize === b?.fontSize && a?.letterSpacing === b?.letterSpacing,
  });

  constructor() {
    afterRenderEffect({
      earlyRead: () => {
        this.filteredTicks();
        const text = this.element.querySelector('.recharts-cartesian-axis-tick-value');
        if (!text) return;
        const { fontSize, letterSpacing } = getComputedStyle(text);
        this.textMeasureStyle.set({ fontSize, letterSpacing });
      },
    });

    // Effects only hand inputs over. Scales and ticks are computed by the services.
    effect(() => {
      this.responsiveService?.setAxisSpace(this.instanceId, {
        side: this.orientation(),
        size: this.occupiedSize(),
      });
    });

    effect(() => {
      this.axisService?.register(this.instanceId, {
        axis: this.axisDirection(),
        axisId: this.axisId(),
        type: this.type(),
        orientation: this.orientation(),
        dataKey: this.dataKey() || undefined,
        name: this.name(),
        unit: this.unit(),
        data: this.data(),
        domain: this.domain(),
        tickCount: this.tickCount(),
        allowDecimals: this.allowDecimals(),
        allowDataOverflow: this.allowDataOverflow(),
        reversed: this.reversed(),
        padding: this.axisPadding(),
        scale: this.scale(),
        ticks: this.ticksInput(),
        tick: this.tick() !== false,
        interval: this.interval(),
        minTickGap: this.minTickGap(),
        tickFormatter: this.tickFormatter(),
        angle: this.angle(),
      });
    });
  }

  ngOnDestroy(): void {
    this.responsiveService?.removeAxisSpace(this.instanceId);
    this.axisService?.unregister(this.instanceId);
  }

  resolvedData = computed(() => {
    const explicit = this.data();
    return explicit.length > 0 ? explicit : (this.chartDataService?.data() ?? []);
  });

  resolvedChartType = computed(() => {
    return this.chartDataService?.chartType() ?? this.chartType();
  });

  // Computed dimensions
  actualWidth = computed(() => {
    const inputWidth = this.width();
    const plotWidth = this.responsiveService?.plotWidth() ?? 0;
    return inputWidth > 0 ? inputWidth : plotWidth > 0 ? plotWidth : 400;
  });

  actualHeight = computed(() => {
    const inputHeight = this.height();
    const plotHeight = this.responsiveService?.plotHeight() ?? 0;
    return inputHeight > 0 ? inputHeight : plotHeight > 0 ? plotHeight : 300;
  });

  // Axis transform
  axisTransform = computed(() => {
    const orientation = this.orientation();
    const x = this.x();
    const y = this.y();
    const distance = this.responsiveService?.axisDistance(this.instanceId) ?? 0;

    if (orientation === 'top') {
      return `translate(${x}, ${y - distance})`;
    } else if (orientation === 'bottom') {
      const height = this.actualHeight();
      return `translate(${x}, ${y + height + distance})`;
    } else if (orientation === 'left') {
      return `translate(${x - distance}, ${y})`;
    } else {
      // right
      const width = this.actualWidth();
      return `translate(${x + width + distance}, ${y})`;
    }
  });

  /** Shared axis of the chart. Absent when the component is used outside of a chart. */
  private resolvedAxis = computed(() => this.axisService?.axis(this.axisDirection(), this.axisId()));

  // Ticks computation
  ticks = computed((): { value: any; coordinate: number }[] => {
    if (this.axisService) return this.resolvedAxis()?.ticks ?? [];

    const data = this.resolvedData();
    const dataKey = this.dataKey();
    const orientation = this.orientation();
    const chartType = this.resolvedChartType();
    const isHorizontal = orientation === 'top' || orientation === 'bottom';
    const size = isHorizontal ? this.actualWidth() : this.actualHeight();
    const isReversed = this.reversed();
    const domainOverride = this.domain();

    if (!data.length || size <= 0) return [];

    if (this.type() === 'category') {
      // Determine if band scale should be used:
      // - bar chartType always uses band
      // - composed chartType uses band when bars are registered
      // - line/area chartType always uses linear
      const useBandScale = chartType === 'bar' ||
        (chartType === 'composed' && (this.registryService?.getItemsByType('bar').length ?? 0) > 0);

      if (useBandScale) {
        // Band scale for discrete data
        const domain = this.scaleService.getCategoryDomain(data, dataKey);
        const range: [number, number] = isReversed ? [size, 0] : [0, size];
        const scale = this.scaleService.createBandScale(domain, range);
        return this.scaleService.generateBandTicks(scale);
      } else {
        // Linear scale for continuous data
        const range: [number, number] = isReversed ? [size, 0] : [0, size];
        const scale = this.scaleService.createLinearScale(
          [0, data.length - 1],
          range
        );
        return data.map((item, index) => ({
          value: String(item[dataKey] || ''),
          coordinate: scale(index),
        }));
      }
    } else {
      // Linear scale for numerical data
      // Use domain override if provided, otherwise auto-compute
      const domain = domainOverride !== undefined
        ? domainOverride as [number, number]
        : (this.chartDataService?.unifiedYDomain()
          ?? (dataKey ? this.scaleService.getLinearDomain(data, dataKey) : null));
      if (!domain) return [];
      // Y-axis should be flipped (high values at top, low at bottom)
      let range: [number, number] = isHorizontal ? [0, size] : [size, 0];
      if (isReversed) {
        range = [range[1], range[0]];
      }
      const scale = this.scaleService.createLinearScale(domain as [number, number], range);
      return this.scaleService.generateLinearTicks(scale, this.tickCount());
    }
  });

  // Filtered ticks based on interval
  filteredTicks = computed((): { value: any; coordinate: number; textCoordinate?: number }[] => {
    if (this.axisService) return this.axisService.visibleTicks(this.axisDirection(), this.axisId(), this.textMeasureStyle());

    const allTicks = this.ticks();
    const interval = this.interval();

    if (typeof interval === 'number') {
      return allTicks.filter((_, index) => index % (interval + 1) === 0);
    }

    // Outside of a chart there is no room to share, all ticks stay
    return allTicks;
  });

  // Show tick text
  showTick = computed(() => {
    const tickInput = this.tick();
    return tickInput !== false;
  });

  // Style computations
  axisLineStyle = computed(() => {
    const axisLineInput = this.axisLine();
    const baseStyle = { stroke: '#666', strokeWidth: 1 };
    return typeof axisLineInput === 'object' && axisLineInput !== null
      ? { ...baseStyle, ...axisLineInput }
      : baseStyle;
  });

  tickLineStyle = computed(() => {
    const tickLineInput = this.tickLine();
    const baseStyle = { stroke: '#666', strokeWidth: 1 };
    return typeof tickLineInput === 'object' && tickLineInput !== null
      ? { ...baseStyle, ...tickLineInput }
      : baseStyle;
  });

  textStyle = computed(() => ({
    fill: '#666',
    fontSize: '12px',
  }));

  labelStyle = computed(() => ({
    fill: '#666',
    fontSize: '14px',
  }));

  // Position computations
  axisLineCoords = computed(() => {
    const orientation = this.orientation();
    const width = this.actualWidth();
    const height = this.actualHeight();

    if (orientation === 'top' || orientation === 'bottom') {
      return { x1: 0, y1: 0, x2: width, y2: 0 };
    } else {
      return { x1: 0, y1: 0, x2: 0, y2: height };
    }
  });

  tickLineCoords = computed(() => {
    const orientation = this.orientation();
    const tickSize = this.tickSize();
    const mirror = this.mirror();
    const multiplier = mirror ? -1 : 1;

    if (orientation === 'top') {
      return { x1: 0, y1: 0, x2: 0, y2: -tickSize * multiplier };
    } else if (orientation === 'bottom') {
      return { x1: 0, y1: 0, x2: 0, y2: tickSize * multiplier };
    } else if (orientation === 'left') {
      return { x1: 0, y1: 0, x2: -tickSize * multiplier, y2: 0 };
    } else {
      // right
      return { x1: 0, y1: 0, x2: tickSize * multiplier, y2: 0 };
    }
  });

  textPosition(tick: { coordinate: number; textCoordinate?: number }) {
    const along = (tick.textCoordinate ?? tick.coordinate) - tick.coordinate;
    const orientation = this.orientation();
    const outwards = orientation === 'top' || orientation === 'left' ? -1 : 1;
    const away = (this.tickSize() + this.tickMargin()) * outwards * (this.mirror() ? -1 : 1);
    const [x, y] = this.axisDirection() === 'x' ? [along, away] : [away, along];
    return { x: x + this.dx(), y: y + this.dy() };
  }

  textAnchor = computed(() => {
    if (this.axisDirection() === 'x') return 'middle';
    return (this.orientation() === 'left') !== this.mirror() ? 'end' : 'start';
  });

  verticalAnchor = computed(() => {
    if (this.axisDirection() === 'y') return 'middle';
    return (this.orientation() === 'bottom') !== this.mirror() ? 'start' : 'end';
  });

  /** Texts that are wider than this continue on the next line */
  textWidth = computed(() => (this.axisDirection() === 'y' ? this.axisSize() : this.actualWidth()));

  /** Labels sit at the outer edge of the axis box, next to the tick texts */
  labelPosition = computed(() => {
    const size = this.boxSize();
    switch (this.orientation()) {
      case 'top': return { x: this.actualWidth() / 2, y: 6 - size };
      case 'bottom': return { x: this.actualWidth() / 2, y: size + 4 };
      case 'left': return { x: 10 - size, y: this.actualHeight() / 2 };
      default: return { x: size - 2, y: this.actualHeight() / 2 };
    }
  });

  labelTextAnchor = computed(() => 'middle');

  labelTransform = computed(() => {
    const orientation = this.orientation();
    const pos = this.labelPosition();
    
    // Rotate Y-axis labels 90 degrees
    if (orientation === 'left' || orientation === 'right') {
      return `rotate(-90, ${pos.x}, ${pos.y})`;
    }
    return '';
  });

  getTickTransform(coordinate: number): string {
    const orientation = this.orientation();
    if (orientation === 'top' || orientation === 'bottom') {
      return `translate(${coordinate}, 0)`;
    } else {
      return `translate(0, ${coordinate})`;
    }
  }

  formatTick(value: any, index = 0): string {
    const formatter = this.tickFormatter();
    return `${formatter ? formatter(value, index) : value}${this.unit() ?? ''}`;
  }

  private boxSize = computed(() => this.axisSize() ?? (this.axisDirection() === 'x' ? 30 : 60));

  private occupiedSize = computed(() => (this.hide() || this.mirror() ? 0 : this.boxSize()));
}

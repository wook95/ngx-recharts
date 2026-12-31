import {
  afterRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { PolarAxisService } from '../services/polar-axis.service';
import { ChartDataService } from '../services/chart-data.service';
import { TooltipComponent, TooltipPayload } from '../component/tooltip.component';
import { DEFAULT_TOOLTIP_CONFIG, TooltipConfig } from '../core/tooltip-types';
import { ChartMouseEvent } from '../core/event-types';
import { ChartData, ChartMargin, getNullableNumericValue } from '../core/types';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { HoveredPoint, TooltipService, TooltipState } from '../services/tooltip.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { SurfaceComponent } from './surface.component';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { GraphicalItemRegistryService, GraphicalItemInfo } from '../services/graphical-item-registry.service';
import { ScaleService } from '../services/scale.service';

/** Texts and ranges like [10, 35] are shown as they are */
const tooltipValue = (row: ChartData, key: string) => {
  const value: unknown = row[key];
  return Array.isArray(value) || typeof value === 'string' ? value : getNullableNumericValue(row, key);
};

/** Bars are known by their fill, everything else by its stroke unless it has none */
const colorOf = ({ type, stroke, fill }: GraphicalItemInfo) =>
  (type !== 'bar' && stroke && stroke !== 'none' ? stroke : fill) || '#8884d8';

/** Row under the pointer, its place along the value axis and in polar charts the pointer itself */
interface HoveredPlace { index: number; at: number; point?: { x: number; y: number } }

@Component({
  selector: 'ngx-chart-container',
  standalone: true,
  imports: [SurfaceComponent, TooltipComponent],

  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="recharts-wrapper"
      (mousemove)="onMouseMove($event)"
      (touchmove)="onTouchMove($event)"
      (mouseenter)="onMouseEnter($event)"
      (mouseleave)="onMouseLeave($event)"
      (click)="onClick($event)"
      (focusin)="onFocus()"
      (keydown)="onKeyDown($event)"
    >
      <ngx-recharts-surface [width]="chartWidth()" [height]="chartHeight()" [accessibilityLayer]="accessibilityLayer()">
        <svg:g [attr.transform]="chartTransform()">
          <!-- Moves to the place of the tooltip among the items, which decides what it covers -->
          <svg:g #cursorLayer pointer-events="none">
            @if (shouldShowCursor() && cursorShape(); as shape) {
              @let box = shape.box;
              @let line = shape.line;
              @if (shape.path) {
                <svg:path [attr.d]="shape.path" stroke="#ccc" [style]="cursorStyle()" class="recharts-cursor recharts-tooltip-cursor" [class.recharts-sector]="shape.isSector" />
              } @else if (box) {
                <svg:rect [attr.x]="box.x" [attr.y]="box.y" [attr.width]="box.width" [attr.height]="box.height"
                  fill="#ccc" stroke="none" [style]="cursorStyle()" class="recharts-cursor recharts-tooltip-cursor" />
              } @else if (line) {
                <svg:line [attr.x1]="line.x1" [attr.y1]="line.y1" [attr.x2]="line.x2" [attr.y2]="line.y2"
                  stroke="#ccc" [style]="cursorStyle()" class="recharts-cursor recharts-tooltip-cursor" />
              }
            }
          </svg:g>
          <ng-content></ng-content>
        </svg:g>
      </ngx-recharts-surface>

      <!-- Tooltip with service binding -->
      <div class="tooltip-container">
        @if (_tooltipService && hasTooltip()) {
          <ngx-tooltip data-chart-tooltip
            [active]="_tooltipService.active()"
            [payload]="_tooltipService.payload()"
            [label]="_tooltipService.label()"
            [coordinate]="_tooltipService.coordinate()"
            [separator]="tooltipConfig().separator"
            [offset]="tooltipConfig().offset"
            [filterNull]="tooltipConfig().filterNull"
            [itemStyle]="tooltipConfig().itemStyle"
            [wrapperStyle]="tooltipConfig().wrapperStyle"
            [contentStyle]="tooltipConfig().contentStyle"
            [labelStyle]="tooltipConfig().labelStyle"
            [cursor]="tooltipConfig().cursor"
            [viewBox]="tooltipConfig().viewBox ?? tooltipBounds()"
            [allowEscapeViewBox]="tooltipConfig().allowEscapeViewBox"
            [position]="tooltipConfig().position"
            [formatter]="tooltipConfig().formatter"
            [labelFormatter]="tooltipConfig().labelFormatter"
            [itemSorter]="tooltipConfig().itemSorter"
            [reverseDirection]="tooltipConfig().reverseDirection"
            [accessibilityLayer]="accessibilityLayer()"
            [shared]="tooltipConfig().shared"
            [snapToDataPoint]="tooltipConfig().snapToDataPoint"
            [isAnimationActive]="tooltipConfig().isAnimationActive"
            [animationDuration]="tooltipConfig().animationDuration"
            [animationEasing]="tooltipConfig().animationEasing"
          >
          </ngx-tooltip>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .recharts-wrapper {
        position: relative;
        cursor: default;
        user-select: none;
      }

      .tooltip-container {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 1000;
      }
    `,
  ],
})
export class ChartContainerComponent {
  protected _tooltipService = inject(TooltipService, { optional: true }) || inject(CHART_TOOLTIP_SERVICE, { optional: true });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private scaleService = inject(ScaleService);
  private readonly polarAxes = inject(PolarAxisService, { optional: true });

  protected get tooltipService(): TooltipService {
    if (!this._tooltipService) {
      throw new Error('TooltipService not found. Make sure it is provided in the chart component.');
    }
    return this._tooltipService;
  }
  private elementRef = inject(ElementRef);
  private readonly chartData = inject(ChartDataService, { optional: true });
  /** The rows a brush leaves visible, or all of them */
  private readonly rows = computed(() => {
    const [data, all] = [this.data(), this.chartData?.allData?.()];
    return all && all === data ? this.chartData!.data() : data;
  });
  private responsiveService = inject(ResponsiveContainerService, {
    optional: true,
  });
  private axes = inject(CartesianAxisService, { optional: true });

  // Chart-level event outputs
  containerClick = output<ChartMouseEvent>();
  containerMouseMove = output<ChartMouseEvent>();
  containerMouseEnter = output<ChartMouseEvent>();
  containerMouseLeave = output<ChartMouseEvent>();

  tooltipComponent = computed(() => this._tooltipService?.placed?.()?.component);
  private readonly cursorLayer = viewChild<ElementRef<SVGGElement>>('cursorLayer');

  // Not required: items under a condition read it before the chart has set it
  data = input<ChartData[]>([]);
  width = input<number>(400);
  height = input<number>(400);
  margin = input<ChartMargin>({ top: 5, right: 5, bottom: 5, left: 5 });
  /** shared=false only works for radial bars among the polar charts */
  private readonly isSharedTooltip = computed(() => this.chartType() !== 'radialBar' || this.tooltipConfig().shared !== false);
  /** Charts whose tooltip belongs to the shape under the pointer instead of a row */
  private readonly hasShapeTooltip = computed(() => ['pie', 'funnel', 'treemap', 'sankey', 'sunburst'].includes(this.chartType()));
  chartType = input<'line' | 'bar' | 'area' | 'composed' | 'pie' | 'radar' | 'radialBar' | string>('line');
  categoryKey = input<string>('name');

  // Tooltip configuration (recharts API)
  /** The chart takes the focus, and the arrow keys move its tooltip from row to row */
  accessibilityLayer = input<boolean>(true);
  /** Shows a tooltip without a ngx-tooltip in the chart */
  tooltip = input<TooltipConfig | undefined>(undefined);
  protected readonly hasTooltip = computed(() => !!this.tooltipComponent() || !!this.tooltip());

  // Merged tooltip configuration with defaults
  // ContentChild Bridge: when user places <ngx-tooltip separator=":"> as a child,
  // its inputs override the config object. This matches Recharts behavior where
  // <Tooltip /> props are the source of truth.
  tooltipConfig = computed(() => {
    const child = this.tooltipComponent();
    if (child) {
      // ContentChild Bridge: child's inputs are authoritative
      return {
        separator: child.separator(),
        offset: child.offset(),
        filterNull: child.filterNull(),
        itemStyle: child.itemStyle(),
        wrapperStyle: child.wrapperStyle(),
        contentStyle: child.contentStyle(),
        labelStyle: child.labelStyle(),
        cursor: child.cursor(),
        viewBox: child.viewBox(),
        allowEscapeViewBox: child.allowEscapeViewBox(),
        position: child.position(),
        formatter: child.formatter(),
        labelFormatter: child.labelFormatter(),
        itemSorter: child.itemSorter(),
        shared: child.shared(),
        active: child.active(),
        defaultIndex: child.defaultIndex(),
        trigger: child.trigger(),
        axisId: child.axisId(),
        reverseDirection: child.reverseDirection(),
        snapToDataPoint: child.snapToDataPoint(),
        isAnimationActive: child.isAnimationActive(),
        animationDuration: child.animationDuration(),
        animationEasing: child.animationEasing(),
      };
    }
    // Fallback: config object merged with defaults
    return {
      ...DEFAULT_TOOLTIP_CONFIG,
      ...this.tooltip(),
    };
  });

  // Cursor computed signals
  shouldShowCursor = computed(() => {
    const tooltipCfg = this.tooltipConfig();
    if (!this.hasTooltip() || tooltipCfg.cursor === false) return false;
    return !!(this._tooltipService && this._tooltipService.active());
  });

  private readonly vertical = computed(() => this.axes?.categoryAxis() === 'y');

  /** What marks the hovered place: the band in bar charts, a cross in scatter charts, a line in all others */
  protected cursorShape = computed((): {
    path?: string;
    isSector?: boolean;
    box?: { x: number; y: number; width: number; height: number };
    line?: { x1: number; y1: number; x2: number; y2: number };
  } | null => {
    const offset = this.plotOffset();
    const coordinate = this._tooltipService!.coordinate();
    const [x, y] = [coordinate.x - offset.left, coordinate.y - offset.top];
    const [width, height] = [this.plotWidth(), this.plotHeight()];
    if (this.hasShapeTooltip()) return null;
    if (this.polarAxes) {
      const path = this.isSharedTooltip() ? this.polarAxes.cursorPath(this.polarIndex()) : null;
      return path ? { path, isSector: this.polarAxes.categoryAxis() === 'radius' } : null;
    }
    if (this.chartType() === 'scatter') return { path: `M${x},0v${height}M0,${y}h${width}` };

    if (this.chartType() === 'bar') {
      const band = this.axes?.bandSize(this.tooltipAxisId());
      if (!band || this._tooltipService!.activeItemId()) return null;
      return { box: this.vertical()
        ? { x: 0.5, y: y - band / 2, width: width - 1, height: band }
        : { x: x - band / 2, y: 0.5, width: band, height: height - 1 } };
    }
    return { line: this.vertical() ? { x1: 0, y1: y, x2: width, y2: y } : { x1: x, y1: 0, x2: x, y2: height } };
  });

  protected cursorStyle = computed(() => {
    const { cursor } = this.tooltipConfig();
    return typeof cursor === 'object' && cursor ? cursor : null;
  });

  // Computed properties
  chartWidth = computed(() => this.width());
  chartHeight = computed(() => this.height());

  // Use responsive service plot dimensions if available, with fallback
  plotWidth = computed(() => {
    if (this.responsiveService) {
      const rpw = this.responsiveService.plotWidth();
      if (rpw > 0) return rpw;
    }
    const m = this.margin();
    return this.width() - m.left - m.right;
  });

  plotHeight = computed(() => {
    if (this.responsiveService) {
      const rph = this.responsiveService.plotHeight();
      if (rph > 0) return rph;
    }
    const m = this.margin();
    return this.height() - m.top - m.bottom;
  });

  /**
   * Band scale for composed charts that contain bars.
   * Null when: not composed, or composed but no bars registered.
   */
  composedBandScale = computed(() => {
    if (this.chartType() !== 'composed') return null;
    if (!this.registryService) return null;

    const hasBars = this.registryService.getItemsByType('bar').length > 0;
    if (!hasBars) return null;

    const data = this.rows();
    if (!data.length) return null;

    const categories = this.scaleService.getCategoryDomain(data, this.categoryKey());
    return this.scaleService.createBandScale(categories, [0, this.plotWidth()]);
  });

  /** Hovered row and the pointer's place along the value axis. The tooltip content is derived from it. */
  private readonly hover = computed<HoveredPlace | null>(() => {
    const place = this.chosenPlace();
    return place && { ...place, index: this.rowUpTo(place.index) };
  });

  /** The last row stands in for rows that are gone */
  private rowUpTo(index: number): number {
    return Math.min(index, this.categoryRows().length - 1);
  }

  private readonly chosenPlace = computed<HoveredPlace | null>(() => {
    const { trigger, active, defaultIndex } = this.tooltipConfig();
    const pointer = trigger === 'click' ? this.clicked() : this.pointer();
    if (pointer) return pointer;
    const keyboard = this.keyboard();
    if (keyboard?.active) return this.placeOf(keyboard.index);
    if (this.lastPointer()) return active ? this.lastPointer() : null;
    return defaultIndex === undefined ? null : this.placeOf(Number(defaultIndex));
  });
  private readonly pointer = signal<HoveredPlace | null>(null);
  private readonly clicked = signal<HoveredPlace | null>(null);
  /** Where the pointer was before it left */
  private readonly lastPointer = signal<HoveredPlace | null>(null);
  /** Row chosen with the arrow keys. Enter hides and shows its tooltip. */
  private readonly keyboard = signal<{ index: number; active: boolean } | null>(null);

  /** Shape with the tooltip in charts whose tooltip belongs to one shape */
  private readonly shownPoint = computed<HoveredPoint | null>(() => {
    const { trigger, active, defaultIndex } = this.tooltipConfig();
    const point = trigger === 'click' ? this.clickedPoint() : this._tooltipService?.hoveredPoint?.();
    if (point) return point;
    const keyboard = this.keyboard();
    // Of these charts recharts only has the arrow keys for scatters
    if (keyboard?.active && this.chartType() === 'scatter') return this.firstPoint(keyboard.index);
    if (this.lastPoint()) return active ? this.lastPoint() : null;
    return defaultIndex === undefined ? null : this.firstPoint(Number(defaultIndex));
  });
  private readonly clickedPoint = signal<HoveredPoint | null>(null);
  private readonly lastPoint = signal<HoveredPoint | null>(null);

  private firstPoint(index: number): HoveredPoint | null {
    const [item] = this.registryService?.visibleItems() ?? [];
    return (item && this._tooltipService?.pointAt?.get(item.id)?.(index)) ?? null;
  }

  /** Rows the category axis of the tooltip is divided into */
  private readonly categoryRows = computed<ChartData[]>(() =>
    this.polarAxes ? this.rows() : this.axes?.rows(this.axes.categoryAxis(), this.tooltipAxisId()) ?? []);

  /** A row without a pointer has its tooltip halfway up the chart */
  private placeOf(index: number): HoveredPlace {
    const [width, height] = [this.plotWidth(), this.plotHeight()];
    if (this.polarAxes) return { index, at: 0, point: { x: width / 2 + Math.min(width, height) / 4, y: height / 2 } };
    const { left, top } = this.plotOffset();
    return { index, at: this.vertical() ? (this.chartWidth() - left) / 2 : (this.chartHeight() - top) / 2 };
  }

  protected onFocus(): void {
    if (this.accessibilityLayer() && !this.keyboard()) this.keyboard.set({ index: 0, active: true });
  }

  protected onKeyDown({ key }: KeyboardEvent): void {
    if (!this.accessibilityLayer()) return;
    const { index: chosen, active } = this.keyboard() ?? { index: 0, active: false };
    const index = this.rowUpTo(chosen);
    if (key === 'Enter') {
      this.keyboard.set({ index, active: !active });
    } else if (key === 'ArrowRight' || key === 'ArrowLeft') {
      // In vertical charts the left arrow goes down, as in recharts
      const isBackwards = !this.polarAxes && (this.vertical() || !!this.axes?.axis('x', this.tooltipAxisId())?.settings.reversed);
      const next = index + ((key === 'ArrowRight') === isBackwards ? -1 : 1);
      if (next >= 0 && next < this.categoryRows().length) this.keyboard.set({ index: next, active: true });
    }
  }

  /** Scatter charts show the point under the pointer, not a place on the x axis */
  private readonly pointTooltip = computed<TooltipState | null>(() => {
    const hovered = this.shownPoint();
    const items = this.registryService?.visibleItems() ?? [];
    const item = hovered && items.find(({ id }) => id === hovered.itemId);
    const row = item && (item.data ?? this.rows())[hovered.index];
    if (!row || !this.axes) return null;

    const { x, y } = this.axes.pointPosition(item, row, hovered.index);
    if (x === null || y === null) return null;
    const { left, top } = this.plotOffset();
    return {
      indexIn: () => hovered.index,
      coordinate: { x: x + left, y: y + top },
      // recharts also lists the points with the same number in other scatters of the same data key
      payload: items.filter(({ type, dataKey }) => type === 'scatter' && dataKey === item.dataKey).flatMap(other => {
        const otherRow = (other.data ?? this.rows())[hovered.index];
        return otherRow ? this.pointPayload(other, otherRow) : [];
      }),
      label: '',
    };
  });

  /** shared=false: only the bar under the pointer */
  private readonly barTooltip = computed<TooltipState | null>(() => {
    const hovered = this.shownPoint();
    const center = hovered?.center?.();
    const item = this.registryService?.visibleItems().find(({ id }) => id === hovered?.itemId);
    const row = item && hovered && (item.data ?? this.axes?.rows(this.axes.categoryAxis(), this.axes.categoryAxisId(item)))?.[hovered.index];
    if (!center || !item || !row) return null;
    const { left, top } = this.plotOffset();
    return {
      indexIn: () => hovered!.index,
      itemId: item.id,
      coordinate: { x: center.x + left, y: center.y + top },
      payload: this.generateTooltipPayload(row, () => hovered!.index, hovered!.index, [item]),
      label: '',
    };
  });

  /** Hovered row of a polar chart */
  private readonly polarIndex = computed(() => {
    const hover = this.hover();
    return hover?.index ?? -1;
  });

  /** Radars and radial bars show the row whose category is closest to the pointer */
  private readonly polarTooltip = computed<TooltipState | null>(() => {
    const hover = this.hover();
    if (!hover) return null;
    const index = this.polarIndex();
    const row = this.rows()[index];
    const place = hover.point && this.polarAxes?.tooltipPlace(index, hover.point.x, hover.point.y);
    if (!row || !place) return null;
    return {
      indexIn: () => index,
      coordinate: { x: place.x + this.plotOffset().left, y: place.y + this.plotOffset().top },
      payload: this.generateTooltipPayload(row, () => index, index),
      label: this.polarAxes!.nameOf(row, index),
    };
  });

  /** Pies and funnels show the shape under the pointer, which tells its place and content itself */
  private readonly shapeTooltip = computed<TooltipState | null>(() => {
    const hovered = this.shownPoint();
    const center = hovered?.center?.();
    if (!hovered || !center) return null;
    const { left, top } = this.plotOffset();
    return {
      indexIn: () => hovered.index,
      itemId: hovered.itemId,
      coordinate: { x: center.x + left, y: center.y + top },
      payload: hovered.payload?.() ?? [],
      label: '',
    };
  });

  private readonly cartesianTooltip = computed<TooltipState | null>(() => {
    if (this.polarAxes) return this.isSharedTooltip() ? this.polarTooltip() : this.shapeTooltip();
    if (this.hasShapeTooltip()) return this.shapeTooltip();
    if (this.chartType() === 'scatter') return this.pointTooltip();
    if (this.chartType() === 'bar' && this.tooltipConfig().shared === false) return this.barTooltip();
    const hover = this.hover();
    const row = hover && this.axes?.rows(this.axes.categoryAxis(), this.tooltipAxisId())[hover.index];
    if (!hover || !row) return null;

    const axisId = this.tooltipAxisId();
    const axis = this.axes?.axis(this.axes.categoryAxis(), axisId);
    const place = axis?.position(row, hover.index);
    if (place == null) return null;

    const indexIn = (rows: ChartData[]) => this.axes!.findRow(rows, row, hover.index, axisId);
    const payload = this.generateTooltipPayload(row, indexIn, hover.index);
    const offset = this.plotOffset();
    const labelKey = axis?.settings.dataKey;
    const at = this.snap(hover.at, payload);
    return {
      indexIn,
      coordinate: this.vertical()
        ? { x: at + offset.left, y: place + offset.top }
        : { x: place + offset.left, y: at + offset.top },
      payload,
      // Without a data key on the x axis recharts labels rows by their index
      label: String((labelKey ? row[labelKey] : hover.index) ?? ''),
    };
  });

  constructor() {
    // recharts draws the cursor where the tooltip stands between the items. Reordered items tell nothing, so look every time.
    afterRender({
      write: () => {
        const layer = this.cursorLayer()?.nativeElement;
        const tooltip = this._tooltipService?.placed?.()?.element;
        if (layer && tooltip?.parentNode && tooltip.previousSibling !== layer) tooltip.parentNode.insertBefore(layer, tooltip);
      },
    });

    this._tooltipService?.connect(this.cartesianTooltip);

    effect(() => {
      const point = this._tooltipService?.hoveredPoint?.();
      if (!point) return;
      this.lastPoint.set(point);
      this.keyboard.update(keyboard => keyboard && { ...keyboard, active: false });
    });

    // A point that is no longer drawn never reports that the pointer left it
    effect(() => {
      const drawn = this.chartType() === 'scatter' ? this.pointTooltip() : this._tooltipService?.hoveredPoint?.()?.center?.();
      if (this._tooltipService?.hoveredPoint?.() && !drawn) this._tooltipService.hoveredPoint.set(null);
    });

    // Push category key to registry for child components
    effect(() => {
      this.registryService?.setCategoryKey(this.categoryKey());
    });

    // Push band scale to registry for child components
    effect(() => {
      const scale = this.composedBandScale();
      this.registryService?.setBandScale(scale);
    });
  }

  /** The category axis the pointer is matched against: the default axis, or the one of the first item if nothing uses it */
  private tooltipAxisId = computed(() => {
    const chosen = this.tooltipConfig().axisId;
    // An axis that is not there leaves the choice to the items
    if (chosen !== undefined && String(chosen) !== '0' && this.axes?.axis(this.axes.categoryAxis(), chosen)) return chosen;
    const ids = (this.registryService?.visibleItems() ?? []).map(item => this.axes?.categoryAxisId(item) ?? 0);
    return ids.some(id => String(id) === '0') ? 0 : ids[0];
  });

  /** The tooltip box stays inside the plot area unless configured otherwise */
  protected tooltipBounds = computed(() => {
    const { left, top } = this.plotOffset();
    return { x: left, y: top, width: this.plotWidth(), height: this.plotHeight() };
  });

  /** Top left corner of the plot area */
  plotOffset = computed(() => this.responsiveService?.totalOffset() ?? this.margin());

  chartTransform = computed(() => {
    const offset = this.plotOffset();
    return `translate(${offset.left}, ${offset.top})`;
  });

  onMouseMove(event: MouseEvent) {
    const coordinate = this.inPlot(event);
    this.containerMouseMove.emit({ nativeEvent: event, payload: null, index: -1, coordinate });
    this.movePointer(coordinate);
  }

  /** A finger moves the tooltip like the mouse. The browser only reports the shape a touch began on, so look which one it is over. */
  protected onTouchMove({ touches: [touch] }: TouchEvent): void {
    if (this.chartType() !== 'scatter' && !this.hasShapeTooltip() && this.tooltipConfig().shared !== false) {
      const place = this.inPlot(touch);
      // Outside of the plot the tooltip stays where it was
      return this.isInPlot(place) ? this.movePointer(place) : undefined;
    }
    const { clientX, clientY } = touch;
    const target = document.elementFromPoint(clientX, clientY);
    if (target !== this.touched) this.touched?.dispatchEvent(new MouseEvent('mouseleave', { clientX, clientY }));
    this.touched = target;
    target?.dispatchEvent(new MouseEvent('mouseenter', { clientX, clientY }));
  }

  private touched: Element | null = null;

  private isInPlot({ x, y }: { x: number; y: number }): boolean {
    return x >= 0 && x <= this.plotWidth() && y >= 0 && y <= this.plotHeight();
  }

  private inPlot({ clientX, clientY }: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.elementRef.nativeElement.getBoundingClientRect();
    const { left, top } = this.plotOffset();
    return { x: clientX - rect.left - left, y: clientY - rect.top - top };
  }

  private movePointer({ x, y }: { x: number; y: number }): void {
    if (!this.isInPlot({ x, y })) {
      this.pointer.set(null);
      this._tooltipService?.hideTooltip();
      return;
    }

    if (this.chartType() === 'scatter' || this.hasShapeTooltip()) return;

    if (this.polarAxes) {
      const index = this.polarAxes.rowAt(x, y);
      this.point(index === null ? null : { index, at: 0, point: { x, y } });
      return;
    }

    const data = this.categoryRows();
    if (!data.length) return;
    const [along, at] = this.vertical() ? [y, x] : [x, y];
    const index = this.nearestRow(along, data);
    this.point(index === -1 ? null : { index, at });
  }

  /** Row whose position on the category axis is closest to the pointer, the first one when two are equally close */
  private nearestRow(along: number, data: ChartData[]): number {
    const axis = this.axes?.axis(this.axes.categoryAxis(), this.tooltipAxisId());
    let nearest = -1;
    let nearestPosition = Infinity;
    let smallest = Infinity;
    data.forEach((row, index) => {
      const position = axis?.position(row, index);
      if (position == null) return;
      const distance = Math.abs(position - along);
      if (distance < smallest || (distance === smallest && position < nearestPosition)) {
        smallest = distance;
        nearestPosition = position;
        nearest = index;
      }
    });
    return nearest;
  }

  private pointPayload(item: GraphicalItemInfo, row: ChartData): TooltipPayload[] {
    return this.axes!.pointValues(item, row)
      .map(value => ({ ...value, payload: row }));
  }

  /** The keys give way to the pointer */
  private point(place: HoveredPlace | null): void {
    this.pointer.set(place);
    if (!place) return;
    this.lastPointer.set(place);
    this.keyboard.update(keyboard => keyboard && { ...keyboard, active: false });
  }

  private generateTooltipPayload(item: ChartData, indexIn: (rows: ChartData[]) => number, index: number, only?: GraphicalItemInfo[]): TooltipPayload[] {
    if (this.registryService?.items().length) {
      return (only ?? this.registryService.visibleItems()).flatMap(graphicalItem => {
        const rows = graphicalItem.data ?? this.rows();
        // Points go by their number, everything else by its label
        if (graphicalItem.type === 'scatter' && this.axes) return rows[index] ? this.pointPayload(graphicalItem, rows[index]) : [];
        const row = rows[indexIn(rows)];
        return {
          dataKey: graphicalItem.dataKey,
          value: row ? tooltipValue(row, graphicalItem.dataKey) : null,
          name: graphicalItem.name || graphicalItem.dataKey,
          unit: graphicalItem.unit,
          color: colorOf(graphicalItem),
          payload: row ?? item,
        };
      });
    }
    
    // Auto-detect: extract all numeric keys from the data item
    const excludeKeys = new Set(['name', 'category', 'label', 'id']);
    const defaultColors = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#0088fe', '#00c49f'];
    let colorIndex = 0;

    return Object.entries(item)
      .filter(([key, value]) => !excludeKeys.has(key) && typeof value === 'number')
      .map(([key, value]) => ({
        dataKey: key,
        value: value as number,
        name: key,
        color: defaultColors[colorIndex++ % defaultColors.length],
        payload: item,
      }));
  }

  onMouseEnter(event: MouseEvent) {
    const rect = this.elementRef.nativeElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    this.containerMouseEnter.emit({
      nativeEvent: event,
      payload: null,
      index: -1,
      coordinate: { x, y },
    });
  }

  onMouseLeave(event: MouseEvent) {
    this.pointer.set(null);
    this._tooltipService?.hoveredPoint?.set(null);
    if (this._tooltipService) {
      this._tooltipService.hideTooltip();
    }

    this.containerMouseLeave.emit({
      nativeEvent: event,
      payload: null,
      index: -1,
      coordinate: { x: 0, y: 0 },
    });
  }

  onClick(event: MouseEvent) {
    if (this.pointer()) this.clicked.set(this.pointer());
    const point = this._tooltipService?.hoveredPoint?.();
    if (point) this.clickedPoint.set(point);
    this.containerClick.emit({ nativeEvent: event, payload: null, index: -1, coordinate: this.inPlot(event) });
  }

  /** With snapToDataPoint the tooltip sticks to the value closest to the pointer */
  private snap(at: number, payload: TooltipPayload[]): number {
    if (!this.tooltipConfig().snapToDataPoint) return at;

    const items = this.registryService?.visibleItems() ?? [];
    const positions = payload.flatMap(({ dataKey, value }) => {
      if (value === null) return [];
      const item = items.find(i => i.dataKey === dataKey);
      const position = this.axes?.axis(this.axes.valueAxis(), item?.[`${this.axes.valueAxis()}AxisId`])?.scale(Array.isArray(value) ? value[1] : value);
      return position == null ? [] : [position as number];
    });
    return positions.length
      ? positions.reduce((a, b) => (Math.abs(a - at) <= Math.abs(b - at) ? a : b))
      : at;
  }
}

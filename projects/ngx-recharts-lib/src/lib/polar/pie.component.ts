import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { ChartMouseEvent } from '../core/event-types';
import { PolarCoordinateService } from '../services/polar-coordinate.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ChartDataService } from '../services/chart-data.service';
import { SectorComponent } from '../shape/sector.component';
import { CellComponent, cellLook } from '../component/cell.component';
import { LABEL_LIST_HOST, LabelListHost } from '../component/label-list-host';
import { TextComponent } from '../component/text.component';
import { LabelListEntry } from '../context/label-list-context.service';
import { HoveredPoint, TooltipService } from '../services/tooltip.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { mathSign, polarToCartesian, resolvePercent } from '../util/polar-utils';

export interface PieSectorData {
  /** Degrees, 0 points to the right and they grow counterclockwise */
  startAngle: number;
  endAngle: number;
  midAngle: number;
  innerRadius: number;
  outerRadius: number;
  fill: string;
  stroke: string;
  name: string;
  value: number;
  /** Share of the sum, from 0 to 1 */
  percent: number;
  payload: any;
}

/** Attributes of the label texts and how far they stand from the pie */
export type PieLabel = boolean | ((props: any) => string | number) | { fill?: string; offsetRadius?: number };
export type PieLabelLine = boolean | { stroke?: string; strokeWidth?: number; strokeDasharray?: string };

@Component({
  selector: 'svg:g[ngx-pie]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SectorComponent, TextComponent],
  providers: [{ provide: LABEL_LIST_HOST, useExisting: PieComponent }],
  template: `
    @if (!hide()) {
      @for (sector of sectors(); track $index) {
        @if (sector.startAngle !== sector.endAngle) {
        <svg:g ngx-sector class="recharts-pie-sector"
          [cx]="resolvedCx()"
          [cy]="resolvedCy()"
          [innerRadius]="sector.innerRadius"
          [outerRadius]="sector.outerRadius"
          [startAngle]="sector.startAngle"
          [endAngle]="sector.endAngle"
          [cornerRadius]="cornerRadius()"
          [fill]="sector.fill"
          [stroke]="sector.stroke"
          [strokeWidth]="looks()[$index].strokeWidth ?? strokeWidth()"
          [opacity]="looks()[$index].opacity"
          [class]="looks()[$index].className"
          [isAnimationActive]="isAnimationActive()"
          [animationBegin]="animationBegin()"
          [animationDuration]="animationDuration()"
          [animationEasing]="animationEasing()"
          (sectorClick)="handleSectorClick($event, sector, $index)"
          (sectorMouseDown)="handleSectorMouseDown($event, sector, $index)"
          (sectorMouseUp)="handleSectorMouseUp($event, sector, $index)"
          (sectorMouseMove)="handleSectorMouseMove($event, sector, $index)"
          (sectorMouseOver)="handleSectorMouseOver($event, sector, $index)"
          (sectorMouseOut)="handleSectorMouseOut($event, sector, $index)"
          (sectorMouseEnter)="handleSectorMouseEnter($event, sector, $index)"
          (sectorMouseLeave)="handleSectorMouseLeave($event, sector, $index)"
        />
        }
      }
      @if (label()) {
        <svg:g class="recharts-pie-labels">
          @for (text of labels(); track $index) {
            @if (labelLine()) {
              <svg:path class="recharts-pie-label-line" fill="none" [attr.d]="text.line" [attr.stroke]="labelLineLook().stroke ?? text.color"
                [attr.stroke-width]="labelLineLook().strokeWidth ?? strokeWidth()" [attr.stroke-dasharray]="labelLineLook().strokeDasharray" />
            }
            <svg:text ngx-text class="recharts-pie-label-text" verticalAnchor="end" [textAnchor]="text.anchor" [x]="text.x" [y]="text.y"
              [fill]="text.fill" [children]="text.value"></svg:text>
          }
        </svg:g>
      }
      <ng-content select="[ngx-label-list]" />
    }
  `,
})
export class PieComponent implements OnDestroy, LabelListHost {
  private readonly tooltipService = inject(TooltipService, { optional: true });
  private readonly layout = inject(ResponsiveContainerService, { optional: true });
  private readonly polarService = inject(PolarCoordinateService, { optional: true });
  private readonly registryService = inject(GraphicalItemRegistryService, { optional: true });
  private readonly chartDataService = inject(ChartDataService, { optional: true });

  private static nextId = 0;
  private readonly itemId = `pie-${PieComponent.nextId++}`;

  // Inputs
  data = input<any[]>();
  dataKey = input.required<string>();
  nameKey = input<string>('name');
  cx = input<number | string>();
  cy = input<number | string>();
  /** Pixels, or percent of the largest circle that fits */
  innerRadius = input<number | string | undefined>(undefined);
  outerRadius = input<number | string | ((row: any) => number | string) | undefined>(undefined);
  startAngle = input<number>(0);
  endAngle = input<number>(360);
  /** Smallest angle of a sector whose value is not zero */
  minAngle = input<number>(0);
  paddingAngle = input<number>(0);
  cornerRadius = input<number | string>(0);
  fill = input<string>('#808080');
  stroke = input<string>('#fff');
  strokeWidth = input<number>(1);
  label = input<PieLabel>(false);
  labelLine = input<PieLabelLine>(true);
  legendType = input<string>('rect');
  hide = input<boolean>(false);
  name = input<string>('');

  // Animation inputs
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(300);
  animationEasing = input<string>('ease');

  pieClick = output<ChartMouseEvent>();
  pieMouseDown = output<ChartMouseEvent>();
  pieMouseUp = output<ChartMouseEvent>();
  pieMouseMove = output<ChartMouseEvent>();
  pieMouseOver = output<ChartMouseEvent>();
  pieMouseOut = output<ChartMouseEvent>();
  pieMouseEnter = output<ChartMouseEvent>();
  pieMouseLeave = output<ChartMouseEvent>();

  cells = contentChildren(CellComponent);

  constructor() {
    this.tooltipService?.pointAt.set(this.itemId, index => this.pointAt(index));
    effect(() => {
      if (this.registryService) {
        this.registryService.replace(this.itemId, {
          id: this.itemId,
          dataKey: this.dataKey(),
          type: 'pie',
          fill: this.fill(),
          stroke: this.stroke(),
          legendType: this.legendType(),
          legendEntries: this.rows().map(({ row, fill }) => ({ value: String(row?.[this.nameKey()] ?? (this.name() || this.dataKey())), color: fill })),
          name: this.name() || this.dataKey(),
          hide: this.hide(),
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.registryService?.unregister(this.itemId);
    if (this.tooltipService?.hoveredPoint()?.itemId === this.itemId) this.tooltipService.hoveredPoint.set(null);
  }

  private readonly plotWidth = computed(() => this.layout?.plotWidth() ?? 0);
  private readonly plotHeight = computed(() => this.layout?.plotHeight() ?? 0);
  private readonly maxRadius = computed(() => Math.min(this.plotWidth(), this.plotHeight()) / 2);

  /** Center inside the plot area */
  resolvedCx = computed<number>(() => resolvePercent(this.cx(), this.plotWidth(), this.polarService?.cx() ?? 0));
  resolvedCy = computed<number>(() => resolvePercent(this.cy(), this.plotHeight(), this.polarService?.cy() ?? 0));

  private outerRadiusOf(row: any): number {
    const radius = this.outerRadius();
    return resolvePercent(typeof radius === 'function' ? radius(row) : radius, this.maxRadius(), this.polarService?.outerRadius() ?? 80);
  }

  resolvedData = computed<any[]>(() => {
    const explicit = this.data();
    if (explicit !== undefined && explicit.length > 0) return explicit;
    return this.chartDataService?.data() ?? [];
  });

  protected readonly looks = computed(() => this.resolvedData().map((row, index) => cellLook(this.cells()[index], row)));

  /** Rows with their colors: a cell wins over the row, the row over the pie */
  private readonly rows = computed(() => {
    const looks = this.looks();
    return this.resolvedData().map((row, i) => ({
      row,
      fill: String(looks[i].fill ?? this.fill()),
      stroke: String(looks[i].stroke ?? this.stroke()),
    }));
  });

  sectors = computed<PieSectorData[]>(() => {
    const rows = this.rows();
    // recharts leaves room for a null like for any value that is not zero
    const values = rows.map(({ row }) => { const value = row?.[this.dataKey()]; return value === undefined ? 0 : value; });
    const amounts = values.map(value => (typeof value === 'number' && !isNaN(value) ? value : 0));
    const sum = amounts.reduce((total, amount) => total + amount, 0);
    if (!(sum > 0)) return [];

    const sign = mathSign(this.endAngle() - this.startAngle());
    const whole = Math.min(Math.abs(this.endAngle() - this.startAngle()), 360);
    const minAngle = Math.abs(this.minAngle());
    const padding = rows.length > 1 ? this.paddingAngle() : 0;
    const count = values.filter(value => value !== 0).length;
    const shared = whole - count * minAngle - (whole >= 360 ? count : count - 1) * padding;
    const innerRadius = resolvePercent(this.innerRadius(), this.maxRadius(), this.polarService?.innerRadius() ?? 0);

    let end = this.startAngle();
    return rows.map(({ row, fill, stroke }, i) => {
      const drawn = values[i] !== 0;
      const percent = amounts[i] / sum;
      const startAngle = i && drawn ? end + sign * padding : end;
      end = startAngle + sign * ((drawn ? minAngle : 0) + percent * shared);
      return {
        startAngle,
        endAngle: end,
        midAngle: (startAngle + end) / 2,
        innerRadius,
        outerRadius: this.outerRadiusOf(row),
        fill,
        stroke,
        name: String(row?.[this.nameKey()] ?? i),
        value: values[i],
        percent,
        payload: row,
      };
    });
  });

  protected readonly labelLineLook = computed(() => {
    const line = this.labelLine();
    return typeof line === 'object' ? line : {};
  });

  protected readonly labels = computed(() => {
    const label = this.label();
    const look = typeof label === 'object' ? label : {};
    const [cx, cy] = [this.resolvedCx(), this.resolvedCy()];
    return this.sectors().map((sector, index) => {
      const from = polarToCartesian(cx, cy, sector.outerRadius, sector.midAngle);
      const { x, y } = polarToCartesian(cx, cy, sector.outerRadius + (look.offsetRadius || 20), sector.midAngle);
      const anchor: 'start' | 'middle' | 'end' = x > cx ? 'start' : x < cx ? 'end' : 'middle';
      return {
        x, y, anchor,
        line: `M${from.x},${from.y}L${x},${y}`,
        color: sector.fill,
        fill: look.fill ?? sector.fill,
        value: String(typeof label === 'function' ? label({ ...sector, cx, cy, x, y, index, textAnchor: anchor }) : sector.payload?.[this.dataKey()] ?? ''),
      };
    });
  });

  readonly labelEntries = computed<LabelListEntry[]>(() => this.sectors().map(({ value, payload, fill, innerRadius, outerRadius, startAngle, endAngle }) => ({
    value, payload, fill,
    viewBox: { cx: this.resolvedCx(), cy: this.resolvedCy(), innerRadius, outerRadius, startAngle, endAngle },
  } as LabelListEntry)));

  private hover(index: number): void {
    this.tooltipService?.hoveredPoint.set(this.pointAt(index));
  }

  private pointAt(index: number): HoveredPoint {
    const sector = () => this.sectors()[index];
    return {
      itemId: this.itemId,
      index,
      center: () => {
        const it = sector();
        return !it || this.hide() ? null : polarToCartesian(this.resolvedCx(), this.resolvedCy(), (it.innerRadius + it.outerRadius) / 2, it.midAngle);
      },
      payload: () => (sector() ? [{ name: sector().name, value: sector().value, dataKey: this.dataKey(), payload: sector().payload }] : []),
    };
  }

  handleSectorClick(event: MouseEvent, sectorData: any, index: number) {
    this.pieClick.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: sectorData,
      index,
      value: sectorData?.value,
    });
  }

  handleSectorMouseEnter(event: MouseEvent, sectorData: any, index: number) {
    this.hover(index);
    this.pieMouseEnter.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: sectorData,
      index,
      value: sectorData?.value,
    });
  }

  handleSectorMouseDown(event: MouseEvent, sectorData: any, index: number) {
    this.pieMouseDown.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: sectorData,
      index,
      value: sectorData?.value,
    });
  }

  handleSectorMouseUp(event: MouseEvent, sectorData: any, index: number) {
    this.pieMouseUp.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: sectorData,
      index,
      value: sectorData?.value,
    });
  }

  handleSectorMouseMove(event: MouseEvent, sectorData: any, index: number) {
    this.pieMouseMove.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: sectorData,
      index,
      value: sectorData?.value,
    });
  }

  handleSectorMouseOver(event: MouseEvent, sectorData: any, index: number) {
    this.pieMouseOver.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: sectorData,
      index,
      value: sectorData?.value,
    });
  }

  handleSectorMouseOut(event: MouseEvent, sectorData: any, index: number) {
    this.pieMouseOut.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: sectorData,
      index,
      value: sectorData?.value,
    });
  }

  handleSectorMouseLeave(event: MouseEvent, sectorData: any, index: number) {
    this.tooltipService?.hoveredPoint.set(null);
    this.pieMouseLeave.emit({
      nativeEvent: event,
      dataKey: this.dataKey() as string,
      payload: sectorData,
      index,
      value: sectorData?.value,
    });
  }
}

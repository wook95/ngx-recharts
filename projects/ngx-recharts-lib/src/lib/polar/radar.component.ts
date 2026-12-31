import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { LABEL_LIST_HOST, labelEntry, LabelListHost } from '../component/label-list-host';
import { OwnLabelsComponent } from '../component/own-label.component';
import { PolarAxisService } from '../services/polar-axis.service';
import { TooltipService } from '../services/tooltip.service';
import { polarToCartesian } from '../util/polar-utils';
import { ChartMouseEvent } from '../core/event-types';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { PolarCoordinateService } from '../services/polar-coordinate.service';

interface RadarPoint {
  x: number;
  y: number;
}

/** Attributes of a point */
export interface RadarDotLook {
  r?: number;
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
  strokeWidth?: number;
}

@Component({
  selector: 'svg:g[ngx-radar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OwnLabelsComponent],
  providers: [{ provide: LABEL_LIST_HOST, useExisting: RadarComponent }],
  template: `
    @if (!hide()) {
      <svg:g class="recharts-radar">
        @if (points().length) {
          <svg:g class="recharts-radar-polygon"
        (click)="handleRadarClick($event)"
        (mousedown)="handleRadarMouseDown($event)"
        (mouseup)="handleRadarMouseUp($event)"
        (mousemove)="handleRadarMouseMove($event)"
        (mouseover)="handleRadarMouseOver($event)"
        (mouseout)="handleRadarMouseOut($event)"
        (mouseenter)="handleRadarMouseEnter($event)"
        (mouseleave)="handleRadarMouseLeave($event)">
            @if (basePath(); as base) {
              <svg:path stroke="none" [attr.d]="rangePath()" [attr.fill]="fill()" [attr.fill-opacity]="fillOpacity()" [style]="animationStyle()" />
              @if (stroke() && stroke() !== 'none') {
                <svg:path fill="none" [attr.d]="path()" [attr.stroke]="stroke()" [attr.stroke-width]="strokeWidth()" [style]="animationStyle()" />
                <svg:path fill="none" [attr.d]="base" [attr.stroke]="stroke()" [attr.stroke-width]="strokeWidth()" [style]="animationStyle()" />
              }
            } @else {
              <svg:path [attr.d]="path()" [attr.fill]="path().endsWith('Z') ? fill() : 'none'" [attr.fill-opacity]="fillOpacity()"
                [attr.stroke]="stroke()" [attr.stroke-width]="strokeWidth()" [style]="animationStyle()" />
            }
          </svg:g>
          @if (dot()) {
            <svg:g class="recharts-radar-dots">
              @for (point of points(); track $index) {
                @if (point.radius !== undefined) {
                  <svg:circle class="recharts-radar-dot" [attr.cx]="point.x" [attr.cy]="point.y" [attr.r]="dotLook().r ?? 3" [attr.fill]="dotLook().fill ?? fill()"
                    [attr.fill-opacity]="dotLook().fillOpacity ?? fillOpacity()" [attr.stroke]="dotLook().stroke ?? stroke()" [attr.stroke-width]="dotLook().strokeWidth ?? strokeWidth()" />
                }
              }
            </svg:g>
          }
          @if (label(); as look) {
            <svg:g ngx-own-labels [label]="look"></svg:g>
          }
          <ng-content select="[ngx-label-list]" />
        }
      </svg:g>
      @if (activePoint(); as point) {
        <svg:g class="recharts-active-dot">
          <svg:circle class="recharts-radar-active-dot" pointer-events="none" [attr.cx]="point.x" [attr.cy]="point.y" [attr.r]="activeDotLook().r ?? 4"
            [attr.fill]="activeDotLook().fill ?? mainColor()" [attr.stroke]="activeDotLook().stroke ?? '#fff'" [attr.stroke-width]="activeDotLook().strokeWidth ?? 2" />
        </svg:g>
      }
    }
  `,
})
export class RadarComponent implements OnDestroy, LabelListHost {
  private readonly axes = inject(PolarAxisService, { optional: true });
  private readonly tooltipService = inject(TooltipService, { optional: true });
  private polarService = inject(PolarCoordinateService, { optional: true });
  private registryService = inject(GraphicalItemRegistryService, { optional: true });
  private chartDataService = inject(ChartDataService, { optional: true });

  private static nextId = 0;
  private readonly itemId = `radar-${RadarComponent.nextId++}`;

  constructor() {
    effect(() => {
      this.registryService?.replace(this.itemId, {
        id: this.itemId,
        type: 'radar',
        dataKey: this.dataKey(),
        name: this.name(),
        stroke: this.stroke(),
        fill: this.fill(),
        legendType: this.legendType(),
        angleAxisId: this.angleAxisId(),
        radiusAxisId: this.radiusAxisId(),
        hide: this.hide(),
        strokeWidth: this.strokeWidth(),
      });
    });
  }

  ngOnDestroy(): void {
    this.registryService?.unregister(this.itemId);
  }

  // Core inputs
  dataKey = input.required<string>();
  data = input<any[]>([]);
  name = input<string>('');
  /** Points on the corners, an object gives them attributes */
  dot = input<boolean | RadarDotLook>(false);
  /** Point on the hovered corner, an object gives it attributes */
  activeDot = input<boolean | RadarDotLook>(true);
  /** Closes the shape over missing values */
  connectNulls = input<boolean>(false);
  angleAxisId = input<string | number>(0);
  radiusAxisId = input<string | number>(0);
  legendType = input<string>('rect');
  /** Values on the corners, an object gives the inputs of a label */
  label = input<boolean | Record<string, any>>(false);
  fill = input<string>('#8884d8');
  fillOpacity = input<number>(0.6);
  stroke = input<string>('#8884d8');
  strokeWidth = input<number>(1);
  hide = input<boolean>(false);

  // Animation inputs
  isAnimationActive = input<boolean>(true);
  animationBegin = input<number>(0);
  animationDuration = input<number>(300);
  animationEasing = input<string>('ease');

  // Event outputs
  radarClick = output<ChartMouseEvent>();
  radarMouseDown = output<ChartMouseEvent>();
  radarMouseUp = output<ChartMouseEvent>();
  radarMouseMove = output<ChartMouseEvent>();
  radarMouseOver = output<ChartMouseEvent>();
  radarMouseOut = output<ChartMouseEvent>();
  radarMouseEnter = output<ChartMouseEvent>();
  radarMouseLeave = output<ChartMouseEvent>();

  handleRadarClick(event: MouseEvent) {
    this.radarClick.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleRadarMouseEnter(event: MouseEvent) {
    this.radarMouseEnter.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleRadarMouseDown(event: MouseEvent) {
    this.radarMouseDown.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleRadarMouseUp(event: MouseEvent) {
    this.radarMouseUp.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleRadarMouseMove(event: MouseEvent) {
    this.radarMouseMove.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleRadarMouseOver(event: MouseEvent) {
    this.radarMouseOver.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleRadarMouseOut(event: MouseEvent) {
    this.radarMouseOut.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: this.resolvedData(),
      index: 0,
    });
  }

  handleRadarMouseLeave(event: MouseEvent) {
    this.radarMouseLeave.emit({
      nativeEvent: event,
      dataKey: this.dataKey(),
      payload: this.resolvedData(),
      index: 0,
    });
  }

  resolvedData = computed(() => {
    const explicit = this.data();
    return explicit.length > 0 ? explicit : (this.chartDataService?.data() ?? []);
  });

  /** Corners, without a radius where the value is missing. The base is there for values that are ranges. */
  protected readonly points = computed(() => {
    const [angles, radii] = [this.axes?.axis('angle', this.angleAxisId()), this.axes?.axis('radius', this.radiusAxisId())];
    const [cx, cy] = [this.polarService?.cx() ?? 0, this.polarService?.cy() ?? 0];
    if (!angles || !radii) return [];
    return this.resolvedData().map((row: any, index: number) => {
      const value = row[this.dataKey()];
      const angle = angles.position(row, index);
      const at = (end: any) => {
        const radius = angle === undefined || end === null || end === undefined ? undefined : radii.scale(end);
        return { radius, ...(radius === undefined ? { x: NaN, y: NaN } : polarToCartesian(cx, cy, radius, angle!)) };
      };
      return { ...at(Array.isArray(value) ? value[value.length - 1] : value), base: Array.isArray(value) && value.length >= 2 ? at(value[0]) : undefined, value, row };
    });
  });

  protected readonly path = computed(() => polygonPath(this.points(), this.connectNulls()));
  private readonly basePoints = computed(() => (this.points().some(({ base }) => base) ? this.points().map(point => point.base ?? point) : null));
  protected readonly basePath = computed(() => { const base = this.basePoints(); return base && polygonPath(base, this.connectNulls()); });
  protected readonly rangePath = computed(() =>
    `${this.path().replace(/Z$/, '')}L${polygonPath([...(this.basePoints() ?? [])].reverse(), this.connectNulls()).slice(1)}`);

  protected readonly dotLook = computed<RadarDotLook>(() => { const dot = this.dot(); return typeof dot === 'object' ? dot : {}; });
  protected readonly activeDotLook = computed<RadarDotLook>(() => { const dot = this.activeDot(); return typeof dot === 'object' ? dot : {}; });
  protected readonly mainColor = computed(() => (this.stroke() && this.stroke() !== 'none' ? this.stroke() : this.fill()));

  protected readonly activePoint = computed(() => {
    const index = this.activeDot() === false ? undefined : this.tooltipService?.activeIndexIn(this.resolvedData());
    const point = index === undefined ? undefined : this.points()[index];
    return point?.radius === undefined ? null : point;
  });

  readonly labelEntries = computed(() => this.points().flatMap(({ x, y, radius, value, row }) =>
    radius === undefined ? [] : [labelEntry(value, row, { x, y, width: 0, height: 0 })]));

  protected readonly animationStyle = computed(() => (this.isAnimationActive()
    ? { transition: `all ${this.animationDuration()}ms ${this.animationEasing()} ${this.animationBegin()}ms` } : {}));

}

/** Closed line through the points. A missing one leaves a gap, unless the gaps are connected. */
function polygonPath(points: { x: number; y: number }[], connectNulls: boolean): string {
  const isDrawn = (point?: { x: number }) => !!point && !isNaN(point.x);
  let parts: { x: number; y: number }[][] = [[]];
  for (const point of points) {
    if (isDrawn(point)) parts[parts.length - 1].push(point);
    else if (parts[parts.length - 1].length) parts.push([]);
  }
  if (isDrawn(points[0])) parts[parts.length - 1].push(points[0]);
  if (!parts[parts.length - 1].length) parts = parts.slice(0, -1);
  if (connectNulls) parts = [parts.flat()];
  const path = parts.map(part => (part.length ? `M${part.map(({ x, y }) => `${x},${y}`).join('L')}` : '')).join('');
  return parts.length === 1 ? `${path}Z` : path;
}

import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output } from '@angular/core';
import { TextComponent } from '../component/text.component';
import { ChartContainerComponent } from '../container/chart-container.component';
import { RechartsWrapperComponent } from '../container/recharts-wrapper.component';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { ChartMouseEvent } from '../core/event-types';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { TooltipService } from '../services/tooltip.service';
import { sectorPath } from '../shape/sector.component';
import { polarToCartesian } from '../util/polar-utils';

/** Attributes of the values on the sectors */
export interface SunburstTextOptions {
  fill?: string;
  stroke?: string;
  fontSize?: number | string;
  fontWeight?: number | string;
}

export interface SunburstSector {
  row: any;
  index: number;
  name: string;
  value: number;
  fill: string;
  path: string;
  /** Places of the value and of the tooltip */
  text: { x: number; y: number };
  start: { x: number; y: number };
}

const NO_MARGIN = { top: 0, right: 0, bottom: 0, left: 0 };

/** Nested rows as rings around the center, every ring divides the sectors of the ring inside of it */
@Component({
  selector: 'ngx-sunburst-chart',
  standalone: true,
  imports: [ChartContainerComponent, RechartsWrapperComponent, TextComponent],
  providers: [
    ChartDataService,
    TooltipService,
    GraphicalItemRegistryService,
    ResponsiveContainerService,
    { provide: CHART_TOOLTIP_SERVICE, useExisting: TooltipService },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ngx-recharts-wrapper [width]="actualWidth()" [height]="actualHeight()">
      <ngx-chart-container [data]="[]" [width]="actualWidth()" [height]="actualHeight()" [margin]="noMargin" chartType="sunburst">
        <svg:g class="recharts-sunburst">
          @for (sector of sectors(); track $index) {
            <svg:g>
              @if (sector.path) {
                <svg:path class="recharts-sector" [attr.d]="sector.path" [attr.fill]="sector.fill" [attr.stroke]="stroke()" [attr.stroke-width]="padding()"
                  (mouseenter)="enter($event, $index)" (mouseleave)="leave($event, sector)" (click)="sunburstClick.emit(eventOf($event, sector))" />
              }
              <svg:text ngx-text pointer-events="none" paint-order="stroke fill" textAnchor="middle" verticalAnchor="end" alignment-baseline="middle"
                [x]="sector.text.x" [y]="sector.text.y" [children]="'' + sector.value" [fill]="textOptions().fill ?? '#808080'"
                [attr.stroke]="textOptions().stroke" [attr.font-size]="textOptions().fontSize" [attr.font-weight]="textOptions().fontWeight"></svg:text>
            </svg:g>
          }
        </svg:g>
        <ng-content></ng-content>
      </ngx-chart-container>
    </ngx-recharts-wrapper>
  `,
})
export class SunburstChartComponent {
  /** Size given by a surrounding ngx-responsive-container, if there is one */
  private readonly container = inject(ResponsiveContainerService, { optional: true, skipSelf: true });
  private readonly layout = inject(ResponsiveContainerService);
  private readonly tooltipService = inject(TooltipService);

  /** One row for the center with the sectors in children */
  data = input<any>(null);
  dataKey = input<string>('value');
  nameKey = input<string>('name');
  width = input<number>(400);
  height = input<number>(400);
  /** Center and radii in pixels, the largest circle that fits by default */
  cx = input<number | undefined>(undefined);
  cy = input<number | undefined>(undefined);
  innerRadius = input<number>(50);
  outerRadius = input<number | undefined>(undefined);
  /** Degrees, 0 points to the right and they grow counterclockwise */
  startAngle = input<number>(0);
  /** Angle all sectors take together, like in recharts counted from the start angle */
  endAngle = input<number>(360);
  /** Color of the sectors that have none and no parent with one */
  fill = input<string>('#333');
  stroke = input<string>('#FFF');
  /** Width of the lines around the sectors */
  padding = input<number>(2);
  /** Distance between the rings */
  ringPadding = input<number>(2);
  textOptions = input<SunburstTextOptions>({ fill: 'black', stroke: '#FFF', fontSize: '.75rem', fontWeight: 'bold' });

  sunburstClick = output<ChartMouseEvent>();
  sunburstMouseEnter = output<ChartMouseEvent>();
  sunburstMouseLeave = output<ChartMouseEvent>();

  protected readonly noMargin = NO_MARGIN;
  actualWidth = computed(() => this.container?.width() || this.width());
  actualHeight = computed(() => this.container?.height() || this.height());

  /** Every sector is followed by the ones outside of it */
  sectors = computed<SunburstSector[]>(() => {
    const data = this.data();
    const total = data ? this.valueOf(data) : 0;
    if (!(total > 0)) return [];

    const [cx, cy] = [this.cx() ?? this.actualWidth() / 2, this.cy() ?? this.actualHeight() / 2];
    const outerRadius = this.outerRadius() ?? Math.min(this.actualWidth(), this.actualHeight()) / 2;
    const thickness = (outerRadius - this.innerRadius()) / levelsOf(data);

    const ring = (rows: any[], innerRadius: number, startAngle: number, parentFill: string): SunburstSector[] => {
      let angle = startAngle;
      return rows.flatMap((row, index) => {
        const value = this.valueOf(row);
        const [from, to] = [angle, angle + (value / total) * this.endAngle()];
        angle = to;
        const fill = row.fill ?? parentFill;
        const at = (degrees: number) => polarToCartesian(cx, cy, innerRadius + thickness / 2, degrees);
        return [
          {
            row, index, value, fill,
            name: String(row[this.nameKey()] ?? ''),
            // Without room outside of the inner radius only the values are left
            path: thickness > 0 ? sectorPath(innerRadius, innerRadius + thickness, from, to, cx, cy) : '',
            text: at((from + to) / 2),
            start: at(from),
          },
          ...ring(row.children ?? [], innerRadius + thickness + this.ringPadding(), from, fill),
        ];
      });
    };
    return ring(data.children ?? [], this.innerRadius(), this.startAngle(), this.fill());
  });

  constructor() {
    this.layout.resetOffsets();
    effect(() => {
      this.layout.setMargin(NO_MARGIN);
      this.layout.setDimensions(this.actualWidth(), this.actualHeight());
    });
  }

  /** A row without a value counts as the sum of its children */
  private valueOf(row: any): number {
    const value = row[this.dataKey()];
    return value === undefined || value === null
      ? (row.children ?? []).reduce((sum: number, child: any) => sum + this.valueOf(child), 0)
      : Number(value) || 0;
  }

  protected enter(event: MouseEvent, place: number): void {
    const sector = () => this.sectors()[place];
    this.tooltipService.hoveredPoint.set({
      itemId: 'sunburst',
      index: place,
      center: () => sector()?.start ?? null,
      payload: () => (sector() ? [{ name: sector().name || undefined, value: sector().value, dataKey: this.dataKey(), color: this.fill(), payload: sector().row }] : []),
    });
    this.sunburstMouseEnter.emit(this.eventOf(event, sector()));
  }

  protected leave(event: MouseEvent, sector: SunburstSector): void {
    this.tooltipService.hoveredPoint.set(null);
    this.sunburstMouseLeave.emit(this.eventOf(event, sector));
  }

  protected eventOf(event: MouseEvent, { row, index, value }: SunburstSector): ChartMouseEvent {
    return { nativeEvent: event, dataKey: this.dataKey(), payload: row, index, value };
  }
}

function levelsOf(row: any): number {
  return 1 + Math.max(0, ...(row.children ?? []).map(levelsOf));
}

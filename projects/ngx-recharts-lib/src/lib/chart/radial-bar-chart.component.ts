import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { PolarAxisService } from '../services/polar-axis.service';
import { polarView } from '../util/polar-utils';
import { ChartContainerComponent } from '../container/chart-container.component';
import { RechartsWrapperComponent } from '../container/recharts-wrapper.component';
import { ChartMouseEvent } from '../core/event-types';
import { ChartData, ChartMargin } from '../core/types';
import { TooltipConfig } from '../core/tooltip-types';
import { ChartLayoutService } from '../services/chart-layout.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { TooltipService } from '../services/tooltip.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ChartDataService } from '../services/chart-data.service';
import { PolarCoordinateService } from '../services/polar-coordinate.service';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { PolarLabelContextService } from '../context/label-context.service';
import { PolarLabelListContextService } from '../context/label-list-context.service';

@Component({
  selector: 'ngx-radial-bar-chart',
  standalone: true,
  imports: [ChartContainerComponent, RechartsWrapperComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    ChartDataService,
    TooltipService,
    GraphicalItemRegistryService,
    ResponsiveContainerService,
    PolarCoordinateService,
    PolarAxisService,
    // deprecated: retained for LabelComponent/SurfaceComponent backward compat
    ChartLayoutService,
    PolarLabelContextService,
    PolarLabelListContextService,
    { provide: CHART_TOOLTIP_SERVICE, useExisting: TooltipService },
  ],
  template: `
    <ngx-recharts-wrapper [width]="actualWidth()" [height]="actualHeight()">
      <ngx-chart-container
        [data]="data()"
        [chartType]="'radialBar'"
        [margin]="margin()"
        [width]="actualWidth()"
        [height]="actualHeight()"
        [tooltip]="tooltip()"
        [accessibilityLayer]="accessibilityLayer()"
        (containerClick)="chartClick.emit($event)"
        (containerMouseMove)="chartMouseMove.emit($event)"
        (containerMouseEnter)="chartMouseEnter.emit($event)"
        (containerMouseLeave)="chartMouseLeave.emit($event)"
      >
        <ng-content></ng-content>
      </ngx-chart-container>
    </ngx-recharts-wrapper>
  `,
})
export class RadialBarChartComponent {
  /** Size given by a surrounding ngx-responsive-container, if there is one */
  private container = inject(ResponsiveContainerService, { optional: true, skipSelf: true });
  private layout = inject(ResponsiveContainerService);
  private chartDataService = inject(ChartDataService);
  private polarService = inject(PolarCoordinateService);

  // Chart-level event outputs
  chartClick = output<ChartMouseEvent>();
  chartMouseMove = output<ChartMouseEvent>();
  chartMouseEnter = output<ChartMouseEvent>();
  chartMouseLeave = output<ChartMouseEvent>();

  // Inputs
  data = input<any[]>([]);
  width = input<number>(400);
  height = input<number>(400);
  margin = input<ChartMargin>({ top: 5, right: 5, bottom: 5, left: 5 });
  /** The chart takes the focus, and the arrow keys move its tooltip from row to row */
  accessibilityLayer = input<boolean>(true);
  /** Shows a tooltip with these settings, a ngx-tooltip in the chart wins over it */
  tooltip = input<TooltipConfig | undefined>(undefined);
  cx = input<number | string>('50%');
  cy = input<number | string>('50%');
  innerRadius = input<number | string>(0);
  outerRadius = input<number | string>('80%');
  /** Degrees, 0 points to the right and they grow counterclockwise */
  startAngle = input<number>(0);
  endAngle = input<number>(360);
  barSize = input<number | undefined>(undefined);
  barGap = input<number>(4);
  barCategoryGap = input<number | string>('10%');

  actualWidth = computed(() => this.container?.width() || this.width());
  actualHeight = computed(() => this.container?.height() || this.height());

  constructor() {
    this.layout.resetOffsets();
    effect(() => this.layout.setMargin(this.margin()));
    effect(() => this.layout.setDimensions(this.actualWidth(), this.actualHeight()));

    this.chartDataService.setChartType('radialBar');

    effect(() => {
      this.chartDataService.setData(this.data());
      this.chartDataService.setMargin(this.margin());
    });

    effect(() => {
      this.chartDataService.setBarSize(this.barSize());
      this.chartDataService.setBarGap(this.barGap());
      this.chartDataService.setBarCategoryGap(this.barCategoryGap());
    });

    effect(() => this.polarService.update({
      ...polarView(
        { cx: this.cx(), cy: this.cy(), innerRadius: this.innerRadius(), outerRadius: this.outerRadius() },
        { width: this.actualWidth(), height: this.actualHeight() },
        this.layout.totalOffset(),
      ),
      startAngle: this.startAngle(),
      endAngle: this.endAngle(),
    }));
  }
}

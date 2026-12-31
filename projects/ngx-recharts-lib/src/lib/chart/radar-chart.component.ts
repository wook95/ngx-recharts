import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { resolvePercent } from '../util/polar-utils';
import { ChartContainerComponent } from '../container/chart-container.component';
import { RechartsWrapperComponent } from '../container/recharts-wrapper.component';
import { ChartMouseEvent } from '../core/event-types';
import { ChartMargin } from '../core/types';
import { TooltipConfig } from '../core/tooltip-types';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { PolarAxisService } from '../services/polar-axis.service';
import { PolarCoordinateService } from '../services/polar-coordinate.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { TooltipService } from '../services/tooltip.service';
import { PolarLabelContextService } from '../context/label-context.service';
import { PolarLabelListContextService } from '../context/label-list-context.service';

@Component({
  selector: 'ngx-radar-chart',
  standalone: true,
  imports: [RechartsWrapperComponent, ChartContainerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    ChartDataService,
    TooltipService,
    GraphicalItemRegistryService,
    ResponsiveContainerService,
    PolarCoordinateService,
    PolarAxisService,
    PolarLabelContextService,
    PolarLabelListContextService,
    { provide: CHART_TOOLTIP_SERVICE, useExisting: TooltipService },
  ],
  template: `
    <ngx-recharts-wrapper [width]="actualWidth()" [height]="actualHeight()">
      <ngx-chart-container
        [data]="data()"
        [chartType]="'radar'"
        [margin]="margin()"
        [width]="actualWidth()"
        [height]="actualHeight()"
        [tooltip]="tooltip()"
        (containerClick)="chartClick.emit($event)"
        (containerMouseMove)="chartMouseMove.emit($event)"
        (containerMouseEnter)="chartMouseEnter.emit($event)"
        (containerMouseLeave)="chartMouseLeave.emit($event)">
        <ng-content />
      </ngx-chart-container>
    </ngx-recharts-wrapper>
  `,
})
export class RadarChartComponent {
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
  tooltip = input<TooltipConfig>({});
  cx = input<number | string>('50%');
  cy = input<number | string>('50%');
  innerRadius = input<number | string>(0);
  outerRadius = input<number | string>('80%');
  /** Degrees, 0 points to the right and they grow counterclockwise */
  startAngle = input<number>(90);
  endAngle = input<number>(-270);

  actualWidth = computed(() => this.container?.width() || this.width());
  actualHeight = computed(() => this.container?.height() || this.height());

  constructor() {
    this.layout.resetOffsets();
    effect(() => this.layout.setMargin(this.margin()));
    effect(() => this.layout.setDimensions(this.actualWidth(), this.actualHeight()));

    this.chartDataService.setChartType('radar' as any);

    effect(() => {
      this.chartDataService.setData(this.data());
      this.chartDataService.setMargin(this.margin());
    });

    effect(() => {
      const [width, height, { left, top }] = [this.actualWidth(), this.actualHeight(), this.layout.totalOffset()];
      const maxRadius = Math.min(this.layout.plotWidth(), this.layout.plotHeight()) / 2;
      this.polarService.update({
        // The center is a place in the whole chart, the items are drawn inside the plot area
        cx: resolvePercent(this.cx(), width, width / 2) - left,
        cy: resolvePercent(this.cy(), height, height / 2) - top,
        innerRadius: resolvePercent(this.innerRadius(), maxRadius, 0),
        outerRadius: resolvePercent(this.outerRadius(), maxRadius, maxRadius * 0.8),
        startAngle: this.startAngle(),
        endAngle: this.endAngle(),
      });
    });
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { ChartContainerComponent } from '../container/chart-container.component';
import { RechartsWrapperComponent } from '../container/recharts-wrapper.component';
import { ChartMargin } from '../core/types';
import { TooltipConfig } from '../core/tooltip-types';
import { ChartMouseEvent } from '../core/event-types';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { TooltipService } from '../services/tooltip.service';

@Component({
  selector: 'ngx-funnel-chart',
  standalone: true,
  imports: [ChartContainerComponent, RechartsWrapperComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    ChartDataService,
    TooltipService,
    GraphicalItemRegistryService,
    ResponsiveContainerService,
    { provide: CHART_TOOLTIP_SERVICE, useExisting: TooltipService },
  ],
  template: `
    <ngx-recharts-wrapper [width]="actualWidth()" [height]="actualHeight()">
      <ngx-chart-container
        [data]="data()"
        [width]="actualWidth()"
        [height]="actualHeight()"
        [margin]="margin()"
        [chartType]="'funnel'"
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
export class FunnelChartComponent {
  /** Size given by a surrounding ngx-responsive-container, if there is one */
  private container = inject(ResponsiveContainerService, { optional: true, skipSelf: true });
  private layout = inject(ResponsiveContainerService);
  private chartDataService = inject(ChartDataService);

  constructor() {
    this.layout.resetOffsets();
    effect(() => this.layout.setMargin(this.margin()));
    effect(() => this.layout.setDimensions(this.actualWidth(), this.actualHeight()));

    this.chartDataService.setChartType('funnel');

    effect(() => {
      this.chartDataService.setData(this.data());
      this.chartDataService.setMargin(this.margin());
    });
  }

  // Outputs
  chartClick = output<ChartMouseEvent>();
  chartMouseMove = output<ChartMouseEvent>();
  chartMouseEnter = output<ChartMouseEvent>();
  chartMouseLeave = output<ChartMouseEvent>();

  // Inputs
  data = input<any[]>([]);
  width = input<number>(730);
  height = input<number>(250);
  margin = input<ChartMargin>({ top: 5, right: 5, bottom: 5, left: 5 });
  /** The chart takes the focus, and the arrow keys move its tooltip from row to row */
  accessibilityLayer = input<boolean>(true);
  /** Shows a tooltip with these settings, a ngx-tooltip in the chart wins over it */
  tooltip = input<TooltipConfig | undefined>(undefined);

  actualWidth = computed(() => this.container?.width() || this.width());
  actualHeight = computed(() => this.container?.height() || this.height());
}

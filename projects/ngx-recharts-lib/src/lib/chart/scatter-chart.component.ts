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
import { ChartMouseEvent } from '../core/event-types';
import { ChartMargin } from '../core/types';
import { TooltipConfig } from '../core/tooltip-types';
import { ChartLayoutService } from '../services/chart-layout.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { TooltipService } from '../services/tooltip.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ChartDataService } from '../services/chart-data.service';
import { AxisRegistryService } from '../services/axis-registry.service';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ClipPathService } from '../services/clip-path.service';
import { CartesianLabelContextService } from '../context/label-context.service';
import { CartesianLabelListContextService } from '../context/label-list-context.service';

@Component({
  selector: 'ngx-scatter-chart',
  standalone: true,
  imports: [ChartContainerComponent, RechartsWrapperComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    // deprecated: retained for LabelComponent/SurfaceComponent backward compat
    ChartLayoutService,
    ChartDataService,
    TooltipService,
    GraphicalItemRegistryService,
    ResponsiveContainerService,
    AxisRegistryService,
    CartesianAxisService,
    ClipPathService,
    CartesianLabelContextService,
    CartesianLabelListContextService,
    {
      provide: CHART_TOOLTIP_SERVICE,
      useExisting: TooltipService,
    },
  ],

  template: `
    <ngx-recharts-wrapper [width]="actualWidth()" [height]="actualHeight()">
      <ngx-chart-container
        [data]="data()"
        [width]="actualWidth()"
        [height]="actualHeight()"
        [margin]="margin()"
        [chartType]="'scatter'"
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
export class ScatterChartComponent {
  /** Size given by a surrounding ngx-responsive-container, if there is one */
  private container = inject(ResponsiveContainerService, { optional: true, skipSelf: true });
  /** Layout of this chart, always present so every part works with the same plot area */
  private layout = inject(ResponsiveContainerService);
  private chartDataService = inject(ChartDataService);

  // Chart-level event outputs
  chartClick = output<ChartMouseEvent>();
  chartMouseMove = output<ChartMouseEvent>();
  chartMouseEnter = output<ChartMouseEvent>();
  chartMouseLeave = output<ChartMouseEvent>();

  constructor() {
    this.layout.resetOffsets();

    effect(() => {
      this.layout.setMargin(this.margin());
    });

    // Set dimensions so child components share consistent plotWidth/plotHeight
    effect(() => {
      this.layout.setDimensions(this.actualWidth(), this.actualHeight());
    });

    this.chartDataService.setChartType('scatter');

    effect(() => {
      this.chartDataService.setData(this.data());
      this.chartDataService.setMargin(this.margin());
    });
  }

  // Inputs
  data = input<any[]>([]);
  width = input<number>(730);
  height = input<number>(250);
  margin = input<ChartMargin>({ top: 5, right: 5, bottom: 5, left: 5 });

  // Tooltip configuration
  /** The chart takes the focus, and the arrow keys move its tooltip from row to row */
  accessibilityLayer = input<boolean>(true);
  /** Shows a tooltip with these settings, a ngx-tooltip in the chart wins over it */
  tooltip = input<TooltipConfig | undefined>(undefined);

  actualWidth = computed(() => {
    const responsiveWidth = this.container?.width() ?? 0;
    return responsiveWidth > 0 ? responsiveWidth : this.width();
  });

  actualHeight = computed(() => {
    const responsiveHeight = this.container?.height() ?? 0;
    return responsiveHeight > 0 ? responsiveHeight : this.height();
  });

  plotWidth = this.layout.plotWidth;

  plotHeight = this.layout.plotHeight;
}

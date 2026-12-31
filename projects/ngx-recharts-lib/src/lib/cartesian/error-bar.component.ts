import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnDestroy } from '@angular/core';
import { getErrorBounds } from '../core/types';
import { CartesianAxisService } from '../services/cartesian-axis.service';
import { ChartDataService } from '../services/chart-data.service';
import { ERROR_BAR_HOST } from './error-bar-host';

/** Errors of the bar, line or scatter it is placed in */
@Component({
  selector: 'svg:g[ngx-error-bar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (lines of errorBars(); track $index) {
      <svg:g class="recharts-errorBar" [attr.stroke]="stroke()" [attr.stroke-width]="strokeWidth()">
        @for (line of lines; track $index) {
          <svg:line [attr.x1]="line[0]" [attr.y1]="line[1]" [attr.x2]="line[2]" [attr.y2]="line[3]" />
        }
      </svg:g>
    }
  `,
})
export class ErrorBarComponent implements OnDestroy {
  private static nextId = 0;

  private readonly id = `error-bar-${ErrorBarComponent.nextId++}`;
  private readonly host = inject(ERROR_BAR_HOST, { optional: true });
  private readonly axisService = inject(CartesianAxisService, { optional: true });
  private readonly chartData = inject(ChartDataService, { optional: true });

  /** Key of the error: one number for both sides, or [below, above] */
  dataKey = input.required<string>();
  /** Along the value axis unless given */
  direction = input<'x' | 'y' | undefined>(undefined);
  /** Half the length of the lines at both ends */
  width = input<number>(5);
  stroke = input<string>('black');
  strokeWidth = input<number>(1.5);

  private readonly along = computed(() => this.direction() ?? (this.chartData?.layout() === 'vertical' ? 'x' : 'y'));

  constructor() {
    effect(() => {
      if (this.host) this.axisService?.setErrorBar(this.id, { itemId: this.host.itemId, dataKey: this.dataKey(), direction: this.along() });
    });
  }

  ngOnDestroy(): void {
    this.axisService?.setErrorBar(this.id);
  }

  /** Three lines per error, each as x1, y1, x2, y2 */
  protected readonly errorBars = computed((): number[][][] => {
    const along = this.along();
    const axis = this.axisService?.axis(along, along === 'x' ? this.host?.xAxisId() : this.host?.yAxisId());
    if (!this.host || !axis || axis.settings.type !== 'number') return [];

    const width = this.width();
    return this.host.errorPoints().flatMap(({ x, y, value, row }) => {
      const error = row[this.dataKey()];
      const bounds = error ? getErrorBounds(error) : null;
      const middle = value[along];
      if (!bounds || middle === null || x === null || y === null) return [];
      const [low, high] = [axis.scale((middle - bounds[0]) as any) as number, axis.scale((middle + bounds[1]) as any) as number];
      return [along === 'x'
        ? [[high, y + width, high, y - width], [low, y, high, y], [low, y + width, low, y - width]]
        : [[x - width, high, x + width, high], [x, low, x, high], [x - width, low, x + width, low]]];
    });
  });
}

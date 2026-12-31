import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnDestroy } from '@angular/core';
import { TextComponent } from '../component/text.component';
import { AxisScale } from '../core/axis-types';
import { PolarAxisService } from '../services/polar-axis.service';
import { PolarCoordinateService } from '../services/polar-coordinate.service';
import { AxisDomainInput } from '../util/axis-domain';
import { polarToCartesian } from '../util/polar-utils';

/** Attributes of the tick texts */
export interface PolarTickLook {
  fill?: string;
  fontSize?: number | string;
}

/** Ticks around the center and the line that connects them */
@Component({
  selector: 'svg:g[ngx-polar-angle-axis]',
  standalone: true,
  imports: [TextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!(radius() <= 0) && items().length) {
      <svg:g class="recharts-polar-angle-axis angleAxis">
        @if (axisLine()) {
          @if (axisLineType() === 'circle') {
            <svg:circle class="recharts-polar-angle-axis-line" fill="none" [attr.stroke]="stroke() ?? 'none'" [attr.cx]="centerX()" [attr.cy]="centerY()" [attr.r]="radius()" />
          } @else {
            <svg:path class="recharts-polar-angle-axis-line" fill="none" [attr.stroke]="stroke() ?? 'none'" [attr.d]="linePath()" />
          }
        }
        <svg:g class="recharts-polar-angle-axis-ticks">
          @for (item of items(); track $index) {
            <svg:g class="recharts-polar-angle-axis-tick">
              @if (tickLine()) {
                <svg:line class="recharts-polar-angle-axis-tick-line" fill="none" [attr.stroke]="stroke() ?? 'none'" [attr.x1]="item.from.x" [attr.y1]="item.from.y" [attr.x2]="item.to.x" [attr.y2]="item.to.y" />
              }
              @if (tick()) {
                <svg:text ngx-text [x]="item.to.x" [y]="item.to.y" [textAnchor]="item.textAnchor" [verticalAnchor]="item.verticalAnchor"
                  [fill]="look().fill ?? stroke() ?? '#808080'" [attr.font-size]="look().fontSize" [children]="item.text"></svg:text>
              }
            </svg:g>
          }
        </svg:g>
      </svg:g>
    }
  `,
})
export class PolarAngleAxisComponent implements OnDestroy {
  private static nextId = 0;
  private readonly instanceId = `angle-${PolarAngleAxisComponent.nextId++}`;
  private readonly view = inject(PolarCoordinateService, { optional: true });
  private readonly axes = inject(PolarAxisService, { optional: true });

  angleAxisId = input<string | number>(0);
  dataKey = input<string | undefined>(undefined);
  type = input<'number' | 'category'>('category');
  domain = input<AxisDomainInput | undefined>(undefined);
  scale = input<AxisScale>('auto');
  reversed = input<boolean>(false);
  allowDataOverflow = input<boolean>(false);
  tickCount = input<number | undefined>(undefined);
  /** Values to show instead of calculated ones */
  ticks = input<(string | number)[] | undefined>(undefined);
  /** Which side of the line the ticks stand on */
  orientation = input<'inner' | 'outer'>('outer');
  axisLine = input<boolean>(true);
  axisLineType = input<'polygon' | 'circle'>('polygon');
  tickLine = input<boolean>(true);
  tickSize = input<number>(8);
  /** false leaves out the texts, an object gives them attributes */
  tick = input<boolean | PolarTickLook>(true);
  tickFormatter = input<((value: any, index: number) => string) | undefined>(undefined);
  /** Color of the lines, and of the texts unless they have their own */
  stroke = input<string | undefined>(undefined);
  /** Used outside of a chart */
  cx = input<number>(0);
  cy = input<number>(0);

  constructor() {
    effect(() => this.axes?.register(this.instanceId, {
      axis: 'angle', axisId: this.angleAxisId(), type: this.type(), dataKey: this.dataKey(), domain: this.domain(), tickCount: this.tickCount(),
      allowDataOverflow: this.allowDataOverflow(), reversed: this.reversed(), scale: this.scale(), ticks: this.ticks(),
    }));
  }

  ngOnDestroy(): void {
    this.axes?.unregister(this.instanceId);
  }

  protected readonly centerX = computed(() => this.view?.cx() ?? this.cx());
  protected readonly centerY = computed(() => this.view?.cy() ?? this.cy());
  protected readonly radius = computed(() => this.view?.outerRadius() ?? 0);
  protected readonly look = computed<PolarTickLook>(() => { const tick = this.tick(); return typeof tick === 'object' ? tick : {}; });

  protected readonly items = computed(() => (this.axes?.axis('angle', this.angleAxisId())?.ticks ?? []).map(({ value, coordinate }, index) => {
    const isOuter = this.orientation() === 'outer';
    const at = (radius: number) => polarToCartesian(this.centerX(), this.centerY(), radius, coordinate);
    const { x: cos, y: sin } = polarToCartesian(0, 0, 1, coordinate);
    const [away, towards] = isOuter ? ['start', 'end'] as const : ['end', 'start'] as const;
    return {
      from: at(this.radius()),
      to: at(this.radius() + (isOuter ? 1 : -1) * (this.tickSize() || 8)),
      textAnchor: cos > 1e-5 ? away : cos < -1e-5 ? towards : 'middle' as const,
      verticalAnchor: Math.abs(cos) > Math.SQRT1_2 ? 'middle' as const : sin > 0 ? 'start' as const : 'end' as const,
      text: String(this.tickFormatter()?.(value, index) ?? value),
    };
  }));

  protected readonly linePath = computed(() => {
    const points = this.items().map(({ from }) => `${from.x},${from.y}`);
    return points.length ? `M${points.join('L')}Z` : null;
  });
}

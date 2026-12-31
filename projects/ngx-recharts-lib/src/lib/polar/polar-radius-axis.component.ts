import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnDestroy } from '@angular/core';
import { LabelInput, OwnLabelComponent } from '../component/own-label.component';
import { TextComponent } from '../component/text.component';
import { AxisScale } from '../core/axis-types';
import { PolarAxisService } from '../services/polar-axis.service';
import { PolarCoordinateService } from '../services/polar-coordinate.service';
import { AxisDomainInput } from '../util/axis-domain';
import { polarToCartesian } from '../util/polar-utils';
import { PolarTickLook } from './polar-angle-axis.component';

/** Ticks along a line from the center */
@Component({
  selector: 'svg:g[ngx-polar-radius-axis]',
  standalone: true,
  imports: [OwnLabelComponent, TextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items().length > 0) {
      <svg:g class="recharts-polar-radius-axis radiusAxis">
        @if (axisLine()) {
          <svg:line class="recharts-polar-radius-axis-line" fill="none" [attr.stroke]="stroke()" [attr.x1]="line().from.x" [attr.y1]="line().from.y" [attr.x2]="line().to.x" [attr.y2]="line().to.y" />
        }
        @if (tick()) {
          <svg:g class="recharts-polar-radius-axis-ticks">
            @for (item of items(); track $index) {
              <svg:g class="recharts-polar-radius-axis-tick" [attr.transform]="'rotate(' + (90 - angle()) + ', ' + item.x + ', ' + item.y + ')'">
                <svg:text ngx-text [x]="item.x" [y]="item.y" [textAnchor]="textAnchor()" [fill]="look().fill ?? stroke()"
                  [attr.font-size]="look().fontSize" [children]="item.text"></svg:text>
              </svg:g>
            }
          </svg:g>
        }
        @if (label(); as text) {
          <svg:g ngx-own-label [label]="text" [viewBox]="$any(labelBox())"></svg:g>
        }
      </svg:g>
    }
  `,
})
export class PolarRadiusAxisComponent implements OnDestroy {
  private static nextId = 0;
  private readonly instanceId = `radius-${PolarRadiusAxisComponent.nextId++}`;
  private readonly view = inject(PolarCoordinateService, { optional: true });
  private readonly axes = inject(PolarAxisService, { optional: true });

  radiusAxisId = input<string | number>(0);
  dataKey = input<string | undefined>(undefined);
  type = input<'number' | 'category'>('number');
  domain = input<AxisDomainInput | undefined>(undefined);
  scale = input<AxisScale>('auto');
  reversed = input<boolean>(false);
  allowDataOverflow = input<boolean>(false);
  tickCount = input<number | undefined>(5);
  /** Values to show instead of calculated ones */
  ticks = input<(string | number)[] | undefined>(undefined);
  /** Direction of the axis in degrees, 0 points to the right and they grow counterclockwise */
  angle = input<number>(0);
  /** Side of the line the texts stand on */
  orientation = input<'left' | 'right' | 'middle'>('right');
  axisLine = input<boolean>(true);
  /** false leaves out the texts, an object gives them attributes */
  tick = input<boolean | PolarTickLook>(true);
  tickFormatter = input<((value: any, index: number) => string) | undefined>(undefined);
  label = input<LabelInput | undefined>(undefined);
  /** Color of the line, and of the texts unless they have their own */
  stroke = input<string>('#ccc');
  /** Used outside of a chart */
  cx = input<number>(0);
  cy = input<number>(0);

  constructor() {
    effect(() => this.axes?.register(this.instanceId, {
      axis: 'radius', axisId: this.radiusAxisId(), type: this.type(), dataKey: this.dataKey(), domain: this.domain(), tickCount: this.tickCount(),
      allowDataOverflow: this.allowDataOverflow(), reversed: this.reversed(), scale: this.scale(), ticks: this.ticks(),
    }));
  }

  ngOnDestroy(): void {
    this.axes?.unregister(this.instanceId);
  }

  private readonly place = (radius: number) => polarToCartesian(this.view?.cx() ?? this.cx(), this.view?.cy() ?? this.cy(), radius, this.angle());
  private readonly shownTicks = computed(() => this.axes?.axis('radius', this.radiusAxisId())?.ticks ?? []);
  private readonly extent = computed(() => {
    const places = this.shownTicks().map(({ coordinate }) => coordinate);
    return [Math.min(...places), Math.max(...places)];
  });

  protected readonly look = computed<PolarTickLook>(() => { const tick = this.tick(); return typeof tick === 'object' ? tick : {}; });
  protected readonly textAnchor = computed(() => ({ left: 'end', right: 'start', middle: 'middle' } as const)[this.orientation()] ?? 'middle');
  protected readonly line = computed(() => ({ from: this.place(this.extent()[0]), to: this.place(this.extent()[1]) }));
  protected readonly items = computed(() => this.shownTicks().map(({ value, coordinate }, index) => ({
    ...this.place(coordinate),
    text: String(this.tickFormatter()?.(value, index) ?? value),
  })));
  protected readonly labelBox = computed(() => ({
    cx: this.view?.cx() ?? this.cx(), cy: this.view?.cy() ?? this.cy(),
    innerRadius: this.extent()[0], outerRadius: this.extent()[1], startAngle: this.angle(), endAngle: this.angle(),
  }));
}

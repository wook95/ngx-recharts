import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PolarAxisService } from '../services/polar-axis.service';
import { PolarCoordinateService } from '../services/polar-coordinate.service';
import { polarToCartesian } from '../util/polar-utils';

/** Lines from the center to every tick of the angle axis and rings through the ticks of the radius axis */
@Component({
  selector: 'svg:g[ngx-polar-grid]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (outer() > 0 && hasAxes()) {
      <svg:g class="recharts-polar-grid">
        <svg:g class="recharts-polar-grid-concentric">
          @for (ring of rings(); track $index) {
            @if (gridType() === 'circle') {
              <svg:circle class="recharts-polar-grid-concentric-circle" [attr.cx]="centerX()" [attr.cy]="centerY()" [attr.r]="ring.radius"
                [attr.fill]="fill()" [attr.stroke]="stroke()" [attr.stroke-width]="strokeWidth()" [attr.stroke-dasharray]="strokeDasharray()" />
            } @else {
              <svg:path class="recharts-polar-grid-concentric-polygon" [attr.d]="ring.path"
                [attr.fill]="fill()" [attr.stroke]="stroke()" [attr.stroke-width]="strokeWidth()" [attr.stroke-dasharray]="strokeDasharray()" />
            }
          }
        </svg:g>
        @if (radialLines()) {
          <svg:g class="recharts-polar-grid-angle">
            @for (line of lines(); track $index) {
              <svg:line [attr.x1]="line.from.x" [attr.y1]="line.from.y" [attr.x2]="line.to.x" [attr.y2]="line.to.y"
                [attr.stroke]="stroke()" [attr.stroke-width]="strokeWidth()" [attr.stroke-dasharray]="strokeDasharray()" />
            }
          </svg:g>
        }
      </svg:g>
    }
  `,
})
export class PolarGridComponent {
  private readonly view = inject(PolarCoordinateService, { optional: true });
  private readonly axes = inject(PolarAxisService, { optional: true });

  angleAxisId = input<string | number>(0);
  radiusAxisId = input<string | number>(0);
  /** Angles in degrees, the ticks of the angle axis by default */
  polarAngles = input<number[] | undefined>(undefined);
  /** Distances from the center in pixels, the ticks of the radius axis by default */
  polarRadius = input<number[] | undefined>(undefined);
  gridType = input<'polygon' | 'circle'>('polygon');
  radialLines = input<boolean>(true);
  fill = input<string>('none');
  stroke = input<string>('#ccc');
  strokeWidth = input<number | undefined>(undefined);
  strokeDasharray = input<string | undefined>(undefined);
  /** Used outside of a chart */
  cx = input<number>(0);
  cy = input<number>(0);
  innerRadius = input<number>(0);
  outerRadius = input<number>(0);

  protected readonly centerX = computed(() => this.view?.cx() ?? this.cx());
  protected readonly centerY = computed(() => this.view?.cy() ?? this.cy());
  protected readonly outer = computed(() => this.view?.outerRadius() ?? this.outerRadius());

  /** Without data there is nothing to place the lines on, unless they are given */
  protected readonly hasAxes = computed(() =>
    !!(this.polarAngles() ?? this.axes?.axis('angle', this.angleAxisId())) && !!(this.polarRadius() ?? this.axes?.axis('radius', this.radiusAxisId())));

  private readonly angles = computed(() =>
    this.polarAngles() ?? this.axes?.axis('angle', this.angleAxisId())?.ticks.map(({ coordinate }) => coordinate) ?? []);
  private readonly at = (radius: number, angle: number) => polarToCartesian(this.centerX(), this.centerY(), radius, angle);

  protected readonly lines = computed(() => this.angles().map(angle => ({
    from: this.at(this.view?.innerRadius() ?? this.innerRadius(), angle),
    to: this.at(this.outer(), angle),
  })));

  protected readonly rings = computed(() => {
    const radii = this.polarRadius() ?? this.axes?.axis('radius', this.radiusAxisId())?.ticks.map(({ coordinate }) => coordinate) ?? [];
    return radii.map(radius => {
      const points = this.angles().map(angle => { const { x, y } = this.at(radius, angle); return `${x},${y}`; });
      return { radius, path: points.length ? `M${points.join('L')}Z` : null };
    });
  });
}

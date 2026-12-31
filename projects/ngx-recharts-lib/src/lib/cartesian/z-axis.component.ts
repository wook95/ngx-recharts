import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  inject,
  input,
} from '@angular/core';
import { AxisDomainInput } from '../util/axis-domain';
import { AxisType } from '../core/axis-types';
import { CartesianAxisService } from '../services/cartesian-axis.service';

@Component({
  selector: 'svg:g[ngx-z-axis]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg:g></svg:g>`,
})
export class ZAxisComponent implements OnDestroy {
  dataKey = input<string>();
  zAxisId = input<string | number>('0');
  /** Area of the smallest and the largest symbol, in square pixels */
  range = input<[number, number]>([64, 64]);
  type = input<AxisType>('number');
  domain = input<AxisDomainInput | undefined>(undefined);
  unit = input<string>('');
  name = input<string>('');

  private axisService = inject(CartesianAxisService, { optional: true });
  private static nextId = 0;
  private readonly instanceId = `z-axis-${ZAxisComponent.nextId++}`;

  constructor() {
    effect(() => {
      this.axisService?.registerZ(this.instanceId, {
        axisId: this.zAxisId(),
        dataKey: this.dataKey() || undefined,
        name: this.name(),
        unit: this.unit(),
        type: this.type(),
        domain: this.domain(),
        range: this.range(),
      });
    });
  }

  ngOnDestroy(): void {
    this.axisService?.unregisterZ(this.instanceId);
  }
}

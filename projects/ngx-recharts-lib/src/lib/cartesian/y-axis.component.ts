import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { AxisDomainInput } from '../util/axis-domain';
import { LabelInput } from '../component/own-label.component';
import { AxisInterval, AxisScale, AxisOrientation, AxisType } from '../core/axis-types';
import { ChartData } from '../core/types';
import { CartesianAxisComponent } from './cartesian-axis.component';

@Component({
  selector: 'svg:g[ngx-y-axis]',
  standalone: true,
  imports: [CartesianAxisComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:g ngx-cartesian-axis
      [x]="0"
      [y]="0"
      [width]="0"
      [height]="0"
      [orientation]="orientation()"
      [type]="type()"
      [dataKey]="dataKey()"
      [tick]="tick()"
      [tickCount]="tickCount()"
      [ticks]="ticks()"
      [tickFormatter]="tickFormatter()"
      [label]="label()"
      [unit]="unit()"
      [name]="name()"
      [hide]="hide()"
      [data]="data()"
      [tickMargin]="tickMargin()"
      [chartType]="chartType()"
      [axisLine]="axisLine()"
      [tickLine]="tickLine()"
      [tickSize]="tickSize()"
      [mirror]="mirror()"
      [interval]="interval()"
      [minTickGap]="minTickGap()"
      [axisId]="yAxisId()"
      [axisSize]="width()"
      [axisPadding]="axisPadding()"
      [domain]="domain()"
      [allowDecimals]="allowDecimals()"
      [allowDataOverflow]="allowDataOverflow()"
      [scale]="scale()"
      [reversed]="reversed()"
      [angle]="angle()"
      [dx]="dx()"
      [dy]="dy()"
    ></svg:g>
  `,
})
export class YAxisComponent {
  // Recharts YAxis API - delegate to CartesianAxis
  type = input<AxisType>('number');
  dataKey = input<string>('');
  orientation = input<AxisOrientation>('left');
  tick = input<boolean>(true);
  tickCount = input<number>(5);
  /** Values to show instead of calculated ones */
  ticks = input<(string | number)[]>();
  tickFormatter = input<(value: any, index: number) => string>();
  /** A text, or a text (value) with the inputs of a label */
  label = input<LabelInput>();
  unit = input<string>();
  /** Name of the values in the tooltip of a scatter, the data key unless given */
  name = input<string>();
  hide = input<boolean>(false);
  data = input<ChartData[]>([]);
  tickMargin = input<number>(2);
  chartType = input<'line' | 'area' | 'bar' | 'composed'>('bar');

  // CartesianAxis specific properties
  axisLine = input<boolean | object>(true);
  tickLine = input<boolean | object>(true);
  tickSize = input<number>(6);
  mirror = input<boolean>(false);
  interval = input<AxisInterval>('preserveEnd');
  minTickGap = input<number>(5);

  // Extended axis inputs
  yAxisId = input<string | number>('0');
  domain = input<AxisDomainInput | undefined>(undefined);
  allowDecimals = input<boolean>(true);
  allowDataOverflow = input<boolean>(false);
  scale = input<AxisScale>('auto');
  padding = input<{ top: number; bottom: number }>({ top: 0, bottom: 0 });
  protected axisPadding = computed((): [number, number] => [this.padding().bottom, this.padding().top]);
  reversed = input<boolean>(false);
  angle = input<number>(0);
  dx = input<number>(0);
  dy = input<number>(0);
  width = input<number>(60);
}

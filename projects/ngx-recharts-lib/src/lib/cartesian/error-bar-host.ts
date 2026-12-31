import { InjectionToken, Signal } from '@angular/core';
import { ChartData } from '../core/types';
import { AxisId } from '../services/cartesian-axis.service';

export interface ErrorBarPoint {
  x: number | null;
  y: number | null;
  /** The numbers the errors are added to and taken from */
  value: { x: number | null; y: number | null };
  row: ChartData;
}

/** An item whose values error bars belong to. Bars, lines and scatters provide it to their children. */
export interface ErrorBarHost {
  readonly itemId: string;
  readonly errorPoints: Signal<ErrorBarPoint[]>;
  readonly xAxisId: Signal<AxisId>;
  readonly yAxisId: Signal<AxisId>;
}

export const ERROR_BAR_HOST = new InjectionToken<ErrorBarHost>('ERROR_BAR_HOST');

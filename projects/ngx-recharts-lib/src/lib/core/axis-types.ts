export type AxisOrientation = 'top' | 'bottom' | 'left' | 'right';
export type AxisType = 'number' | 'category';
/** Which ticks stay when their texts would overlap, or the number of ticks to leave out between two */
export type AxisInterval = 'preserveStart' | 'preserveEnd' | 'preserveStartEnd' | 'equidistantPreserveStart' | number;
/** Name of a d3 scale without "scale", like 'log' or 'sqrt', or a d3 scale */
export type AxisScale = 'auto' | (string & {}) | AxisScaleFunction;
export interface AxisScaleFunction {
  (value: any): any;
  copy(): any;
  domain(values: any[]): any;
  range(values: any[]): any;
}
export type AxisDomain = [number, number] | [string, string] | 'auto';

export interface AxisTick {
  value: any;
  coordinate: number;
}

export interface AxisProps {
  type?: AxisType;
  dataKey?: string;
  domain?: AxisDomain;
  orientation?: AxisOrientation;
  tick?: boolean;
  tickCount?: number;
  tickFormatter?: (value: any) => string;
  label?: string;
  unit?: string;
  hide?: boolean;
}
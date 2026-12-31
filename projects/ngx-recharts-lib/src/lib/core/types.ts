export type DataKey<T = any> = string | number | ((obj: T) => any);

export interface ChartData {
  [key: string]: any;
}

// More specific interface for common chart data patterns
export interface TypedChartData<T = Record<string, number | string>> extends ChartData {
  name?: string;
}

// Utility function to safely access chart data properties
export function getDataValue(item: ChartData, key: string): any {
  return (item as Record<string, any>)[key];
}

// Numbers may come as texts or dates, like in recharts, where an empty text is zero
function toNumber(value: unknown): number | null {
  const isNumeric = typeof value === 'number' || value instanceof Date || typeof value === 'string';
  return isNumeric && isFinite(Number(value)) ? Number(value) : null;
}

// Number behind a key, null when there is none
export function getNullableNumericValue(item: ChartData, key: string): number | null {
  return toNumber(getDataValue(item, key));
}

// Same, but with a default instead of null
export function getNumericDataValue(item: ChartData, key: string, defaultValue: number = 0): number {
  return getNullableNumericValue(item, key) ?? defaultValue;
}

// Both ends of a value: areas may show a range like [10, 35], a single number is its own range
export function getValueRange(item: ChartData, key: string): [number, number] | null {
  const value = getDataValue(item, key);
  const [from, to] = Array.isArray(value) ? value.map(toNumber) : [toNumber(value), toNumber(value)];
  return from == null || to == null ? null : [from, to];
}

export interface ChartMargin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ChartOffset {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

export interface PlotArea {
  readonly width: number;
  readonly height: number;
  readonly x: number;
  readonly y: number;
}

export type LegendType = 'line' | 'plainline' | 'square' | 'rect' | 'circle' | 'cross' | 'diamond' | 'star' | 'triangle' | 'wye' | 'none';

export type AnimationTiming = 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'linear';

export type AnimationDuration = number | string;
/** Distances of an error below and above a value: one number for both, or a pair. Null without an error. */
export function getErrorBounds(error: unknown): [number, number] | null {
  const [below, above] = Array.isArray(error) ? error : [error, error];
  return typeof below === 'number' && typeof above === 'number' && Number.isFinite(below) && Number.isFinite(above) ? [below, above] : null;
}

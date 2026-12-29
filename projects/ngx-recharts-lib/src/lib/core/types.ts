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

// Type-safe data value getter with default
export function getNumericDataValue(item: ChartData, key: string, defaultValue: number = 0): number {
  const value = getDataValue(item, key);
  return typeof value === 'number' && !isNaN(value) ? value : defaultValue;
}

// Both ends of a value: areas may show a range like [10, 35], a single number is its own range
export function getValueRange(item: ChartData, key: string): [number, number] | null {
  const value = getDataValue(item, key) as unknown;
  if (Array.isArray(value)) return isFinite(value[0]) && isFinite(value[1]) && value[0] !== null && value[1] !== null ? [value[0], value[1]] : null;
  const single = getNullableNumericValue(item, key);
  return single === null ? null : [single, single];
}

// Same, but keeps "no value" apart from zero
export function getNullableNumericValue(item: ChartData, key: string): number | null {
  const value = getDataValue(item, key);
  return typeof value === 'number' && isFinite(value) ? value : null;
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
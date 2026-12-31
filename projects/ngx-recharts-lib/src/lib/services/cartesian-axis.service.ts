import { computed, inject, Injectable, signal } from '@angular/core';
import { createTextMeasure, getAngledWidth, getVisibleTicks, TickTextStyle, VisibleTick } from '../util/visible-ticks';
import { ScaleLinear } from 'd3-scale';
import { stack as d3Stack } from 'd3-shape';
import { AxisInterval, AxisScale, AxisOrientation, AxisType } from '../core/axis-types';
import { ChartData, getNullableNumericValue, getNumericDataValue, getValueRange, getErrorBounds } from '../core/types';
import { getD3StackOffset } from '../shared/d3-helpers';
import { AxisDomainInput, DEFAULT_NUMBER_DOMAIN, NumberDomain, resolveNumberDomain } from '../util/axis-domain';
import { getNiceTickValues, getTickValuesFixedDomain } from '../util/get-nice-tick-values';
import { AxisRegistration, AxisRegistryService } from './axis-registry.service';
import { ChartDataService } from './chart-data.service';
import { GraphicalItemInfo, GraphicalItemRegistryService } from './graphical-item-registry.service';
import { ResponsiveContainerService } from './responsive-container.service';
import { ScaleService } from './scale.service';

export type AxisId = string | number;

/** What an axis component was given. Everything else is derived from it. */
export interface CartesianAxisSettings {
  axis: 'x' | 'y';
  axisId: AxisId;
  type: AxisType;
  orientation?: AxisOrientation;
  dataKey?: string;
  name?: string;
  unit?: string;
  data?: ChartData[];
  domain?: AxisDomainInput;
  tickCount: number;
  allowDecimals: boolean;
  allowDataOverflow: boolean;
  reversed: boolean;
  /** Space kept free at the low and high end of the range, in pixels */
  padding: [number, number];
  scale: AxisScale;
  /** Values to show instead of calculated ones */
  ticks?: (string | number)[];
  /** false leaves out all ticks */
  tick: boolean;
  interval: AxisInterval;
  minTickGap: number;
  tickFormatter?: (value: any, index: number) => string;
  angle: number;
}

/** What a z axis was given. It sizes the points of the scatters on it. */
export interface ZAxisSettings {
  axisId: AxisId;
  dataKey?: string;
  name?: string;
  unit?: string;
  type?: AxisType;
  domain?: AxisDomainInput;
  /** Area of the smallest and the largest symbol, in square pixels */
  range: [number, number];
}

/** One value of a scatter point, shown as a line of the tooltip */
export interface PointValue {
  dataKey: string;
  name?: string;
  unit?: string;
  value: any;
}

/** Numbers of a reference element that its axes have to include */
export interface ReferenceExtent {
  xAxisId: AxisId;
  yAxisId: AxisId;
  x: any[];
  y: any[];
}

export interface ErrorBarSettings {
  itemId: string;
  dataKey: string;
  direction: 'x' | 'y';
}

export interface ResolvedAxis extends AxisRegistration {
  type: 'x' | 'y';
  settings: CartesianAxisSettings;
  ticks: { value: any; coordinate: number }[];
  /** Width of one category when the axis is divided into bands */
  bandwidth?: number;
  /** Coordinate of a data row inside the plot area, null when the row has no value on this axis */
  position(row: ChartData, index: number): number | null;
}

const IMPLICIT_AXIS = {
  axisId: 0,
  tickCount: 5,
  allowDecimals: true,
  allowDataOverflow: false,
  reversed: false,
  padding: [0, 0] as [number, number],
  scale: 'auto',
  tick: true,
  interval: 'preserveEnd' as const,
  minTickGap: 5,
  angle: 0,
};
/** Used when the chart has no axis component for an id, same as recharts. */
const IMPLICIT_AXES: Record<'x' | 'y', CartesianAxisSettings> = {
  x: { ...IMPLICIT_AXIS, axis: 'x', type: 'category' },
  y: { ...IMPLICIT_AXIS, axis: 'y', type: 'number' },
};

const IMPLICIT_Z_AXIS: ZAxisSettings = { axisId: 0, range: [64, 64] };

const replaced = <T>(all: ReadonlyMap<string, T>, key: string, value?: T): ReadonlyMap<string, T> => {
  const rest = new Map(all);
  if (value === undefined) rest.delete(key);
  else rest.set(key, value);
  return rest;
};
const nameOf = (row: ChartData, key: string) => String(row[key] ?? '');
const isStackable = (item: GraphicalItemInfo) => item.type === 'bar' || item.type === 'area';
/** '0' and 0 are the same axis. */
const keyOf = (axis: 'x' | 'y' | 'z', id: AxisId | undefined) => `${axis}-${id ?? 0}`;

/**
 * Single source of domain, scale and ticks for the x and y axes of one chart.
 *
 * Axis components register their inputs here. Axes, graphical items and the tooltip
 * all read the same resolved axis, so they cannot disagree about where a value is.
 */
@Injectable()
export class CartesianAxisService {
  private readonly chartData = inject(ChartDataService);
  private readonly items = inject(GraphicalItemRegistryService);
  private readonly layout = inject(ResponsiveContainerService);
  private readonly scales = inject(ScaleService);

  /** Keyed by component instance, so a changed axis id never leaves the old one behind */
  private readonly settings = signal<ReadonlyMap<string, CartesianAxisSettings>>(new Map());
  private readonly extents = signal<ReadonlyMap<string, ReferenceExtent>>(new Map());
  private readonly errorBars = signal<ReadonlyMap<string, ErrorBarSettings>>(new Map());
  private readonly zSettings = signal<ReadonlyMap<string, ZAxisSettings>>(new Map());

  constructor() {
    inject(AxisRegistryService, { optional: true })?.connect(this.axes);
  }

  /** Axis the categories run along, and the one the values are measured on. layout="vertical" swaps them. */
  readonly categoryAxis = computed(() => (this.chartData.layout() === 'vertical' ? 'y' : 'x'));
  readonly valueAxis = computed(() => (this.chartData.layout() === 'vertical' ? 'x' : 'y'));

  /** Ids of the axes an item uses, by what they do */
  categoryAxisId(item: { xAxisId?: AxisId; yAxisId?: AxisId }): AxisId | undefined {
    return item[`${this.categoryAxis()}AxisId`];
  }

  private valueAxisId(item: { xAxisId?: AxisId; yAxisId?: AxisId }): AxisId | undefined {
    return item[`${this.valueAxis()}AxisId`];
  }

  register(instanceId: string, settings: CartesianAxisSettings): void {
    this.settings.update(all => new Map(all).set(instanceId, settings));
  }

  unregister(instanceId: string): void {
    this.settings.update(all => {
      const rest = new Map(all);
      rest.delete(instanceId);
      return rest;
    });
  }

  /** Without an extent the element no longer widens its axes */
  setExtent(instanceId: string, extent?: ReferenceExtent): void {
    this.extents.update(all => replaced(all, instanceId, extent));
  }

  setErrorBar(instanceId: string, settings?: ErrorBarSettings): void {
    this.errorBars.update(all => replaced(all, instanceId, settings));
  }

  registerZ(instanceId: string, settings: ZAxisSettings): void {
    this.zSettings.update(all => new Map(all).set(instanceId, settings));
  }

  unregisterZ(instanceId: string): void {
    this.zSettings.update(all => {
      const rest = new Map(all);
      rest.delete(instanceId);
      return rest;
    });
  }

  /** Rows along an axis. As in recharts, items of the axis with their own data replace the chart data. */
  rows(axis: 'x' | 'y', id?: AxisId): ChartData[] {
    if (this.hasBarsWithData(axis, id)) {
      const sources = this.itemsOf(axis, id).map(item => item.data ?? this.chartData.data());
      if (axis === this.valueAxis()) return sources.flat();
      const key = this.sharedBandKey(id);
      return key
        ? [...new Map(sources.flat().map(row => [nameOf(row, key), row])).values()]
        : sources.reduce((longest, rows) => (rows.length > longest.length ? rows : longest), []);
    }
    const own = this.itemsOf(axis, id).flatMap(item => item.data ?? []);
    return own.length > 0 ? own : this.chartData.data();
  }

  /** recharts has no data on bars. Here they share one band per category name instead of adding rows. */
  private hasBarsWithData(axis: 'x' | 'y', id?: AxisId): boolean {
    return this.itemsOf(axis, id).some(item => item.type === 'bar' && item.data);
  }

  /** Key of the names that bars with their own data share bands by, undefined when they go by row index */
  private sharedBandKey(id?: AxisId): string | undefined {
    const along = this.categoryAxis();
    if (!this.hasBarsWithData(along, id)) return undefined;
    const explicit = [...this.settings().values()].find(({ axis, axisId }) => keyOf(axis, axisId) === keyOf(along, id));
    const key = explicit?.dataKey ?? this.items.categoryKey();
    const named = this.itemsOf(along, id).some(item => (item.data ?? this.chartData.data()).some(row => row[key] != null));
    return named ? key : undefined;
  }

  private itemsOf(axis: 'x' | 'y' | 'z', id?: AxisId): GraphicalItemInfo[] {
    return this.items.visibleItems()
      .filter(item => keyOf(axis, item[`${axis}AxisId`]) === keyOf(axis, id));
  }

  private readonly usesBands = computed(() =>
    this.chartData.chartType() === 'bar' || this.chartData.chartType() === 'scatter' ||
    (this.chartData.chartType() === 'composed' && this.items.hasBars()));

  readonly axes = computed<ReadonlyMap<string, ResolvedAxis>>(() => {
    const settings = new Map<string, CartesianAxisSettings>();
    for (const axis of ['x', 'y'] as const) {
      settings.set(keyOf(axis, 0), IMPLICIT_AXES[axis]);
      for (const item of this.items.visibleItems()) {
        const id = (axis === 'x' ? item.xAxisId : item.yAxisId) ?? 0;
        settings.set(keyOf(axis, id), { ...IMPLICIT_AXES[axis], axisId: id });
      }
    }
    for (const explicit of this.settings().values()) {
      settings.set(keyOf(explicit.axis, explicit.axisId), explicit);
    }

    const resolved = new Map<string, ResolvedAxis>();
    for (const [key, axis] of settings) {
      const result = axis.type === 'category' ? this.resolveCategory(axis) : this.resolveNumber(axis);
      if (result) resolved.set(key, result);
    }
    return resolved;
  });

  axis(axis: 'x' | 'y', id?: AxisId): ResolvedAxis | undefined {
    return this.axes().get(keyOf(axis, id));
  }

  /** Where a reference element with this value stands, null when the axis does not know the value */
  referencePosition(type: 'x' | 'y', id: AxisId | undefined, value: unknown, position: 'start' | 'middle' | 'end' = 'middle'): number | null {
    const axis = this.axis(type, id);
    const middle = axis?.scale(value as any) as number | undefined;
    if (!axis || middle == null || isNaN(middle)) return null;
    const half = (axis.bandwidth ?? 0) / 2;
    return position === 'start' ? middle - half : position === 'end' ? middle + half : middle;
  }

  /**
   * Ticks whose texts have room. The axis and the grid lines share the rules,
   * but as in recharts only the axis knows the style of its texts.
   */
  visibleTicks(type: 'x' | 'y', id: AxisId | undefined, style?: TickTextStyle): VisibleTick[] {
    const axis = this.axis(type, id);
    if (!axis?.settings.tick) return [];
    const { interval, minTickGap, tickFormatter, unit, angle } = axis.settings;
    const measure = createTextMeasure(style);
    // Texts may use the whole width of the chart, not only the plot area
    const { left, right, top, bottom } = this.layout.totalOffset();
    const [start, end] = type === 'x' ? [-left, this.layout.plotWidth() + right] : [-top, this.layout.plotHeight() + bottom];
    return getVisibleTicks(axis.ticks, {
      interval: measure ? interval : typeof interval === 'number' ? interval : 0,
      minTickGap,
      start,
      end,
      sizeOf: (value, index) => {
        const size = measure!(String(tickFormatter ? tickFormatter(value, index) : value));
        if (type === 'y') return size.height;
        const unitSize = unit ? measure!(unit) : { width: 0, height: 0 };
        return getAngledWidth({ width: size.width + unitSize.width, height: size.height + unitSize.height }, angle);
      },
    });
  }

  /**
   * Scale an item draws its values with. With independent y domains every item gets its own.
   * Undefined on a category axis, which cannot place numbers.
   */
  valueScale(id: AxisId | undefined, dataKey: string, rows: ChartData[], stackId?: string): ScaleLinear<number, number> | undefined {
    const axis = this.axis(this.valueAxis(), id);
    const settings = axis?.settings ?? IMPLICIT_AXES[this.valueAxis()];
    if (settings.type === 'category') return undefined;
    return this.chartData.yDomainMode() === 'independent'
      ? this.resolveNumber({ ...settings, dataKey, data: rows }, { stackId })?.scale as ScaleLinear<number, number> | undefined
      : axis?.scale as ScaleLinear<number, number> | undefined;
  }

  /**
   * Finds the hovered row in the rows of an item. Rows are matched by their label,
   * because items may bring their own data in another order.
   */
  findRow(rows: ChartData[], hovered: ChartData, index: number, id?: AxisId): number {
    const labelKey = this.axis(this.categoryAxis(), id)?.settings.dataKey ?? this.sharedBandKey(id);
    return labelKey ? rows.findIndex(row => nameOf(row, labelKey) === nameOf(hovered, labelKey)) : index in rows ? index : -1;
  }

  /**
   * Start and end value of a bar or area for every row, on top of the items below it in its stack.
   * Items are stacked when they share the value axis and the stack id.
   */
  stackedValues(item: GraphicalItemInfo): [number, number][] {
    const stack = this.itemsOf(this.valueAxis(), this.valueAxisId(item)).filter(other => isStackable(other) && other.stackId === item.stackId);
    // Items may have their own rows. They meet by row number, or by name where bars share bands that way.
    const bandKey = this.sharedBandKey(this.categoryAxisId(item));
    const placesOf = (rows: ChartData[]) => {
      const seen = new Map<string, number>();
      return rows.map((row, index) => {
        if (!bandKey) return index;
        // A repeated name is a place of its own
        const name = nameOf(row, bandKey);
        const count = seen.get(name) ?? 0;
        seen.set(name, count + 1);
        return `${name}\n${count}`;
      });
    };
    const places = new Map<string | number, Map<string, ChartData>>();
    for (const other of stack) {
      const rows = other.data ?? this.chartData.data();
      placesOf(rows).forEach((place, index) => {
        const row = rows[index];
        places.set(place, (places.get(place) ?? new Map()).set(other.id, row));
      });
    }

    const series = d3Stack<Map<string, ChartData>, GraphicalItemInfo>()
      .keys(stack)
      .value((rows, { id, dataKey }) => (rows.has(id) ? getNumericDataValue(rows.get(id)!, dataKey) : 0))
      .offset(getD3StackOffset(this.chartData.stackOffset()))([...places.values()])
      .find(({ key }) => key.id === item.id);
    if (!series) return [];

    const order = new Map([...places.keys()].map((place, index) => [place, index]));
    return placesOf(item.data ?? this.chartData.data()).map(place => {
      const [from, to] = series[order.get(place)!];
      return [from, to];
    });
  }

  /** Extent of the whole stack of a bar, including zero */
  stackDomain(bar: GraphicalItemInfo): NumberDomain | undefined {
    if (bar.stackId == null) return undefined;
    const totals = this.itemsOf(this.valueAxis(), this.valueAxisId(bar))
      .filter(item => isStackable(item) && item.stackId === bar.stackId)
      .flatMap(item => this.stackedValues(item).flat());
    return totals.reduce<NumberDomain>(([min, max], total) => [Math.min(min, total), Math.max(max, total)], [0, 0]);
  }

  /** Room for the bars of one row: a band, or on a number axis the smallest distance between two rows */
  bandSize(id?: AxisId): number | undefined {
    const axis = this.axis(this.categoryAxis(), id);
    if (!axis || axis.bandwidth !== undefined) return axis?.bandwidth;
    const places = this.rows(this.categoryAxis(), id)
      .map((row, index) => axis.position(row, index))
      .filter(place => place !== null)
      .sort((a, b) => a - b);
    return places.length < 2 ? undefined : Math.min(...places.slice(1).map((place, i) => place - places[i]));
  }

  /** Where a scatter draws a row inside the plot area, null on an axis the row has no value for */
  pointPosition(item: GraphicalItemInfo, row: ChartData, index: number): { x: number | null; y: number | null } {
    const place = (axis: 'x' | 'y') => {
      const resolved = this.axis(axis, item[`${axis}AxisId`]);
      if (!resolved) return null;
      if (resolved.settings.type === 'category' || resolved.settings.dataKey) return resolved.position(row, index);
      const value = getNullableNumericValue(row, item.keys?.[axis] ?? item.dataKey);
      return value === null ? null : resolved.scale(value) as number;
    };
    return { x: place('x'), y: place('y') };
  }

  /** Area of the symbol of every row of a scatter */
  pointSizes(item: GraphicalItemInfo): number[] {
    const settings = this.zAxis(item.zAxisId);
    const dataKey = settings.dataKey ?? item.keys?.z;
    if (settings.type === 'category') return this.categorySizes(settings, item, dataKey);
    const domain = this.zDomain(settings, item);
    // As in recharts 3.3.0 the range does nothing without values to spread over it
    const range = domain ? settings.range : IMPLICIT_Z_AXIS.range;
    const scale = domain && this.scales.createLinearScale(domain, range);
    return (item.data ?? this.chartData.data()).map(row => {
      const value = dataKey ? getNullableNumericValue(row, dataKey) : null;
      // Zero counts as no value in recharts
      return value && scale ? scale(value) : range[0];
    });
  }

  /** Areas for a z-axis of names: they divide the range like the bands of any category axis */
  private categorySizes({ range: [from, to] }: ZAxisSettings, item: GraphicalItemInfo, dataKey?: string): number[] {
    const valueOf = (row: ChartData) => (dataKey ? row[dataKey] : undefined);
    const names = Array.from(new Set(this.zRows(item).map(valueOf).filter(value => value !== null && value !== undefined)));
    const step = (to - from) / (this.usesBands() ? names.length : Math.max(names.length - 1, 1));
    return (item.data ?? this.chartData.data()).map(row => (valueOf(row) ? from + step * names.indexOf(valueOf(row)) : from));
  }

  private zRows(item: GraphicalItemInfo): ChartData[] {
    const own = this.itemsOf('z', item.zAxisId).flatMap(({ data }) => data ?? []);
    return own.length > 0 ? own : this.chartData.data();
  }

  /** The values of a scatter point as the tooltip lists them. Only axes with a data key name them. */
  pointValues(item: GraphicalItemInfo, row: ChartData): PointValue[] {
    const values: PointValue[] = (['x', 'y'] as const).map(axis => {
      const settings = this.axis(axis, item[`${axis}AxisId`])?.settings;
      const dataKey = settings?.dataKey ?? item.keys?.[axis] ?? item.dataKey;
      const name = settings?.dataKey ? settings.name || settings.dataKey : item.name || undefined;
      return { dataKey, name, unit: settings?.unit, value: row[dataKey] };
    });
    const z = this.zAxis(item.zAxisId);
    const zKey = z.dataKey ?? item.keys?.z;
    if (zKey && row[zKey]) values.push({ dataKey: zKey, name: z.name || zKey, unit: z.unit, value: row[zKey] });
    return values;
  }

  private zAxis(id?: AxisId): ZAxisSettings {
    return [...this.zSettings().values()].find(({ axisId }) => keyOf('z', axisId) === keyOf('z', id)) ?? IMPLICIT_Z_AXIS;
  }

  private zDomain(settings: ZAxisSettings, item: GraphicalItemInfo): NumberDomain | undefined {
    const items = this.itemsOf('z', item.zAxisId);
    const values = this.zRows(item).flatMap(row => items.flatMap(other => {
      const dataKey = settings.dataKey ?? other.keys?.z ?? other.dataKey;
      return getNullableNumericValue(row, dataKey) ?? [];
    }));
    const extent = values.reduce<NumberDomain>(([min, max], value) => [Math.min(min, value), Math.max(max, value)], [Infinity, -Infinity]);
    return resolveNumberDomain(settings.domain ?? DEFAULT_NUMBER_DOMAIN, values.length ? extent : undefined, false);
  }

  /** Data key that names the categories of a category axis */
  categoryKey(id?: AxisId): string {
    return this.axis(this.categoryAxis(), id)?.settings.dataKey ?? this.items.categoryKey();
  }

  private range({ axis, reversed, padding }: CartesianAxisSettings): [number, number] {
    const range: [number, number] = axis === 'x'
      ? [padding[0], this.layout.plotWidth() - padding[1]]
      // Categories run down the y axis
      : axis === this.categoryAxis()
        ? [padding[1], this.layout.plotHeight() - padding[0]]
        : [this.layout.plotHeight() - padding[0], padding[1]];
    return reversed ? [range[1], range[0]] : range;
  }

  private rowsOf(settings: CartesianAxisSettings): ChartData[] {
    return settings.data?.length ? settings.data : this.rows(settings.axis, settings.axisId);
  }

  private resolveCategory(settings: CartesianAxisSettings): ResolvedAxis | undefined {
    const rows = this.rowsOf(settings);
    if (!rows.length) return undefined;

    const range = this.range(settings);
    const { dataKey } = settings;
    // Any other name is a point scale in recharts too
    const bands = settings.scale === 'auto' ? this.usesBands() : settings.scale === 'band';
    const nameKey = settings.axis === this.categoryAxis() ? this.sharedBandKey(settings.axisId) : undefined;
    const places = nameKey ? new Map(rows.map((row, index) => [nameOf(row, nameKey), index])) : undefined;

    let coordinateAt: (index: number) => number;
    let bandwidth: number | undefined;
    const own = typeof settings.scale === 'function' ? settings.scale.copy() : undefined;
    if (own?.bandwidth) {
      const placed = own.domain(rows.map((_, index) => index)).range(range);
      bandwidth = placed.bandwidth() as number;
      coordinateAt = index => placed(index) + bandwidth! / 2;
    } else if (bands) {
      // One band per row, so repeated names keep their own place
      const step = (range[1] - range[0]) / rows.length;
      bandwidth = Math.abs(step);
      coordinateAt = index => range[0] + step * (index + 0.5);
    } else {
      coordinateAt = this.scales.createLinearScale([0, rows.length - 1], range);
    }

    const values = rows.map((row, index) => dataKey ? nameOf(row, dataKey) : index);
    // Accepts a category name or a row index. Rows are found by index first, names may repeat.
    const scale = (value: any) => {
      let index = values.indexOf(dataKey ? String(value) : value);
      if (index < 0 && typeof value === 'number' && value in rows) index = value;
      return index < 0 ? undefined : coordinateAt(index);
    };

    return {
      axisId: String(settings.axisId),
      type: settings.axis,
      settings,
      dataKey,
      orientation: settings.orientation,
      allowDataOverflow: settings.allowDataOverflow,
      domain: values as any,
      range,
      scale,
      ticks: (settings.ticks ?? values).flatMap((value, index) => {
        const coordinate = settings.ticks ? scale(value) : coordinateAt(index);
        return coordinate === undefined ? [] : [{ value, coordinate }];
      }),
      bandwidth,
      position: (row, index) => {
        const place = places ? places.get(nameOf(row, nameKey!)) : index;
        return place !== undefined && place in rows ? coordinateAt(place) : null;
      },
    };
  }

  /** @param item the item to scale on its own, with independent y domains */
  private resolveNumber(settings: CartesianAxisSettings, item?: { stackId?: string }): ResolvedAxis | undefined {
    const independent = settings.axis === this.valueAxis() && this.chartData.yDomainMode() === 'independent';
    // Along the categories, a number axis that knows no data key counts the rows
    const countsRows = settings.axis === this.categoryAxis() && !settings.dataKey && this.chartData.chartType() !== 'scatter';
    if (countsRows) return this.resolveRowNumbers(settings);
    const dataDomain = independent && !settings.dataKey ? undefined : this.dataDomain(settings, item);
    const ownTicks = settings.ticks?.map(Number).filter(tick => !isNaN(tick)) ?? [];
    const definition = settings.domain ?? (ownTicks.length ? [Math.min(...ownTicks), Math.max(...ownTicks)] as NumberDomain : DEFAULT_NUMBER_DOMAIN);
    const domain = this.isExpanded(settings, item)
      ? [0, 1] as NumberDomain
      : resolveNumberDomain(definition, dataDomain, settings.allowDataOverflow);
    if (!domain) return undefined;

    const { tickCount, allowDecimals } = settings;
    const hasAuto = Array.isArray(definition) && definition.includes('auto');
    // recharts rounds ticks only when it picks the scale itself
    const isLinear = settings.scale === 'auto';
    const values = !tickCount || !isLinear ? [] : hasAuto
      ? getNiceTickValues(domain, tickCount, allowDecimals)
      : getTickValuesFixedDomain(domain, tickCount, allowDecimals);
    // Rounded ticks can lie outside of the data, the scale has to include them
    const scaleDomain: NumberDomain = values.length
      ? [Math.min(domain[0], values[0]), Math.max(domain[1], values[values.length - 1])]
      : domain;

    const range = this.range(settings);
    const scale = this.scales.createNumberScale(settings.scale, scaleDomain, range);
    const shown: any[] = settings.ticks ?? (isLinear && tickCount ? values
      // Other scales show the values of the rows along the categories
      : settings.axis === this.categoryAxis() && settings.dataKey
        ? this.rowsOf(settings).flatMap(row => getNullableNumericValue(row, settings.dataKey!) ?? [])
        // Dates on a time scale
        : scale.ticks?.(tickCount) ?? scale.domain());
    return {
      axisId: String(settings.axisId),
      type: settings.axis,
      settings,
      dataKey: settings.dataKey,
      orientation: settings.orientation,
      allowDataOverflow: settings.allowDataOverflow,
      domain: scaleDomain,
      range,
      scale,
      ticks: shown.map(value => ({ value, coordinate: scale(value as number) })).filter(tick => !isNaN(tick.coordinate)),
      position: row => {
        const value = settings.dataKey ? getNullableNumericValue(row, settings.dataKey) : null;
        return value === null ? null : scale(value);
      },
    };
  }

  /** The rows have no value on such an axis, so nothing is drawn along it */
  private resolveRowNumbers(settings: CartesianAxisSettings): ResolvedAxis | undefined {
    const count = this.rowsOf(settings).length;
    if (!count) return undefined;
    const range = this.range(settings);
    const domain: NumberDomain = [0, count - 1];
    const scale = this.scales.createNumberScale(settings.scale, domain, range);
    const shown = settings.ticks ?? scale.ticks(settings.tickCount);
    return {
      axisId: String(settings.axisId),
      type: settings.axis,
      settings,
      orientation: settings.orientation,
      allowDataOverflow: settings.allowDataOverflow,
      domain,
      range,
      scale,
      ticks: shown.map(value => ({ value, coordinate: scale(value as number) })).filter(tick => !isNaN(tick.coordinate)),
      position: () => null,
    };
  }

  /** Extent of everything drawn on a number axis */
  private dataDomain(settings: CartesianAxisSettings, item?: { stackId?: string }): NumberDomain | undefined {
    const rows = this.rowsOf(settings);
    // Stacked bars count with their totals, not with their own values
    const stackedBars = this.stackedBarsOn(settings, item);
    const independent = this.chartData.yDomainMode() === 'independent';
    const dataKeys = independent && stackedBars.length > 0 ? []
      : settings.dataKey ? [settings.dataKey]
      : this.itemsOf(settings.axis, settings.axisId).filter(item => !stackedBars.includes(item)).map(item => item.keys?.[settings.axis] ?? item.dataKey);

    let min = Infinity;
    let max = -Infinity;
    for (const dataKey of dataKeys) {
      for (const row of rows) {
        const value = getValueRange(row, dataKey);
        if (value === null) continue;
        min = Math.min(min, ...value);
        max = Math.max(max, ...value);
      }
    }
    const include = (value: number) => {
      min = Math.min(min, value);
      max = Math.max(max, value);
    };
    for (const { itemId, dataKey, direction } of this.errorBars().values()) {
      const owner = direction === settings.axis && this.itemsOf(settings.axis, settings.axisId).find(({ id }) => id === itemId);
      // As in recharts, errors of stacked items do not count
      if (!owner || stackedBars.includes(owner)) continue;
      const valueKey = settings.dataKey ?? owner.keys?.[settings.axis] ?? owner.dataKey;
      if (independent && !dataKeys.includes(valueKey)) continue;
      for (const row of rows) {
        const value = getNullableNumericValue(row, valueKey);
        const error = getErrorBounds(row[dataKey]);
        if (value !== null && error) [value - error[0], value + error[1]].forEach(include);
      }
    }
    for (const extent of this.extents().values()) {
      if (keyOf(settings.axis, extent[`${settings.axis}AxisId`]) !== keyOf(settings.axis, settings.axisId)) continue;
      extent[settings.axis].filter(value => typeof value === 'number' && Number.isFinite(value)).forEach(include);
    }
    const totals = stackedBars.flatMap(bar => this.stackedValues(bar).flat());
    // A stack of nothing but zeros has no extent of its own
    if (totals.some(total => total !== 0)) {
      for (const total of totals) {
        if (total < min) min = total;
        if (total > max) max = total;
      }
    }
    return min <= max ? [min, max] : undefined;
  }

  /** With independent y domains only the stack of the item counts, or the one that contains the data key of the axis */
  private stackedBarsOn({ axis, axisId, dataKey }: CartesianAxisSettings, item?: { stackId?: string }): GraphicalItemInfo[] {
    if (axis !== this.valueAxis()) return [];
    const bars = this.itemsOf(axis, axisId).filter(item => isStackable(item) && item.stackId != null);
    if (this.chartData.yDomainMode() !== 'independent') return bars;
    const stackIds = new Set(item ? [item.stackId] : bars.filter(bar => bar.dataKey === dataKey).map(bar => bar.stackId));
    return bars.filter(bar => stackIds.has(bar.stackId));
  }

  /** stackOffset="expand" shows shares of the whole, so the axis always runs from 0 to 1 */
  private isExpanded(settings: CartesianAxisSettings, item?: { stackId?: string }): boolean {
    if (settings.axis !== this.valueAxis() || this.chartData.stackOffset() !== 'expand') return false;
    return this.chartData.yDomainMode() === 'independent'
      ? this.stackedBarsOn(settings, item).length > 0
      : true;
  }
}

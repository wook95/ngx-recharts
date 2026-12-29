import { computed, inject, Injectable, signal } from '@angular/core';
import { AxisOrientation, AxisType } from '../core/axis-types';
import { ChartData, getNullableNumericValue } from '../core/types';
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
  data?: ChartData[];
  domain?: AxisDomainInput;
  tickCount: number;
  allowDecimals: boolean;
  allowDataOverflow: boolean;
  reversed: boolean;
  /** Space kept free at the low and high end of the range, in pixels */
  padding: [number, number];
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
};
/** Used when the chart has no axis component for an id, same as recharts. */
const IMPLICIT_AXES: Record<'x' | 'y', CartesianAxisSettings> = {
  x: { ...IMPLICIT_AXIS, axis: 'x', type: 'category' },
  y: { ...IMPLICIT_AXIS, axis: 'y', type: 'number' },
};

/** '0' and 0 are the same axis. */
const keyOf = (axis: 'x' | 'y', id: AxisId | undefined) => `${axis}-${id ?? 0}`;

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

  constructor() {
    inject(AxisRegistryService, { optional: true })?.connect(this.axes);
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

  /** Rows along the axes. As in recharts, items with their own data replace the chart data. */
  readonly rows = computed<ChartData[]>(() => {
    const own = this.items.visibleItems().flatMap(item => item.data ?? []);
    return own.length > 0 ? own : this.chartData.data();
  });

  private readonly usesBands = computed(() =>
    this.chartData.chartType() === 'bar' ||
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

  /**
   * Scale an item draws its values with. With independent y domains every item gets its own.
   * Undefined on a category axis, which cannot place numbers.
   */
  valueScale(yAxisId: AxisId | undefined, dataKey: string, rows: ChartData[]): ((value: number) => number) | undefined {
    const axis = this.axis('y', yAxisId);
    const settings = axis?.settings ?? IMPLICIT_AXES.y;
    if (settings.type === 'category') return undefined;
    return this.chartData.yDomainMode() === 'independent'
      ? this.resolveNumber({ ...settings, dataKey, data: rows })?.scale
      : axis?.scale;
  }

  /**
   * Finds the hovered row in the rows of an item. Rows are matched by their label,
   * because items may bring their own data in another order.
   */
  findRow(rows: ChartData[], hovered: ChartData, index: number, xAxisId?: AxisId): number {
    const labelKey = this.axis('x', xAxisId)?.settings.dataKey;
    return labelKey ? rows.findIndex(row => row[labelKey] === hovered[labelKey]) : index in rows ? index : -1;
  }

  /** Data key that names the categories of an x axis */
  categoryKey(xAxisId?: AxisId): string {
    return this.axis('x', xAxisId)?.settings.dataKey ?? this.items.categoryKey();
  }

  private range({ axis, reversed, padding }: CartesianAxisSettings): [number, number] {
    const range: [number, number] = axis === 'x'
      ? [padding[0], this.layout.plotWidth() - padding[1]]
      : [this.layout.plotHeight() - padding[0], padding[1]];
    return reversed ? [range[1], range[0]] : range;
  }

  private rowsOf(settings: CartesianAxisSettings): ChartData[] {
    return settings.data?.length ? settings.data : this.rows();
  }

  private resolveCategory(settings: CartesianAxisSettings): ResolvedAxis | undefined {
    const rows = this.rowsOf(settings);
    if (!rows.length) return undefined;

    const range = this.range(settings);
    const { dataKey } = settings;
    const bands = this.usesBands();
    const nameOf = (row: ChartData, key: string) => String(row[key] ?? '');

    let coordinateAt: (index: number) => number;
    let bandwidth: number | undefined;
    const bandKey = dataKey ?? this.items.categoryKey();
    if (bands) {
      const band = this.scales.createBandScale(rows.map(row => nameOf(row, bandKey)), range);
      bandwidth = band.bandwidth();
      coordinateAt = index => (band(nameOf(rows[index], bandKey)) ?? 0) + band.bandwidth() / 2;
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
      ticks: values.map((value, index) => ({ value, coordinate: coordinateAt(index) })),
      bandwidth,
      position: (_, index) => (index in rows ? coordinateAt(index) : null),
    };
  }

  private resolveNumber(settings: CartesianAxisSettings): ResolvedAxis | undefined {
    const independent = settings.axis === 'y' && this.chartData.yDomainMode() === 'independent';
    const dataDomain = independent && !settings.dataKey ? undefined : this.dataDomain(settings);
    const definition = settings.domain ?? DEFAULT_NUMBER_DOMAIN;
    const domain = resolveNumberDomain(definition, dataDomain, settings.allowDataOverflow);
    if (!domain) return undefined;

    const { tickCount, allowDecimals } = settings;
    const hasAuto = definition.includes('auto');
    const values = !tickCount ? [] : hasAuto
      ? getNiceTickValues(domain, tickCount, allowDecimals)
      : getTickValuesFixedDomain(domain, tickCount, allowDecimals);
    // Rounded ticks can lie outside of the data, the scale has to include them
    const scaleDomain: NumberDomain = values.length
      ? [Math.min(domain[0], values[0]), Math.max(domain[1], values[values.length - 1])]
      : domain;

    const range = this.range(settings);
    const scale = this.scales.createLinearScale(scaleDomain, range);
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
      ticks: values.map(value => ({ value, coordinate: scale(value) })),
      position: row => {
        const value = settings.dataKey ? getNullableNumericValue(row, settings.dataKey) : null;
        return value === null ? null : scale(value);
      },
    };
  }

  /** Extent of everything drawn on a number axis */
  private dataDomain(settings: CartesianAxisSettings): NumberDomain | undefined {
    const isMine = (item: GraphicalItemInfo) =>
      keyOf(settings.axis, settings.axis === 'x' ? item.xAxisId : item.yAxisId) === keyOf(settings.axis, settings.axisId);

    const sources: [ChartData[], string][] = settings.dataKey
      ? [[this.rowsOf(settings), settings.dataKey]]
      : this.items.visibleItems().filter(isMine).map(item => [item.data ?? (settings.data?.length ? settings.data : this.chartData.data()), item.dataKey]);

    let min = Infinity;
    let max = -Infinity;
    for (const [rows, dataKey] of sources) {
      for (const row of rows) {
        const value = getNullableNumericValue(row, dataKey);
        if (value === null) continue;
        if (value < min) min = value;
        if (value > max) max = value;
      }
    }
    return min <= max ? [min, max] : undefined;
  }
}

import { computed, inject, Injectable, signal } from '@angular/core';
import { stack as d3Stack } from 'd3-shape';
import { sectorPath } from '../shape/sector.component';
import { AxisScale, AxisTick } from '../core/axis-types';
import { ChartData, getNullableNumericValue, getNumericDataValue } from '../core/types';
import { AxisDomainInput, DEFAULT_NUMBER_DOMAIN, NumberDomain, resolveNumberDomain } from '../util/axis-domain';
import { getNiceTickValues, getTickValuesFixedDomain } from '../util/get-nice-tick-values';
import { polarToCartesian } from '../util/polar-utils';
import { ChartDataService } from './chart-data.service';
import { GraphicalItemInfo, GraphicalItemRegistryService } from './graphical-item-registry.service';
import { PolarCoordinateService } from './polar-coordinate.service';
import { ScaleService } from './scale.service';

export type PolarAxisType = 'angle' | 'radius';

export interface PolarAxisSettings {
  axis: PolarAxisType;
  axisId: string | number;
  type: 'number' | 'category';
  dataKey?: string;
  domain?: AxisDomainInput;
  tickCount?: number;
  allowDataOverflow: boolean;
  reversed: boolean;
  scale: AxisScale;
  ticks?: (string | number)[];
}

export interface ResolvedPolarAxis {
  settings: PolarAxisSettings;
  /** Degrees or distances from the center */
  range: [number, number];
  /** Place of a value, or of a category by its name or row index */
  scale: (value: any) => number | undefined;
  ticks: AxisTick[];
  /** Lowest and highest value of a number axis */
  domain: NumberDomain;
  /** Room of a category, 0 on number axes */
  bandwidth: number;
  /** Place of a row, on the tick of its category */
  position: (row: ChartData, index: number) => number | undefined;
}

/**
 * Angle and radius axes of a polar chart. Everything that needs a place asks here, so items, axes, grid and tooltip agree.
 * Radial bars run around the center with a category for every distance, the other charts have a category for every angle.
 */
@Injectable()
export class PolarAxisService {
  private readonly view = inject(PolarCoordinateService);
  private readonly chartData = inject(ChartDataService);
  private readonly registry = inject(GraphicalItemRegistryService);
  private readonly scales = inject(ScaleService);

  private readonly settings = signal<ReadonlyMap<string, PolarAxisSettings>>(new Map());

  readonly categoryAxis = computed<PolarAxisType>(() => (this.chartData.chartType() === 'radialBar' ? 'radius' : 'angle'));

  private readonly axes = computed(() => {
    const axes = new Map<string, ResolvedPolarAxis>();
    for (const settings of this.settings().values()) {
      const axis = this.resolve(settings);
      if (axis) axes.set(keyOf(settings.axis, settings.axisId), axis);
    }
    for (const type of ['angle', 'radius'] as const) {
      const key = keyOf(type, 0);
      const given = Array.from(this.settings().values()).some(({ axis, axisId }) => keyOf(axis, axisId) === key);
      const axis = given ? undefined : this.resolve({
        axis: type, axisId: 0, type: type === this.categoryAxis() ? 'category' : 'number', scale: 'auto',
        tickCount: type === 'radius' ? 5 : undefined, allowDataOverflow: false, reversed: false,
      });
      if (axis) axes.set(key, axis);
    }
    return axes;
  });

  register(instanceId: string, settings: PolarAxisSettings): void {
    this.settings.update(all => new Map(all).set(instanceId, settings));
  }

  unregister(instanceId: string): void {
    this.settings.update(all => {
      const rest = new Map(all);
      rest.delete(instanceId);
      return rest;
    });
  }

  axis(type: PolarAxisType, id: string | number = 0): ResolvedPolarAxis | undefined {
    return this.axes().get(keyOf(type, id));
  }

  /** Row whose category is closest to a place in the plot area, null outside of the circle or sector */
  rowAt(x: number, y: number): number | null {
    const axis = this.axis(this.categoryAxis());
    const [dx, dy] = [x - this.view.cx(), this.view.cy() - y];
    const radius = Math.hypot(dx, dy);
    if (!axis?.ticks.length || !radius || radius < this.view.innerRadius() || radius > this.view.outerRadius()) return null;

    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const [low, high] = [this.view.startAngle(), this.view.endAngle()].sort((a, b) => a - b);
    if (low + turn(angle - low) > high && high - low < 360) return null;

    const away = this.categoryAxis() === 'radius'
      ? (coordinate: number) => Math.abs(coordinate - radius)
      : (coordinate: number) => Math.min(turn(coordinate - angle), turn(angle - coordinate));
    let nearest = 0;
    this.chartData.data().forEach((row, index) => {
      if (away(axis.position(row, index) ?? Infinity) < away(axis.position(this.chartData.data()[nearest], nearest) ?? Infinity)) nearest = index;
    });
    return nearest;
  }

  /** Place of the tooltip: at the pointer, but on the angle of the category, or on the distance of a radial bar */
  tooltipPlace(index: number, x: number, y: number): { x: number; y: number } | null {
    const row = this.chartData.data()[index];
    const place = row && this.axis(this.categoryAxis())?.position(row, index);
    if (place === undefined) return null;
    const [cx, cy] = [this.view.cx(), this.view.cy()];
    const [dx, dy] = [x - cx, cy - y];
    return this.categoryAxis() === 'radius'
      ? polarToCartesian(cx, cy, place, (Math.atan2(dy, dx) * 180) / Math.PI)
      : polarToCartesian(cx, cy, Math.hypot(dx, dy), place);
  }

  nameOf(row: ChartData, index: number): string {
    const dataKey = this.axis(this.categoryAxis())?.settings.dataKey;
    return String(dataKey ? row[dataKey] ?? '' : index);
  }

  /** Line through the category of a row: from the center outwards, or around it for radial bars */
  cursorPath(index: number): string | null {
    const row = this.chartData.data()[index];
    const place = row && this.axis(this.categoryAxis())?.position(row, index);
    if (place === undefined) return null;
    const [cx, cy] = [this.view.cx(), this.view.cy()];
    if (this.categoryAxis() === 'radius') return sectorPath(place, place, this.view.startAngle(), this.view.endAngle(), cx, cy);
    const at = (radius: number) => { const { x, y } = polarToCartesian(cx, cy, radius, place); return `${x},${y}`; };
    return `M${at(this.view.innerRadius())}L${at(this.view.outerRadius())}`;
  }

  /** From and to of every row of an item in a stack */
  stackedValues(item: GraphicalItemInfo): [number, number][] {
    const stack = this.registry.visibleItems().filter(other => other.stackId === item.stackId && sharesAxes(other, item));
    const series = d3Stack<ChartData, GraphicalItemInfo>().keys(stack).value((row, { dataKey }) => getNumericDataValue(row, dataKey))(this.chartData.data());
    return series.find(({ key }) => key.id === item.id)?.map(([from, to]) => [from, to] as [number, number]) ?? [];
  }

  private resolve(settings: PolarAxisSettings): ResolvedPolarAxis | undefined {
    const view: [number, number] = settings.axis === 'angle'
      ? [this.view.startAngle(), this.view.endAngle()]
      : [this.view.innerRadius(), this.view.outerRadius()];
    const range: [number, number] = settings.reversed ? [view[1], view[0]] : view;
    return settings.type === 'category' ? this.resolveCategory(settings, range) : this.resolveNumber(settings, range);
  }

  private resolveCategory(settings: PolarAxisSettings, range: [number, number]): ResolvedPolarAxis | undefined {
    const rows = this.chartData.data();
    if (!rows.length) return undefined;
    const { dataKey } = settings;
    const all = rows.map((row, index) => (dataKey ? String(row[dataKey] ?? '') : index));
    // Equal names share a place around the center, along a radius every row has its own
    const isShared = settings.axis === 'angle';
    const names = isShared ? Array.from(new Set(all)) : all;
    // One band per row, so repeated names keep their own place. Any other name is a point scale in recharts too.
    const hasBands = settings.scale === 'auto' || settings.scale === 'band';
    const step = (range[1] - range[0]) / (hasBands ? names.length : Math.max(names.length - 1, 1));
    // recharts starts one band early where the angles grow
    const first = !hasBands ? 0 : settings.axis === 'radius' ? 0.5 : step > 0 ? -1 : 0;
    const at = (index: number) => range[0] + step * (index + first);
    const scale = (value: any) => {
      const index = names.indexOf(dataKey ? String(value) : value);
      return index < 0 ? undefined : at(index);
    };
    return {
      settings,
      range,
      scale,
      domain: [0, rows.length - 1],
      bandwidth: hasBands ? Math.abs(step) : 0,
      // recharts shows no angles by name behind radial bars
      ticks: isShared && this.categoryAxis() === 'radius' ? [] : settings.ticks
        ? settings.ticks.flatMap(value => { const coordinate = scale(value); return coordinate === undefined ? [] : [{ value, coordinate }]; })
        : names.map((value, index) => ({ value, coordinate: at(index) })),
      position: (_, index) => (isShared ? scale(all[index]) : at(index)),
    };
  }

  private resolveNumber(settings: PolarAxisSettings, range: [number, number]): ResolvedPolarAxis | undefined {
    const values = this.values(settings);
    const dataDomain = values.length ? [Math.min(...values), Math.max(...values)] as NumberDomain : undefined;
    const ownTicks = settings.ticks?.map(Number).filter(tick => !isNaN(tick)) ?? [];
    const definition = settings.domain ?? (ownTicks.length ? [Math.min(...ownTicks), Math.max(...ownTicks)] as NumberDomain : DEFAULT_NUMBER_DOMAIN);
    const domain = resolveNumberDomain(definition, dataDomain, settings.allowDataOverflow && settings.axis === 'radius');
    if (!domain) return undefined;

    const hasAuto = Array.isArray(definition) && definition.includes('auto');
    // Without a number of ticks recharts takes the domain as it is
    const nice = settings.scale !== 'auto' || !settings.tickCount ? []
      : (hasAuto ? getNiceTickValues : getTickValuesFixedDomain)(domain, settings.tickCount, false);
    // Nice ticks only make the radius longer, around the center they can lie beyond the end
    const extent: NumberDomain = nice.length && settings.axis === 'radius' ? [Math.min(domain[0], nice[0]), Math.max(domain[1], nice[nice.length - 1])] : domain;
    const scale = this.scales.createNumberScale(settings.scale, extent, range);
    // An axis of numbers in the place of the categories has its ticks on the rows
    const own = settings.axis === this.categoryAxis() && settings.dataKey ? Array.from(new Set(values)) : undefined;
    const shown: any[] = settings.ticks ?? own ?? (nice.length ? nice : scale.ticks?.(settings.tickCount) ?? scale.domain());
    return {
      settings,
      range,
      scale: value => { const place = scale(value); return isNaN(place) ? undefined : place; },
      domain: extent,
      bandwidth: 0,
      ticks: shown.map(value => ({ value, coordinate: scale(value) })).filter(({ coordinate }) => !isNaN(coordinate)),
      position: row => {
        const value = settings.dataKey ? getNullableNumericValue(row, settings.dataKey) : null;
        return value === null ? undefined : scale(value);
      },
    };
  }

  private values(settings: PolarAxisSettings): number[] {
    const id = settings.axis === 'angle' ? 'angleAxisId' : 'radiusAxisId';
    const items = settings.dataKey ? [{ dataKey: settings.dataKey } as GraphicalItemInfo]
      : this.registry.visibleItems().filter(item => String(item[id] ?? 0) === String(settings.axisId));
    // Stacks count with their single values, recharts cuts off what goes beyond
    return items.flatMap(item => this.chartData.data().flatMap(row => {
      const value = row[item.dataKey];
      // A range counts with both of its ends
      return (Array.isArray(value) ? value : [value]).filter(end => end !== null && end !== '' && !isNaN(Number(end))).map(Number);
    })).filter(isFinite);
  }
}

const sharesAxes = (a: GraphicalItemInfo, b: GraphicalItemInfo) =>
  String(a.angleAxisId ?? 0) === String(b.angleAxisId ?? 0) && String(a.radiusAxisId ?? 0) === String(b.radiusAxisId ?? 0);

const keyOf = (type: PolarAxisType, id: string | number) => `${type}-${id}`;

/** Angle from 0 up to 360 */
const turn = (angle: number) => ((angle % 360) + 360) % 360;

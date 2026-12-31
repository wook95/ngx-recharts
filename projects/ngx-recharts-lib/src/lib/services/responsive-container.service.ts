import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { ChartMargin } from '../core/types';

export interface AxisOffset {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface AxisSpace {
  side: keyof AxisOffset;
  size: number;
}

export interface LegendOffset {
  width: number;
  height: number;
}

/** Room a legend or brush takes from a side of the plot area */
export interface ReservedSpace {
  side: 'left' | 'right' | 'top' | 'bottom';
  size: number;
}

@Injectable()
export class ResponsiveContainerService {
  private _width = signal<number>(0);
  private _height = signal<number>(0);
  private _margin = signal<ChartMargin>({
    top: 10, // Increased to prevent Y-axis top tick clipping
    right: 5,
    bottom: 5,
    left: 5,
  });
  
  // Dynamic offsets for axes and legend
  private _axisOffset = signal<AxisOffset>({
    left: 60,   // Default Y-axis space
    right: 0,
    top: 0,
    bottom: 30, // Default X-axis space
  });
  
  /** Space taken by each axis component, in the order the axes were added */
  private _axisSpaces = signal<ReadonlyMap<string, AxisSpace>>(new Map());

  private _legendOffset = signal<LegendOffset>({
    width: 0,
    height: 40, // Default legend space
  });
  
  private _reservedSpaces = signal<ReadonlyMap<string, ReservedSpace>>(new Map());

  readonly width = this._width.asReadonly();
  readonly height = this._height.asReadonly();
  readonly margin = this._margin.asReadonly();
  readonly axisOffset = computed<AxisOffset>(() => {
    const total = { ...this._axisOffset() };
    for (const { side, size } of this._axisSpaces().values()) total[side] += size;
    return total;
  });
  readonly legendOffset = this._legendOffset.asReadonly();

  // Total offset calculation following recharts pattern
  readonly totalOffset = computed(() => {
    const margin = this._margin();
    const axisOffset = this.axisOffset();
    const legendOffset = this._legendOffset();
    const legend = { left: 0, right: 0, top: 0, bottom: legendOffset.height };
    for (const { side, size } of this._reservedSpaces().values()) legend[side] += size;
    
    return {
      left: margin.left + axisOffset.left + legend.left,
      right: margin.right + axisOffset.right + legend.right,
      top: margin.top + axisOffset.top + legend.top,
      bottom: margin.bottom + axisOffset.bottom + legend.bottom,
    };
  });

  // Plot area dimensions (chart dimensions minus all offsets)
  readonly plotWidth = computed(() => {
    const w = this._width();
    const offset = this.totalOffset();
    return Math.max(0, w - offset.left - offset.right);
  });

  readonly plotHeight = computed(() => {
    const h = this._height();
    const offset = this.totalOffset();
    return Math.max(0, h - offset.top - offset.bottom);
  });

  setDimensions(width: number, height: number): void {
    this._width.set(width);
    this._height.set(height);
  }

  setMargin(margin: ChartMargin): void {
    this._margin.set(margin);
  }
  
  setAxisSpace(instanceId: string, space: AxisSpace): void {
    this._axisSpaces.update(all => new Map(all).set(instanceId, space));
  }

  removeAxisSpace(instanceId: string): void {
    this._axisSpaces.update(all => {
      const rest = new Map(all);
      rest.delete(instanceId);
      return rest;
    });
  }

  /** Distance from the plot area to an axis: the space of the axes added before it on the same side */
  axisDistance(instanceId: string): number {
    const spaces = this._axisSpaces();
    const side = spaces.get(instanceId)?.side;
    let distance = 0;
    for (const [id, space] of spaces) {
      if (id === instanceId) break;
      if (space.side === side) distance += space.size;
    }
    return distance;
  }

  /** Without a space the instance no longer takes any */
  reserveSpace(instanceId: string, space?: ReservedSpace): void {
    const { side, size } = this._reservedSpaces().get(instanceId) ?? {};
    if (side === space?.side && size === space?.size) return;
    this._reservedSpaces.update(all => {
      const rest = new Map(all);
      if (space) rest.set(instanceId, space);
      else rest.delete(instanceId);
      return rest;
    });
  }

  setLegendOffset(offset: Partial<LegendOffset>): void {
    this._legendOffset.update(current => ({ ...current, ...offset }));
  }
  
  resetOffsets(): void {
    this._axisOffset.set({
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    });
    this._legendOffset.set({
      width: 0,
      height: 0,
    });
  }
}

/** Room a brush gives to the chart inside of it */
export const BRUSH_FRAME = new InjectionToken<{ width: () => number; height: () => number }>('BRUSH_FRAME');

/** Size a chart takes over from around it: the frame of a brush, or else a responsive container */
export const injectSurroundingSize = () =>
  inject(BRUSH_FRAME, { optional: true }) ?? inject(ResponsiveContainerService, { optional: true, skipSelf: true });

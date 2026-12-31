import { computed, Injectable, signal, Signal } from '@angular/core';
import { ChartData } from '../core/types';
import type { TooltipComponent, TooltipPayload } from '../component/tooltip.component';

export interface TooltipState {
  /** Index of the hovered row within the rows of an item, -1 when it has no such row */
  indexIn(rows: ChartData[]): number;
  coordinate: { x: number; y: number };
  payload: TooltipPayload[];
  label: string;
  /** Set when the tooltip belongs to a single item instead of all items of the row */
  itemId?: string;
}

/** Shape under the pointer with its place and content */
export interface HoveredPoint { itemId: string; index: number; center?: () => { x: number; y: number } | null; payload?: () => any[] }

@Injectable()
export class TooltipService {
  // Tooltip state
  private _active = signal(false);
  private _payload = signal<TooltipPayload[]>([]);
  private _label = signal('');
  private _coordinate = signal({ x: 0, y: 0 });


  /** The scatter point or bar under the pointer. Bars also tell their center inside the plot area. */
  readonly hoveredPoint = signal<HoveredPoint | null>(null);
  /** What an item would report if the pointer was on one of its shapes, by item id */
  readonly pointAt = new Map<string, (index: number) => HoveredPoint>();

  /** Derived state that replaces the imperative one, so it follows data and size changes */
  private _source = signal<Signal<TooltipState | null> | null>(null);
  private readonly derived = computed(() => this._source()?.() ?? null);

  // Public readonly signals
  readonly active = computed(() => this._active() || this.derived() !== null);
  readonly payload = computed(() => this.derived()?.payload ?? this._payload());
  readonly label = computed(() => this.derived()?.label ?? this._label());
  readonly coordinate = computed(() => this.derived()?.coordinate ?? this._coordinate());

  /** The tooltip a user placed inside the chart. Its inputs win over the tooltip input of the chart. */
  readonly placed = signal<{ component: TooltipComponent; element: Element } | null>(null);

  readonly activeItemId = computed(() => this.derived()?.itemId);

  /** Undefined when the tooltip was opened without a row, e.g. by showTooltip() */
  activeIndexIn(rows: ChartData[]): number | undefined {
    return this.derived()?.indexIn(rows);
  }

  connect(source: Signal<TooltipState | null>): void {
    this._source.set(source);
  }

  showTooltip(
    coordinate: { x: number; y: number },
    payload: TooltipPayload[],
    label?: string
  ) {
    this._payload.set(payload);
    this._label.set(label || '');
    this._active.set(true);
    
    this._coordinate.set(coordinate);
  }

  hideTooltip() {
    this._active.set(false);
    this._payload.set([]);
    this._label.set('');
  }

  updatePosition(coordinate: { x: number; y: number }) {
    if (this._active()) {
      // Only update Y position for smooth mouse following
      const current = this._coordinate();
      this._coordinate.set({
        x: current.x, // Keep X position fixed to data point
        y: coordinate.y // Update Y to follow mouse
      });
    }
  }
}

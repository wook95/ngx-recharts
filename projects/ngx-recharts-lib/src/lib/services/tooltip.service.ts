import { computed, Injectable, signal, Signal } from '@angular/core';
import { TooltipPayload } from '../component/tooltip.component';

export interface TooltipState {
  /** Row of the chart data that is hovered */
  index: number;
  coordinate: { x: number; y: number };
  payload: TooltipPayload[];
  label: string;
}

@Injectable()
export class TooltipService {
  // Tooltip state
  private _active = signal(false);
  private _payload = signal<TooltipPayload[]>([]);
  private _label = signal('');
  private _coordinate = signal({ x: 0, y: 0 });


  /** Derived state that replaces the imperative one, so it follows data and size changes */
  private _source = signal<Signal<TooltipState | null> | null>(null);
  private readonly derived = computed(() => this._source()?.() ?? null);

  // Public readonly signals
  readonly active = computed(() => this._active() || this.derived() !== null);
  readonly payload = computed(() => this.derived()?.payload ?? this._payload());
  readonly label = computed(() => this.derived()?.label ?? this._label());
  readonly coordinate = computed(() => this.derived()?.coordinate ?? this._coordinate());
  /** -1 when nothing is hovered or the row is unknown */
  readonly activeIndex = computed(() => this.derived()?.index ?? -1);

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

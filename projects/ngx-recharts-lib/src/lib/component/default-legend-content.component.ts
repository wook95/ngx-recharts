import { ChangeDetectionStrategy, Component, input, computed, output } from '@angular/core';
import { getSymbolPath } from '../shape/symbols.component';

import { LegendPayload, LegendAlign, LegendVerticalAlign, LegendLayout } from './legend.component';
import { LegendClickEvent } from '../core/event-types';

@Component({
  selector: 'ngx-default-legend-content',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="recharts-default-legend" [style]="listStyle()">
      @for (entry of payload(); track $index; let i = $index) {
        @if (entry.type !== 'none') {
        <li
          class="recharts-legend-item"
          [class.inactive]="entry.inactive"
          [style]="itemStyle()"
          (click)="handleClick(entry, i, $event)"
          (mouseenter)="handleMouseEnter(entry, i, $event)"
          (mouseleave)="handleMouseLeave(entry, i, $event)">

          <svg
            [attr.width]="iconSize()"
            [attr.height]="iconSize()"
            [attr.viewBox]="'0 0 32 32'"
            [style]="svgStyle()">
              <!-- Line icon -->
              @if (getIconType(entry) === 'plainline') {
                <svg:line
                  [attr.stroke-width]="4"
                  fill="none"
                  [attr.stroke]="getColor(entry)"
                  [attr.stroke-dasharray]="entry.payload?.strokeDasharray"
                  x1="0" y1="16" x2="32" y2="16"
                  class="recharts-legend-icon" />
              }

              <!-- Curved line icon -->
              @if (getIconType(entry) === 'line') {
                <svg:path
                  [attr.stroke-width]="4"
                  fill="none"
                  [attr.stroke]="getColor(entry)"
                  d="M0,16h10.67A5.33,5.33,0,1,1,21.33,16H32M21.33,16A5.33,5.33,0,1,1,10.67,16"
                  class="recharts-legend-icon" />
              }

              <!-- Rectangle icon -->
              @if (getIconType(entry) === 'rect') {
                <svg:path
                  stroke="none"
                  [attr.fill]="getColor(entry)"
                  d="M0,4h32v24h-32z"
                  class="recharts-legend-icon" />
              }

              @if (symbolPath(entry); as path) {
                <svg:path [attr.fill]="getColor(entry)" [attr.d]="path" transform="translate(16, 16)" class="recharts-legend-icon" />
              }
          </svg>

          <span
            class="recharts-legend-item-text"
            [style.color]="getColor(entry)">{{ getFormattedValue(entry, i) }}</span>
        </li>
        }
      }
    </ul>
  `,
})
export class DefaultLegendContentComponent {
  // Inputs
  payload = input<LegendPayload[]>([]);
  layout = input<LegendLayout>('horizontal');
  align = input<LegendAlign>('center');
  verticalAlign = input<LegendVerticalAlign>('middle');
  iconSize = input<number>(14);
  iconType = input<'line' | 'plainline' | 'square' | 'rect' | 'circle' | 'cross' | 'diamond' | 'star' | 'triangle' | 'wye'>();
  inactiveColor = input<string>('#ccc');
  formatter = input<(value: any, entry: LegendPayload, index: number) => any>();
  
  // Event handlers (deprecated: use Angular outputs instead)
  /** @deprecated Use legendItemClick output instead */
  onClick = input<(data: LegendPayload, index: number, event: MouseEvent) => void>();
  /** @deprecated Use legendItemMouseEnter output instead */
  onMouseEnter = input<(data: LegendPayload, index: number, event: MouseEvent) => void>();
  /** @deprecated Use legendItemMouseLeave output instead */
  onMouseLeave = input<(data: LegendPayload, index: number, event: MouseEvent) => void>();

  // Angular outputs
  legendItemClick = output<LegendClickEvent>();
  legendItemMouseEnter = output<LegendClickEvent>();
  legendItemMouseLeave = output<LegendClickEvent>();

  // Computed styles
  listStyle = computed(() => ({
    padding: '0',
    margin: '0',
    textAlign: this.layout() === 'horizontal' ? this.align() : 'left'
  }));

  itemStyle = computed(() => ({
    display: this.layout() === 'horizontal' ? 'inline-block' : 'block',
    marginRight: '10px'
  }));

  svgStyle = computed(() => ({
    display: 'inline-block',
    verticalAlign: 'middle',
    marginRight: '4px'
  }));

  getIconType(entry: LegendPayload): string {
    return this.iconType() ?? entry.type ?? 'rect';
  }

  /** Symbols fill the icon by their diameter, as in recharts */
  protected symbolPath(entry: LegendPayload): string | null {
    const type = this.getIconType(entry);
    return ['none', 'line', 'plainline', 'rect'].includes(type) ? null : getSymbolPath(type, 32, 'diameter');
  }

  getColor(entry: LegendPayload): string {
    return entry.inactive ? this.inactiveColor() : (entry.color || '#8884d8');
  }

  getFormattedValue(entry: LegendPayload, index: number): any {
    const formatter = entry.formatter || this.formatter();
    return formatter ? formatter(entry.value, entry, index) : entry.value;
  }
  
  handleClick(entry: LegendPayload, index: number, event: MouseEvent): void {
    const clickHandler = this.onClick();
    if (clickHandler) {
      clickHandler(entry, index, event);
    }
    this.legendItemClick.emit({
      dataKey: entry.dataKey ?? String(entry.value),
      type: entry.type ?? 'rect',
      color: this.getColor(entry),
      inactive: entry.inactive ?? false,
      index
    });
  }

  handleMouseEnter(entry: LegendPayload, index: number, event: MouseEvent): void {
    const enterHandler = this.onMouseEnter();
    if (enterHandler) {
      enterHandler(entry, index, event);
    }
    this.legendItemMouseEnter.emit({
      dataKey: entry.dataKey ?? String(entry.value),
      type: entry.type ?? 'rect',
      color: this.getColor(entry),
      inactive: entry.inactive ?? false,
      index
    });
  }

  handleMouseLeave(entry: LegendPayload, index: number, event: MouseEvent): void {
    const leaveHandler = this.onMouseLeave();
    if (leaveHandler) {
      leaveHandler(entry, index, event);
    }
    this.legendItemMouseLeave.emit({
      dataKey: entry.dataKey ?? String(entry.value),
      type: entry.type ?? 'rect',
      color: this.getColor(entry),
      inactive: entry.inactive ?? false,
      index
    });
  }
}
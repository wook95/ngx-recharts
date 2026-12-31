import { CommonModule } from '@angular/common';
import {
  afterRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
  DestroyRef,
  HostAttributeToken,
} from '@angular/core';
import { TooltipService } from '../services/tooltip.service';
import {
  AllowEscapeViewBox,
  ItemSorter,
  LabelFormatter,
  TooltipFormatter,
  TooltipViewBox,
} from '../core/tooltip-types';
import { ChartData } from '../core/types';

export interface TooltipPayload {
  dataKey: string;
  value: any;
  name?: string;
  unit?: string | number;
  color?: string;
  payload: ChartData;
}

@Component({
  selector: 'ngx-tooltip',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="recharts-tooltip-wrapper" [style]="wrapperStyles()">
      <div class="recharts-default-tooltip" [style]="contentStyles()" [attr.role]="accessibilityLayer() ? 'status' : null" [attr.aria-live]="accessibilityLayer() ? 'assertive' : null">
        @if (displayLabel()) {
        <p class="recharts-tooltip-label" [style]="labelStyles()">
          {{ displayLabel() }}
        </p>
        }

        <ul
          class="recharts-tooltip-item-list"
          [style.padding]="'0px'"
          [style.margin]="'0px'"
        >
          @for (item of filteredPayload(); track $index) {
          <li class="recharts-tooltip-item" [style]="getItemStyle(item)">
            @if (item.name != null) {
            <span class="recharts-tooltip-item-name">{{
              getItemName(item)
            }}</span>
            <span class="recharts-tooltip-item-separator">{{
              separator()
            }}</span>
            }
            <span class="recharts-tooltip-item-value">{{
              getItemValue(item)
            }}</span>
            <span class="recharts-tooltip-item-unit">{{ item.unit }}</span>
          </li>
          }
        </ul>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        position: absolute;
        top: 0;
        left: 0;
        pointer-events: none;
        z-index: 1000;
      }

      .recharts-tooltip-wrapper {
        position: absolute;
        pointer-events: none;
        z-index: 1000;
      }

      .recharts-default-tooltip {
        border-radius: 3px;
        box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
      }

      .recharts-tooltip-item-list {
        list-style: none;
      }

      /* recharts positioning classes */
      .recharts-tooltip-wrapper-right {
        /* tooltip is to the right of cursor */
      }

      .recharts-tooltip-wrapper-left {
        /* tooltip is to the left of cursor */
      }

      .recharts-tooltip-wrapper-top {
        /* tooltip is above cursor */
      }

      .recharts-tooltip-wrapper-bottom {
        /* tooltip is below cursor */
      }
    `,
  ],
})
export class TooltipComponent {
  private readonly tooltipService = inject(TooltipService, { optional: true });

  private elementRef = inject(ElementRef);

  constructor() {
    this.registerIfPlaced();
    afterRender(() => {
      const el = this.elementRef.nativeElement.querySelector('.recharts-default-tooltip');
      if (el) {
        const rect = el.getBoundingClientRect();
        // Sizes change by fractions when the box moves, following those would never end
        const changed = Math.abs(rect.width - this.tooltipWidth()) > 1 || Math.abs(rect.height - this.tooltipHeight()) > 1;
        if (rect.width > 0 && rect.height > 0 && changed) {
          this.tooltipWidth.set(rect.width);
          this.tooltipHeight.set(rect.height);
        }
      }
    });
  }

  /** The chart draws one tooltip itself, any other is placed by a user to configure it */
  private registerIfPlaced() {
    if (inject(new HostAttributeToken('data-chart-tooltip'), { optional: true }) !== null) return;
    const placed = { component: this, element: inject(ElementRef).nativeElement as Element };
    this.tooltipService?.placed?.set(placed);
    inject(DestroyRef).onDestroy(() => {
      if (this.tooltipService?.placed?.() === placed) this.tooltipService.placed.set(null);
    });
  }

  // Core recharts API inputs (can be overridden by service)
  active = input<boolean>(false);
  payload = input<TooltipPayload[]>([]);
  label = input<string>('');
  coordinate = input<{ x: number; y: number }>({ x: 0, y: 0 });

  // recharts API properties
  separator = input<string>(' : ');
  offset = input<number>(10);
  filterNull = input<boolean>(true);
  itemStyle = input<Record<string, any>>({});
  wrapperStyle = input<Record<string, any>>({});
  contentStyle = input<Record<string, any>>({});
  labelStyle = input<Record<string, any>>({});
  cursor = input<boolean | Record<string, any> | any>(true);
  viewBox = input<TooltipViewBox | undefined>(undefined);
  allowEscapeViewBox = input<AllowEscapeViewBox>({ x: false, y: false });
  position = input<{ x?: number; y?: number } | undefined>(undefined);
  formatter = input<TooltipFormatter | undefined>(undefined);
  labelFormatter = input<LabelFormatter | undefined>(undefined);
  itemSorter = input<ItemSorter | undefined>(undefined);
  shared = input<boolean>(true);
  defaultIndex = input<number | string | undefined>(undefined);
  trigger = input<'hover' | 'click'>('hover');
  axisId = input<string | number>(0);
  reverseDirection = input<{ x?: boolean; y?: boolean }>({ x: false, y: false });
  /** Announces changes to screen readers */
  accessibilityLayer = input<boolean>(false);
  snapToDataPoint = input<boolean>(false);
  isAnimationActive = input<boolean>(true);
  animationDuration = input<number>(400);
  animationEasing = input<
    'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'linear'
  >('ease');

  // Computed properties (input-only)
  shouldShow = computed(() => {
    const active = this.active();
    const payloadLength = this.filteredPayload().length;
    const shouldShow = active && payloadLength > 0;

    return shouldShow;
  });

  filteredPayload = computed(() => {
    let payload = this.payload();

    if (this.filterNull()) {
      payload = payload.filter((item: TooltipPayload) => item.value != null);
    }

    // recharts sorts by name unless told otherwise, items without a name come last
    const byName: ItemSorter = (a, b) => {
      if (a.name == null || b.name == null) return Number(a.name == null) - Number(b.name == null);
      const [first, second] = [String(a.name), String(b.name)];
      return first < second ? -1 : first > second ? 1 : 0;
    };
    return [...payload].sort(this.itemSorter() ?? byName);
  });

  displayLabel = computed(() => {
    const label = this.label();
    const formatter = this.labelFormatter();

    if (formatter) {
      return formatter(label, this.payload());
    }

    return label;
  });

  // Tooltip dimensions (will be updated by DOM measurement)
  private tooltipWidth = signal(150); // Default estimate
  private tooltipHeight = signal(80); // Default estimate

  finalPosition = computed(() => {
    const fixedPos = this.position();
    if (fixedPos?.x !== undefined && fixedPos.y !== undefined) return { x: fixedPos.x, y: fixedPos.y };

    const coord = this.coordinate();
    const offset = this.offset();
    const viewBox = this.viewBox();
    const allowEscape = this.allowEscapeViewBox();

    // recharts-style position calculation
    const { x, y } = this.calculateTooltipPosition({
      coordinate: coord,
      offset,
      tooltipWidth: this.tooltipWidth(),
      tooltipHeight: this.tooltipHeight(),
      viewBox,
      allowEscape,
    });
    return { x: fixedPos?.x ?? x, y: fixedPos?.y ?? y };
  });

  private calculateTooltipPosition({
    coordinate,
    offset,
    tooltipWidth,
    tooltipHeight,
    viewBox,
    allowEscape,
  }: {
    coordinate: { x: number; y: number };
    offset: number;
    tooltipWidth: number;
    tooltipHeight: number;
    viewBox?: TooltipViewBox;
    allowEscape: AllowEscapeViewBox;
  }): { x: number; y: number } {
    const place = (position: number, size: number, start?: number, length?: number, escape?: boolean, reverse?: boolean) => {
      const [before, after] = [position - size - offset, position + offset];
      if (escape || start === undefined || length === undefined) return reverse ? before : after;
      if (reverse) return Math.max(before < start ? after : before, start);
      const fits = after + size <= start + length;
      return Math.max(fits ? after : before, start);
    };
    return {
      x: place(coordinate.x, tooltipWidth, viewBox?.x, viewBox?.width, allowEscape.x, this.reverseDirection().x),
      y: place(coordinate.y, tooltipHeight, viewBox?.y, viewBox?.height, allowEscape.y, this.reverseDirection().y),
    };
  }

  wrapperStyles = computed(() => {
    const position = this.finalPosition();
    const isActive = this.shouldShow();

    return {
      position: 'absolute' as const,
      top: '0px',
      left: '0px',
      'pointer-events': 'none',
      'z-index': isActive ? '1000' : '-1',
      transform: `translate(${position.x}px, ${position.y}px)`,
      transition: this.isAnimationActive()
        ? `transform ${this.animationDuration()}ms ${this.animationEasing()}`
        : 'none',
      display: isActive ? 'block' : 'none',
      ...this.wrapperStyle(),
    };
  });

  contentStyles = computed(() => ({
    margin: '0px',
    padding: '10px',
    'background-color': 'rgb(255, 255, 255)',
    border: '1px solid rgb(204, 204, 204)',
    'white-space': 'nowrap',
    'border-radius': '3px',
    'box-shadow': '0 0 10px rgba(0, 0, 0, 0.1)',
    ...this.contentStyle(),
  }));

  labelStyles = computed(() => ({
    margin: '0px',
    color: 'rgb(102, 102, 102)',
    ...this.labelStyle(),
  }));

  getItemStyle(item: TooltipPayload): Record<string, any> {
    return {
      display: 'block',
      'padding-top': '4px',
      'padding-bottom': '4px',
      color: item.color || '#000',
      ...this.itemStyle(),
    };
  }

  getItemName(item: TooltipPayload): string {
    const formatter = this.formatter();
    if (formatter) {
      const result = formatter(item.value, item.name || item.dataKey, item);
      if (Array.isArray(result)) {
        return result[1] || item.name || item.dataKey;
      }
    }
    return item.name ?? item.dataKey;
  }

  getItemValue(item: TooltipPayload): string {
    const formatter = this.formatter();
    if (formatter) {
      const result = formatter(item.value, item.name || item.dataKey, item);
      if (Array.isArray(result)) {
        return result[0];
      }
      return result;
    }

    if (typeof item.value === 'number') {
      return String(item.value);
    }
    return Array.isArray(item.value) ? item.value.join(' ~ ') : String(item.value);
  }
}

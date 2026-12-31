import { ChangeDetectionStrategy, Component, input, inject, computed, output, afterNextRender, afterRender, ElementRef, OnDestroy, signal, viewChild } from '@angular/core';
import { LegendType } from '../core/types';
import { ResponsiveContainerService } from '../services/responsive-container.service';

import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { DefaultLegendContentComponent } from './default-legend-content.component';
import { LegendClickEvent } from '../core/event-types';

export type LegendLayout = 'horizontal' | 'vertical';
export type LegendAlign = 'left' | 'center' | 'right';
export type LegendVerticalAlign = 'top' | 'middle' | 'bottom';

export interface LegendPayload {
  value: any;
  type?: LegendType;
  color?: string;
  inactive?: boolean;
  dataKey?: string;
  payload?: {
    strokeDasharray?: string | number;
    [key: string]: any;
  };
  formatter?: (value: any, entry: LegendPayload, index: number) => any;
}

@Component({
  selector: 'ngx-legend',
  standalone: true,
  imports: [DefaultLegendContentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #box class="recharts-legend-wrapper" [style]="boxStyle()">
      <ngx-default-legend-content
        [payload]="resolvedPayload()"
        [layout]="layout()"
        [align]="align()"
        [verticalAlign]="verticalAlign()"
        [iconSize]="iconSize()"
        [iconType]="iconType()"
        [inactiveColor]="inactiveColor()"
        [formatter]="formatter()"
        (legendItemClick)="legendClick.emit($event)"
        (legendItemMouseEnter)="legendMouseEnter.emit($event)"
        (legendItemMouseLeave)="legendMouseLeave.emit($event)">
      </ngx-default-legend-content>
    </div>
  `
})
export class LegendComponent implements OnDestroy {
  private static nextId = 0;

  private readonly id = `legend-${LegendComponent.nextId++}`;
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly container = inject(ResponsiveContainerService, { optional: true });
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly size = signal({ width: 0, height: 0 });
  private registry = inject(GraphicalItemRegistryService, { optional: true });

  // Outputs
  legendClick = output<LegendClickEvent>();
  legendMouseEnter = output<LegendClickEvent>();
  legendMouseLeave = output<LegendClickEvent>();

  // Inputs
  layout = input<LegendLayout>('horizontal');
  align = input<LegendAlign>('center');
  verticalAlign = input<LegendVerticalAlign>('bottom');
  width = input<number | undefined>(undefined);
  height = input<number | undefined>(undefined);
  inactiveColor = input<string>('#ccc');
  /** Styles of the box, its left/right and top/bottom win over align and verticalAlign */
  wrapperStyle = input<Record<string, any>>({});
  /** Order of the items: a key of the entries, a function, or null to keep the order of the chart */
  itemSorter = input<keyof LegendPayload | ((entry: LegendPayload) => string | number) | null>('value');
  iconSize = input<number>(14);
  iconType = input<'line' | 'plainline' | 'square' | 'rect' | 'circle' | 'cross' | 'diamond' | 'star' | 'triangle' | 'wye'>();
  formatter = input<(value: any, entry: LegendPayload, index: number) => any>();
  payload = input<LegendPayload[]>();

  // Resolve payload: use manual override if provided, otherwise auto-generate from registry
  resolvedPayload = computed<LegendPayload[]>(() => {
    const manualPayload = this.payload();
    if (manualPayload !== undefined) {
      return manualPayload;
    }
    if (this.registry) {
      return this.sorted(this.registry.generateLegendPayload() as LegendPayload[]);
    }
    return [];
  });

  private sorted(payload: LegendPayload[]): LegendPayload[] {
    const sorter = this.itemSorter();
    if (!sorter) return payload;
    const keyOf = typeof sorter === 'function' ? sorter : (entry: LegendPayload) => entry[sorter] as string | number;
    return payload
      .map(entry => ({ entry, key: keyOf(entry) }))
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
      .map(({ entry }) => entry);
  }

  constructor() {
    // Placed among the items of a chart it would be inside of the svg, which draws no html
    afterNextRender(() => {
      const element = this.element.nativeElement;
      const wrapper = element.closest('svg')?.closest('.recharts-wrapper');
      if (wrapper) wrapper.append(element);
      this.measure();
    });
    afterRender(() => this.measure());
  }

  ngOnDestroy(): void {
    this.container?.setLegendSpace(this.id);
    this.element.nativeElement.remove();
  }

  /** The plot area leaves room for the legend, which depends on how its texts wrap */
  private measure(): void {
    if (!this.container) return;
    const { width, height } = this.box().nativeElement.getBoundingClientRect();
    const old = this.size();
    // Sizes change by fractions when the box moves, following those would never end
    if (Math.abs(width - old.width) > 1 || Math.abs(height - old.height) > 1) this.size.set({ width, height });

    const [layout, align, verticalAlign] = [this.layout(), this.align(), this.verticalAlign()];
    const size = this.size();
    if ((layout === 'vertical' || verticalAlign === 'middle') && align !== 'center') {
      this.container.setLegendSpace(this.id, { side: align, size: size.width });
    } else if ((layout === 'horizontal' || align === 'center') && verticalAlign !== 'middle') {
      this.container.setLegendSpace(this.id, { side: verticalAlign, size: size.height });
    } else {
      this.container.setLegendSpace(this.id);
    }
  }

  protected readonly boxStyle = computed((): Record<string, any> => {
    const own = this.wrapperStyle();
    const [layout, align, verticalAlign] = [this.layout(), this.align(), this.verticalAlign()];
    // Used without a chart it stays where it is
    if (!this.container) return { 'text-align': align, ...own };

    const margin = this.container.margin();
    const size = this.size();
    const full = this.container.width() - margin.left - margin.right;
    const px = (value?: number) => (value ? `${value}px` : 'auto');
    const style: Record<string, any> = {
      position: 'absolute',
      width: px(this.width() || (layout === 'horizontal' ? full : undefined)),
      height: px(this.height()),
    };
    if (own['left'] == null && own['right'] == null) {
      if (align === 'center' && layout === 'vertical') style['left'] = `${(this.container.width() - size.width) / 2}px`;
      else if (align === 'right') style['right'] = `${margin.right}px`;
      else style['left'] = `${margin.left}px`;
    }
    if (own['top'] == null && own['bottom'] == null) {
      if (verticalAlign === 'middle') style['top'] = `${(this.container.height() - size.height) / 2}px`;
      else style[verticalAlign] = `${margin[verticalAlign]}px`;
    }
    const units = Object.entries(own).map(([key, value]) => [key, typeof value === 'number' && !['opacity', 'zIndex', 'lineHeight', 'fontWeight'].includes(key) ? `${value}px` : value]);
    return { ...style, ...Object.fromEntries(units) };
  });
}

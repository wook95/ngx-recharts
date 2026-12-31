import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, output } from '@angular/core';
import { ChartContainerComponent } from '../container/chart-container.component';
import { RechartsWrapperComponent } from '../container/recharts-wrapper.component';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { ChartMouseEvent } from '../core/event-types';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { TooltipService } from '../services/tooltip.service';
import { layoutTreemap, TreemapNode } from '../util/treemap-layout';
import { createTextMeasure } from '../util/visible-ticks';

const COLORS = [
  '#1890FF', '#66B5FF', '#41D9C7', '#2FC25B', '#6EDB8F', '#9AE65C', '#FACC14', '#E6965C', '#57AD71', '#223273', '#738AE6', '#7564CC',
  '#8543E0', '#A877ED', '#5C8EE6', '#13C2C2', '#70E0E0', '#5CA3E6', '#3436C7', '#8082FF', '#DD81E6', '#F04864', '#FA7D92', '#D598D9',
];

const NO_MARGIN = { top: 0, right: 0, bottom: 0, left: 0 };

/** Nested rows as rectangles with areas in proportion to their values */
@Component({
  selector: 'ngx-treemap',
  standalone: true,
  imports: [ChartContainerComponent, RechartsWrapperComponent],
  providers: [
    ChartDataService,
    TooltipService,
    GraphicalItemRegistryService,
    ResponsiveContainerService,
    { provide: CHART_TOOLTIP_SERVICE, useExisting: TooltipService },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ngx-recharts-wrapper [width]="actualWidth()" [height]="surfaceHeight()">
      <ngx-chart-container [data]="data()" [width]="actualWidth()" [height]="surfaceHeight()" [margin]="noMargin" chartType="treemap">
        <!-- An opened level needs new elements, or the pointer would never enter them -->
        @for (node of nodes(); track node.row) {
          <svg:g [class]="'recharts-treemap-depth-' + node.depth">
            @if (node.width && node.height) {
              <svg:rect class="recharts-rectangle" [attr.x]="node.x" [attr.y]="node.y" [attr.width]="node.width" [attr.height]="node.height"
                [attr.fill]="colorOf(node)" [attr.stroke]="node.row.stroke ?? stroke() ?? '#fff'" [attr.stroke-width]="strokeWidth()"
                (mouseenter)="enter($event, node)" (mouseleave)="treemapMouseLeave.emit(eventOf($event, node))" (click)="click($event, node)" />
            }
            @if (type() === 'nest' && node.children.length && node.width > 10 && node.height > 10) {
              <svg:path class="recharts-polygon" pointer-events="none" [attr.d]="arrowOf(node)" />
            }
            @if (hasRoomForName(node)) {
              <svg:text pointer-events="none" font-size="14" [attr.fill]="fill()" [attr.stroke]="stroke()" [attr.x]="node.x + 8" [attr.y]="node.y + node.height / 2 + 7">{{ node.name }}</svg:text>
            }
          </svg:g>
        }
        <ng-content></ng-content>
      </ngx-chart-container>
    </ngx-recharts-wrapper>
    @if (type() === 'nest') {
      <div class="recharts-treemap-nest-index-wrapper" style="margin-top: 8px; text-align: center" [style.width.px]="actualWidth()">
        @for (step of path(); track $index) {
          <div class="recharts-treemap-nest-index-box" (click)="path.set(path().slice(0, $index + 1))"
            style="cursor: pointer; display: inline-block; padding: 0 7px; background: #000; color: #fff; margin-right: 3px">{{ step[nameKey()] ?? 'root' }}</div>
        }
      </div>
    }
  `,
})
export class TreemapComponent {
  /** Size given by a surrounding ngx-responsive-container, if there is one */
  private readonly container = inject(ResponsiveContainerService, { optional: true, skipSelf: true });
  private readonly layout = inject(ResponsiveContainerService);
  private readonly tooltipService = inject(TooltipService);

  /** Rows, with their own rows in children */
  data = input<any[]>([]);
  dataKey = input<string>('value');
  nameKey = input<string>('name');
  width = input<number>(400);
  height = input<number>(400);
  /** Wanted ratio of the sides */
  aspectRatio = input<number>((1 + Math.sqrt(5)) / 2);
  /** flat shows all levels at once, nest one level that opens on a click */
  type = input<'flat' | 'nest'>('flat');
  /** One color for all nodes, a row wins with its own fill */
  fill = input<string | undefined>(undefined);
  /** Lines around the nodes, white by default. The names take both colors when they are given. */
  stroke = input<string | undefined>(undefined);
  strokeWidth = input<number>(1);
  /** Colors of the first level */
  colorPanel = input<string[]>(COLORS);

  treemapClick = output<ChartMouseEvent>();
  treemapMouseEnter = output<ChartMouseEvent>();
  treemapMouseLeave = output<ChartMouseEvent>();

  protected readonly noMargin = NO_MARGIN;
  actualWidth = computed(() => this.container?.width() || this.width());
  actualHeight = computed(() => this.container?.height() || this.height());
  /** The opened levels have their names below the chart */
  protected readonly surfaceHeight = computed(() => this.actualHeight() - (this.type() === 'nest' ? 30 : 0));

  /** Opened rows from the root down */
  protected readonly path = linkedSignal<any[]>(() => {
    this.type();
    return [{ children: this.data() ?? [] }];
  });

  private readonly root = computed(() => layoutTreemap(
    this.path()[this.path().length - 1],
    { width: this.actualWidth(), height: this.actualHeight() },
    { dataKey: this.dataKey(), nameKey: this.nameKey(), aspectRatio: this.aspectRatio() },
  ));

  /** Every node after its parent */
  nodes = computed(() => {
    const root = this.root();
    if (!root.children.length || root.width <= 0 || root.height <= 0) return [];
    const flatten = (node: TreemapNode): TreemapNode[] => [node, ...node.children.flatMap(flatten)];
    return this.type() === 'nest' ? [root, ...root.children] : flatten(root);
  });

  private readonly measure = computed(() => createTextMeasure());

  constructor() {
    this.layout.resetOffsets();
    effect(() => {
      this.layout.setMargin(NO_MARGIN);
      this.layout.setDimensions(this.actualWidth(), this.surfaceHeight());
    });
  }

  protected colorOf({ row, depth, index }: TreemapNode): string {
    const colors = this.colorPanel();
    return row.fill ?? this.fill() ?? (depth < 2 ? colors[index % colors.length] : 'rgba(255,255,255,0)');
  }

  protected arrowOf({ x, y, height }: TreemapNode): string {
    const middle = y + height / 2;
    return `M${x + 2},${middle}L${x + 6},${middle + 3}L${x + 2},${middle + 6}Z`;
  }

  protected hasRoomForName({ name, width, height }: TreemapNode): boolean {
    if (!name || width <= 20 || height <= 20) return false;
    const size = this.measure()?.(name);
    return !size || (size.width < width && size.height < height);
  }

  protected enter(event: MouseEvent, node: TreemapNode): void {
    this.tooltipService.hoveredPoint.set({
      itemId: 'treemap',
      index: node.index,
      center: () => (this.nodes().includes(node) ? { x: node.x + node.width / 2, y: node.y + node.height / 2 } : null),
      payload: () => [{
        name: node.name,
        value: node.row[this.dataKey()] ?? (this.dataKey() === 'value' ? node.value : undefined),
        dataKey: this.dataKey(),
        color: this.fill() ?? '#000',
        payload: node.row,
      }],
    });
    this.treemapMouseEnter.emit(this.eventOf(event, node));
  }

  protected click(event: MouseEvent, node: TreemapNode): void {
    if (this.type() === 'nest' && node.children.length) this.path.update(path => [...path, node.row]);
    this.treemapClick.emit(this.eventOf(event, node));
  }

  protected eventOf(event: MouseEvent, { row, index, value }: TreemapNode): ChartMouseEvent {
    return { nativeEvent: event, dataKey: this.dataKey(), payload: row, index, value };
  }
}

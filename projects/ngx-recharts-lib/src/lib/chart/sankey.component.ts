import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output } from '@angular/core';
import { ChartContainerComponent } from '../container/chart-container.component';
import { RechartsWrapperComponent } from '../container/recharts-wrapper.component';
import { CHART_TOOLTIP_SERVICE } from '../core/chart-context.token';
import { ChartMouseEvent } from '../core/event-types';
import { ChartMargin } from '../core/types';
import { ChartDataService } from '../services/chart-data.service';
import { GraphicalItemRegistryService } from '../services/graphical-item-registry.service';
import { ResponsiveContainerService } from '../services/responsive-container.service';
import { TooltipService } from '../services/tooltip.service';
import { layoutSankey, SankeyData, SankeyLink, SankeyNode } from '../util/sankey-layout';

export type { SankeyData } from '../util/sankey-layout';

export interface SankeyLook {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

const NO_MARGIN = { top: 0, right: 0, bottom: 0, left: 0 };

/** Flows between nodes, as thick as their values */
@Component({
  selector: 'ngx-sankey',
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
    <ngx-recharts-wrapper [width]="actualWidth()" [height]="actualHeight()">
      <ngx-chart-container [data]="[]" [width]="actualWidth()" [height]="actualHeight()" [margin]="noMargin" chartType="sankey">
        <ng-content></ng-content>
        <svg:g class="recharts-sankey-links">
          @for (link of links(); track $index) {
            <svg:path class="recharts-sankey-link" [attr.d]="link.path" [attr.fill]="look().fill ?? 'none'" [attr.stroke]="look().stroke ?? '#333'"
              [attr.stroke-width]="look().strokeWidth ?? link.size" stroke-opacity="0.2"
              (mouseenter)="enterLink($event, link.index)" (mouseleave)="leave(); sankeyMouseLeave.emit(linkEvent($event, link))" (click)="sankeyClick.emit(linkEvent($event, link))" />
          }
        </svg:g>
        <svg:g class="recharts-sankey-nodes">
          @for (node of nodes(); track $index) {
            @if (node.width && node.height) {
              <svg:rect class="recharts-rectangle recharts-sankey-node" [attr.x]="node.x" [attr.y]="node.y" [attr.width]="node.width" [attr.height]="node.height"
                [attr.fill]="look(node).fill ?? '#0088fe'" fill-opacity="0.8" [attr.stroke]="look(node).stroke" [attr.stroke-width]="look(node).strokeWidth"
                (mouseenter)="enterNode($event, node.index)" (mouseleave)="leave(); sankeyMouseLeave.emit(nodeEvent($event, node))" (click)="sankeyClick.emit(nodeEvent($event, node))" />
            }
            @if (nodeLabel()) {
              @let isLeft = node.x < actualWidth() / 2;
              <svg:text pointer-events="none" font-size="12" dominant-baseline="central" [attr.x]="isLeft ? node.x + node.width + 6 : node.x - 6" [attr.y]="node.y + node.height / 2"
                [attr.text-anchor]="isLeft ? 'start' : 'end'">{{ nameOf(node) }}</svg:text>
            }
          }
        </svg:g>
      </ngx-chart-container>
    </ngx-recharts-wrapper>
  `,
})
export class SankeyComponent {
  /** Size given by a surrounding ngx-responsive-container, if there is one */
  private readonly container = inject(ResponsiveContainerService, { optional: true, skipSelf: true });
  private readonly layout = inject(ResponsiveContainerService);
  private readonly tooltipService = inject(TooltipService);

  data = input<SankeyData>({ nodes: [], links: [] });
  width = input<number>(600);
  height = input<number>(400);
  margin = input<ChartMargin>({ top: 5, right: 5, bottom: 5, left: 5 });
  nameKey = input<string>('name');
  nodeWidth = input<number>(10);
  /** Smallest distance between the nodes of a column */
  nodePadding = input<number>(10);
  /** 0 for straight links, 1 for the strongest curve */
  linkCurvature = input<number>(0.5);
  /** Rounds of moving the nodes to straighten the links */
  iterations = input<number>(32);
  /** false keeps the nodes of a column in the order of the data */
  sort = input<boolean>(true);
  /** Colors and lines of the nodes and links */
  node = input<SankeyLook>({});
  link = input<SankeyLook>({});
  /** Writes the names next to the nodes. recharts leaves that to custom nodes. */
  nodeLabel = input<boolean>(false);

  sankeyClick = output<ChartMouseEvent>();
  sankeyMouseEnter = output<ChartMouseEvent>();
  sankeyMouseLeave = output<ChartMouseEvent>();

  protected readonly noMargin = NO_MARGIN;
  actualWidth = computed(() => this.container?.width() || this.width());
  actualHeight = computed(() => this.container?.height() || this.height());

  private readonly graph = computed(() => {
    const { top = 0, right = 0, bottom = 0, left = 0 } = this.margin();
    const [width, height] = [this.actualWidth() - left - right, this.actualHeight() - top - bottom];
    const data = this.data();
    if (!data?.nodes?.length || !data.links || width <= 0 || height <= 0) return { nodes: [], links: [] };
    const graph = layoutSankey(data, {
      width, height, nodeWidth: this.nodeWidth(), nodePadding: this.nodePadding(), iterations: this.iterations(), sort: this.sort(),
    });
    for (const node of graph.nodes) Object.assign(node, { x: node.x + left, y: node.y + top });
    return graph;
  });

  nodes = computed(() => this.graph().nodes);

  links = computed(() => this.graph().links.map(link => {
    const { source, target, size } = link;
    const [from, to] = [{ x: source.x + source.width, y: source.y + link.sourceY + size / 2 }, { x: target.x, y: target.y + link.targetY + size / 2 }];
    const bend = (to.x - from.x) * this.linkCurvature();
    return {
      ...link,
      path: `M${from.x},${from.y}C${from.x + bend},${from.y} ${to.x - bend},${to.y} ${to.x},${to.y}`,
      center: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
    };
  }));

  constructor() {
    this.layout.resetOffsets();
    effect(() => {
      this.layout.setMargin(NO_MARGIN);
      this.layout.setDimensions(this.actualWidth(), this.actualHeight());
    });
  }

  /** Look of a node, or of all links */
  protected look(node?: SankeyNode): SankeyLook {
    return node ? { ...(node.row.fill ? { fill: node.row.fill } : {}), ...this.node() } : this.link();
  }

  protected nameOf({ row }: SankeyNode): string {
    return String(row[this.nameKey()] ?? '');
  }

  protected enterNode(event: MouseEvent, index: number): void {
    const node = () => this.nodes()[index];
    this.show(`node-${index}`, index, () => {
      const { x, y, width, height, value, row } = node();
      return { center: { x: x + width / 2, y: y + height / 2 }, name: this.nameOf(node()), value, row };
    }, () => !!node());
    this.sankeyMouseEnter.emit(this.nodeEvent(event, node()));
  }

  protected enterLink(event: MouseEvent, index: number): void {
    const link = () => this.links().find(it => it.index === index)!;
    this.show(`link-${index}`, index, () => {
      const { source, target, value, row, center } = link();
      return { center, name: `${this.nameOf(source)} - ${this.nameOf(target)}`, value, row };
    }, () => !!link());
    this.sankeyMouseEnter.emit(this.linkEvent(event, link()));
  }

  protected leave(): void {
    this.tooltipService.hoveredPoint.set(null);
  }

  private show(itemId: string, index: number, item: () => { center: { x: number; y: number }; name: string; value: number; row: any }, exists: () => boolean): void {
    this.tooltipService.hoveredPoint.set({
      itemId,
      index,
      center: () => (exists() ? item().center : null),
      payload: () => (exists() ? [{ name: item().name, value: item().value, dataKey: 'value', color: '#000', payload: item().row }] : []),
    });
  }

  protected nodeEvent(event: MouseEvent, { row, index, value }: SankeyNode): ChartMouseEvent {
    return { nativeEvent: event, dataKey: 'value', payload: row, index, value };
  }

  protected linkEvent(event: MouseEvent, { row, index, value }: SankeyLink): ChartMouseEvent {
    return { nativeEvent: event, dataKey: 'value', payload: row, index, value };
  }
}

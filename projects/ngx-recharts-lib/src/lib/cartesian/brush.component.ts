import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, Injector, input, linkedSignal, OnDestroy, output, signal, TemplateRef, untracked } from '@angular/core';
import { TextComponent } from '../component/text.component';
import { ChartDataService } from '../services/chart-data.service';
import { BRUSH_FRAME, ResponsiveContainerService } from '../services/responsive-container.service';

export interface BrushChangeEvent {
  startIndex: number;
  endIndex: number;
}

type Traveller = 'start' | 'end';

interface BrushSource {
  startIndex?: number;
  endIndex?: number;
  way: number;
  rows: any[];
}

interface BrushState {
  range: BrushChangeEvent;
  positions: Record<Traveller, number>;
}

/** Selects the rows the chart shows. Takes its room below the axes unless it gets a place of its own. */
@Component({
  selector: 'svg:g[ngx-brush]',
  standalone: true,
  imports: [NgTemplateOutlet, TextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length > 0 && box().width > 0 && box().height > 0) {
      @let frame = box();
      <svg:g class="recharts-brush" style="user-select: none" (mouseleave)="leave()">
        <svg:rect [attr.x]="frame.x" [attr.y]="frame.y" [attr.width]="frame.width" [attr.height]="frame.height" [attr.fill]="fill()" [attr.stroke]="stroke()" />
        @if (panorama(); as chart) {
          <svg:foreignObject [attr.x]="frame.x + 1" [attr.y]="frame.y + 1" [attr.width]="frame.width - 2" [attr.height]="frame.height - 2">
            <ng-container *ngTemplateOutlet="chart; context: { $implicit: rows() }; injector: frameInjector" />
          </svg:foreignObject>
        }
        <svg:rect class="recharts-brush-slide" style="cursor: move" stroke="none" fill-opacity="0.2" [attr.fill]="stroke()"
          [attr.x]="slide().x" [attr.y]="frame.y" [attr.width]="slide().width" [attr.height]="frame.height"
          (mouseenter)="hovered.set(true)" (mouseleave)="hovered.set(false)" (mousedown)="grab($event, 'slide')" (touchstart)="grab($event, 'slide')" />
        @for (id of travellers; track id) {
          @let x = frame.x + positions()[id];
          <svg:g class="recharts-brush-traveller" role="slider" tabindex="0" style="cursor: col-resize"
            [attr.aria-label]="'Min value: ' + textOf(range().startIndex) + ', Max value: ' + textOf(range().endIndex)" [attr.aria-valuenow]="x"
            (mouseenter)="hovered.set(true)" (mouseleave)="hovered.set(false)" (mousedown)="grab($event, id)" (touchstart)="grab($event, id)"
            (focus)="focused.set(true)" (blur)="focused.set(false)" (keydown)="pressKey($event, id)">
            <svg:rect stroke="none" [attr.fill]="stroke()" [attr.x]="x" [attr.y]="frame.y" [attr.width]="travellerWidth()" [attr.height]="frame.height" />
            @for (gripY of [middle() - 1, middle() + 1]; track $index) {
              <svg:line fill="none" stroke="#fff" [attr.x1]="x + 1" [attr.x2]="x + travellerWidth() - 1" [attr.y1]="gripY" [attr.y2]="gripY" />
            }
          </svg:g>
        }
        @if (alwaysShowText() || hovered() || focused() || grabbed()) {
          <svg:g class="recharts-brush-texts" pointer-events="none">
            <svg:text ngx-text textAnchor="end" verticalAnchor="middle" [fill]="stroke()" [x]="slide().x - travellerWidth() - 5" [y]="frame.y + frame.height / 2" [children]="textOf(range().startIndex)"></svg:text>
            <svg:text ngx-text textAnchor="start" verticalAnchor="middle" [fill]="stroke()" [x]="slide().end + travellerWidth() + 5" [y]="frame.y + frame.height / 2" [children]="textOf(range().endIndex)"></svg:text>
          </svg:g>
        }
      </svg:g>
    }
  `,
})
export class BrushComponent implements OnDestroy {
  private static nextId = 0;

  private readonly id = `brush-${BrushComponent.nextId++}`;
  private readonly document = inject(DOCUMENT);
  private readonly chartData = inject(ChartDataService, { optional: true });
  private readonly container = inject(ResponsiveContainerService, { optional: true });

  /** Key of the texts at both ends, the row number without it */
  dataKey = input<string | undefined>(undefined);
  /** Place inside the chart, below the axes and as wide as the plot area by default */
  x = input<number | undefined>(undefined);
  y = input<number | undefined>(undefined);
  width = input<number | undefined>(undefined);
  height = input<number>(40);
  /** Rows to choose from when used without a chart */
  data = input<any[] | undefined>(undefined);
  /**
   * Small chart of all rows behind the slide. It fills the brush and gets the rows from the template:
   * `<ng-template #small let-rows><ngx-line-chart [data]="rows" [margin]="none">...</ngx-line-chart></ng-template>`
   */
  panorama = input<TemplateRef<{ $implicit: any[] }> | undefined>(undefined);
  travellerWidth = input<number>(5);
  /** Only every n-th row can be chosen */
  gap = input<number>(1);
  startIndex = input<number | undefined>(undefined);
  endIndex = input<number | undefined>(undefined);
  fill = input<string>('#fff');
  stroke = input<string>('#666');
  alwaysShowText = input<boolean>(false);
  /** Time in milliseconds after which a drag ends when the mouse left the brush and stands still */
  leaveTimeOut = input<number>(1000);
  tickFormatter = input<((value: any, index: number) => string | number) | undefined>(undefined);

  onChange = output<BrushChangeEvent>();

  protected readonly travellers: Traveller[] = ['start', 'end'];
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  protected readonly grabbed = signal<{ what: Traveller | 'slide'; at: number } | null>(null);
  private leaveTimer: ReturnType<typeof setTimeout> | undefined;
  private release: (() => void) | undefined;

  protected readonly frameInjector = Injector.create({
    providers: [{ provide: BRUSH_FRAME, useValue: { width: () => this.box().width - 2, height: () => this.box().height - 2 } }],
    parent: inject(Injector),
  });

  protected readonly rows = computed(() => this.data() ?? this.chartData?.allData() ?? []);

  /** Place inside the plot area, where its parent group starts */
  protected readonly box = computed(() => {
    const offset = this.container?.totalOffset() ?? { left: 0, top: 0 };
    const below = (this.container?.plotHeight() ?? 0) + (this.container?.axisOffset().bottom ?? 0);
    const [x, y] = [this.x(), this.y()];
    return {
      x: x === undefined ? 0 : x - offset.left,
      y: y === undefined ? below : y - offset.top,
      width: this.width() ?? this.container?.plotWidth() ?? 0,
      height: this.height(),
    };
  });
  protected readonly middle = computed(() => this.box().y + Math.floor(this.box().height / 2));

  /** Way the travellers can go */
  private readonly way = computed(() => Math.max(this.box().width - this.travellerWidth(), 0));

  /** Chosen rows and the distances of the travellers from the left end. The travellers can pass each other. */
  private readonly state = linkedSignal<BrushSource, BrushState>({
    source: () => ({ startIndex: this.startIndex(), endIndex: this.endIndex(), way: this.way(), rows: this.rows() }),
    computation: ({ startIndex, endIndex, way, rows }, previous) => {
      const last = Math.max(rows.length - 1, 0);
      const inside = (index: number) => Math.min(Math.max(index, 0), last);
      // A single row stands in the middle
      const at = (index: number) => (last > 0 ? (index / last) * way : way / 2);
      const place = (range: BrushChangeEvent) => ({ range, positions: { start: at(range.startIndex), end: at(range.endIndex) } });
      if (previous?.source.rows !== rows) return place({ startIndex: inside(startIndex ?? 0), endIndex: inside(endIndex ?? last) });

      // An index that did not change leaves its side alone
      const { range, positions } = previous.value;
      const next = {
        startIndex: startIndex === undefined || startIndex === previous.source.startIndex ? range.startIndex : inside(startIndex),
        endIndex: endIndex === undefined || endIndex === previous.source.endIndex ? range.endIndex : inside(endIndex),
      };
      if (previous.source.way !== way) return place(next);
      if (isSameRange(range, next)) return previous.value;
      // The mouse holds the travellers during a drag, whatever comes back through the inputs
      if (untracked(this.grabbed)) return { range: next, positions };
      return {
        range: next,
        positions: {
          start: next.startIndex === range.startIndex ? positions.start : at(next.startIndex),
          end: next.endIndex === range.endIndex ? positions.end : at(next.endIndex),
        },
      };
    },
  });
  protected readonly positions = computed(() => this.state().positions);
  protected readonly range = computed(() => this.state().range);

  protected readonly slide = computed(() => {
    const { start, end } = this.positions();
    const left = this.box().x;
    return {
      x: left + Math.min(start, end) + this.travellerWidth(),
      end: left + Math.max(start, end),
      width: Math.max(Math.abs(end - start) - this.travellerWidth(), 0),
    };
  });

  constructor() {
    effect(() => {
      const range = this.range();
      if (this.rows().length > 0) this.chartData?.setRange(range);
    });
    effect(() => this.container?.reserveSpace(this.id, { side: 'bottom', size: this.height() }));
  }

  ngOnDestroy(): void {
    clearTimeout(this.leaveTimer);
    this.release?.();
    this.chartData?.setRange(null);
    this.container?.reserveSpace(this.id);
  }

  private rangeOf({ start, end }: Record<Traveller, number>): BrushChangeEvent {
    const last = this.rows().length - 1;
    const gap = Math.max(1, this.gap());
    // Rows count from their place on, half a pixel off is rounding
    const rowAt = (position: number) => (this.way() > 0 ? Math.floor((position / this.way()) * last + 1e-6) : 0);
    const [first, final] = [rowAt(Math.min(start, end)), rowAt(Math.max(start, end))];
    return { startIndex: first - (first % gap), endIndex: final === last ? last : final - (final % gap) };
  }

  protected textOf(index: number): string {
    const key = this.dataKey();
    const text = key ? this.rows()[index]?.[key] : index;
    return String(this.tickFormatter()?.(text, index) ?? text ?? '');
  }

  protected leave(): void {
    clearTimeout(this.leaveTimer);
    if (this.grabbed()) this.leaveTimer = setTimeout(() => this.release?.(), this.leaveTimeOut());
  }

  protected grab(event: MouseEvent | TouchEvent, what: Traveller | 'slide'): void {
    event.preventDefault();
    this.release?.();
    this.grabbed.set({ what, at: pageX(event) });

    const move = (moved: MouseEvent | TouchEvent) => this.drag(pageX(moved));
    const stop = () => this.release?.();
    const events: [string, (event: any) => void][] = [['mousemove', move], ['touchmove', move], ['mouseup', stop], ['touchend', stop]];
    for (const [name, listener] of events) this.document.addEventListener(name, listener);
    this.release = () => {
      for (const [name, listener] of events) this.document.removeEventListener(name, listener);
      clearTimeout(this.leaveTimer);
      this.release = undefined;
      this.grabbed.set(null);
    };
  }

  private drag(at: number): void {
    clearTimeout(this.leaveTimer);
    const grabbed = this.grabbed();
    if (!grabbed) return;
    const { start, end } = this.positions();
    const moving = grabbed.what === 'slide' ? [start, end] : [grabbed.what === 'start' ? start : end];
    const delta = Math.max(-Math.min(...moving), Math.min(this.way() - Math.max(...moving), at - grabbed.at));
    this.grabbed.set({ ...grabbed, at });
    this.moveTo({ start: grabbed.what === 'end' ? start : start + delta, end: grabbed.what === 'start' ? end : end + delta });
  }

  /** Arrow keys move a traveller by one row */
  protected pressKey(event: KeyboardEvent, id: Traveller): void {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const last = this.rows().length - 1;
    if (!step || last < 1) return;
    event.preventDefault();
    event.stopPropagation();
    const { start, end } = this.positions();
    const index = Math.round(((id === 'start' ? start : end) / this.way()) * last) + step;
    const position = (index / last) * this.way();
    // With the keyboard the travellers do not pass each other
    if (index < 0 || index > last || (id === 'start' ? position >= end : position <= start)) return;
    this.moveTo({ start, end, [id]: position });
  }

  private moveTo(positions: Record<Traveller, number>): void {
    const after = this.rangeOf(positions);
    const isSame = isSameRange(this.rangeOf(this.positions()), after);
    this.state.set({ positions, range: isSame ? this.range() : after });
    if (!isSame) this.onChange.emit(after);
  }
}

const pageX = (event: MouseEvent | TouchEvent) => ('changedTouches' in event ? event.changedTouches[0].pageX : event.pageX);

const isSameRange = (a: BrushChangeEvent, b: BrushChangeEvent) => a.startIndex === b.startIndex && a.endIndex === b.endIndex;

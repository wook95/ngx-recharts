import { ChangeDetectionStrategy, Component, input, computed, inject, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TextComponent, TextAnchor, TextVerticalAnchor } from './text.component';
import { ChartLayoutService } from '../services/chart-layout.service';
import { CartesianLabelContextService, PolarLabelContextService } from '../context/label-context.service';
import { CartesianViewBox, isPolarViewBox, PolarViewBox } from '../core/label-types';
import { polarToCartesian } from '../util/polar-utils';

export type LabelPosition =
  | 'top' | 'left' | 'right' | 'bottom' | 'inside' | 'outside'
  | 'insideLeft' | 'insideRight' | 'insideTop' | 'insideBottom'
  | 'insideTopLeft' | 'insideBottomLeft' | 'insideTopRight' | 'insideBottomRight'
  | 'insideStart' | 'insideEnd' | 'end' | 'center' | 'centerTop' | 'centerBottom' | 'middle'
  | { x?: number | string; y?: number | string };

@Component({
  selector: 'ngx-label, svg:g[ngx-label]',
  standalone: true,
  imports: [NgTemplateOutlet, TextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shouldRenderContent()) {
      <ng-container *ngTemplateOutlet="content()!; context: contentContext()"></ng-container>
    } @else if (arc()) {
      <svg:text [class]="'recharts-label recharts-radial-bar-label ' + (className() || '')" stroke="none" dominant-baseline="central" [attr.fill]="fill()">
        <svg:defs><svg:path [attr.id]="arcId()" [attr.d]="arc()" /></svg:defs>
        <svg:textPath [attr.href]="'#' + arcId()">{{ labelText() }}</svg:textPath>
      </svg:text>
    } @else {
      <svg:text
        ngx-text
        [x]="labelX()"
        [y]="labelY()"
        [textAnchor]="labelTextAnchor()"
        [verticalAnchor]="labelVerticalAnchor()"
        [fill]="fill() ?? '#808080'"
        [angle]="angle()"
        [width]="textWidth()"
        [breakAll]="textBreakAll()"
        [className]="'recharts-label ' + (className() || '')"
        [children]="labelText()">
      </svg:text>
    }
  `
})
export class LabelComponent {
  private chartLayoutService = inject(ChartLayoutService, { optional: true });
  private cartesianContext = inject(CartesianLabelContextService, { optional: true });
  private polarContext = inject(PolarLabelContextService, { optional: true });

  // Inputs
  viewBox = input<CartesianViewBox | PolarViewBox>();
  parentViewBox = input<CartesianViewBox | PolarViewBox>();
  formatter = input<(label: any) => any>();
  value = input<number | string>();
  offset = input<number>(5);
  position = input<LabelPosition>('middle');
  className = input<string>('');
  textBreakAll = input<boolean>(false);
  angle = input<number>();
  width = input<number>();
  /** Gray by default, black along an arc */
  fill = input<string>();
  children = input<string | number>();
  content = input<TemplateRef<any>>();
  id = input<string>();

  // Check if content template should be rendered
  shouldRenderContent = computed(() => {
    return this.content() != null;
  });

  // Context for content template
  contentContext = computed(() => ({
    $implicit: this.labelText(),
    x: this.labelX(),
    y: this.labelY(),
    viewBox: this.effectiveViewBox(),
    value: this.value(),
    offset: this.offset(),
    position: this.position()
  }));

  // Get effective viewBox from: explicit prop > context service > ChartLayoutService fallback
  private effectiveViewBox = computed(() => {
    const explicitViewBox = this.viewBox();
    if (explicitViewBox) return explicitViewBox;

    // Try polar context first
    const polarViewBox = this.polarContext?.getViewBox()();
    if (polarViewBox) return polarViewBox;

    // Try cartesian context
    const cartesianViewBox = this.cartesianContext?.getViewBox()();
    if (cartesianViewBox) return cartesianViewBox;

    // Fallback to chart layout service
    if (this.chartLayoutService) {
      const chartWidth = this.chartLayoutService.chartWidth();
      const chartHeight = this.chartLayoutService.chartHeight();
      const margin = this.chartLayoutService.margin();

      if (chartWidth && chartHeight) {
        return {
          x: margin.left || 0,
          y: margin.top || 0,
          width: chartWidth - (margin.left || 0) - (margin.right || 0),
          height: chartHeight - (margin.top || 0) - (margin.bottom || 0)
        };
      }
    }

    return { x: 0, y: 0, width: 0, height: 0 };
  });

  // Label text
  private static nextId = 0;
  private readonly ownId = `recharts-radial-line-${LabelComponent.nextId++}`;
  protected readonly arcId = computed(() => this.id() ?? this.ownId);

  /** Line a text follows at the start or end of a sector */
  protected readonly arc = computed(() => {
    const viewBox = this.effectiveViewBox();
    const position = this.position();
    if (!viewBox || !isPolarViewBox(viewBox) || (position !== 'insideStart' && position !== 'insideEnd' && position !== 'end')) return null;
    const { cx = 0, cy = 0, innerRadius = 0, outerRadius = 0, startAngle = 0, endAngle = 0, clockWise = false } = viewBox;
    const radius = (innerRadius + outerRadius) / 2;
    const sign = endAngle >= startAngle ? 1 : -1;
    const angle = position === 'insideStart' ? startAngle + sign * this.offset() : endAngle + (position === 'end' ? 1 : -1) * sign * this.offset();
    const isAlong = position === 'insideEnd' ? !clockWise : clockWise;
    const isCounterclockwise = endAngle <= startAngle ? isAlong : !isAlong;
    const from = polarToCartesian(cx, cy, radius, angle);
    const to = polarToCartesian(cx, cy, radius, angle + (isCounterclockwise ? 359 : -359));
    return `M${from.x},${from.y}A${radius},${radius},0,1,${isCounterclockwise ? 0 : 1},${to.x},${to.y}`;
  });

  labelText = computed(() => {
    const children = this.children();
    const value = this.value();
    const formatter = this.formatter();

    const text = children !== undefined ? children : value;

    if (formatter && text !== undefined) {
      return formatter(text);
    }

    return text?.toString() ?? '';
  });

  // Position calculations
  private positionAttrs = computed(() => {
    const viewBox = this.effectiveViewBox();
    const position = this.position();
    const offset = this.offset();

    if (!viewBox) {
      return { x: 0, y: 0, textAnchor: 'middle' as TextAnchor, verticalAnchor: 'middle' as TextVerticalAnchor };
    }

    // Handle Polar viewBox
    if (isPolarViewBox(viewBox)) {
      return this.getPolarPositionAttrs(viewBox, position, offset);
    }

    // Handle Cartesian viewBox
    if (!('width' in viewBox)) {
      return { x: 0, y: 0, textAnchor: 'middle' as TextAnchor, verticalAnchor: 'middle' as TextVerticalAnchor };
    }

    const { x = 0, y = 0, width = 0, height = 0 } = viewBox;

    if (typeof position === 'object') {
      const inside = (value: number | string | undefined, total: number) =>
        typeof value === 'string' && value.endsWith('%') ? (parseFloat(value) / 100) * total : Number(value ?? 0);
      return { x: x + inside(position.x, width), y: y + inside(position.y, height), textAnchor: 'end' as TextAnchor, verticalAnchor: 'end' as TextVerticalAnchor };
    }

    // Boxes that grow to the left or down have their labels the other way round
    const [dx, dy] = [width >= 0 ? offset : -offset, height >= 0 ? offset : -offset];
    const [startX, endX] = (width >= 0 ? ['start', 'end'] : ['end', 'start']) as TextAnchor[];
    const [startY, endY] = (height >= 0 ? ['start', 'end'] : ['end', 'start']) as TextVerticalAnchor[];
    switch (position) {
      case 'top':
        return {
          x: x + width / 2,
          y: y - dy,
          textAnchor: 'middle' as TextAnchor,
          verticalAnchor: endY
        };
      case 'bottom':
        return {
          x: x + width / 2,
          y: y + height + dy,
          textAnchor: 'middle' as TextAnchor,
          verticalAnchor: startY
        };
      case 'left':
        return {
          x: x - dx,
          y: y + height / 2,
          textAnchor: endX,
          verticalAnchor: 'middle' as TextVerticalAnchor
        };
      case 'right':
        return {
          x: x + width + dx,
          y: y + height / 2,
          textAnchor: startX,
          verticalAnchor: 'middle' as TextVerticalAnchor
        };
      case 'insideLeft':
        return {
          x: x + dx,
          y: y + height / 2,
          textAnchor: startX,
          verticalAnchor: 'middle' as TextVerticalAnchor
        };
      case 'insideRight':
        return {
          x: x + width - dx,
          y: y + height / 2,
          textAnchor: endX,
          verticalAnchor: 'middle' as TextVerticalAnchor
        };
      case 'insideTop':
        return {
          x: x + width / 2,
          y: y + dy,
          textAnchor: 'middle' as TextAnchor,
          verticalAnchor: startY
        };
      case 'insideBottom':
        return {
          x: x + width / 2,
          y: y + height - dy,
          textAnchor: 'middle' as TextAnchor,
          verticalAnchor: endY
        };
      case 'insideTopLeft':
        return {
          x: x + dx,
          y: y + dy,
          textAnchor: startX,
          verticalAnchor: startY
        };
      case 'insideTopRight':
        return {
          x: x + width - dx,
          y: y + dy,
          textAnchor: endX,
          verticalAnchor: startY
        };
      case 'insideBottomLeft':
        return {
          x: x + dx,
          y: y + height - dy,
          textAnchor: startX,
          verticalAnchor: endY
        };
      case 'insideBottomRight':
        return {
          x: x + width - dx,
          y: y + height - dy,
          textAnchor: endX,
          verticalAnchor: endY
        };
      case 'insideStart':
        return {
          x: x + dx,
          y: y + height / 2,
          textAnchor: startX,
          verticalAnchor: 'middle' as TextVerticalAnchor
        };
      case 'insideEnd':
        return {
          x: x + width - dx,
          y: y + height / 2,
          textAnchor: endX,
          verticalAnchor: 'middle' as TextVerticalAnchor
        };
      case 'end':
        return {
          x: x + width + dx,
          y: y + height / 2,
          textAnchor: startX,
          verticalAnchor: 'middle' as TextVerticalAnchor
        };
      case 'centerTop':
        return {
          x: x + width / 2,
          y: y + height / 2,
          textAnchor: 'middle' as TextAnchor,
          verticalAnchor: startY
        };
      case 'centerBottom':
        return {
          x: x + width / 2,
          y: y + height / 2,
          textAnchor: 'middle' as TextAnchor,
          verticalAnchor: endY
        };
      case 'center':
      case 'middle':
      default:
        return {
          x: x + width / 2,
          y: y + height / 2,
          textAnchor: 'middle' as TextAnchor,
          verticalAnchor: 'middle' as TextVerticalAnchor
        };
    }
  });

  /** Texts of bars and scatters break into lines where they leave their box, or the chart when they are beside it */
  protected readonly textWidth = computed(() => {
    const [parent, viewBox, { x }] = [this.parentViewBox(), this.effectiveViewBox(), this.positionAttrs()];
    if (this.width() !== undefined || !parent || !('width' in parent) || !('width' in viewBox)) return this.width();
    const { x: left = 0, width: whole = 0 } = parent;
    if (this.position() === 'left') return Math.max(x - left, 0);
    return this.position() === 'right' ? Math.max(left + whole - x, 0) : viewBox.width;
  });

  labelX = computed(() => this.positionAttrs().x);
  labelY = computed(() => this.positionAttrs().y);
  labelTextAnchor = computed(() => this.positionAttrs().textAnchor);
  labelVerticalAnchor = computed(() => this.positionAttrs().verticalAnchor);

  // Polar position calculation
  private getPolarPositionAttrs(
    viewBox: PolarViewBox,
    position: LabelPosition,
    offset: number
  ): { x: number; y: number; textAnchor: TextAnchor; verticalAnchor: TextVerticalAnchor } {
    const { cx = 0, cy = 0, innerRadius = 0, outerRadius = 0, startAngle = 0, endAngle = 0 } = viewBox;
    const midAngle = (startAngle + endAngle) / 2;

    if (position === 'outside') {
      const { x, y } = polarToCartesian(cx, cy, outerRadius + offset, midAngle);
      return {
        x,
        y,
        textAnchor: x >= cx ? 'start' : 'end',
        verticalAnchor: 'middle'
      };
    }

    if (position === 'center') {
      return {
        x: cx,
        y: cy,
        textAnchor: 'middle',
        verticalAnchor: 'middle'
      };
    }

    if (position === 'centerTop') {
      return {
        x: cx,
        y: cy,
        textAnchor: 'middle',
        verticalAnchor: 'start'
      };
    }

    if (position === 'centerBottom') {
      return {
        x: cx,
        y: cy,
        textAnchor: 'middle',
        verticalAnchor: 'end'
      };
    }

    // Default: middle of radius
    const r = (innerRadius + outerRadius) / 2;
    const { x, y } = polarToCartesian(cx, cy, r, midAngle);

    return {
      x,
      y,
      textAnchor: 'middle',
      verticalAnchor: 'middle'
    };
  }
}

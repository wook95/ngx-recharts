import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Look of one bar, point, sector or trapezoid: the first cell belongs to the first row of its parent and so on.
 */
@Component({
  selector: 'ngx-cell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  styles: []
})
export class CellComponent {
  fill = input<string>();
  stroke = input<string>();
  strokeWidth = input<number>();
  opacity = input<number>();
  className = input<string>('');
}

export interface CellLook {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  className?: string;
}

/** What a cell says about the look of its shape, or else the row itself */
export const cellLook = (cell?: CellComponent, row?: any): CellLook => ({
  fill: cell?.fill() ?? row?.fill,
  stroke: cell?.stroke() ?? row?.stroke,
  strokeWidth: cell?.strokeWidth() ?? row?.strokeWidth,
  opacity: cell?.opacity() ?? row?.opacity,
  className: cell?.className(),
});

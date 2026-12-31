import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CartesianViewBox } from '../core/label-types';
import { LabelComponent } from './label.component';
import { LabelListComponent } from './label-list.component';

/** A text, or a text with the inputs of a label */
export type LabelInput = string | number | Record<string, any>;

/** The label input of an axis or a reference element */
@Component({
  selector: 'svg:g[ngx-own-label]',
  standalone: true,
  imports: [LabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let look = options();
    @if ((look['value'] ?? '') !== '') {
      <svg:g ngx-label [viewBox]="viewBox()" [value]="look['value']" [position]="look['position'] ?? 'center'" [offset]="look['offset'] ?? 5"
        [angle]="look['angle']" [fill]="look['fill'] ?? '#808080'" [width]="look['width']" [formatter]="look['formatter']"></svg:g>
    }
  `,
})
export class OwnLabelComponent {
  label = input.required<LabelInput>();
  viewBox = input.required<CartesianViewBox>();

  protected readonly options = computed((): Record<string, any> => {
    const label = this.label();
    return typeof label === 'object' ? label : { value: label };
  });
}

/** The label input of an item, a label list without an element of its own */
@Component({
  selector: 'svg:g[ngx-own-labels]',
  standalone: true,
  imports: [LabelListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let look = options();
    <svg:g ngx-label-list [dataKey]="look['dataKey']" [position]="look['position'] ?? 'center'" [offset]="look['offset'] ?? 5"
      [angle]="look['angle']" [fill]="look['fill']" [formatter]="look['formatter']" [valueAccessor]="look['valueAccessor']"></svg:g>
  `,
})
export class OwnLabelsComponent {
  label = input.required<true | Record<string, any>>();

  protected readonly options = computed((): Record<string, any> => {
    const label = this.label();
    return typeof label === 'object' ? label : {};
  });
}

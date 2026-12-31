import { InjectionToken, Signal } from '@angular/core';
import { CartesianViewBox } from '../core/label-types';
import { LabelListEntry } from '../context/label-list-context.service';

/** An item that tells the label lists inside of it where its values are and what they say */
export interface LabelListHost {
  readonly labelEntries: Signal<LabelListEntry[]>;
}

export const LABEL_LIST_HOST = new InjectionToken<LabelListHost>('LABEL_LIST_HOST');

/** Width and height are negative for boxes that grow to the left or down. Texts only break into lines with a parent box. */
export const labelEntry = (value: any, payload: any, viewBox: Required<CartesianViewBox>, parentViewBox?: CartesianViewBox): LabelListEntry =>
  ({ value, payload, viewBox, parentViewBox } as LabelListEntry);

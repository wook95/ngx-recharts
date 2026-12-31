import { Component, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AXIS_CSS } from '../../../testing/parity/axis.cases';
import { settle } from '../../../testing/parity/measure';
import { expectHovers, expectLabels, expectLegend, expectParts } from '../../../testing/parity/measure-parts';
import { POLAR_CASES, PolarParityCase } from '../../../testing/parity/polar.cases';
import { POLAR_REFERENCE } from '../../../testing/parity/polar.reference';
import { CellComponent } from '../component/cell.component';
import { LabelListComponent } from '../component/label-list.component';
import { LegendComponent } from '../component/legend.component';
import { TooltipComponent } from '../component/tooltip.component';
import { PieComponent } from '../polar/pie.component';
import { PieChartComponent } from './pie-chart.component';

const REFERENCE: Record<string, any> = POLAR_REFERENCE;

/** Binds only the inputs a case gives, so the defaults are compared too */
function hostOf(c: PolarParityCase): Type<unknown> {
  const bind = (path: string, inputs: Record<string, any> = {}) => Object.keys(inputs)
    .filter(key => !['is', 'cells', 'labelLists'].includes(key)).map(key => `[${key}]="${path}['${key}']"`).join(' ');
  const parts = c.parts.map((part, i) => {
    const inputs = bind(`$any(c.parts[${i}])`, part);
    if (part.is === 'Legend') return `<ngx-legend ${inputs}></ngx-legend>`;
    if (part.is === 'Tooltip') return `<ngx-tooltip [isAnimationActive]="false" ${inputs}></ngx-tooltip>`;
    return `<svg:g ngx-${part.is.replace(/(?!^)([A-Z])/g, '-$1').toLowerCase()} [isAnimationActive]="false" ${inputs}>${
      (part.cells ?? []).map(fill => `<ngx-cell fill="${fill}"></ngx-cell>`).join('')}${
      (part.labelLists ?? []).map((list, j) => `<svg:g ngx-label-list ${bind(`$any(c.parts[${i}]).labelLists[${j}]`, list)}></svg:g>`).join('')}</svg:g>`;
  });

  @Component({
    standalone: true,
    imports: [PieChartComponent, PieComponent, CellComponent, LabelListComponent, LegendComponent, TooltipComponent],
    template: `<ngx-${c.chart}-chart [width]="c.width" [height]="c.height" ${c.data ? '[data]="c.data"' : ''} ${bind('$any(c.inputs)', c.inputs)}>${parts.join('\n')}</ngx-${c.chart}-chart>`,
  })
  class Host { c = c; }
  return Host;
}

describe('Polar parity with recharts 3.3.0', () => {
  const css = document.createElement('style');
  css.textContent = AXIS_CSS;
  beforeEach(() => document.head.append(css));
  afterEach(() => css.remove());

  for (const [name, c] of Object.entries(POLAR_CASES)) {
    it(name, async () => {
      const fixture = TestBed.createComponent(hostOf(c));
      await settle(fixture);
      const { parts, labels, legend } = REFERENCE[name];
      expectParts(fixture, parts, name);
      expectLabels(fixture, labels, name);
      expectLegend(fixture, legend, name);
      await expectHovers(fixture, c.hover, REFERENCE[name], name);
    });
  }
});

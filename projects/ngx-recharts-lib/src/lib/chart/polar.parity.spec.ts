import { Component, signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AXIS_CSS } from '../../../testing/parity/axis.cases';
import { query, settle, svgOf } from '../../../testing/parity/measure';
import { expectHovers, expectLabels, expectLegend, expectParts } from '../../../testing/parity/measure-parts';
import { POLAR_CASES, PolarParityCase } from '../../../testing/parity/polar.cases';
import { POLAR_REFERENCE } from '../../../testing/parity/polar.reference';
import { CellComponent } from '../component/cell.component';
import { LabelListComponent } from '../component/label-list.component';
import { LegendComponent } from '../component/legend.component';
import { TooltipComponent } from '../component/tooltip.component';
import { FunnelComponent } from '../cartesian/funnel.component';
import { PieComponent } from '../polar/pie.component';
import { PolarAngleAxisComponent } from '../polar/polar-angle-axis.component';
import { PolarGridComponent } from '../polar/polar-grid.component';
import { PolarRadiusAxisComponent } from '../polar/polar-radius-axis.component';
import { RadarComponent } from '../polar/radar.component';
import { RadialBarComponent } from '../polar/radial-bar.component';
import { FunnelChartComponent } from './funnel-chart.component';
import { PieChartComponent } from './pie-chart.component';
import { RadarChartComponent } from './radar-chart.component';
import { RadialBarChartComponent } from './radial-bar-chart.component';
import { SankeyComponent } from './sankey.component';
import { SunburstChartComponent } from './sunburst-chart.component';
import { TreemapComponent } from './treemap.component';

/** Charts that are their own item have no -chart in their names */
const tagOf = (chart: string) => `ngx-${chart}${['treemap', 'sankey'].includes(chart) ? '' : '-chart'}`;

const REFERENCE: Record<string, any> = POLAR_REFERENCE;

/** Binds only the inputs a case gives, so the defaults are compared too */
function hostOf(c: PolarParityCase): Type<unknown> {
  const bind = (path: string, inputs: Record<string, any> = {}) => Object.keys(inputs)
    .filter(key => !['is', 'cells', 'labelLists'].includes(key)).map(key => `[${key}]="${path}['${key}']"`).join(' ');
  const parts = c.parts.map((part, i) => {
    const inputs = bind(`$any(c.parts[${i}])`, part);
    if (part.is === 'Legend') return `<ngx-legend ${inputs}></ngx-legend>`;
    if (part.is === 'Tooltip') return `<ngx-tooltip [isAnimationActive]="false" ${inputs}></ngx-tooltip>`;
    return `<svg:g ngx-${part.is.replace(/(?!^)([A-Z])/g, '-$1').toLowerCase()} ${part.is.startsWith('Polar') ? '' : '[isAnimationActive]="false"'} ${inputs}>${
      (part.cells ?? []).map(look => `<ngx-cell ${Object.entries(typeof look === 'string' ? { fill: look } : look).map(([key, value]) => `[${key}]="${typeof value === 'string' ? `'${value}'` : value}"`).join(' ')}></ngx-cell>`).join('')}${
      (part.labelLists ?? []).map((list, j) => `<svg:g ngx-label-list ${bind(`$any(c.parts[${i}]).labelLists[${j}]`, list)}></svg:g>`).join('')}</svg:g>`;
  });

  @Component({
    standalone: true,
    imports: [PieChartComponent, PieComponent, RadarChartComponent, RadarComponent, RadialBarChartComponent, RadialBarComponent, FunnelChartComponent, FunnelComponent, TreemapComponent, SankeyComponent, SunburstChartComponent, PolarAngleAxisComponent, PolarRadiusAxisComponent, PolarGridComponent, CellComponent, LabelListComponent, LegendComponent, TooltipComponent],
    template: `<${tagOf(c.chart)} [width]="c.width" [height]="c.height" ${c.data ? '[data]="c.data"' : ''} ${bind('$any(c.inputs)', c.inputs)}>${parts.join('\n')}</${tagOf(c.chart)}>`,
  })
  class Host { c = c; }
  return Host;
}

/** With growing angles recharts draws the points two bands away from the ticks of their names. Here they stay on them. */
const POINTS_ON_TICKS = ['radarTurned', 'angleReversed'];

describe('Parity of charts without axes with recharts 3.3.0', () => {
  const css = document.createElement('style');
  css.textContent = AXIS_CSS;
  beforeEach(() => document.head.append(css));
  afterEach(() => css.remove());

  for (const [name, c] of Object.entries(POLAR_CASES)) {
    it(name, async () => {
      const fixture = TestBed.createComponent(hostOf(c));
      await settle(fixture);
      const { parts, labels, legend } = REFERENCE[name];
      const own = POINTS_ON_TICKS.includes(name);
      // Without an angle for their values recharts leaves radial bars of no size
      expectParts(fixture, parts, name, own ? ['radar', 'radarDot'] : name === 'radialBarCategoryAngles' ? ['radialBar'] : []);
      if (own) {
        const svg = svgOf(fixture);
        const angleOf = (element: Element) => {
          const [box, origin] = [element.getBoundingClientRect(), svg.getBoundingClientRect()];
          return Math.round((Math.atan2(150 - (box.top - origin.top + box.height / 2), box.left - origin.left + box.width / 2 - 200) * 180) / Math.PI);
        };
        const dots = query(svg, '.recharts-radar-dot').map(angleOf);
        expect(dots.length).toBe(6);
        expect(dots).toEqual(query(svg, '.recharts-polar-angle-axis-tick-line').map(angleOf));
      }
      expectLabels(fixture, labels, name);
      expectLegend(fixture, legend, name);
      // recharts puts the tooltip of a single radial bar into the corner of the chart, here it is at the bar
      const { hover } = REFERENCE[name];
      const places = name.startsWith('radialBarTooltipItem') ? hover.map((step: any) => ({ ...step, tooltip: step.tooltip && { ...step.tooltip, box: undefined } })) : hover;
      await expectHovers(fixture, c.hover, { ...REFERENCE[name], hover: places }, name);
    });
  }

  it('draws radars and radial bars that are placed under a condition', () => {
    @Component({
      standalone: true,
      imports: [RadarChartComponent, RadarComponent, RadialBarChartComponent, RadialBarComponent],
      template: `<ngx-radar-chart [data]="data">@if (shown()) { <svg:g ngx-radar dataKey="a"></svg:g> }</ngx-radar-chart>
        <ngx-radial-bar-chart [data]="data">@if (shown()) { <svg:g ngx-radial-bar dataKey="a"></svg:g> }</ngx-radial-bar-chart>`,
    })
    class Host { data = [{ a: 3 }, { a: 5 }, { a: 4 }]; shown = signal(true); }
    const fixture = TestBed.createComponent(Host);
    const count = () => ['.recharts-radar-polygon path', '.recharts-radial-bar-sector'].map(shape => (fixture.nativeElement as HTMLElement).querySelectorAll(shape).length);
    fixture.detectChanges();
    expect(count()).toEqual([1, 3]);
    fixture.componentInstance.shown.set(false);
    fixture.detectChanges();
    expect(count()).toEqual([0, 0]);
  });
});

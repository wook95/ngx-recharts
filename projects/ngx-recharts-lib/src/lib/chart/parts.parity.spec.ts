import { Component, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AXIS_CSS } from '../../../testing/parity/axis.cases';
import { expectClose, query, settle, svgOf } from '../../../testing/parity/measure';
import { PARTS_CASES, PartsParityCase } from '../../../testing/parity/parts.cases';
import { PARTS_REFERENCE } from '../../../testing/parity/parts.reference';
import { AreaComponent } from '../cartesian/area.component';
import { BarComponent } from '../cartesian/bar.component';
import { LineComponent } from '../cartesian/line.component';
import { ScatterComponent } from '../cartesian/scatter.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { TooltipComponent } from '../component/tooltip.component';
import { AreaChartComponent } from './area-chart.component';
import { BarChartComponent } from './bar-chart.component';
import { ComposedChartComponent } from './composed-chart.component';
import { LineChartComponent } from './line-chart.component';
import { ScatterChartComponent } from './scatter-chart.component';

const REFERENCE: Record<string, any> = PARTS_REFERENCE;
const KINDS = {
  cursor: '.recharts-tooltip-cursor', background: '.recharts-bar-background-rectangle', bar: '.recharts-bar-rectangle',
  line: '.recharts-line-curve', areaFill: '.recharts-area-area', areaLine: '.recharts-area-curve',
  dot: '.recharts-line-dot, .recharts-area-dot', activeDot: '.recharts-line-active-dot, .recharts-area-active-dot',
  symbol: 'g[ngx-symbols] path',
};

/** Binds only the inputs a case gives, so the defaults are compared too */
function hostOf(c: PartsParityCase): Type<unknown> {
  const bind = (path: string, inputs: Record<string, any>) => Object.keys(inputs).filter(key => key !== 'is').map(key => `[${key}]="${path}['${key}']"`).join(' ');
  const parts = c.parts.map((part, i) => part.is === 'Tooltip'
    ? `<ngx-tooltip [isAnimationActive]="false" ${bind(`c.parts[${i}]`, part)}></ngx-tooltip>`
    : `<svg:g ngx-${part.is.toLowerCase()} ${part.is === 'Scatter' ? '' : '[isAnimationActive]="false"'} ${bind(`$any(c.parts[${i}])`, part)}></svg:g>`);

  @Component({
    standalone: true,
    imports: [AreaChartComponent, BarChartComponent, ComposedChartComponent, LineChartComponent, ScatterChartComponent,
      AreaComponent, BarComponent, LineComponent, ScatterComponent, XAxisComponent, YAxisComponent, TooltipComponent],
    template: `<ngx-${c.chart}-chart [data]="c.data" [width]="c.width" [height]="c.height" ${c.layout ? `layout="${c.layout}"` : ''}>
      <svg:g ngx-x-axis dataKey="" ${bind("$any(c.xAxis)", c.xAxis)}></svg:g><svg:g ngx-y-axis ${bind("$any(c.yAxis)", c.yAxis)}></svg:g>
      ${parts.join('\n')}</ngx-${c.chart}-chart>`.replace('dataKey="" [dataKey]', '[dataKey]'),
  })
  class Host { c = c; }
  return Host;
}

function measureParts(fixture: ComponentFixture<unknown>) {
  const svg = svgOf(fixture);
  const origin = svg.getBoundingClientRect();
  return (query(svg, 'path, circle, rect, line') as Element[]).flatMap(element => {
    const kind = Object.entries(KINDS).find(([, selector]) => element.matches(selector))?.[0];
    const { left, top, width, height } = element.getBoundingClientRect();
    if (!kind) return [];
    const { fill, stroke, strokeWidth, strokeDasharray, opacity, fillOpacity } = getComputedStyle(element);
    return [{
      kind, box: [left - origin.left, top - origin.top, width, height], fill, stroke,
      strokeWidth: stroke === 'none' ? '' : strokeWidth, strokeDasharray: stroke === 'none' ? '' : strokeDasharray,
      opacity: Number(opacity) * (fill === 'none' ? 1 : Number(fillOpacity)),
    }];
  });
}

function expectParts(fixture: ComponentFixture<unknown>, reference: any[], what: string) {
  const parts = measureParts(fixture);
  expect(parts.map(part => part.kind)).withContext(`${what} order`).toEqual(reference.map(part => part.kind));
  reference.forEach((expected, i) => {
    if (!parts[i]) return;
    const { box, ...look } = parts[i];
    const { box: expectedBox, ...expectedLook } = expected;
    expectClose(box, expectedBox, `${what} ${expected.kind} box`);
    expect(look).withContext(`${what} ${expected.kind} look`).toEqual(expectedLook);
  });
}

describe('Parts parity with recharts 3.3.0', () => {
  const css = document.createElement('style');
  css.textContent = AXIS_CSS;
  beforeEach(() => document.head.append(css));
  afterEach(() => css.remove());

  for (const [name, c] of Object.entries(PARTS_CASES)) {
    it(name, async () => {
      const fixture = TestBed.createComponent(hostOf(c));
      await settle(fixture);
      const { plot, parts, hover } = REFERENCE[name];
      expectParts(fixture, parts, name);

      let last: Element | undefined;
      for (const [step, [fx, fy]] of c.hover.entries()) {
        const box = svgOf(fixture).getBoundingClientRect();
        const at = { bubbles: true, clientX: box.left + plot.x + plot.width * fx, clientY: box.top + plot.y + plot.height * fy };
        const target = document.elementsFromPoint(at.clientX, at.clientY).find(element => svgOf(fixture).contains(element)) ?? svgOf(fixture);
        if (last && last !== target) {
          last.dispatchEvent(new MouseEvent('mouseout', at));
          last.dispatchEvent(new MouseEvent('mouseleave', { ...at, bubbles: false }));
        }
        last = target;
        target.dispatchEvent(new MouseEvent('mouseover', at));
        target.dispatchEvent(new MouseEvent('mouseenter', { ...at, bubbles: false }));
        target.dispatchEvent(new MouseEvent('mousemove', at));
        await settle(fixture);
        const what = `${name} hover ${step}`;
        expectParts(fixture, hover[step].parts, what);

        const wrapper = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.tooltip-container .recharts-tooltip-wrapper');
        const shown = wrapper && getComputedStyle(wrapper).display !== 'none' ? {
          label: wrapper.querySelector('.recharts-tooltip-label')?.textContent?.trim() ?? '',
          items: Array.from(wrapper.querySelectorAll<HTMLElement>('.recharts-tooltip-item')).map(item => [item.textContent!.replace(/\s+/g, ' ').trim(), getComputedStyle(item).color]),
        } : null;
        expect(shown).withContext(`${what} tooltip`).toEqual(hover[step].tooltip);
      }
    });
  }
});

import { Component, signal, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AXIS_CSS } from '../../../testing/parity/axis.cases';
import { expectClose, expectPlotAndAxes, query, settle, svgOf } from '../../../testing/parity/measure';
import { PARTS_CASES, PartsParityCase } from '../../../testing/parity/parts.cases';
import { PARTS_REFERENCE } from '../../../testing/parity/parts.reference';
import { AreaComponent } from '../cartesian/area.component';
import { BarComponent } from '../cartesian/bar.component';
import { BrushComponent } from '../cartesian/brush.component';
import { ErrorBarComponent } from '../cartesian/error-bar.component';
import { LineComponent } from '../cartesian/line.component';
import { ReferenceAreaComponent } from '../cartesian/reference-area.component';
import { ReferenceDotComponent } from '../cartesian/reference-dot.component';
import { ReferenceLineComponent } from '../cartesian/reference-line.component';
import { ScatterComponent } from '../cartesian/scatter.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { LabelListComponent } from '../component/label-list.component';
import { LegendComponent } from '../component/legend.component';
import { TooltipComponent } from '../component/tooltip.component';
import { AreaChartComponent } from './area-chart.component';
import { BarChartComponent } from './bar-chart.component';
import { ComposedChartComponent } from './composed-chart.component';
import { LineChartComponent } from './line-chart.component';
import { ScatterChartComponent } from './scatter-chart.component';

const REFERENCE: Record<string, any> = PARTS_REFERENCE;
const KINDS = {
  brushSlide: '.recharts-brush-slide', brushTraveller: '.recharts-brush-traveller rect', brushGrip: '.recharts-brush-traveller line', brush: '.recharts-brush > rect',
  referenceLine: '.recharts-reference-line-line', referenceArea: '.recharts-reference-area rect, .recharts-reference-area path',
  referenceDot: '.recharts-reference-dot circle', errorBar: '.recharts-errorBar line',
  cursor: '.recharts-tooltip-cursor', background: '.recharts-bar-background-rectangle', bar: '.recharts-bar-rectangle',
  line: '.recharts-line-curve', areaFill: '.recharts-area-area', areaLine: '.recharts-area-curve',
  dot: '.recharts-line-dot, .recharts-area-dot', activeDot: '.recharts-line-active-dot, .recharts-area-active-dot',
  symbol: 'g[ngx-symbols] path',
};

/** Binds only the inputs a case gives, so the defaults are compared too */
function hostOf(c: PartsParityCase): Type<unknown> {
  const bind = (path: string, inputs: Record<string, any>) => Object.keys(inputs).filter(key => key !== 'is' && key !== 'errorBars' && key !== 'labelLists').map(key => `[${key}]="${path}['${key}']"`).join(' ');
  const parts = c.parts.map((part, i) => part.is === 'Legend'
    ? `<ngx-legend ${bind(`$any(c.parts[${i}])`, part)}></ngx-legend>` : part.is === 'Tooltip'
    ? `<ngx-tooltip [isAnimationActive]="false" ${bind(`c.parts[${i}]`, part)}></ngx-tooltip>`
    : `<svg:g ngx-${part.is.replace(/(?!^)([A-Z])/g, '-$1').toLowerCase()} ${['Bar', 'Line', 'Scatter'].includes(part.is) ? '[isAnimationActive]="false"' : ''} ${bind(`$any(c.parts[${i}])`, part)}>${
      (part.errorBars ?? []).map((bar, j) => `<svg:g ngx-error-bar ${bind(`$any(c.parts[${i}]).errorBars[${j}]`, bar)}></svg:g>`).join('')}${
      (part.labelLists ?? []).map((list, j) => `<svg:g ngx-label-list ${bind(`$any(c.parts[${i}]).labelLists[${j}]`, list)}></svg:g>`).join('')}</svg:g>`);

  @Component({
    standalone: true,
    imports: [AreaChartComponent, BarChartComponent, ComposedChartComponent, LineChartComponent, ScatterChartComponent,
      AreaComponent, BarComponent, LineComponent, ScatterComponent, ErrorBarComponent, ReferenceAreaComponent, ReferenceDotComponent, ReferenceLineComponent, XAxisComponent, YAxisComponent, BrushComponent, LabelListComponent, LegendComponent, TooltipComponent],
    template: `<ngx-${c.chart}-chart [data]="c.data" [width]="c.width" [height]="c.height" ${c.layout ? `layout="${c.layout}"` : ''} ${c.margin ? '[margin]="$any(c.margin)"' : ''}>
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

/** recharts gives a horizontal legend the whole width, also at the side: nothing is left of the chart. Here it stays. */
const UNLIKE_AXES = new Set(['legend_horizontal_left_middle', 'legend_horizontal_right_middle']);

function expectLabels(fixture: ComponentFixture<unknown>, reference: any[] = [], what: string) {
  const svg = svgOf(fixture);
  const origin = svg.getBoundingClientRect();
  const labels = query(svg, 'text.recharts-label, .recharts-brush-texts text').map(text => {
    const box = text.getBoundingClientRect();
    return { text: text.textContent!.trim(), box: [box.left - origin.left, box.top - origin.top, box.width, box.height], fill: getComputedStyle(text).fill };
  });
  expect(labels.map(({ text, fill }) => [text, fill])).withContext(`${what} labels`).toEqual(reference.map(({ text, fill }) => [text, fill]));
  reference.forEach(({ text, box }, i) => labels[i] && expectClose(labels[i].box, box, `${what} label ${text} box`));
}

function expectLegend(fixture: ComponentFixture<unknown>, reference: any[] = [], what: string) {
  const document = fixture.nativeElement as HTMLElement;
  const legend = Array.from(document.querySelectorAll<HTMLElement>('.recharts-legend-item')).map(item => {
          const origin = svgOf(fixture).getBoundingClientRect();
          const boxOf = (e: Element | null) => {
            const box = e?.getBoundingClientRect();
            return box ? [box.left - origin.left, box.top - origin.top, box.width, box.height] : null;
          };
          const text = item.querySelector<HTMLElement>('.recharts-legend-item-text')!;
          const icon = item.querySelector('svg path, svg line, svg circle, svg rect');
          return { text: text.textContent!.trim(), color: getComputedStyle(text).color, textBox: boxOf(text), icon: boxOf(icon), fill: icon && getComputedStyle(icon).fill, stroke: icon && getComputedStyle(icon).stroke };
        });
  expect(legend.map(item => item.text)).withContext(`${what} legend`).toEqual(reference.map(item => item.text));
  reference.forEach((expected, i) => {
    if (!legend[i]) return;
    const { textBox, icon, ...look } = legend[i];
    const { textBox: expectedText, icon: expectedIcon, ...expectedLook } = expected;
    expectClose(textBox, expectedText, `${what} legend text ${i}`);
    expectClose(icon, expectedIcon, `${what} legend icon ${i}`);
    expect(look).withContext(`${what} legend look ${i}`).toEqual(expectedLook);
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
      const { plot, parts, labels, legend, hover, drags } = REFERENCE[name];
      if (!UNLIKE_AXES.has(name)) expectPlotAndAxes(svgOf(fixture), REFERENCE[name], name);
      expectParts(fixture, parts, name);
      expectLabels(fixture, labels, name);
      expectLegend(fixture, legend, name);

      for (const [step, [x, y, dx]] of (c.drags ?? []).entries()) {
        const box = svgOf(fixture).getBoundingClientRect();
        const at = (moved: number) => ({ bubbles: true, clientX: box.left + x + moved, clientY: box.top + y, screenX: x + moved });
        const target = document.elementsFromPoint(box.left + x, box.top + y).find(element => svgOf(fixture).contains(element)) ?? svgOf(fixture);
        target.dispatchEvent(new MouseEvent('mousedown', at(0)));
        await settle(fixture);
        document.dispatchEvent(new MouseEvent('mousemove', at(dx / 2)));
        await settle(fixture);
        document.dispatchEvent(new MouseEvent('mousemove', at(dx)));
        await settle(fixture);
        document.dispatchEvent(new MouseEvent('mouseup', at(dx)));
        await settle(fixture);
        expectParts(fixture, drags[step].parts, `${name} drag ${step}`);
        expectLabels(fixture, drags[step].labels, `${name} drag ${step}`);
      }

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
        expectLegend(fixture, hover[step].legend, what);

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

describe('Colors given as plain attributes', () => {
  @Component({
    standalone: true,
    imports: [LineChartComponent, LineComponent, XAxisComponent, YAxisComponent, LabelListComponent, ReferenceLineComponent],
    template: `<ngx-line-chart [data]="data" [width]="500" [height]="300">
      <svg:g ngx-x-axis dataKey="name" stroke="green" label="Names"></svg:g><svg:g ngx-y-axis stroke="green"></svg:g>
      <svg:g ngx-line dataKey="a" stroke="red" [label]="true"><svg:g ngx-label-list dataKey="name" position="top"></svg:g></svg:g>
      <svg:g ngx-reference-line [y]="25" stroke="blue" label="Limit"></svg:g></ngx-line-chart>`,
  })
  class Host { data = [{ name: 'A', a: 40 }, { name: 'B', a: 20 }]; }

  // Angular leaves the attribute on the group, where every text inside would inherit it
  it('do not outline the texts', async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const texts = query(svgOf(fixture), 'text');
    expect(texts.length).toBeGreaterThan(10);
    expect(texts.filter(text => getComputedStyle(text).stroke !== 'none').map(text => text.textContent!.trim())).toEqual([]);
  });
});

describe('Parts that recharts coordinates cannot show', () => {
  @Component({
    standalone: true,
    imports: [LineChartComponent, LineComponent, ReferenceDotComponent, XAxisComponent, YAxisComponent],
    template: `<ngx-line-chart [data]="data" [width]="500" [height]="300"><svg:g ngx-x-axis dataKey="name"></svg:g><svg:g ngx-y-axis></svg:g>
      <svg:g ngx-line dataKey="a"></svg:g><svg:g ngx-reference-dot x="B" [y]="20" [r]="14" fill="red" [ifOverflow]="ifOverflow()"></svg:g></ngx-line-chart>`,
  })
  class ClipHost { data = [{ name: 'A', a: 40 }, { name: 'B', a: 20 }]; ifOverflow = signal<'hidden' | 'visible'>('hidden'); }

  it('cuts hidden reference elements off at the plot area', async () => {
    const fixture = TestBed.createComponent(ClipHost);
    await settle(fixture);
    const hit = (dx: number) => {
      const dot = query(svgOf(fixture), '.recharts-reference-dot circle')[0];
      const { left, top, width, height } = dot.getBoundingClientRect();
      return document.elementsFromPoint(left + width / 2 + dx, top + height / 2 + 6).includes(dot);
    };
    // The dot stands on the right end of the plot area
    expect([hit(-6), hit(4)]).toEqual([true, false]);
    fixture.componentInstance.ifOverflow.set('visible');
    await settle(fixture);
    expect([hit(-6), hit(4)]).toEqual([true, true]);
  });

  @Component({
    standalone: true,
    imports: [BarChartComponent, BarComponent, TooltipComponent, XAxisComponent],
    template: `<ngx-bar-chart [data]="data" [width]="500" [height]="300"><svg:g ngx-x-axis dataKey="name"></svg:g>
      @for (part of order(); track part) {
        @if (part === 'tooltip') { <ngx-tooltip></ngx-tooltip> } @else { <svg:g ngx-bar [dataKey]="part"></svg:g> }
      }</ngx-bar-chart>`,
  })
  class OrderHost { data = [{ name: 'A', a: 40, b: 20 }]; order = signal(['tooltip', 'a']); }

  it('keeps the cursor at the place of the tooltip when the order changes', async () => {
    const fixture = TestBed.createComponent(OrderHost);
    await settle(fixture);
    const svg = svgOf(fixture);
    const box = svg.getBoundingClientRect();
    svg.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: box.left + 250, clientY: box.top + 100 }));
    await settle(fixture);
    const order = () => query(svg, '.recharts-tooltip-cursor, .recharts-bar-rectangle').map(e => (e.matches('.recharts-tooltip-cursor') ? 'cursor' : 'bar'));
    expect(order()).toEqual(['cursor', 'bar']);
    fixture.componentInstance.order.set(['b', 'tooltip', 'a']);
    await settle(fixture);
    expect(order()).toEqual(['bar', 'cursor', 'bar']);
    fixture.componentInstance.order.set(['a', 'b', 'tooltip']);
    await settle(fixture);
    expect(order()).toEqual(['bar', 'bar', 'cursor']);
  });
});

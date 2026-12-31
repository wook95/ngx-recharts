import { CellComponent } from '../component/cell.component';
import { PieChartComponent } from './pie-chart.component';
import { PieComponent } from '../polar/pie.component';
import { FunnelChartComponent } from './funnel-chart.component';
import { FunnelComponent } from '../cartesian/funnel.component';
import { RadialBarChartComponent } from './radial-bar-chart.component';
import { RadialBarComponent } from '../polar/radial-bar.component';
import { Component, signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AXIS_CSS } from '../../../testing/parity/axis.cases';
import { expectPlotAndAxes, query, settle, svgOf } from '../../../testing/parity/measure';
import { expectHovers, expectLabels, expectLegend, expectParts } from '../../../testing/parity/measure-parts';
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
/** Binds only the inputs a case gives, so the defaults are compared too */
function hostOf(c: PartsParityCase): Type<unknown> {
  const bind = (path: string, inputs: Record<string, any>) => Object.keys(inputs).filter(key => !['is', 'errorBars', 'labelLists', 'cells'].includes(key)).map(key => `[${key}]="${path}['${key}']"`).join(' ');
  const parts = c.parts.map((part, i) => part.is === 'Legend'
    ? `<ngx-legend ${bind(`$any(c.parts[${i}])`, part)}></ngx-legend>` : part.is === 'Tooltip'
    ? `<ngx-tooltip [isAnimationActive]="false" ${bind(`c.parts[${i}]`, part)}></ngx-tooltip>`
    : `<svg:g ngx-${part.is.replace(/(?!^)([A-Z])/g, '-$1').toLowerCase()} ${['Bar', 'Line', 'Scatter'].includes(part.is) ? '[isAnimationActive]="false"' : ''} ${bind(`$any(c.parts[${i}])`, part)}>${
      (part.cells ?? []).map((cell, j) => `<ngx-cell ${bind(`$any(c.parts[${i}]).cells[${j}]`, cell)}></ngx-cell>`).join('')}${
      (part.errorBars ?? []).map((bar, j) => `<svg:g ngx-error-bar ${bind(`$any(c.parts[${i}]).errorBars[${j}]`, bar)}></svg:g>`).join('')}${
      (part.labelLists ?? []).map((list, j) => `<svg:g ngx-label-list ${bind(`$any(c.parts[${i}]).labelLists[${j}]`, list)}></svg:g>`).join('')}</svg:g>`);

  @Component({
    standalone: true,
    imports: [AreaChartComponent, BarChartComponent, ComposedChartComponent, LineChartComponent, ScatterChartComponent,
      CellComponent, AreaComponent, BarComponent, LineComponent, ScatterComponent, ErrorBarComponent, ReferenceAreaComponent, ReferenceDotComponent, ReferenceLineComponent, XAxisComponent, YAxisComponent, BrushComponent, LabelListComponent, LegendComponent, TooltipComponent],
    template: `<ngx-${c.chart}-chart [data]="c.data" [width]="c.width" [height]="c.height" ${c.layout ? `layout="${c.layout}"` : ''} ${c.margin ? '[margin]="$any(c.margin)"' : ''}>
      <svg:g ngx-x-axis dataKey="" ${bind("$any(c.xAxis)", c.xAxis)}></svg:g><svg:g ngx-y-axis ${bind("$any(c.yAxis)", c.yAxis)}></svg:g>
      ${parts.join('\n')}</ngx-${c.chart}-chart>`.replace('dataKey="" [dataKey]', '[dataKey]'),
  })
  class Host { c = c; }
  return Host;
}

/** recharts gives a horizontal legend the whole width, also at the side: nothing is left of the chart. Here it stays. */
const UNLIKE_AXES = new Set(['legend_horizontal_left_middle', 'legend_horizontal_right_middle']);

describe('Parts parity with recharts 3.3.0', () => {
  const css = document.createElement('style');
  css.textContent = AXIS_CSS;
  beforeEach(() => document.head.append(css));
  afterEach(() => css.remove());

  for (const [name, c] of Object.entries(PARTS_CASES)) {
    it(name, async () => {
      const fixture = TestBed.createComponent(hostOf(c));
      await settle(fixture);
      const { parts, labels, legend, drags } = REFERENCE[name];
      if (!UNLIKE_AXES.has(name)) expectPlotAndAxes(svgOf(fixture), REFERENCE[name], name);
      expectParts(fixture, parts, name);
      expectLabels(fixture, labels, name);
      expectLegend(fixture, legend, name);

      for (const [step, drag] of (c.drags ?? []).entries()) {
        if (typeof drag === 'number') {
          (fixture.componentInstance as { c: PartsParityCase }).c = { ...c, width: drag };
          await settle(fixture);
          expectParts(fixture, drags[step].parts, `${name} width ${drag}`);
          expectLabels(fixture, drags[step].labels, `${name} width ${drag}`);
          continue;
        }
        const [x, y, dx] = drag;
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

      await expectHovers(fixture, c.hover, REFERENCE[name], name);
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

  it('gives the opacity and class of a cell to its bar, point, sector and trapezoid', () => {
    @Component({
      standalone: true,
      imports: [BarChartComponent, BarComponent, ScatterChartComponent, ScatterComponent, PieChartComponent, PieComponent, FunnelChartComponent, FunnelComponent, RadialBarChartComponent, RadialBarComponent, CellComponent],
      template: `<ngx-bar-chart [data]="data"><svg:g ngx-bar dataKey="a"><ngx-cell [opacity]="0.4" className="faint"></ngx-cell></svg:g></ngx-bar-chart>
        <ngx-scatter-chart [data]="data"><svg:g ngx-scatter dataKey="a"><ngx-cell [opacity]="0.4" className="faint"></ngx-cell></svg:g></ngx-scatter-chart>
        <ngx-pie-chart><svg:g ngx-pie dataKey="a" [data]="data"><ngx-cell [opacity]="0.4" className="faint"></ngx-cell></svg:g></ngx-pie-chart>
        <ngx-funnel-chart><svg:g ngx-funnel dataKey="a" [data]="data"><ngx-cell [opacity]="0.4" className="faint"></ngx-cell></svg:g></ngx-funnel-chart>
        <ngx-radial-bar-chart [data]="data"><svg:g ngx-radial-bar dataKey="a"><ngx-cell [opacity]="0.4" className="faint"></ngx-cell></svg:g></ngx-radial-bar-chart>`,
    })
    class Host { data = [{ name: 'A', a: 10 }, { name: 'B', a: 5 }]; }
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const faint = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<SVGElement>('.faint'));
    expect(faint.map(shape => shape.closest('ngx-recharts-wrapper')!.parentElement!.localName + ' ' + (shape.querySelector('[opacity]')?.getAttribute('opacity') ?? shape.style.opacity))).toEqual(
      ['ngx-bar-chart 0.4', 'ngx-scatter-chart 0.4', 'ngx-pie-chart 0.4', 'ngx-funnel-chart 0.4', 'ngx-radial-bar-chart 0.4']);
  });

  it('shows a tooltip and cursor only in charts that ask for them', () => {
    @Component({
      standalone: true, imports: [LineChartComponent, LineComponent, TooltipComponent],
      template: `<ngx-line-chart [data]="data"><svg:g ngx-line dataKey="a"></svg:g></ngx-line-chart>
        <ngx-line-chart [data]="data" [tooltip]="{ separator: '=' }"><svg:g ngx-line dataKey="a"></svg:g></ngx-line-chart>
        <ngx-line-chart [data]="data"><svg:g ngx-line dataKey="a"></svg:g><ngx-tooltip></ngx-tooltip></ngx-line-chart>`,
    })
    class Host { data = [{ a: 10 }, { a: 5 }]; }
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const charts = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('ngx-line-chart'));
    for (const chart of charts) {
      const svg = chart.querySelector('svg')!, box = svg.getBoundingClientRect();
      svg.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: box.left + 100, clientY: box.top + 100 }));
    }
    fixture.detectChanges();
    const count = (selector: string) => charts.map(chart => chart.querySelectorAll(selector).length);
    expect(count('.recharts-tooltip-item')).toEqual([0, 1, 1]);
    expect(count('.recharts-tooltip-cursor')).toEqual([0, 1, 1]);
    expect(count('.recharts-line-active-dot')).toEqual([1, 1, 1]);
  });
});

import { Component, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { VERTICAL_LAYOUT_CASES, VerticalParityCase } from '../../../testing/parity/vertical-layout.cases';
import { VERTICAL_LAYOUT_REFERENCE } from '../../../testing/parity/vertical-layout.reference';
import { HOVER_FRACTIONS } from '../../../testing/parity/line-chart.cases';
import {
  absolute, attr, expectClose, expectPlotAndAxes, expectTooltipMatches, hoveredRow, measureSymbols, moveDown, pathPoints, query, settle, svgOf,
  useParityEnvironment, cursorEnds } from '../../../testing/parity/measure';
import { AreaComponent } from '../cartesian/area.component';
import { BarComponent } from '../cartesian/bar.component';
import { LineComponent } from '../cartesian/line.component';
import { ScatterComponent } from '../cartesian/scatter.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { ResponsiveContainerComponent } from '../component/responsive-container.component';
import { TooltipComponent } from '../component/tooltip.component';
import { AreaChartComponent } from './area-chart.component';
import { BarChartComponent } from './bar-chart.component';
import { ComposedChartComponent } from './composed-chart.component';
import { LineChartComponent } from './line-chart.component';

const ITEMS = `
    @for (a of c().xAxes; track $index) {
      <svg:g ngx-x-axis [xAxisId]="$any(a.id ?? 0)" [dataKey]="a.dataKey!" [type]="a.type ?? 'category'" [orientation]="$any(a.orientation ?? 'bottom')" [reversed]="a.reversed ?? false"></svg:g>
    }
    @for (a of c().yAxes; track $index) {
      <svg:g ngx-y-axis [padding]="$any(a.padding ?? { top: 0, bottom: 0 })" [yAxisId]="$any(a.id ?? 0)" [dataKey]="a.dataKey ?? ''" [type]="a.type ?? 'number'" [orientation]="a.orientation ?? 'left'" [domain]="a.domain"
        [reversed]="a.reversed ?? false" [allowDataOverflow]="a.allowDataOverflow ?? false"></svg:g>
    }
    @for (i of c().items; track $index) {
      @switch (i.kind) {
        @case ('bar') {
          <svg:g ngx-bar [dataKey]="i.dataKey" [stackId]="i.stackId" [xAxisId]="$any(i.xAxisId ?? 0)" [yAxisId]="$any(i.yAxisId ?? 0)"
            [hide]="i.hide ?? false" [barSize]="i.barSize"></svg:g>
        }
        @case ('line') {
          <svg:g ngx-line [type]="$any(i.type ?? 'linear')" [connectNulls]="i.connectNulls ?? false" [dataKey]="i.dataKey" [data]="$any(i.data ?? [])" [xAxisId]="$any(i.xAxisId ?? 0)" [yAxisId]="$any(i.yAxisId ?? 0)" [hide]="i.hide ?? false"></svg:g>
        }
        @case ('area') {
          <svg:g ngx-area [dataKey]="i.dataKey" [stackId]="i.stackId" [xAxisId]="i.xAxisId ?? 0" [yAxisId]="i.yAxisId ?? 0" [type]="$any(i.type ?? 'linear')" [baseValue]="i.baseValue" [hide]="i.hide ?? false"></svg:g>
        }
        @case ('scatter') {
          <svg:g ngx-scatter [dataKey]="i.dataKey" [data]="$any(i.data ?? [])" [xAxisId]="$any(i.xAxisId ?? 0)" [yAxisId]="$any(i.yAxisId ?? 0)" [hide]="i.hide ?? false"></svg:g>
        }
      }
    }
`;

const CHART = `
  @switch (c().chart) {
    @case ('bar') {
      <ngx-bar-chart [tooltip]="{}" [layout]="layout()" [data]="$any(c().data)" [width]="c().width" [height]="c().height" [margin]="c().margin" [stackOffset]="c().stackOffset ?? 'none'" [barSize]="c().barSize" [barGap]="c().barGap ?? 4" [barCategoryGap]="c().barCategoryGap ?? '10%'">${ITEMS}</ngx-bar-chart>
    }
    @case ('line') {
      <ngx-line-chart [tooltip]="{}" [layout]="layout()" [data]="$any(c().data)" [width]="c().width" [height]="c().height" [margin]="c().margin">${ITEMS}</ngx-line-chart>
    }
    @case ('area') {
      <ngx-area-chart [tooltip]="{}" [layout]="layout()" [data]="$any(c().data)" [width]="c().width" [height]="c().height" [margin]="c().margin" [stackOffset]="c().stackOffset ?? 'none'">${ITEMS}</ngx-area-chart>
    }
    @case ('composed') {
      <ngx-composed-chart [tooltip]="{}" [layout]="layout()" [data]="$any(c().data)" [width]="c().width" [height]="c().height" [margin]="c().margin" [stackOffset]="c().stackOffset ?? 'none'" [barSize]="c().barSize" [barGap]="c().barGap ?? 4" [barCategoryGap]="c().barCategoryGap ?? '10%'">${ITEMS}</ngx-composed-chart>
    }
  }`;

const IMPORTS = [AreaChartComponent, BarChartComponent, LineChartComponent, ComposedChartComponent, AreaComponent, BarComponent, LineComponent, ScatterComponent, XAxisComponent, YAxisComponent, ResponsiveContainerComponent];

@Component({ standalone: true, imports: IMPORTS, template: CHART })
class FixedHost {
  name = signal('bar');
  layout = signal<'horizontal' | 'vertical'>('vertical');
  c = computed<VerticalParityCase>(() => VERTICAL_LAYOUT_CASES[this.name()]);
}

@Component({
  standalone: true,
  imports: IMPORTS,
  template: `<ngx-responsive-container [width]="c().width" [height]="c().height">${CHART}</ngx-responsive-container>`,
})
class ResponsiveHost extends FixedHost {}

type Host = FixedHost;
const REFERENCE: Record<string, any> = VERTICAL_LAYOUT_REFERENCE;

async function render(host: typeof FixedHost, name: string) {
  const fixture = TestBed.createComponent(host);
  fixture.componentInstance.name.set(name);
  await settle(fixture);
  return fixture;
}

function expectMatchesReference(fixture: ComponentFixture<Host>, name: string) {
  const svg = svgOf(fixture);
  expectPlotAndAxes(svg, REFERENCE[name], name);

  for (const [what, selector] of [['areas', '.recharts-area-area'], ['curves', '.recharts-area-curve'], ['lines', '.recharts-line-curve']] as const) {
    const paths = query(svg, selector).map(path => pathPoints(path.getAttribute('d')!, (x, y) => absolute(path, x, y)));
    expectClose(paths, REFERENCE[name][what].map((d: string) => pathPoints(d)), `${name} ${what}`);
  }
  const bars = query(svg, 'g[ngx-bar]')
    .map(group => query(group, '.recharts-bar-rectangle').map(rect =>
      [...absolute(rect, attr(rect, 'x'), attr(rect, 'y')), attr(rect, 'width'), attr(rect, 'height')]))
    .filter(rects => rects.length > 0);
  expectClose(bars, REFERENCE[name].bars, `${name} bars`);
  expectClose(measureSymbols(svg), REFERENCE[name].symbols, `${name} symbols`);
}

function expectHoverMatches(fixture: ComponentFixture<Host>, name: string, step: number) {
  const reference = REFERENCE[name].hover[step];
  const what = `${name} hover ${HOVER_FRACTIONS[step]}`;
  const svg = svgOf(fixture);
  const tooltip = fixture.debugElement.query(By.directive(TooltipComponent)).componentInstance as TooltipComponent;
  expectTooltipMatches(svg, tooltip, reference, what, REFERENCE[name].plot.x + 50);

  // recharts draws a box around the category in bar charts, ngx-recharts always a line through its center
  const cursor = cursorEnds(query(svg, '.recharts-cursor')[0], true);
  const { plot } = REFERENCE[name];
  const c = VERTICAL_LAYOUT_CASES[name];
  // Without a cursor in recharts the tooltip tells the row, it opens 10px below or above it
  const { box } = reference;
  const drawnAt = cursor?.[1] ?? NaN;
  const at = reference.cursor
    ? hoveredRow(reference.cursor)
    : [box.y - 10, box.y + box.height + 10].sort((a, b) => Math.abs(a - drawnAt) - Math.abs(b - drawnAt))[0];
  expectClose(
    cursor,
    // A band without room has no cursor
    c.chart === 'bar' && !reference.cursor ? undefined : [plot.x, at, plot.x + plot.width, at],
    `${what} cursor`,
  );
  expectClose(
    query(svg, '.recharts-area-active-dot, .recharts-line-active-dot').map(dot => absolute(dot, attr(dot, 'cx'), attr(dot, 'cy'))),
    reference.activeDots,
    `${what} active dots`,
  );
}

describe('Vertical layout parity with recharts 3.3.0', () => {
  useParityEnvironment();

  for (const [label, host] of [['fixed size', FixedHost], ['ResponsiveContainer', ResponsiveHost]] as const) {
    describe(label, () => {
      for (const name of Object.keys(VERTICAL_LAYOUT_CASES)) {
        it(`${name}: plot, axes and items`, async () => {
          expectMatchesReference(await render(host, name), name);
        });

        it(`${name}: hover`, async () => {
          const fixture = await render(host, name);
          HOVER_FRACTIONS.forEach((fraction, step) => {
            moveDown(fixture, REFERENCE[name], fraction);
            fixture.detectChanges();
            fixture.detectChanges(); // the box is placed after it has been measured
            expectHoverMatches(fixture, name, step);
          });
        });
      }

      // Same chart instance, changed inputs: the result must equal a fresh render of the target case.
      for (const [from, to] of [
        ['barTwo', 'barResized'], ['barResized', 'barTwo'], ['barTwo', 'barNewData'], ['barTwo', 'barHidden'], ['barTwo', 'barStacked'],
        ['barStacked', 'barExpand'], ['bar', 'line'], ['composed', 'composedNoBars'], ['area', 'areaStacked'],
      ]) {
        it(`${from} -> ${to}: follows the change`, async () => {
          const fixture = await render(host, from);
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectMatchesReference(fixture, to);
        });
      }

      for (const name of ['barStacked', 'line', 'areaStacked', 'composed']) {
        it(`${name}: turns when the layout changes`, async () => {
          const fixture = await render(host, name);
          fixture.componentInstance.layout.set('horizontal');
          await settle(fixture);
          fixture.componentInstance.layout.set('vertical');
          await settle(fixture);
          expectMatchesReference(fixture, name);
        });
      }

      for (const to of ['barResized', 'barNewData', 'barHidden']) {
        it(`barTwo -> ${to}: an open tooltip follows without moving the mouse`, async () => {
          const fixture = await render(host, 'barTwo');
          moveDown(fixture, REFERENCE['barTwo'], HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectHoverMatches(fixture, to, 2);
        });
      }
    });
  }
});

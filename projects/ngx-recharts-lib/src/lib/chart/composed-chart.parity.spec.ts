import { Component, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { COMPOSED_CHART_CASES, ComposedParityCase } from '../../../testing/parity/composed-chart.cases';
import { COMPOSED_CHART_REFERENCE } from '../../../testing/parity/composed-chart.reference';
import { HOVER_FRACTIONS } from '../../../testing/parity/line-chart.cases';
import {
  absolute, attr, expectClose, expectPlotAndAxes, expectTooltipMatches, measureSymbols, moveTo, pathPoints, query, segments, settle, svgOf,
  useParityEnvironment,
} from '../../../testing/parity/measure';
import { AreaComponent } from '../cartesian/area.component';
import { BarComponent } from '../cartesian/bar.component';
import { LineComponent } from '../cartesian/line.component';
import { ScatterComponent } from '../cartesian/scatter.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { ResponsiveContainerComponent } from '../component/responsive-container.component';
import { TooltipComponent } from '../component/tooltip.component';
import { ComposedChartComponent } from './composed-chart.component';

const CHART = `
  <ngx-composed-chart [data]="$any(c().data)" [width]="c().width" [height]="c().height" [margin]="c().margin" [stackOffset]="c().stackOffset ?? 'none'"
    [barSize]="c().barSize" [barGap]="c().barGap ?? 4" [barCategoryGap]="c().barCategoryGap ?? '10%'">
    @for (a of c().xAxes; track $index) {
      <svg:g ngx-x-axis [xAxisId]="$any(a.id ?? 0)" [dataKey]="a.dataKey!" [type]="a.type ?? 'category'" [reversed]="a.reversed ?? false"></svg:g>
    }
    @for (a of c().yAxes; track $index) {
      <svg:g ngx-y-axis [yAxisId]="$any(a.id ?? 0)" [orientation]="a.orientation ?? 'left'" [domain]="a.domain"
        [reversed]="a.reversed ?? false" [allowDataOverflow]="a.allowDataOverflow ?? false"></svg:g>
    }
    @for (i of c().items; track $index) {
      @switch (i.kind) {
        @case ('bar') {
          <svg:g ngx-bar [dataKey]="i.dataKey" [stackId]="i.stackId" [xAxisId]="$any(i.xAxisId ?? 0)" [yAxisId]="$any(i.yAxisId ?? 0)"
            [hide]="i.hide ?? false" [barSize]="i.barSize"></svg:g>
        }
        @case ('line') {
          <svg:g ngx-line [dataKey]="i.dataKey" [data]="$any(i.data ?? [])" [xAxisId]="$any(i.xAxisId ?? 0)" [yAxisId]="$any(i.yAxisId ?? 0)" [hide]="i.hide ?? false"></svg:g>
        }
        @case ('area') {
          <svg:g ngx-area [dataKey]="i.dataKey" [stackId]="i.stackId" [xAxisId]="i.xAxisId ?? 0" [yAxisId]="i.yAxisId ?? 0" [type]="'linear'" [hide]="i.hide ?? false"></svg:g>
        }
        @case ('scatter') {
          <svg:g ngx-scatter [dataKey]="i.dataKey" [data]="$any(i.data ?? [])" [xAxisId]="$any(i.xAxisId ?? 0)" [yAxisId]="$any(i.yAxisId ?? 0)" [hide]="i.hide ?? false"></svg:g>
        }
      }
    }
  </ngx-composed-chart>`;

const IMPORTS = [ComposedChartComponent, AreaComponent, BarComponent, LineComponent, ScatterComponent, XAxisComponent, YAxisComponent, ResponsiveContainerComponent];

@Component({ standalone: true, imports: IMPORTS, template: CHART })
class FixedHost {
  name = signal('all');
  c = computed<ComposedParityCase>(() => COMPOSED_CHART_CASES[this.name()]);
}

@Component({
  standalone: true,
  imports: IMPORTS,
  template: `<ngx-responsive-container [width]="c().width" [height]="c().height">${CHART}</ngx-responsive-container>`,
})
class ResponsiveHost extends FixedHost {}

type Host = FixedHost;
const REFERENCE: Record<string, any> = COMPOSED_CHART_REFERENCE;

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
  expectTooltipMatches(svg, tooltip, reference, what);

  const cursor = query(svg, '.recharts-cursor')[0];
  expectClose(
    cursor && [[attr(cursor, 'x1'), attr(cursor, 'y1')], [attr(cursor, 'x2'), attr(cursor, 'y2')]],
    segments(reference.cursor)[0],
    `${what} cursor`,
  );
  expectClose(
    query(svg, '.recharts-area-active-dot, .recharts-line-active-dot').map(dot => absolute(dot, attr(dot, 'cx'), attr(dot, 'cy'))),
    reference.activeDots,
    `${what} active dots`,
  );
}

describe('ComposedChart parity with recharts 3.3.0', () => {
  useParityEnvironment();

  for (const [label, host] of [['fixed size', FixedHost], ['ResponsiveContainer', ResponsiveHost]] as const) {
    describe(label, () => {
      for (const name of Object.keys(COMPOSED_CHART_CASES)) {
        it(`${name}: plot, axes and items`, async () => {
          expectMatchesReference(await render(host, name), name);
        });

        it(`${name}: hover`, async () => {
          const fixture = await render(host, name);
          HOVER_FRACTIONS.forEach((fraction, step) => {
            moveTo(fixture, REFERENCE[name], fraction);
            fixture.detectChanges();
            fixture.detectChanges(); // the box is placed after it has been measured
            expectHoverMatches(fixture, name, step);
          });
        });
      }

      // Same chart instance, changed inputs: the result must equal a fresh render of the target case.
      for (const [from, to] of [
        ['all', 'resized'], ['resized', 'all'], ['all', 'newData'], ['all', 'linesOnly'], ['linesOnly', 'all'], ['all', 'lineFirst'],
        ['all', 'everyKind'], ['stackedBars', 'expand'], ['all', 'hiddenBar'], ['barLine', 'dualAxis'],
      ]) {
        it(`${from} -> ${to}: follows the change`, async () => {
          const fixture = await render(host, from);
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectMatchesReference(fixture, to);
        });
      }

      for (const to of ['resized', 'newData', 'linesOnly']) {
        it(`all -> ${to}: an open tooltip follows without moving the mouse`, async () => {
          const fixture = await render(host, 'all');
          moveTo(fixture, REFERENCE['all'], HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectHoverMatches(fixture, to, 2);
        });
      }
    });
  }
});

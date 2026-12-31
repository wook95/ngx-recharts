import { Component, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BAR_CHART_CASES, BarParityCase } from '../../../testing/parity/bar-chart.cases';
import { BAR_CHART_REFERENCE } from '../../../testing/parity/bar-chart.reference';
import { HOVER_FRACTIONS } from '../../../testing/parity/line-chart.cases';
import {
  absolute, attr, cursorCenter, expectClose, expectPlotAndAxes, expectTooltipMatches, moveTo, query, settle, svgOf,
  useParityEnvironment,
} from '../../../testing/parity/measure';
import { BarComponent } from '../cartesian/bar.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { ResponsiveContainerComponent } from '../component/responsive-container.component';
import { TooltipComponent } from '../component/tooltip.component';
import { BarChartComponent } from './bar-chart.component';

const CHART = `
  <ngx-bar-chart [data]="c().data" [width]="c().width" [height]="c().height" [margin]="c().margin"
    [stackOffset]="c().stackOffset ?? 'none'" [barSize]="c().barSize" [barGap]="c().barGap ?? 4" [barCategoryGap]="c().barCategoryGap ?? '10%'">
    @for (a of c().xAxes; track $index) {
      <svg:g ngx-x-axis [xAxisId]="$any(a.id ?? 0)" [dataKey]="a.dataKey!" [type]="a.type ?? 'category'" [reversed]="a.reversed ?? false"
        [padding]="a.padding ?? { left: 0, right: 0 }"></svg:g>
    }
    @for (a of c().yAxes; track $index) {
      <svg:g ngx-y-axis [yAxisId]="$any(a.id ?? 0)" [orientation]="a.orientation ?? 'left'" [domain]="a.domain"
        [reversed]="a.reversed ?? false" [allowDataOverflow]="a.allowDataOverflow ?? false"></svg:g>
    }
    @for (b of c().bars; track $index) {
      <svg:g ngx-bar [dataKey]="b.dataKey" [stackId]="b.stackId" [xAxisId]="b.xAxisId ?? 0" [yAxisId]="b.yAxisId ?? 0"
        [hide]="b.hide ?? false" [barSize]="b.barSize" [maxBarSize]="b.maxBarSize" [isAnimationActive]="false"></svg:g>
    }
  </ngx-bar-chart>`;

const IMPORTS = [BarChartComponent, BarComponent, XAxisComponent, YAxisComponent, ResponsiveContainerComponent];

@Component({ standalone: true, imports: IMPORTS, template: CHART })
class FixedHost {
  name = signal('single');
  c = computed<BarParityCase>(() => BAR_CHART_CASES[this.name()]);
}

@Component({
  standalone: true,
  imports: IMPORTS,
  template: `<ngx-responsive-container [width]="c().width" [height]="c().height">${CHART}</ngx-responsive-container>`,
})
class ResponsiveHost extends FixedHost {}

type Host = FixedHost;
const REFERENCE: Record<string, any> = BAR_CHART_REFERENCE;

async function render(host: typeof FixedHost, name: string) {
  const fixture = TestBed.createComponent(host);
  fixture.componentInstance.name.set(name);
  await settle(fixture);
  return fixture;
}

function expectMatchesReference(fixture: ComponentFixture<Host>, name: string) {
  const svg = svgOf(fixture);
  expectPlotAndAxes(svg, REFERENCE[name], name);

  const bars = query(svg, 'g[ngx-bar]')
    .map(group => query(group, '.recharts-bar-rectangle').map(rect =>
      [...absolute(rect, attr(rect, 'x'), attr(rect, 'y')), attr(rect, 'width'), attr(rect, 'height')]))
    .filter(rects => rects.length > 0);
  expectClose(bars, REFERENCE[name].bars.filter((rects: unknown[]) => rects.length > 0), `${name} bars`);
}

function expectHoverMatches(fixture: ComponentFixture<Host>, name: string, step: number) {
  const reference = REFERENCE[name].hover[step];
  const what = `${name} hover ${HOVER_FRACTIONS[step]}`;
  const svg = svgOf(fixture);
  const tooltip = fixture.debugElement.query(By.directive(TooltipComponent)).componentInstance as TooltipComponent;
  expectTooltipMatches(svg, tooltip, reference, what);

  // recharts draws a box around the category here, ngx-recharts a line through its center
  if (!reference.cursor) return;
  const cursor = query(svg, '.recharts-cursor')[0];
  expectClose(cursor && attr(cursor, 'x1'), cursorCenter(reference.cursor), `${what} cursor`);
}

describe('BarChart parity with recharts 3.3.0', () => {
  useParityEnvironment();

  for (const [label, host] of [['fixed size', FixedHost], ['ResponsiveContainer', ResponsiveHost]] as const) {
    describe(label, () => {
      for (const name of Object.keys(BAR_CHART_CASES)) {
        it(`${name}: plot, axes and bars`, async () => {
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
        ['stacked', 'resized'], ['resized', 'stacked'], ['stacked', 'newData'],
        ['stacked', 'grouped'], ['grouped', 'stacked'], ['stacked', 'expand'], ['expand', 'stacked'],
        ['stackedThree', 'hiddenInStack'], ['hiddenInStack', 'stackedThree'], ['hiddenInGroup', 'grouped'],
        ['grouped', 'barSizeChart'], ['barSizeChart', 'grouped'],
      ]) {
        it(`${from} -> ${to}: follows the change`, async () => {
          const fixture = await render(host, from);
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectMatchesReference(fixture, to);
        });
      }

      // The third row stays active. newData has fewer rows, there the next pointer position is on it.
      for (const [to, step] of [['resized', 2], ['newData', 3], ['hiddenInStack', 2]] as const) {
        it(`stacked -> ${to}: an open tooltip follows without moving the mouse`, async () => {
          const fixture = await render(host, 'stacked');
          moveTo(fixture, REFERENCE['stacked'], HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectHoverMatches(fixture, to, step);
        });
      }
    });
  }
});

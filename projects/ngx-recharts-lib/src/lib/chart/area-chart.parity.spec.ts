import { Component, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AREA_CASES_WITHOUT_HOVER, AREA_CHART_CASES, AreaParityCase } from '../../../testing/parity/area-chart.cases';
import { AREA_CHART_REFERENCE } from '../../../testing/parity/area-chart.reference';
import { HOVER_FRACTIONS } from '../../../testing/parity/line-chart.cases';
import {
  absolute, attr, expectClose, expectPlotAndAxes, expectTooltipMatches, moveTo, pathPoints, query, segments, settle, svgOf,
  useParityEnvironment,
} from '../../../testing/parity/measure';
import { AreaComponent } from '../cartesian/area.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { ResponsiveContainerComponent } from '../component/responsive-container.component';
import { TooltipComponent } from '../component/tooltip.component';
import { AreaChartComponent } from './area-chart.component';

const CHART = `
  <ngx-area-chart [data]="$any(c().data)" [width]="c().width" [height]="c().height" [margin]="c().margin" [stackOffset]="c().stackOffset ?? 'none'">
    @for (a of c().xAxes; track $index) {
      <svg:g ngx-x-axis [xAxisId]="$any(a.id ?? 0)" [dataKey]="a.dataKey!" [type]="a.type ?? 'category'" [reversed]="a.reversed ?? false"></svg:g>
    }
    @for (a of c().yAxes; track $index) {
      <svg:g ngx-y-axis [yAxisId]="$any(a.id ?? 0)" [orientation]="a.orientation ?? 'left'" [domain]="a.domain"
        [reversed]="a.reversed ?? false" [allowDataOverflow]="a.allowDataOverflow ?? false"></svg:g>
    }
    @for (a of c().areas; track $index) {
      <svg:g ngx-area [dataKey]="a.dataKey" [data]="$any(a.data ?? [])" [stackId]="a.stackId" [xAxisId]="a.xAxisId ?? 0" [yAxisId]="a.yAxisId ?? 0"
        [type]="$any(a.type ?? 'linear')" [connectNulls]="a.connectNulls ?? false" [baseValue]="a.baseValue"
        [hide]="a.hide ?? false" [dot]="a.dot ?? false"></svg:g>
    }
  </ngx-area-chart>`;

const IMPORTS = [AreaChartComponent, AreaComponent, XAxisComponent, YAxisComponent, ResponsiveContainerComponent];

@Component({ standalone: true, imports: IMPORTS, template: CHART })
class FixedHost {
  name = signal('single');
  c = computed<AreaParityCase>(() => AREA_CHART_CASES[this.name()]);
}

@Component({
  standalone: true,
  imports: IMPORTS,
  template: `<ngx-responsive-container [width]="c().width" [height]="c().height">${CHART}</ngx-responsive-container>`,
})
class ResponsiveHost extends FixedHost {}

type Host = FixedHost;
const REFERENCE: Record<string, any> = AREA_CHART_REFERENCE;

async function render(host: typeof FixedHost, name: string) {
  const fixture = TestBed.createComponent(host);
  fixture.componentInstance.name.set(name);
  await settle(fixture);
  return fixture;
}

function expectMatchesReference(fixture: ComponentFixture<Host>, name: string) {
  const svg = svgOf(fixture);
  expectPlotAndAxes(svg, REFERENCE[name], name);

  for (const [what, selector] of [['areas', '.recharts-area-area'], ['curves', '.recharts-area-curve']] as const) {
    const paths = query(svg, selector).map(path => pathPoints(path.getAttribute('d')!, (x, y) => absolute(path, x, y)));
    expectClose(paths, REFERENCE[name][what].map((d: string) => pathPoints(d)), `${name} ${what}`);
  }
  const dots = query(svg, '.recharts-area-dot').map(dot => absolute(dot, attr(dot, 'cx'), attr(dot, 'cy')));
  expectClose(dots, REFERENCE[name].dots, `${name} dots`);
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
    query(svg, '.recharts-area-active-dot').map(dot => absolute(dot, attr(dot, 'cx'), attr(dot, 'cy'))),
    reference.activeDots,
    `${what} active dots`,
  );
}

describe('AreaChart parity with recharts 3.3.0', () => {
  useParityEnvironment();

  for (const [label, host] of [['fixed size', FixedHost], ['ResponsiveContainer', ResponsiveHost]] as const) {
    describe(label, () => {
      for (const name of Object.keys(AREA_CHART_CASES)) {
        it(`${name}: plot, axes and areas`, async () => {
          expectMatchesReference(await render(host, name), name);
        });

        if (AREA_CASES_WITHOUT_HOVER.includes(name)) continue;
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

      it('numberXGap: hover shows the closest row that has a place', async () => {
        const fixture = await render(host, 'numberXGap');
        moveTo(fixture, REFERENCE['numberXGap'], 0.97);
        fixture.detectChanges();
        const tooltip = fixture.debugElement.query(By.directive(TooltipComponent)).componentInstance as TooltipComponent;
        expect(tooltip.displayLabel()).toBe('9');
        expect(tooltip.filteredPayload().map(p => p.value)).toEqual([18]);
      });

      // Same chart instance, changed inputs: the result must equal a fresh render of the target case.
      for (const [from, to] of [
        ['stacked', 'resized'], ['resized', 'stacked'], ['stacked', 'newData'], ['stacked', 'two'], ['two', 'stacked'],
        ['stackedThree', 'expand'], ['expand', 'stackedThree'], ['stackedThree', 'hidden'], ['hidden', 'stackedThree'],
        ['single', 'baseValue'], ['nullGap', 'nullConnected'], ['monotone', 'step'],
      ]) {
        it(`${from} -> ${to}: follows the change`, async () => {
          const fixture = await render(host, from);
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectMatchesReference(fixture, to);
        });
      }

      for (const to of ['resized', 'newData', 'two']) {
        it(`stacked -> ${to}: an open tooltip follows without moving the mouse`, async () => {
          const fixture = await render(host, 'stacked');
          moveTo(fixture, REFERENCE['stacked'], HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectHoverMatches(fixture, to, 2);
        });
      }
    });
  }
});

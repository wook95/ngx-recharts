import { ChartContainerComponent } from '../container/chart-container.component';
import { Component, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HOVER_FRACTIONS, LINE_CHART_CASES, ParityCase } from '../../../testing/parity/line-chart.cases';
import { LINE_CHART_REFERENCE } from '../../../testing/parity/line-chart.reference';
import {
  absolute, attr, expectClose, expectPlotAndAxes, expectTooltipMatches, moveTo, query, segments, settle, svgOf, useParityEnvironment, cursorEnds } from '../../../testing/parity/measure';
import { LineComponent } from '../cartesian/line.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { ResponsiveContainerComponent } from '../component/responsive-container.component';
import { TooltipComponent } from '../component/tooltip.component';
import { LineChartComponent } from './line-chart.component';

const CHART = `
  <ngx-line-chart [tooltip]="{}" [data]="c().data" [width]="c().width" [height]="c().height" [margin]="c().margin">
    @for (a of c().xAxes; track $index) {
      <svg:g ngx-x-axis [xAxisId]="$any(a.id ?? 0)" [label]="a.label" [orientation]="a.orientation ?? 'bottom'" [dataKey]="a.dataKey!" [type]="a.type ?? 'category'"
        [hide]="a.hide ?? false" [reversed]="a.reversed ?? false" [domain]="a.domain"></svg:g>
    }
    @for (a of c().yAxes; track $index) {
      <svg:g ngx-y-axis [yAxisId]="$any(a.id ?? 0)" [label]="a.label" [dataKey]="a.dataKey ?? ''" [orientation]="a.orientation ?? 'left'" [domain]="a.domain"
        [hide]="a.hide ?? false" [reversed]="a.reversed ?? false" [width]="a.width ?? 60"></svg:g>
    }
    @for (l of c().lines; track $index) {
      <svg:g ngx-line [dataKey]="l.dataKey" [yAxisId]="l.yAxisId ?? 0" [xAxisId]="l.xAxisId ?? 0" [connectNulls]="l.connectNulls ?? false"
        [data]="$any(l.data ?? [])" [hide]="l.hide ?? false" [isAnimationActive]="false"></svg:g>
    }
  </ngx-line-chart>`;

const IMPORTS = [LineChartComponent, LineComponent, XAxisComponent, YAxisComponent, ResponsiveContainerComponent];

@Component({ standalone: true, imports: IMPORTS, template: CHART })
class FixedHost {
  name = signal('basic');
  c = computed<ParityCase>(() => LINE_CHART_CASES[this.name()]);
}

@Component({
  standalone: true,
  imports: IMPORTS,
  template: `<ngx-responsive-container [width]="c().width" [height]="c().height">${CHART}</ngx-responsive-container>`,
})
class ResponsiveHost extends FixedHost {}

type Host = FixedHost;
const LINE_CHART_REFERENCE_BY_NAME: Record<string, any> = LINE_CHART_REFERENCE;

async function render(host: typeof FixedHost, name: string) {
  const fixture = TestBed.createComponent(host);
  fixture.componentInstance.name.set(name);
  await settle(fixture);
  return fixture;
}

function expectMatchesReference(fixture: ComponentFixture<Host>, name: string) {
  const reference = LINE_CHART_REFERENCE_BY_NAME[name];
  const svg = svgOf(fixture);
  expectPlotAndAxes(svg, reference, name);

  const lines = query(svg, '.recharts-line-curve').map(path =>
    segments(path.getAttribute('d')!, (x, y) => absolute(path, x, y)));
  expectClose(lines, reference.lines.map((d: string) => segments(d)), `${name} lines`);

  const dots = query(svg, '.recharts-line-dot').map(dot => absolute(dot, attr(dot, 'cx'), attr(dot, 'cy')));
  expectClose(dots, reference.dots.flat(), `${name} dots`);
}

function expectHoverMatches(fixture: ComponentFixture<Host>, name: string, step: number) {
  const reference = LINE_CHART_REFERENCE_BY_NAME[name].hover[step];
  const what = `${name} hover ${HOVER_FRACTIONS[step]}`;
  const svg = svgOf(fixture);
  const tooltip = fixture.debugElement.query(By.directive(TooltipComponent)).componentInstance as TooltipComponent;

  expectTooltipMatches(svg, tooltip, reference, what);

  const cursor = cursorEnds(query(svg, '.recharts-cursor')[0]);
  expectClose(
    cursor && [cursor.slice(0, 2), cursor.slice(2)],
    segments(reference.cursor)[0],
    `${what} cursor`,
  );
  expectClose(
    query(svg, '.recharts-line-active-dot').map(dot => absolute(dot, attr(dot, 'cx'), attr(dot, 'cy'))),
    reference.activeDots,
    `${what} active dots`,
  );
}

@Component({
  standalone: true,
  imports: IMPORTS,
  template: `
    <ngx-line-chart [data]="data" [width]="600" [height]="400">
      <svg:g ngx-y-axis [domain]="[0, 50]" [allowDataOverflow]="true"></svg:g>
      <svg:g ngx-line dataKey="b"></svg:g>
    </ngx-line-chart>`,
})
class OverflowHost {
  data = LINE_CHART_CASES['basic'].data;
}

describe('LineChart clipping', () => {
  it('clips the line exactly at the plot area', async () => {
    const fixture = TestBed.createComponent(OverflowHost) as unknown as ComponentFixture<Host>;
    await settle(fixture);
    const svg = svgOf(fixture);
    const line = query(svg, 'g[ngx-line]')[0];
    const clip = query(svg, 'clipPath rect')[0];
    const plot = query(svg, 'svg > g')[0];
    const { plotWidth, plotHeight } = fixture.debugElement.query(By.directive(ChartContainerComponent)).componentInstance;

    expect(line.getAttribute('clip-path')).toBe(`url(#${clip.parentElement!.id})`);
    // A clip path uses the coordinates of the element it is applied to.
    expectClose(absolute(line, attr(clip, 'x'), attr(clip, 'y')), absolute(plot, 0, 0), 'clip start');
    expectClose([attr(clip, 'width'), attr(clip, 'height')], [plotWidth(), plotHeight()], 'clip size');
  });
});

describe('LineChart parity with recharts 3.3.0', () => {
  useParityEnvironment();

  for (const [label, host] of [['fixed size', FixedHost], ['ResponsiveContainer', ResponsiveHost]] as const) {
    describe(label, () => {
      for (const name of Object.keys(LINE_CHART_CASES)) {
        it(`${name}: plot, axes and lines`, async () => {
          expectMatchesReference(await render(host, name), name);
        });

        it(`${name}: hover`, async () => {
          const fixture = await render(host, name);
          HOVER_FRACTIONS.forEach((fraction, step) => {
            moveTo(fixture, LINE_CHART_REFERENCE_BY_NAME[name], fraction);
            fixture.detectChanges();
            fixture.detectChanges(); // the box is placed after it has been measured
            expectHoverMatches(fixture, name, step);
          });
        });
      }

      // Same chart instance, changed inputs: the result must equal a fresh render of the target case.
      for (const [from, to] of [
        ['basic', 'resized'], ['resized', 'basic'],
        ['basic', 'axisIdB'], ['axisIdB', 'basic'],
        ['basic', 'hiddenAxes'], ['hiddenAxes', 'basic'],
        ['dualAxis', 'basic'], ['twoLeftAxes', 'basic'], ['basic', 'noAxes'],
        ['basic', 'newData'],
      ]) {
        it(`${from} -> ${to}: follows the change`, async () => {
          const fixture = await render(host, from);
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectMatchesReference(fixture, to);
        });
      }

      for (const to of ['resized', 'newData']) {
        it(`basic -> ${to}: an open tooltip follows without moving the mouse`, async () => {
          const fixture = await render(host, 'basic');
          moveTo(fixture, LINE_CHART_REFERENCE_BY_NAME['basic'], HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectHoverMatches(fixture, to, 2);
        });

        it(`basic -> ${to}: hovering the same row again shows the new values`, async () => {
          const fixture = await render(host, 'basic');
          moveTo(fixture, LINE_CHART_REFERENCE_BY_NAME['basic'], HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          moveTo(fixture, LINE_CHART_REFERENCE_BY_NAME[to], HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          expectHoverMatches(fixture, to, 2);
        });
      }
    });
  }
});

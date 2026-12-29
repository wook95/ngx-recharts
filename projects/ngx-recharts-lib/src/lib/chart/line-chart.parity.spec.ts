import { Component, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HOVER_FRACTIONS, LINE_CHART_CASES, ParityCase } from '../../../testing/parity/line-chart.cases';
import { LINE_CHART_REFERENCE } from '../../../testing/parity/line-chart.reference';
import { LineComponent } from '../cartesian/line.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { ResponsiveContainerComponent } from '../component/responsive-container.component';
import { TooltipComponent } from '../component/tooltip.component';
import { LineChartComponent } from './line-chart.component';

const TOLERANCE = 1;

const CHART = `
  <ngx-line-chart [data]="c().data" [width]="c().width" [height]="c().height" [margin]="c().margin">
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
type Point = [number, number];

async function settle(fixture: ComponentFixture<Host>) {
  fixture.detectChanges();
  await fixture.whenStable();
  // ResizeObserver delivers after layout, one frame later.
  await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

async function render(host: typeof FixedHost, name: string) {
  const fixture = TestBed.createComponent(host);
  fixture.componentInstance.name.set(name);
  await settle(fixture);
  return fixture;
}

const query = (root: Element, selector: string) => Array.from(root.querySelectorAll<SVGGraphicsElement>(selector));
const svgOf = (fixture: ComponentFixture<Host>) =>
  (fixture.nativeElement as HTMLElement).querySelector<SVGSVGElement>('svg')!;
const attr = (el: Element, key: string) => Number(el.getAttribute(key));

/** Position inside the svg after all parent transforms, which is what recharts writes directly. */
function absolute(el: SVGGraphicsElement, x: number, y: number): Point {
  const matrix = el.ownerSVGElement!.getScreenCTM()!.inverse().multiply(el.getScreenCTM()!);
  const point = new DOMPoint(x, y).matrixTransform(matrix);
  return [point.x, point.y];
}

/** Splits a path of straight lines into its connected runs of points. */
function segments(d: string, toAbsolute: (x: number, y: number) => Point = (x, y) => [x, y]): Point[][] {
  return d.split('M').filter(Boolean).map(run =>
    run.replace('Z', '').split('L').map(pair => {
      const [x, y] = pair.split(',').map(Number);
      return toAbsolute(x, y);
    })
  );
}

function expectClose(actual: unknown, expected: unknown, what: string) {
  if (Array.isArray(expected)) {
    const list = actual as unknown[];
    expect(list?.length).withContext(`${what} count`).toBe(expected.length);
    expected.forEach((e, i) => expectClose(list?.[i], e, `${what}[${i}]`));
  } else if (typeof expected === 'number') {
    expect(Math.abs((actual as number) - expected) <= TOLERANCE)
      .withContext(`${what}: expected ${expected}, got ${actual}`).toBeTrue();
  } else {
    expect(actual).withContext(what).toEqual(expected);
  }
}

function measureAxes(svg: SVGSVGElement, selector: string, along: 0 | 1) {
  return query(svg, selector)
    .filter(axis => axis.querySelector('.recharts-cartesian-axis-line'))
    .map(axis => {
      const line = axis.querySelector<SVGGraphicsElement>('.recharts-cartesian-axis-line')!;
      return {
        line: [
          ...absolute(line, attr(line, 'x1'), attr(line, 'y1')),
          ...absolute(line, attr(line, 'x2'), attr(line, 'y2')),
        ],
        ticks: query(axis, '.recharts-cartesian-axis-tick').map(tick => ({
          value: tick.textContent!.trim(),
          at: absolute(tick, 0, 0)[along],
        })),
      };
    });
}

function expectMatchesReference(fixture: ComponentFixture<Host>, name: string) {
  const reference = (LINE_CHART_REFERENCE as Record<string, any>)[name];
  const svg = svgOf(fixture);

  const plot = query(svg, 'g > rect')[0];
  const plotStart = absolute(plot, 0, 0);
  expectClose(
    [...plotStart, attr(plot, 'width'), attr(plot, 'height')],
    [reference.plot.x, reference.plot.y, reference.plot.width, reference.plot.height],
    `${name} plot`,
  );

  for (const [kind, selector, along] of [['xAxes', 'g[ngx-x-axis]', 0], ['yAxes', 'g[ngx-y-axis]', 1]] as const) {
    const axes = measureAxes(svg, selector, along);
    expect(axes.length).withContext(`${name} ${kind} count`).toBe(reference[kind].length);
    reference[kind].forEach((expected: any, i: number) => {
      expectClose(axes[i]?.line, expected.line, `${name} ${kind}[${i}] line`);
      expectClose(axes[i]?.ticks.map(t => t.value), expected.ticks.map((t: any) => t.value), `${name} ${kind}[${i}] tick value`);
      expectClose(axes[i]?.ticks.map(t => t.at), expected.ticks.map((t: any) => t.at), `${name} ${kind}[${i}] tick position`);
    });
  }

  const lines = query(svg, '.recharts-line-curve').map(path =>
    segments(path.getAttribute('d')!, (x, y) => absolute(path, x, y)));
  expectClose(lines, reference.lines.map((d: string) => segments(d)), `${name} lines`);

  const dots = query(svg, '.recharts-line-dot').map(dot => absolute(dot, attr(dot, 'cx'), attr(dot, 'cy')));
  expectClose(dots, reference.dots.flat(), `${name} dots`);
}

function moveTo(fixture: ComponentFixture<Host>, name: string, fraction: number) {
  const { plot } = (LINE_CHART_REFERENCE as Record<string, any>)[name];
  const svg = svgOf(fixture);
  const box = svg.getBoundingClientRect();
  svg.dispatchEvent(new MouseEvent('mousemove', {
    bubbles: true,
    clientX: box.left + plot.x + plot.width * fraction,
    clientY: box.top + plot.y + 50,
  }));
}

function expectHoverMatches(fixture: ComponentFixture<Host>, name: string, step: number) {
  const reference = (LINE_CHART_REFERENCE as Record<string, any>)[name].hover[step];
  const what = `${name} hover ${HOVER_FRACTIONS[step]}`;
  const svg = svgOf(fixture);
  const tooltip = fixture.debugElement.query(By.directive(TooltipComponent)).componentInstance as TooltipComponent;

  expect(tooltip.shouldShow()).withContext(`${what} visible`).toBe(reference.visible);
  expect(tooltip.displayLabel()).withContext(`${what} label`).toBe(reference.label);
  expect(tooltip.filteredPayload().map(p => [p.name, p.value])).withContext(`${what} items`).toEqual(reference.items);

  if (reference.visible) {
    const box = tooltip['elementRef'].nativeElement.querySelector('.recharts-default-tooltip') as HTMLElement;
    const text = box.textContent!.replace(/\s+/g, '');
    expect(text).withContext(`${what} text`)
      .toBe(reference.label + reference.items.map(([key, value]: [string, number]) => `${key}:${value}`).join(''));

    // Fonts differ, so compare the edges that face the pointer.
    const chart = svg.getBoundingClientRect();
    const rect = box.getBoundingClientRect();
    const pointer = segments(reference.cursor)[0][0][0];
    const facing = (left: number, right: number) => (left > pointer ? left : right);
    expectClose(
      [facing(rect.left - chart.left, rect.right - chart.left), rect.top - chart.top],
      [facing(reference.box.x, reference.box.x + reference.box.width), reference.box.y],
      `${what} box`,
    );
  }

  const cursor = query(svg, '.recharts-cursor')[0];
  expectClose(
    cursor && [[attr(cursor, 'x1'), attr(cursor, 'y1')], [attr(cursor, 'x2'), attr(cursor, 'y2')]],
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
    const plot = query(svg, 'g > rect')[0];

    expect(line.getAttribute('clip-path')).toBe(`url(#${clip.parentElement!.id})`);
    // A clip path uses the coordinates of the element it is applied to.
    expectClose(absolute(line, attr(clip, 'x'), attr(clip, 'y')), absolute(plot, 0, 0), 'clip start');
    expectClose([attr(clip, 'width'), attr(clip, 'height')], [attr(plot, 'width'), attr(plot, 'height')], 'clip size');
  });
});

describe('LineChart parity with recharts 3.3.0', () => {
  let now = 0;
  const noTransitions = document.createElement('style');
  noTransitions.textContent = '* { transition: none !important; }';

  // The tooltip box slides to its place, measure where it ends up.
  beforeAll(() => document.head.append(noTransitions));
  afterAll(() => noTransitions.remove());

  beforeEach(() => {
    // The container ignores mouse moves closer than 16ms apart.
    now = Date.now();
    spyOn(Date, 'now').and.callFake(() => (now += 100));
  });

  for (const [label, host] of [['fixed size', FixedHost], ['ResponsiveContainer', ResponsiveHost]] as const) {
    describe(label, () => {
      for (const name of Object.keys(LINE_CHART_CASES)) {
        it(`${name}: plot, axes and lines`, async () => {
          expectMatchesReference(await render(host, name), name);
        });

        it(`${name}: hover`, async () => {
          const fixture = await render(host, name);
          HOVER_FRACTIONS.forEach((fraction, step) => {
            moveTo(fixture, name, fraction);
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
          moveTo(fixture, 'basic', HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectHoverMatches(fixture, to, 2);
        });

        it(`basic -> ${to}: hovering the same row again shows the new values`, async () => {
          const fixture = await render(host, 'basic');
          moveTo(fixture, 'basic', HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          moveTo(fixture, to, HOVER_FRACTIONS[2]);
          fixture.detectChanges();
          expectHoverMatches(fixture, to, 2);
        });
      }
    });
  }
});

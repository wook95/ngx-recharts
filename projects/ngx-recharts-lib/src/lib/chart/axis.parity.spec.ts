import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AXIS_CASES, AXIS_CSS, AxisParityCase } from '../../../testing/parity/axis.cases';
import { AXIS_REFERENCE } from '../../../testing/parity/axis.reference';
import { absolute, attr, expectClose, expectPlotAndAxes, pathPoints, query, settle, svgOf } from '../../../testing/parity/measure';
import { BarComponent } from '../cartesian/bar.component';
import { CartesianGridComponent } from '../cartesian/cartesian-grid.component';
import { LineComponent } from '../cartesian/line.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { BarChartComponent } from './bar-chart.component';
import { LineChartComponent } from './line-chart.component';

const axis = (name: 'x' | 'y', type: string, orientation: string) => `
  <svg:g ngx-${name}-axis [dataKey]="${name}().dataKey ?? ''" [type]="${name}().type ?? '${type}'" [orientation]="${name}().orientation ?? '${orientation}'"
    [hide]="${name}().hide ?? false" [reversed]="${name}().reversed ?? false" [domain]="${name}().domain" [allowDataOverflow]="${name}().allowDataOverflow ?? false" [scale]="${name}().scale ?? 'auto'"
    [ticks]="${name}().ticks" [tickCount]="${name}().tickCount ?? 5" [tickFormatter]="${name}().tickFormatter" [unit]="${name}().unit"
    [interval]="${name}().interval ?? 'preserveEnd'" [minTickGap]="${name}().minTickGap ?? 5" [angle]="${name}().angle ?? 0"
    [mirror]="${name}().mirror ?? false" [tickSize]="${name}().tickSize ?? 6" [tickMargin]="${name}().tickMargin ?? 2" [tick]="${name}().tick ?? true"
    [tickLine]="${name}().tickLine ?? true"></svg:g>`;
const COMMON = '[data]="c().data" [width]="c().width" [height]="c().height" [layout]="c().layout ?? \'horizontal\'"';
const PARTS = `
  <svg:g ngx-cartesian-grid [horizontal]="c().grid?.['horizontal'] ?? true" [vertical]="c().grid?.['vertical'] ?? true"
    [syncWithTicks]="c().grid?.['syncWithTicks'] ?? false"></svg:g>
  ${axis('x', 'category', 'bottom')}${axis('y', 'number', 'left').replace('ngx-y-axis', 'ngx-y-axis [width]="y().width ?? 60"')}`;

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BarChartComponent, LineChartComponent, BarComponent, LineComponent, CartesianGridComponent, XAxisComponent, YAxisComponent],
  template: `
    <div>
      @if (c().chart === 'bar') {
        <ngx-bar-chart ${COMMON}>${PARTS}<svg:g ngx-bar [dataKey]="c().dataKey!"></svg:g></ngx-bar-chart>
      } @else {
        <ngx-line-chart ${COMMON}>${PARTS}<svg:g ngx-line [dataKey]="c().dataKey!"></svg:g></ngx-line-chart>
      }
    </div>`,
})
class Host {
  name = signal('crowded');
  c = computed<AxisParityCase>(() => AXIS_CASES[this.name()]);
  x = computed<any>(() => this.c().xAxis);
  y = computed<any>(() => this.c().yAxis);
}

const REFERENCE: Record<string, any> = AXIS_REFERENCE;

const css = document.createElement('style');

async function render(name: string) {
  css.textContent = AXIS_CSS + (AXIS_CASES[name].css ?? '');
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.name.set(name);
  await settle(fixture);
  return fixture;
}

function expectMatchesReference(svg: SVGSVGElement, name: string) {
  const reference = REFERENCE[name];
  expectPlotAndAxes(svg, reference, name);

  const box = svg.getBoundingClientRect();
  const texts = query(svg, '.recharts-cartesian-axis-tick-value').map(text => {
    const { left, top, right, bottom } = text.getBoundingClientRect();
    return [left - box.left, top - box.top, right - box.left, bottom - box.top];
  });
  expectClose(texts, reference.texts, `${name} texts`);

  const grid = (['horizontal', 'vertical'] as const).map(direction =>
    query(svg, `line.recharts-cartesian-grid-${direction}`)
      .map(line => absolute(line, attr(line, 'x1'), attr(line, 'y1'))[direction === 'vertical' ? 0 : 1])
      .sort((a, b) => a - b));
  expectClose(grid, reference.grid, `${name} grid`);

  // A line without any point may leave an empty path, which nobody sees
  const lines = query(svg, '.recharts-line-curve').filter(path => path.getAttribute('d'))
    .map(path => pathPoints(path.getAttribute('d')!, (x, y) => absolute(path, x, y)));
  expectClose(lines, reference.lines.filter(Boolean).map((d: string) => pathPoints(d)), `${name} lines`);
  const bars = query(svg, 'g[ngx-bar]')
    .map(group => query(group, '.recharts-bar-rectangle').map(rect =>
      [...absolute(rect, attr(rect, 'x'), attr(rect, 'y')), attr(rect, 'width'), attr(rect, 'height')]))
    .filter(rects => rects.length > 0);
  expectClose(bars, reference.bars, `${name} bars`);
}

// recharts 3.3.0 puts the ticks of scale="band" 2px behind the start of the band, away from their points
@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LineChartComponent, LineComponent, XAxisComponent],
  template: `<ngx-line-chart [data]="data" [width]="600" [height]="300">
    <svg:g ngx-x-axis dataKey="name" scale="band"></svg:g><svg:g ngx-line dataKey="a"></svg:g></ngx-line-chart>`,
})
class BandHost { data = [{ name: 'A', a: 1 }, { name: 'B', a: 3 }, { name: 'C', a: 2 }]; }

describe('Line chart with scale="band"', () => {
  it('puts every tick under its point in the middle of the band', async () => {
    const fixture = TestBed.createComponent(BandHost);
    await settle(fixture);
    const svg = svgOf(fixture);
    const dots = query(svg, '.recharts-line-dot').map(dot => absolute(dot, attr(dot, 'cx'), 0)[0]);
    expectClose(dots, [103.3, 300, 496.7], 'dots');
    expectClose(query(svg, '.recharts-cartesian-axis-tick').map(tick => absolute(tick, 0, 0)[0]), dots, 'ticks');
  });
});

describe('Axis and grid parity with recharts 3.3.0', () => {
  beforeEach(() => document.head.append(css));
  afterEach(() => css.remove());

  for (const name of Object.keys(AXIS_CASES)) {
    it(name, async () => {
      expectMatchesReference(svgOf(await render(name)), name);
    });
  }

  for (const [from, to] of [['crowded', 'wideChart'], ['wideChart', 'narrowChart'], ['crowded', 'formatted'], ['linear', 'sqrt'], ['log', 'crowded'], ['crowded', 'vertical']]) {
    it(`${from} -> ${to}: follows the change`, async () => {
      const fixture = await render(from);
      fixture.componentInstance.name.set(to);
      await settle(fixture);
      expectMatchesReference(svgOf(fixture), to);
    });
  }
});

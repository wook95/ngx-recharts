import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AXIS_CASES, AXIS_FONT, AxisParityCase } from '../../../testing/parity/axis.cases';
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
    [hide]="${name}().hide ?? false" [reversed]="${name}().reversed ?? false" [domain]="${name}().domain" [scale]="${name}().scale ?? 'auto'"
    [ticks]="${name}().ticks" [tickCount]="${name}().tickCount ?? 5" [tickFormatter]="${name}().tickFormatter" [unit]="${name}().unit"
    [interval]="${name}().interval ?? 'preserveEnd'" [minTickGap]="${name}().minTickGap ?? 5" [angle]="${name}().angle ?? 0"></svg:g>`;
const COMMON = '[data]="c().data" [width]="c().width" [height]="c().height" [layout]="c().layout ?? \'horizontal\'"';
const PARTS = `
  <svg:g ngx-cartesian-grid [horizontal]="c().grid?.['horizontal'] ?? true" [vertical]="c().grid?.['vertical'] ?? true"
    [syncWithTicks]="c().grid?.['syncWithTicks'] ?? false"></svg:g>
  ${axis('x', 'category', 'bottom')}${axis('y', 'number', 'left')}`;

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BarChartComponent, LineChartComponent, BarComponent, LineComponent, CartesianGridComponent, XAxisComponent, YAxisComponent],
  template: `
    <div style="font: ${AXIS_FONT}">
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

async function render(name: string) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.name.set(name);
  await settle(fixture);
  return fixture;
}

function expectMatchesReference(svg: SVGSVGElement, name: string) {
  const reference = REFERENCE[name];
  expectPlotAndAxes(svg, reference, name);

  const grid = (['horizontal', 'vertical'] as const).map(direction =>
    query(svg, `line.recharts-cartesian-grid-${direction}`)
      .map(line => absolute(line, attr(line, 'x1'), attr(line, 'y1'))[direction === 'vertical' ? 0 : 1])
      .sort((a, b) => a - b));
  expectClose(grid, reference.grid, `${name} grid`);

  const lines = query(svg, '.recharts-line-curve').map(path => pathPoints(path.getAttribute('d')!, (x, y) => absolute(path, x, y)));
  expectClose(lines, reference.lines.map((d: string) => pathPoints(d)), `${name} lines`);
  const bars = query(svg, 'g[ngx-bar]')
    .map(group => query(group, '.recharts-bar-rectangle').map(rect =>
      [...absolute(rect, attr(rect, 'x'), attr(rect, 'y')), attr(rect, 'width'), attr(rect, 'height')]))
    .filter(rects => rects.length > 0);
  expectClose(bars, reference.bars, `${name} bars`);
}

describe('Axis and grid parity with recharts 3.3.0', () => {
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

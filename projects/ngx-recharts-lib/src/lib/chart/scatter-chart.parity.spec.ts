import { ApplicationRef, Component, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SCATTER_CHART_CASES, HOVERS_CUT_BY_RECHARTS, ScatterParityCase } from '../../../testing/parity/scatter-chart.cases';
import { SCATTER_CHART_REFERENCE } from '../../../testing/parity/scatter-chart.reference';
import {
  absolute, expectClose, expectPlotAndAxes, expectTooltipMatches, measureSymbols, pathPoints, query, settle, svgOf,
  useParityEnvironment,
} from '../../../testing/parity/measure';
import { ScatterComponent } from '../cartesian/scatter.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { ZAxisComponent } from '../cartesian/z-axis.component';
import { ResponsiveContainerComponent } from '../component/responsive-container.component';
import { TooltipComponent } from '../component/tooltip.component';
import { ScatterChartComponent } from './scatter-chart.component';

const CHART = `
  <ngx-scatter-chart [tooltip]="{}" [data]="c().data ?? []" [width]="c().width" [height]="c().height" [margin]="c().margin" [tooltip]="tooltip()">
    @for (a of c().xAxes; track $index) {
      <svg:g ngx-x-axis [xAxisId]="$any(a.id ?? 0)" [dataKey]="a.dataKey!" [type]="a.type ?? 'category'" [domain]="a.domain"
        [reversed]="a.reversed ?? false" [unit]="a.unit" [name]="a.name"></svg:g>
    }
    @for (a of c().yAxes; track $index) {
      <svg:g ngx-y-axis [yAxisId]="$any(a.id ?? 0)" [dataKey]="a.dataKey!" [type]="a.type ?? 'number'" [orientation]="$any(a.orientation ?? 'left')"
        [domain]="a.domain" [reversed]="a.reversed ?? false" [unit]="a.unit" [name]="a.name"></svg:g>
    }
    @for (a of c().zAxes ?? []; track $index) {
      <svg:g ngx-z-axis [zAxisId]="$any(a.id ?? 0)" [dataKey]="a.dataKey" [type]="a.type ?? 'number'" [range]="a.range ?? [64, 64]" [domain]="$any(a.domain)"
        [name]="a.name ?? ''" [unit]="a.unit ?? ''"></svg:g>
    }
    @for (s of c().scatters; track $index) {
      <svg:g ngx-scatter [data]="s.data ?? []" [dataKey]="s.dataKey ?? ''" [name]="s.name ?? ''" [xAxisId]="$any(s.xAxisId ?? 0)" [yAxisId]="$any(s.yAxisId ?? 0)"
        [zAxisId]="$any(s.zAxisId ?? 0)" [line]="s.line ?? false" [lineType]="s.lineType ?? 'joint'" [lineJointType]="s.lineJointType ?? 'linear'"
        [shape]="s.shape ?? 'circle'" [hide]="s.hide ?? false"></svg:g>
    }
  </ngx-scatter-chart>`;

const IMPORTS = [ScatterChartComponent, ScatterComponent, XAxisComponent, YAxisComponent, ZAxisComponent, ResponsiveContainerComponent];

@Component({ standalone: true, imports: IMPORTS, template: CHART })
class FixedHost {
  name = signal('ownData');
  tooltip = signal({});
  /** Replaces the points of the case */
  points = signal<{ x: number; y: number }[] | undefined>(undefined);
  c = computed<ScatterParityCase>(() => {
    const [parityCase, data] = [SCATTER_CHART_CASES[this.name()], this.points()];
    return data ? { ...parityCase, scatters: [{ data }] } : parityCase;
  });
}

@Component({
  standalone: true,
  imports: IMPORTS,
  template: `<ngx-responsive-container [width]="c().width" [height]="c().height">${CHART}</ngx-responsive-container>`,
})
class ResponsiveHost extends FixedHost {}

type Host = FixedHost;
const REFERENCE: Record<string, any> = SCATTER_CHART_REFERENCE;

async function render(host: typeof FixedHost, name: string) {
  const fixture = TestBed.createComponent(host);
  fixture.componentInstance.name.set(name);
  await settle(fixture);
  return fixture;
}

function expectMatchesReference(fixture: ComponentFixture<Host>, name: string) {
  const svg = svgOf(fixture);
  expectPlotAndAxes(svg, REFERENCE[name], name);
  expectClose(measureSymbols(svg).filter(list => list.length), REFERENCE[name].symbols, `${name} symbols`);
  const lines = query(svg, 'g[ngx-scatter] g[ngx-curve] path')
    .map(path => pathPoints(path.getAttribute('d')!, (x, y) => absolute(path, x, y)));
  expectClose(lines, REFERENCE[name].lines.map((d: string) => pathPoints(d)), `${name} lines`);
}

/** Moves the pointer to the center of a symbol, where the one drawn last is on top */
function hoverSymbol(fixture: ComponentFixture<Host>, name: string, step: number): SVGGraphicsElement {
  const [x, y] = REFERENCE[name].symbols.flat()[step];
  const svg = svgOf(fixture);
  const paths = query(svg, 'g[ngx-symbols] path') as unknown as SVGPathElement[];
  const target = paths.reverse().find(path => {
    const [left, top] = absolute(path, 0, 0);
    return path.isPointInFill(new DOMPoint(x - left, y - top));
  });
  if (!target) throw new Error(`${name}: no symbol at ${x},${y}`);
  const box = svg.getBoundingClientRect();
  const at = { clientX: box.left + x, clientY: box.top + y };
  target.dispatchEvent(new MouseEvent('mouseenter', at));
  target.dispatchEvent(new MouseEvent('mousemove', { ...at, bubbles: true }));
  fixture.detectChanges();
  fixture.detectChanges(); // the box is placed after it has been measured
  return target;
}

const tooltipOf = (fixture: ComponentFixture<Host>) =>
  fixture.debugElement.query(By.directive(TooltipComponent)).componentInstance as TooltipComponent;

function expectHoverMatches(fixture: ComponentFixture<Host>, name: string, step: number) {
  const reference = REFERENCE[name].hover[step];
  const what = `${name} hover ${step}`;
  const svg = svgOf(fixture);
  expectTooltipMatches(svg, tooltipOf(fixture), reference, what);

  // M x,top v height M left,y h width
  const numbers = (d: string) => (d.match(/[\d.-]+/g) ?? []).map(Number);
  const cursor = query(svg, '.recharts-cursor')[0];
  const [x, top, height, left, y, width] = numbers(cursor?.getAttribute('d') ?? '');
  expectClose(
    cursor && [...absolute(cursor, x, top), height, ...absolute(cursor, left, y), width],
    numbers(reference.cursor),
    `${what} cursor`,
  );
}

describe('ScatterChart parity with recharts 3.3.0', () => {
  useParityEnvironment();

  for (const [label, host] of [['fixed size', FixedHost], ['ResponsiveContainer', ResponsiveHost]] as const) {
    describe(label, () => {
      for (const name of Object.keys(SCATTER_CHART_CASES)) {
        it(`${name}: plot, axes and symbols`, async () => {
          expectMatchesReference(await render(host, name), name);
        });

        it(`${name}: hover`, async () => {
          const fixture = await render(host, name);
          REFERENCE[name].hover.forEach((_: unknown, step: number) => {
            if (HOVERS_CUT_BY_RECHARTS[name]?.includes(step)) return;
            hoverSymbol(fixture, name, step);
            expectHoverMatches(fixture, name, step);
          });
        });
      }

      it('mixedData: hover shows the values of the hovered point', async () => {
        const fixture = await render(host, 'mixedData');
        hoverSymbol(fixture, 'mixedData', 2);
        hoverSymbol(fixture, 'mixedData', 3);
        expect(tooltipOf(fixture).filteredPayload().map(p => p.value)).toEqual([140, 250]);
      });

      it('hiding the hovered scatter ends the hover for good', async () => {
        const fixture = await render(host, 'twoSeries');
        hoverSymbol(fixture, 'twoSeries', 5);
        expect(tooltipOf(fixture).shouldShow()).toBeTrue();
        fixture.componentInstance.name.set('hidden');
        await settle(fixture);
        expect(tooltipOf(fixture).shouldShow()).toBeFalse();
        fixture.componentInstance.name.set('twoSeries');
        await settle(fixture);
        expect(tooltipOf(fixture).shouldShow()).toBeFalse();
      });

      it('places the tooltip without endless change detection when it is not animated', async () => {
        const fixture = await render(host, 'ownData');
        fixture.componentInstance.tooltip.set({ isAnimationActive: false });
        fixture.componentInstance.points.set(Array.from({ length: 25 }, (_, k) => ({ x: (k * 37) % 101, y: (k * 53) % 97 })));
        await settle(fixture);
        fixture.autoDetectChanges();
        const app = TestBed.inject(ApplicationRef);
        const symbols = query(svgOf(fixture), 'g[ngx-symbols] path');
        expect(symbols.length).toBe(25);
        for (const symbol of symbols) {
          symbol.dispatchEvent(new MouseEvent('mouseenter'));
          expect(() => app.tick()).not.toThrow();
          symbol.dispatchEvent(new MouseEvent('mouseleave'));
        }
      });

      it('shows no tooltip next to the symbols', async () => {
        const fixture = await render(host, 'ownData');
        const symbol = hoverSymbol(fixture, 'ownData', 0);
        expect(tooltipOf(fixture).shouldShow()).toBeTrue();
        symbol.dispatchEvent(new MouseEvent('mouseleave'));
        const box = svgOf(fixture).getBoundingClientRect();
        svgOf(fixture).dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: box.left + 300, clientY: box.top + 40 }));
        fixture.detectChanges();
        expect(tooltipOf(fixture).shouldShow()).toBeFalse();
        expect(query(svgOf(fixture), '.recharts-cursor').length).toBe(0);
      });

      // Same chart instance, changed inputs: the result must equal a fresh render of the target case.
      for (const [from, to] of [
        ['ownData', 'resized'], ['resized', 'ownData'], ['ownData', 'newData'], ['ownData', 'twoSeries'], ['twoSeries', 'hidden'],
        ['ownData', 'sized'], ['sized', 'ownData'], ['sized', 'sizedDomain'], ['ownData', 'categoryX'], ['joint', 'fitting'], ['ownData', 'chartData'],
      ]) {
        it(`${from} -> ${to}: follows the change`, async () => {
          const fixture = await render(host, from);
          fixture.componentInstance.name.set(to);
          await settle(fixture);
          expectMatchesReference(fixture, to);
        });
      }
    });
  }
});

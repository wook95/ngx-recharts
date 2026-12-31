import { Component, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AreaComponent } from '../cartesian/area.component';
import { BarComponent } from '../cartesian/bar.component';
import { CartesianGridComponent } from '../cartesian/cartesian-grid.component';
import { LineComponent } from '../cartesian/line.component';
import { ReferenceLineComponent } from '../cartesian/reference-line.component';
import { ScatterComponent } from '../cartesian/scatter.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { AreaChartComponent } from './area-chart.component';
import { BarChartComponent } from './bar-chart.component';
import { LineChartComponent } from './line-chart.component';
import { ComposedChartComponent } from './composed-chart.component';
import { ScatterChartComponent } from './scatter-chart.component';

// 97 forces the axis to round up to 100, so items that ignore the axis end up in the wrong place.
const DATA = [{ month: 'Jan', v: 97, w: 25 }, { month: 'Feb', v: 50, w: 75 }, { month: 'Mar', v: 25, w: 50 }];
const imports = [
  AreaChartComponent, BarChartComponent, ComposedChartComponent, ScatterChartComponent, AreaComponent, BarComponent,
  LineChartComponent, LineComponent, ScatterComponent, XAxisComponent, YAxisComponent, CartesianGridComponent, ReferenceLineComponent,
];

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-cartesian-grid></svg:g>
    <svg:g ngx-x-axis dataKey="month"></svg:g><svg:g ngx-y-axis></svg:g>
    <svg:g ngx-bar dataKey="v"></svg:g>
    <svg:g ngx-reference-line [y]="50"></svg:g>
  </ngx-bar-chart>` })
class BarHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-area-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="month"></svg:g><svg:g ngx-y-axis></svg:g>
    <svg:g ngx-area dataKey="v" [dot]="true"></svg:g>
  </ngx-area-chart>` })
class AreaHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-composed-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="month"></svg:g><svg:g ngx-y-axis></svg:g>
    <svg:g ngx-bar dataKey="v"></svg:g><svg:g ngx-line dataKey="w"></svg:g>
  </ngx-composed-chart>` })
class ComposedHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="at" type="number"></svg:g><svg:g ngx-bar dataKey="v"></svg:g>
  </ngx-bar-chart>` })
class NumberXBarHost { data = [{ at: 1, v: 5 }, { at: null, v: 6 }, { at: 2, v: 7 }, { at: 4, v: 8 }]; }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="month"></svg:g>
    <svg:g ngx-bar dataKey="v" [stackId]="1"></svg:g><svg:g ngx-bar dataKey="w" stackId="1" [data]="own"></svg:g>
  </ngx-bar-chart>` })
class RepeatedNamesHost {
  data = [{ month: 'A', v: 40 }, { month: 'B', v: 30 }, { month: 'A', v: 10 }];
  own = [{ month: 'B', w: 5 }];
}

@Component({ standalone: true, imports, template: `
  <ngx-scatter-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="v" type="number"></svg:g><svg:g ngx-y-axis dataKey="w" type="number"></svg:g>
    <svg:g ngx-scatter [data]="data" [dataKey]="{ x: 'v', y: 'w' }"></svg:g>
  </ngx-scatter-chart>` })
class ScatterHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-line-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400" yDomainMode="independent">
    <svg:g ngx-y-axis dataKey="v"></svg:g>
    <svg:g ngx-line dataKey="v"></svg:g><svg:g ngx-line dataKey="small"></svg:g>
  </ngx-line-chart>` })
class IndependentHost { data = DATA.map(row => ({ ...row, small: row.w / 1000 })); }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="month" [padding]="{ left: 60, right: 60 }" [reversed]="true"></svg:g>
    <svg:g ngx-bar dataKey="v"></svg:g>
  </ngx-bar-chart>` })
class ReversedBarHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-composed-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-y-axis type="category" dataKey="month"></svg:g>
    <svg:g ngx-line dataKey="v"></svg:g><svg:g ngx-bar dataKey="v"></svg:g>
  </ngx-composed-chart>` })
class CategoryYHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-line-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400" yDomainMode="independent">
    <svg:g ngx-line dataKey="v" [data]="own"></svg:g>
  </ngx-line-chart>` })
class IndependentOwnDataHost { data = DATA; own = DATA.map(row => ({ ...row, v: row.v * 100 })); }

@Component({ standalone: true, imports, template: `
  <ngx-area-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-area dataKey="v" [data]="own" [dot]="true"></svg:g>
  </ngx-area-chart>` })
class LongAreaHost { data = DATA; own = [...DATA, { month: 'Apr', v: 10, w: 1 }, { month: 'May', v: 20, w: 1 }]; }

@Component({ standalone: true, imports, template: `
  <ngx-composed-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="month"></svg:g>
    <svg:g ngx-bar dataKey="v"></svg:g><svg:g ngx-line dataKey="v" [data]="own"></svg:g>
  </ngx-composed-chart>` })
class ShortAxisHost { data = DATA; own = DATA.slice(1); }

@Component({ standalone: true, imports, template: `
  <ngx-line-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-line dataKey="v" [dot]="false"></svg:g>
  </ngx-line-chart>` })
class SinglePointHost { data = DATA.slice(0, 1); }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400" yDomainMode="independent">
    <svg:g ngx-y-axis dataKey="v"></svg:g>
    <svg:g ngx-bar dataKey="v" stackId="s"></svg:g><svg:g ngx-bar dataKey="w" stackId="s"></svg:g>
    <svg:g ngx-bar dataKey="big"></svg:g>
  </ngx-bar-chart>` })
class IndependentStackHost { data = DATA.map(row => ({ ...row, big: row.v * 1000 })); }

@Component({ standalone: true, imports, template: `
  <ngx-composed-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="month"></svg:g><svg:g ngx-y-axis></svg:g>
    <svg:g ngx-bar dataKey="v" stackId="s"></svg:g><svg:g ngx-bar dataKey="w" stackId="s"></svg:g>
    <svg:g ngx-line dataKey="v"></svg:g>
  </ngx-composed-chart>` })
class ComposedStackHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-x-axis dataKey="month"></svg:g><svg:g ngx-y-axis></svg:g>
    <svg:g ngx-bar dataKey="v"></svg:g><svg:g ngx-bar dataKey="w" [data]="own"></svg:g>
  </ngx-bar-chart>` })
class OwnDataBarsHost { data = DATA; own = [{ month: 'Apr', w: 200 }, ...[...DATA].reverse()]; }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400" yDomainMode="independent" stackOffset="expand">
    <svg:g ngx-bar dataKey="v" stackId="s"></svg:g><svg:g ngx-bar dataKey="w" stackId="s"></svg:g>
    <svg:g ngx-bar dataKey="big"></svg:g>
  </ngx-bar-chart>` })
class IndependentExpandHost { data = DATA.map(row => ({ ...row, big: row.v * 1000 })); }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400">
    <svg:g ngx-bar dataKey="v"></svg:g><svg:g ngx-bar dataKey="w" [data]="own"></svg:g>
  </ngx-bar-chart>` })
class OwnDataNoAxisHost {
  data: Record<string, any>[] = DATA.map(({ month, v }) => ({ name: month, v }));
  own: Record<string, any>[] = [{ name: 'Apr', w: 7 }, ...[...DATA].reverse().map(({ month, w }) => ({ name: month, w }))];
}

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="[]" [width]="600" [height]="400"><svg:g ngx-bar dataKey="v" [data]="own"></svg:g></ngx-bar-chart>` })
class OwnDataWithoutNamesHost { own = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400" yDomainMode="independent" stackOffset="expand">
    <svg:g ngx-bar dataKey="v" stackId="s"></svg:g><svg:g ngx-bar dataKey="w" stackId="s"></svg:g>
    <svg:g ngx-bar dataKey="v"></svg:g>
  </ngx-bar-chart>` })
class IndependentSameKeyHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-bar-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400" stackOffset="expand">
    <svg:g ngx-y-axis type="category" dataKey="month"></svg:g>
    <svg:g ngx-bar dataKey="v" stackId="s"></svg:g><svg:g ngx-bar dataKey="w" stackId="s"></svg:g>
  </ngx-bar-chart>` })
class CategoryYExpandHost { data = DATA; }

@Component({ standalone: true, imports, template: `
  <ngx-area-chart [tooltip]="{}" [data]="data" [width]="600" [height]="400" yDomainMode="independent" stackOffset="silhouette">
    <svg:g ngx-area dataKey="v" stackId="s"></svg:g><svg:g ngx-area dataKey="w" stackId="s"></svg:g>
  </ngx-area-chart>` })
class IndependentSilhouetteHost { data = DATA; }

async function render(host: Type<unknown>) {
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const all = (selector: string) => Array.from(root.querySelectorAll(selector));
  const ticks = (axis: string, part: 0 | 1) => new Map(
    all(`g[${axis}] .recharts-cartesian-axis-tick`).map(tick => [
      tick.textContent!.trim(),
      Number(tick.getAttribute('transform')!.match(/-?[\d.]+/g)![part]),
    ]));
  return { fixture, all, x: ticks('ngx-x-axis', 0), y: ticks('ngx-y-axis', 1) };
}
const num = (el: Element, key: string) => Number(el.getAttribute(key));
function hoverAt(svg: Element, x: number) {
  const box = svg.getBoundingClientRect();
  svg.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: box.left + x, clientY: box.top + 100 }));
}
/** Reads a value off the axis, between its first and last tick */
function valueAt(ticks: Map<string, number>, value: number) {
  const [[from, start], [to, end]] = [[...ticks][0], [...ticks][ticks.size - 1]];
  return start + ((end - start) * (value - Number(from))) / (Number(to) - Number(from));
}
const bars = (all: (s: string) => Element[]) => all('g[ngx-bar] rect');

describe('Cartesian charts place values where their axes say', () => {
  it('bar chart: bars, grid and reference line', async () => {
    const { all, x, y } = await render(BarHost);
    const [, feb, mar] = bars(all);
    expect(num(feb, 'y')).toBeCloseTo(y.get('50')!, 0);
    expect(num(mar, 'y')).toBeCloseTo(y.get('25')!, 0);
    expect(num(feb, 'x') + num(feb, 'width') / 2).toBeCloseTo(x.get('Feb')!, 0);
    expect(all('.recharts-cartesian-grid-horizontal').map(line => num(line, 'y1'))).toEqual([...y.values()]);
    expect(num(all('.recharts-reference-line-line')[0], 'y1')).toBeCloseTo(y.get('50')!, 0);
  });

  it('area chart', async () => {
    const { all, x, y } = await render(AreaHost);
    const feb = all('.recharts-area-dot')[1];
    expect(num(feb, 'cy')).toBeCloseTo(y.get('50')!, 0);
    expect(num(feb, 'cx')).toBeCloseTo(x.get('Feb')!, 0);
  });

  it('composed chart: lines sit on the center of the bars', async () => {
    const { all, x, y } = await render(ComposedHost);
    const feb = bars(all)[1];
    const dot = all('.recharts-line-dot')[1];
    expect(num(feb, 'y')).toBeCloseTo(y.get('50')!, 0);
    expect(num(dot, 'cy')).toBeCloseTo(y.get('75')!, 0);
    expect(num(dot, 'cx')).toBeCloseTo(x.get('Feb')!, 0);
    expect(num(feb, 'x') + num(feb, 'width') / 2).toBeCloseTo(x.get('Feb')!, 0);
  });

  it('independent y domains: each line uses the full height, the axis follows its own data key', async () => {
    const { all, y } = await render(IndependentHost);
    const dots = all('.recharts-line-dot').map(dot => num(dot, 'cy'));
    expect(dots[1]).toBeCloseTo(y.get('50')!, 0);
    // 0.075 on a 0 to 0.08 domain
    expect(dots[4]).toBeLessThan(y.get('75')!);
  });

  it('bars follow padding and reversed of the x axis', async () => {
    const { all, x } = await render(ReversedBarHost);
    const centers = bars(all).map(bar => num(bar, 'x') + num(bar, 'width') / 2);
    ['Jan', 'Feb', 'Mar'].forEach((month, i) => expect(centers[i]).toBeCloseTo(x.get(month)!, 0));
    expect(centers[0]).toBeGreaterThan(centers[2]);
  });

  it('a category y axis does not break lines and bars', async () => {
    const { all } = await render(CategoryYHost);
    const values = [...all('.recharts-line-dot').map(d => num(d, 'cy')), ...bars(all).map(b => num(b, 'y'))];
    expect(values.length).toBe(6);
    expect(values.every(value => value >= 0 && value <= 400)).toBeTrue();
  });

  it('independent y domains use the rows of the line', async () => {
    const { all } = await render(IndependentOwnDataHost);
    const dots = all('.recharts-line-dot').map(dot => num(dot, 'cy'));
    expect(dots.length).toBe(3);
    expect(dots.every(cy => cy >= 0 && cy <= 400)).toBeTrue();
  });

  it('an area with more rows than the chart spreads over the whole width', async () => {
    const { all } = await render(LongAreaHost);
    const xs = all('.recharts-area-dot').map(dot => num(dot, 'cx'));
    expect(xs.length).toBe(5);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(new Set(xs).size).toBe(5);
  });

  it('bars without a place on the axis are not drawn', async () => {
    const { all } = await render(ShortAxisHost);
    const xs = bars(all).map(bar => num(bar, 'x'));
    expect(xs.length).toBe(2);
    expect(xs.every(x => x >= 0)).toBeTrue();
  });

  it('a single point stays visible without dots', async () => {
    const { all } = await render(SinglePointHost);
    expect(all('.recharts-line-dot').length).toBe(1);
  });

  it('independent y domains: a stack shares one scale, which the axis of its data key shows', async () => {
    const { all, y } = await render(IndependentStackHost);
    const [v, w, big] = [0, 3, 6].map(start => bars(all).slice(start, start + 3));
    v.forEach((bar, i) => expect(num(w[i], 'y') + num(w[i], 'height')).toBeCloseTo(num(bar, 'y'), 0));
    expect(num(v[1], 'y')).toBeCloseTo(valueAt(y, 50), 0);
    expect([...v, ...w, ...big].every(bar => num(bar, 'y') >= 0)).toBeTrue();
  });

  it('bars with their own data share the bands by category name', async () => {
    const { all, x, y } = await render(OwnDataBarsHost);
    expect([...x.keys()]).toEqual(['Jan', 'Feb', 'Mar', 'Apr']);
    const [jan, feb, mar, ownApr, ownMar, ownFeb, ownJan] = bars(all);
    for (const [name, plain, own] of [['Jan', jan, ownJan], ['Feb', feb, ownFeb], ['Mar', mar, ownMar]] as const) {
      expect((num(plain, 'x') + num(own, 'x') + num(own, 'width')) / 2).withContext(name).toBeCloseTo(x.get(name)!, -0.5);
    }
    expect(num(ownApr, 'y')).toBeCloseTo(valueAt(y, 200), 0);
  });

  it('independent y domains with expand: only the stack is expanded', async () => {
    const { all } = await render(IndependentExpandHost);
    expect(bars(all).length).toBe(9);
    expect(bars(all).every(bar => num(bar, 'y') >= 0)).toBeTrue();
  });

  it('bars with their own data: the tooltip shows the rows of the hovered band without an x axis', async () => {
    const { fixture, all } = await render(OwnDataNoAxisHost);
    hoverAt(all('svg')[0], 10);
    fixture.detectChanges();
    expect(all('.recharts-tooltip-item').map(item => item.textContent!.replace(/\s+/g, ''))).toEqual(['v:97', 'w:25']);
  });

  for (const [what, extra] of [['a row without a name', { name: null, w: 5 }], ['numbers and texts as names', { name: 1, w: 5 }]] as const) {
    it(`bars with their own data still go by name with ${what}`, async () => {
      const fixture = TestBed.createComponent(OwnDataNoAxisHost);
      fixture.componentInstance.data = [...fixture.componentInstance.data, { name: '1', v: 60 }];
      fixture.componentInstance.own = [...fixture.componentInstance.own, extra];
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      const all = (selector: string) => Array.from(root.querySelectorAll(selector));
      const [v, w] = all('g[ngx-bar]').map(group => Array.from(group.querySelectorAll('rect')));
      // Jan is first in the data of v and fourth in the data of w
      expect(num(w[3], 'x') - num(v[0], 'x')).toBeCloseTo(num(v[0], 'width') + 4, 0);

      const last = v[3].getBoundingClientRect();
      hoverAt(all('svg')[0], last.left - all('svg')[0].getBoundingClientRect().left + 1);
      fixture.detectChanges();
      expect(all('.recharts-tooltip-item').map(item => item.textContent!.replace(/\s+/g, '')))
        .toEqual(extra.name === 1 ? ['v:60', 'w:5'] : ['v:60']);
    });
  }

  it('bars with their own data keep their places when the rows have no names', async () => {
    const { all } = await render(OwnDataWithoutNamesHost);
    expect(new Set(bars(all).map(bar => num(bar, 'x'))).size).toBe(3);
  });

  it('independent y domains with expand: a plain bar may use the data key of a stacked one', async () => {
    const { all } = await render(IndependentSameKeyHost);
    expect(bars(all).length).toBe(9);
    expect(bars(all).every(bar => num(bar, 'y') >= 0)).toBeTrue();
  });

  it('expand fills the plot next to a category y axis', async () => {
    const { all } = await render(CategoryYExpandHost);
    const [v, w] = [bars(all)[0], bars(all)[3]];
    expect(num(v, 'height') + num(w, 'height')).toBeCloseTo(num(all('clipPath rect')[0], 'height'), -0.5);
  });

  it('independent y domains: stacked areas touch each other', async () => {
    const { fixture } = await render(IndependentSilhouetteHost);
    const [v, w] = fixture.debugElement.queryAll(By.directive(AreaComponent)).map(el => (el.componentInstance as AreaComponent).points());
    v.forEach((point, i) => expect(w[i].y0).toBeCloseTo(point.y!, 0));
  });

  it('composed chart: a line and a stack share the axis', async () => {
    const { all, y } = await render(ComposedStackHost);
    const top = bars(all)[4]; // Feb: 50 + 75
    expect(num(top, 'y')).toBeCloseTo(valueAt(y, 125), 0);
    expect(num(top, 'y')).toBeGreaterThanOrEqual(0);
    expect(num(all('.recharts-line-dot')[1], 'cy')).toBeCloseTo(num(bars(all)[1], 'y'), 0);
  });

  it('bars on a number axis keep their places when a row has none', async () => {
    // recharts 3.3.0 draws bars as wide as the chart here
    const { all, x } = await render(NumberXBarHost);
    const rects = bars(all);
    expect(rects.length).toBe(3);
    const step = (x.get('4')! - x.get('2')!) / 2;
    expect(num(rects[0], 'width')).toBe(Math.trunc(step * 0.8));
    expect(num(rects[2], 'x') - num(rects[0], 'x')).toBeCloseTo(3 * step, 0);
  });

  it('stacked bars with their own data keep every row of a repeated name', async () => {
    const { all } = await render(RepeatedNamesHost);
    const heights = bars(all).map(bar => num(bar, 'height'));
    expect(heights[0] / heights[2]).toBeCloseTo(4, 1);
    expect(heights[1] / heights[2]).toBeCloseTo(3, 1);
    // stackId 1 and '1' are the same stack
    expect(num(bars(all)[3], 'y') + heights[3]).toBeCloseTo(num(bars(all)[1], 'y'), 0);
  });

  it('a quick move out of the plot area closes the tooltip', async () => {
    const { fixture, all } = await render(ComposedHost);
    hoverAt(all('svg')[0], 300);
    hoverAt(all('svg')[0], 1);
    fixture.detectChanges();
    expect(all('.recharts-cursor').length).toBe(0);
  });

  it('tooltip rows have the color of their item', async () => {
    const { fixture, all } = await render(ComposedHost);
    hoverAt(all('svg')[0], 300);
    fixture.detectChanges();
    const colors = all('.recharts-tooltip-item').map(item => (item as unknown as HTMLElement).style.color);
    const bar = document.createElement('i');
    bar.style.color = bars(all)[0].getAttribute('fill')!;
    expect(colors[0]).toBe(bar.style.color);
    expect(colors[0]).not.toBe('');
  });

  it('scatter tooltip shows both values of the hovered point', async () => {
    const { fixture, all } = await render(ScatterHost);
    all('g[ngx-symbols] path')[1].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(all('.recharts-tooltip-item').map(item => item.textContent!.replace(/\s+/g, ''))).toEqual(['v:50', 'w:75']);
  });

  it('scatter chart', async () => {
    const { fixture, x, y } = await render(ScatterHost);
    const scatter = fixture.debugElement.query(el => el.name === 'g' && el.attributes['ngx-scatter'] !== undefined)
      .componentInstance as ScatterComponent;
    const feb = scatter.scatterPoints()[1];
    expect(feb.x).toBeCloseTo(x.get('50')!, 0);
    // Ticks go in steps of 20 here, 75 is three quarters of the way from 60 to 80
    expect(feb.y).toBeCloseTo(y.get('60')! + (y.get('80')! - y.get('60')!) * 0.75, 0);
  });
});

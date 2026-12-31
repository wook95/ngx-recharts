import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TooltipComponent } from '../component/tooltip.component';
import { LineComponent } from '../cartesian/line.component';
import { ScatterComponent } from '../cartesian/scatter.component';
import { XAxisComponent } from '../cartesian/x-axis.component';
import { YAxisComponent } from '../cartesian/y-axis.component';
import { PieComponent } from '../polar/pie.component';
import { LineChartComponent } from './line-chart.component';
import { PieChartComponent } from './pie-chart.component';
import { ScatterChartComponent } from './scatter-chart.component';

const INPUTS = '[active]="active()" [defaultIndex]="defaultIndex()" [trigger]="trigger()" [reverseDirection]="reverse()" [axisId]="axisId()" [isAnimationActive]="false"';

@Component({
  standalone: true,
  imports: [LineChartComponent, LineComponent, PieChartComponent, PieComponent, ScatterChartComponent, ScatterComponent, XAxisComponent, YAxisComponent, TooltipComponent],
  template: `
    <ngx-line-chart [data]="data" [width]="410" [height]="210" [layout]="layout()" [accessibilityLayer]="keys()">
      @if (layout() === 'vertical') { <svg:g ngx-x-axis type="number"></svg:g><svg:g ngx-y-axis type="category" dataKey="s"></svg:g> } @else { <svg:g ngx-x-axis dataKey="s" [reversed]="reversed()"></svg:g> }
      <svg:g ngx-line dataKey="a"></svg:g><ngx-tooltip ${INPUTS}></ngx-tooltip>
    </ngx-line-chart>
    <ngx-scatter-chart [data]="data" [width]="410" [height]="210"><svg:g ngx-x-axis type="number" dataKey="a"></svg:g><svg:g ngx-y-axis type="number" dataKey="b"></svg:g>
      <svg:g ngx-scatter></svg:g><ngx-tooltip ${INPUTS}></ngx-tooltip></ngx-scatter-chart>
    <ngx-pie-chart [width]="410" [height]="210"><svg:g ngx-pie [data]="data" dataKey="a" nameKey="s"></svg:g><ngx-tooltip ${INPUTS}></ngx-tooltip></ngx-pie-chart>`,
})
class Host {
  data = [{ s: 'Mon', a: 10, b: 4 }, { s: 'Tue', a: 20, b: 5 }, { s: 'Wed', a: 30, b: 6 }];
  layout = signal<'horizontal' | 'vertical'>('horizontal');
  keys = signal(true);
  reversed = signal(false);
  axisId = signal<string | number>(0);
  active = signal(false);
  defaultIndex = signal<number | undefined>(undefined);
  trigger = signal<'hover' | 'click'>('hover');
  reverse = signal<{ x?: boolean; y?: boolean }>({});
}

describe('Tooltip options and keys', () => {
  const setup = (change: (host: Host) => void = () => undefined) => {
    const fixture = TestBed.createComponent(Host);
    change(fixture.componentInstance);
    fixture.detectChanges();
    const chart = (kind: 'line' | 'scatter' | 'pie') => (fixture.nativeElement as HTMLElement).querySelector(`ngx-${kind}-chart`)!;
    const svg = (kind: 'line' | 'scatter' | 'pie') => chart(kind).querySelector('svg')!;
    const after = (act: () => void) => { act(); fixture.detectChanges(); fixture.detectChanges(); };
    return {
      fixture, svg,
      /** What the tooltip says, null without one */
      text: (kind: 'line' | 'scatter' | 'pie' = 'line') => {
        const box = chart(kind).querySelector<HTMLElement>('.tooltip-container .recharts-tooltip-wrapper');
        return box && getComputedStyle(box).display !== 'none' && box.textContent!.trim() ? box.textContent!.replace(/\s+/g, '') : null;
      },
      focus: (kind: 'line' | 'scatter' | 'pie' = 'line') => after(() => svg(kind).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))),
      press: (key: string, kind: 'line' | 'scatter' | 'pie' = 'line') => after(() => svg(kind).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))),
      mouse: (type: string, x: number, y = 100) => after(() => {
        const { left, top } = svg('line').getBoundingClientRect();
        svg('line').dispatchEvent(new MouseEvent(type, { bubbles: type !== 'mouseleave', clientX: left + x, clientY: top + y }));
      }),
      leave: () => after(() => svg('line').closest('.recharts-wrapper .recharts-wrapper, ngx-chart-container > div')!.dispatchEvent(new MouseEvent('mouseleave'))),
      sector: (type: string, index: number) => after(() => chart('pie').querySelectorAll('.recharts-pie-sector path')[index].dispatchEvent(new MouseEvent(type, { bubbles: type === 'click' }))),
    };
  };

  it('moves the tooltip with the arrow keys and toggles it with enter', () => {
    const { svg, text, focus, press } = setup();
    expect([svg('line').getAttribute('role'), svg('line').getAttribute('tabindex')]).toEqual(['application', '0']);
    expect(text()).toBeNull();
    focus();
    expect(text()).toBe('Mona:10');
    press('ArrowRight');
    expect(text()).toBe('Tuea:20');
    press('ArrowRight');
    press('ArrowRight');
    expect(text()).toBe('Weda:30');
    press('ArrowLeft');
    expect(text()).toBe('Tuea:20');
    press('Enter');
    expect(text()).toBeNull();
    press('Enter');
    expect(text()).toBe('Tuea:20');
  });

  it('lets the pointer take over from the keys', () => {
    const { text, focus, mouse, leave } = setup();
    focus();
    mouse('mousemove', 400);
    expect(text()).toBe('Weda:30');
    leave();
    expect(text()).toBeNull();
  });

  it('turns the arrow keys around in reversed and vertical charts', () => {
    for (const change of [(host: Host) => host.reversed.set(true), (host: Host) => host.layout.set('vertical')]) {
      const { text, focus, press } = setup(change);
      focus();
      press('ArrowRight');
      expect(text()).toBe('Mona:10');
      press('ArrowLeft');
      expect(text()).toBe('Tuea:20');
    }
  });

  it('moves over the points of a scatter, but not over the sectors of a pie', () => {
    const { text, focus, press } = setup();
    focus('scatter');
    press('ArrowRight', 'scatter');
    expect(text('scatter')).toBe('a:20b:5');
    focus('pie');
    expect(text('pie')).toBeNull();
  });

  it('has no keys without the accessibility layer', () => {
    const { svg, text, focus, press } = setup(host => host.keys.set(false));
    expect([svg('line').getAttribute('role'), svg('line').getAttribute('tabindex')]).toEqual([null, null]);
    focus();
    press('ArrowRight');
    expect(text()).toBeNull();
  });

  it('starts at the default index until the pointer was in the chart', () => {
    const { text, mouse, leave } = setup(host => host.defaultIndex.set(1));
    expect([text(), text('scatter'), text('pie')]).toEqual(['Tuea:20', 'a:20b:5', 'Tue:20']);
    mouse('mousemove', 400);
    expect(text()).toBe('Weda:30');
    leave();
    expect(text()).toBeNull();
  });

  it('waits for a click with trigger="click" and stays there', () => {
    const { text, mouse, leave, sector } = setup(host => host.trigger.set('click'));
    mouse('mousemove', 400);
    expect(text()).toBeNull();
    mouse('click', 400);
    mouse('mousemove', 10);
    leave();
    expect(text()).toBe('Weda:30');
    sector('mouseenter', 1);
    expect(text('pie')).toBeNull();
    sector('click', 1);
    sector('mouseleave', 1);
    expect(text('pie')).toBe('Tue:20');
  });

  it('stays where the pointer left with active', () => {
    const { text, mouse, leave, sector } = setup(host => host.active.set(true));
    expect(text()).toBeNull();
    mouse('mousemove', 400);
    leave();
    expect(text()).toBe('Weda:30');
    sector('mouseenter', 2);
    sector('mouseleave', 2);
    expect(text('pie')).toBe('Wed:30');
  });

  it('follows a finger over the rows of a chart and the sectors of a pie', () => {
    const { fixture, svg, text } = setup();
    document.body.append(fixture.nativeElement);
    const touch = (kind: 'line' | 'pie', x: number, y: number) => {
      svg(kind).scrollIntoView();
      const { left, top } = svg(kind).getBoundingClientRect();
      const [clientX, clientY] = [left + x, top + y];
      svg(kind).dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [new Touch({ identifier: 0, target: svg(kind), clientX, clientY })] }));
      fixture.detectChanges();
    };
    touch('line', 400, 100);
    expect(text()).toBe('Weda:30');
    touch('line', 210, 100);
    expect(text()).toBe('Tuea:20');
    touch('pie', 205, 150);
    expect(text('pie')).toBe('Wed:30');
    touch('pie', 5, 5);
    expect(text('pie')).toBeNull();
    touch('line', 210, -20);
    expect(text()).toBe('Tuea:20');
  });

  it('goes to the last row when the data gets shorter, and the arrow keys go on from there', () => {
    const { fixture, text, press, focus } = setup();
    focus(); press('ArrowRight'); press('ArrowRight');
    expect(text()).toContain('Wed');
    fixture.componentInstance.data = fixture.componentInstance.data.slice(0, 2);
    fixture.detectChanges(); fixture.detectChanges();
    expect(text()).toContain('Tue');
    press('ArrowLeft');
    expect(text()).toContain('Mon');
  });

  it('takes the last row for a default index past the end', () => {
    expect(setup(host => host.defaultIndex.set(9)).text()).toContain('Wed');
  });

  it('uses the axis of the items when there is no axis with the id', () => {
    expect(setup(host => { host.axisId.set('none'); host.defaultIndex.set(1); }).text()).toBe('Tuea:20');
  });
});

import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LineComponent } from '../cartesian/line.component';
import { TooltipComponent } from '../component/tooltip.component';
import { RadarComponent } from '../polar/radar.component';
import { LineChartComponent } from './line-chart.component';
import { RadarChartComponent } from './radar-chart.component';

@Component({
  standalone: true,
  imports: [LineChartComponent, LineComponent, RadarChartComponent, RadarComponent, TooltipComponent],
  template: `
    <ngx-line-chart [data]="data" [width]="400" [height]="200">@if (shown) { <svg:g ngx-line dataKey="a"></svg:g> }<ngx-tooltip [defaultIndex]="1"></ngx-tooltip></ngx-line-chart>
    <ngx-radar-chart [data]="data" [width]="400" [height]="200">@if (shown) { <svg:g ngx-radar dataKey="a"></svg:g> }<ngx-tooltip [defaultIndex]="1"></ngx-tooltip></ngx-radar-chart>`,
})
class Host {
  data = [{ a: 10 }, { a: 20 }, { a: 30 }];
  shown = true;
}

describe('Items under a condition with a default tooltip', () => {
  for (const kind of ['line', 'radar']) {
    it(`draws the ${kind} and its tooltip`, () => {
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      fixture.detectChanges();
      const chart = (fixture.nativeElement as HTMLElement).querySelector(`ngx-${kind}-chart`)!;
      expect(chart.querySelector(`[ngx-${kind}] path`)).not.toBeNull();
      expect(chart.querySelector('.tooltip-container .recharts-tooltip-wrapper')?.textContent).toContain('20');
    });
  }
});

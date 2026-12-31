import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LineChartComponent } from '../chart/line-chart.component';
import { ResponsiveContainerComponent } from '../component/responsive-container.component';
import { BrushComponent } from './brush.component';
import { LineComponent } from './line.component';

@Component({
  standalone: true,
  imports: [ResponsiveContainerComponent, LineChartComponent, LineComponent, BrushComponent],
  template: `<ngx-responsive-container [width]="410" [height]="260">
    <ng-template #small let-rows><ngx-line-chart class="small" [data]="rows" [margin]="none"><svg:g ngx-line dataKey="a"></svg:g></ngx-line-chart></ng-template>
    <ngx-line-chart class="large" [data]="data"><svg:g ngx-line dataKey="a"></svg:g><svg:g ngx-brush [height]="42" [startIndex]="1" [endIndex]="2" [panorama]="small"></svg:g></ngx-line-chart>
  </ngx-responsive-container>`,
})
class Host {
  data = [{ a: 1 }, { a: 5 }, { a: 3 }, { a: 4 }];
  none = { top: 0, right: 0, bottom: 0, left: 0 };
}

describe('Brush with a small chart', () => {
  it('shows all rows in its own frame, not in the size of the container around it', async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    // The container measures itself first
    await new Promise(done => setTimeout(done, 50));
    fixture.detectChanges();
    const small = (fixture.nativeElement as HTMLElement).querySelector('foreignObject .small')!;
    const svg = small.querySelector('svg')!;
    expect([svg.getAttribute('width'), svg.getAttribute('height')]).toEqual(['398', '40']);
    expect(small.querySelectorAll('circle').length).toBe(4);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('circle').length).toBe(4 + 2);
  });
});

import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TooltipComponent } from '../component/tooltip.component';
import { SankeyComponent } from './sankey.component';

describe('SankeyComponent', () => {
  const create = (inputs: Record<string, any> = {}) => {
    const fixture = TestBed.createComponent(SankeyComponent);
    fixture.componentRef.setInput('data', { nodes: [{ title: 'From' }, { title: 'To' }], links: [{ source: 0, target: 1, value: 5 }] });
    Object.entries({ nameKey: 'title', ...inputs }).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
    return fixture;
  };

  it('names nodes and links in the tooltip by nameKey', () => {
    @Component({
      standalone: true, imports: [SankeyComponent, TooltipComponent],
      template: `<ngx-sankey nameKey="title" [data]="data"><ngx-tooltip></ngx-tooltip></ngx-sankey>`,
    })
    class Host { data = { nodes: [{ title: 'From' }, { title: 'To' }], links: [{ source: 0, target: 1, value: 5 }] }; }
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const tipOver = (selector: string) => {
      (fixture.nativeElement as Element).querySelector(selector)!.dispatchEvent(new MouseEvent('mouseenter'));
      fixture.detectChanges();
      return (fixture.nativeElement as Element).querySelector('.recharts-tooltip-item')!.textContent!.replace(/\s+/g, ' ').trim();
    };
    expect(tipOver('.recharts-sankey-node')).toBe('From : 5');
    expect(tipOver('.recharts-sankey-link')).toBe('From - To : 5');
  });

  it('writes the names next to the nodes when asked to', () => {
    const names = (inputs?: Record<string, any>) =>
      Array.from((create(inputs).nativeElement as Element).querySelectorAll('.recharts-sankey-nodes text')).map(text => text.textContent);
    expect(names()).toEqual([]);
    expect(names({ nodeLabel: true })).toEqual(['From', 'To']);
  });

  it('leaves out links to nodes that do not exist', () => {
    const fixture = create({ data: { nodes: [{ title: 'A' }, { title: 'B' }], links: [{ source: 0, target: 1, value: 5 }, { source: 0, target: 9, value: 5 }] } });
    expect(fixture.componentInstance.links().length).toBe(1);
  });
});

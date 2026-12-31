import { TestBed } from '@angular/core/testing';
import { BrushComponent } from './brush.component';

describe('BrushComponent', () => {
  function create() {
    const fixture = TestBed.createComponent(BrushComponent);
    fixture.componentRef.setInput('data', Array.from({ length: 11 }, (_, i) => ({ name: `W${i}` })));
    fixture.componentRef.setInput('width', 105);
    fixture.componentRef.setInput('dataKey', 'name');
    fixture.componentRef.setInput('leaveTimeOut', 50);
    fixture.detectChanges();
    const svg = fixture.nativeElement as Element;
    const texts = () => { fixture.detectChanges(); return Array.from(svg.querySelectorAll('.recharts-brush-texts text')).map(text => text.textContent!.trim()); };
    const fire = (target: Element | Document, type: string, x = 0) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x }));
    return { svg, texts, fire, traveller: svg.querySelector('.recharts-brush-traveller')! };
  }

  it('shows the texts only while the mouse is on a traveller or the slide', () => {
    const { texts, fire, traveller } = create();
    expect(texts()).toEqual([]);
    fire(traveller, 'mouseenter');
    expect(texts()).toEqual(['W0', 'W10']);
    fire(traveller, 'mouseleave');
    expect(texts()).toEqual([]);
  });

  it('ends a drag some time after the mouse left, but not while it moves', async () => {
    const { svg, texts, fire, traveller } = create();
    const wait = (time: number) => new Promise(resolve => setTimeout(resolve, time));
    fire(traveller, 'mousedown');
    fire(document, 'mousemove', 20);
    expect(texts()).toEqual(['W2', 'W10']);
    fire(svg.querySelector('.recharts-brush')!, 'mouseleave');
    fire(document, 'mousemove', 30);
    await wait(80);
    fire(document, 'mousemove', 40);
    expect(texts()).toEqual(['W4', 'W10']);
    fire(svg.querySelector('.recharts-brush')!, 'mouseleave');
    await wait(80);
    expect(texts()).toEqual([]);
    fire(document, 'mousemove', 80);
    fire(traveller, 'mouseenter');
    expect(texts()).toEqual(['W4', 'W10']);
  });

  it('moves a traveller with the arrow keys', () => {
    const { texts, traveller } = create();
    traveller.dispatchEvent(new Event('focus'));
    traveller.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(texts()).toEqual(['W1', 'W10']);
    traveller.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    traveller.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(texts()).toEqual(['W0', 'W10']);
  });

  it('follows the mouse when its indexes are bound back to it', () => {
    const fixture = TestBed.createComponent(BrushComponent);
    fixture.componentRef.setInput('data', Array.from({ length: 11 }, (_, i) => ({ name: `W${i}` })));
    fixture.componentRef.setInput('width', 105);
    fixture.componentRef.setInput('startIndex', 0);
    fixture.componentRef.setInput('endIndex', 10);
    const changes: string[] = [];
    fixture.componentInstance.onChange.subscribe(({ startIndex, endIndex }) => {
      changes.push(`${startIndex}-${endIndex}`);
      fixture.componentRef.setInput('startIndex', startIndex);
      fixture.componentRef.setInput('endIndex', endIndex);
    });
    fixture.detectChanges();
    const right = (fixture.nativeElement as Element).querySelectorAll('.recharts-brush-traveller')[1];
    right.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 100 }));
    for (let x = 96; x >= 76; x -= 4) {
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: x }));
      fixture.detectChanges();
    }
    document.dispatchEvent(new MouseEvent('mouseup'));
    // 24 of the 100 pixels are 2.4 of the 10 steps
    expect(changes).toEqual(['0-9', '0-8', '0-7']);
    expect(Number(right.querySelector('rect')!.getAttribute('x'))).toBeCloseTo(76);

    fixture.componentRef.setInput('endIndex', 5);
    fixture.detectChanges();
    expect(Number(right.querySelector('rect')!.getAttribute('x'))).toBeCloseTo(50);
  });
});

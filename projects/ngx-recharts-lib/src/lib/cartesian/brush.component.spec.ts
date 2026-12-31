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

  /** Eleven rows on 100 pixels, the listener is the parent that hands indexes back */
  const createBound = (given: Record<string, number>, answer: (range: { startIndex: number; endIndex: number }) => Record<string, number>) => {
    const fixture = TestBed.createComponent(BrushComponent);
    fixture.componentRef.setInput('data', Array.from({ length: 11 }, (_, i) => ({ name: `W${i}` })));
    fixture.componentRef.setInput('width', 105);
    const bind = (inputs: Record<string, number>) => Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    const changes: string[] = [];
    bind(given);
    fixture.componentInstance.onChange.subscribe(range => {
      changes.push(`${range.startIndex}-${range.endIndex}`);
      bind(answer(range));
    });
    fixture.detectChanges();
    const drag = (side: 0 | 1, from: number, to: number) => {
      const traveller = (fixture.nativeElement as Element).querySelectorAll('.recharts-brush-traveller')[side];
      traveller.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: from }));
      const step = Math.sign(to - from) * 5;
      for (let x = from + step; x !== to + step; x += step) {
        document.dispatchEvent(new MouseEvent('mousemove', { clientX: x }));
        fixture.detectChanges();
      }
      document.dispatchEvent(new MouseEvent('mouseup'));
      fixture.detectChanges();
    };
    return { changes, drag };
  };

  it('keeps the side that is not bound', () => {
    const { changes, drag } = createBound({ startIndex: 0 }, ({ startIndex }) => ({ startIndex }));
    drag(1, 100, 70);
    drag(0, 0, 30);
    expect(changes).toEqual(['0-9', '0-8', '0-7', '1-7', '2-7', '3-7']);
  });

  it('does not lose the mouse when the parent limits the range', () => {
    const { changes, drag } = createBound({ startIndex: 0, endIndex: 10 },
      ({ startIndex, endIndex }) => ({ startIndex: Math.min(startIndex, endIndex - 2), endIndex }));
    drag(0, 0, 100);
    drag(0, 100, 50);
    expect(changes.slice(-7)).toEqual(['9-10', '10-10', '9-10', '8-10', '7-10', '6-10', '5-10']);
  });
});

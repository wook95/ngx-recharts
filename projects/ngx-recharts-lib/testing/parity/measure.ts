import { ComponentFixture } from '@angular/core/testing';
import { TooltipComponent } from '../../src/lib/component/tooltip.component';

/** Helpers of the parity specs: measure what is on screen and compare it with the recharts reference. */
const TOLERANCE = 1;

type Point = [number, number];

export async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  // ResizeObserver delivers after layout, one frame later.
  await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

export const query = (root: Element, selector: string) => Array.from(root.querySelectorAll<SVGGraphicsElement>(selector));
export const svgOf = (fixture: ComponentFixture<unknown>) =>
  (fixture.nativeElement as HTMLElement).querySelector<SVGSVGElement>('svg')!;
export const attr = (el: Element, key: string) => Number(el.getAttribute(key));

/** Position inside the svg after all parent transforms, which is what recharts writes directly. */
export function absolute(el: SVGGraphicsElement, x: number, y: number): Point {
  const matrix = el.ownerSVGElement!.getScreenCTM()!.inverse().multiply(el.getScreenCTM()!);
  const point = new DOMPoint(x, y).matrixTransform(matrix);
  return [point.x, point.y];
}

/** Splits a path of straight lines into its connected runs of points. */
export function segments(d: string, toAbsolute: (x: number, y: number) => Point = (x, y) => [x, y]): Point[][] {
  return d.split('M').filter(Boolean).map(run =>
    run.replace('Z', '').split('L').map(pair => {
      const [x, y] = pair.split(',').map(Number);
      return toAbsolute(x, y);
    })
  );
}

/** Commands and coordinates of any path made by d3, moved to where they are on screen */
export function pathPoints(d: string, toAbsolute: (x: number, y: number) => Point = (x, y) => [x, y]): (string | number)[] {
  return [...d.matchAll(/([A-Z])([^A-Z]*)/g)].flatMap(([, command, args]) => {
    const numbers = args.split(/[\s,]+|(?=-)/).filter(Boolean).map(Number);
    const points: number[] = [];
    for (let i = 0; i < numbers.length; i += 2) points.push(...toAbsolute(numbers[i], numbers[i + 1]));
    return [command, ...points];
  });
}

export function expectClose(actual: unknown, expected: unknown, what: string) {
  if (Array.isArray(expected)) {
    const list = actual as unknown[];
    expect(list?.length).withContext(`${what} count`).toBe(expected.length);
    expected.forEach((e, i) => expectClose(list?.[i], e, `${what}[${i}]`));
  } else if (typeof expected === 'number') {
    expect(Math.abs((actual as number) - expected) <= TOLERANCE)
      .withContext(`${what}: expected ${expected}, got ${actual}`).toBeTrue();
  } else {
    expect(actual).withContext(what).toEqual(expected);
  }
}

export function measureAxes(svg: SVGSVGElement, selector: string, along: 0 | 1) {
  return query(svg, selector)
    .filter(axis => axis.querySelector('.recharts-cartesian-axis-line'))
    .map(axis => {
      const line = axis.querySelector<SVGGraphicsElement>('.recharts-cartesian-axis-line')!;
      return {
        line: [
          ...absolute(line, attr(line, 'x1'), attr(line, 'y1')),
          ...absolute(line, attr(line, 'x2'), attr(line, 'y2')),
        ],
        ticks: query(axis, '.recharts-cartesian-axis-tick').map(tick => ({
          value: tick.textContent!.trim(),
          at: absolute(tick, 0, 0)[along],
        })),
      };
    });
}

/** Center and size of every drawn symbol, one list per scatter */
export function measureSymbols(svg: SVGSVGElement) {
  return query(svg, 'g[ngx-scatter]').map(scatter => query(scatter, 'g[ngx-symbols] path').map(path => {
    const { width, height } = path.getBBox();
    return [...absolute(path, 0, 0), width, height];
  }));
}

export function expectPlotAndAxes(svg: SVGSVGElement, reference: any, name: string) {
  const plot = query(svg, 'clipPath rect')[0];
  const plotStart = absolute(query(svg, 'svg > g')[0], 0, 0);
  expectClose(
    [...plotStart, attr(plot, 'width'), attr(plot, 'height')],
    [reference.plot.x, reference.plot.y, reference.plot.width, reference.plot.height],
    `${name} plot`,
  );

  for (const [kind, selector, along] of [['xAxes', 'g[ngx-x-axis]', 0], ['yAxes', 'g[ngx-y-axis]', 1]] as const) {
    const axes = measureAxes(svg, selector, along);
    expect(axes.length).withContext(`${name} ${kind} count`).toBe(reference[kind].length);
    reference[kind].forEach((expected: any, i: number) => {
      expectClose(axes[i]?.line, expected.line, `${name} ${kind}[${i}] line`);
      expectClose(axes[i]?.ticks.map(t => t.value), expected.ticks.map((t: any) => t.value), `${name} ${kind}[${i}] tick value`);
      expectClose(axes[i]?.ticks.map(t => t.at), expected.ticks.map((t: any) => t.at), `${name} ${kind}[${i}] tick position`);
    });
  }
}

export function moveTo(fixture: ComponentFixture<unknown>, reference: any, fraction: number) {
  const { plot } = reference;
  const svg = svgOf(fixture);
  const box = svg.getBoundingClientRect();
  svg.dispatchEvent(new MouseEvent('mousemove', {
    bubbles: true,
    clientX: box.left + plot.x + plot.width * fraction,
    clientY: box.top + plot.y + 50,
  }));
}

/** Same for charts with layout="vertical", whose categories run down the y axis */
export function moveDown(fixture: ComponentFixture<unknown>, reference: any, fraction: number) {
  const { plot } = reference;
  const svg = svgOf(fixture);
  const box = svg.getBoundingClientRect();
  svg.dispatchEvent(new MouseEvent('mousemove', {
    bubbles: true,
    clientX: box.left + plot.x + 50,
    clientY: box.top + plot.y + plot.height * fraction,
  }));
}

export function expectTooltipMatches(svg: SVGSVGElement, tooltip: TooltipComponent, reference: any, what: string, pointer = hoverCenter(svg, reference)) {
  expect(tooltip.shouldShow()).withContext(`${what} visible`).toBe(reference.visible);
  expect(tooltip.displayLabel()).withContext(`${what} label`).toBe(reference.label);
  expect(tooltip.filteredPayload().map(p => [p.name ?? '', Array.isArray(p.value) ? p.value.join(' ~ ') : String(p.value)]))
    .withContext(`${what} items`).toEqual(reference.items.map(([key, value]: unknown[]) => [key, String(value)]));

  if (reference.visible) {
    const box = tooltip['elementRef'].nativeElement.querySelector('.recharts-default-tooltip') as HTMLElement;
    const text = box.textContent!.replace(/\s+/g, '');
    expect(text).withContext(`${what} text`)
      .toBe(reference.label + reference.items.map(([key, value, unit = '']: [string, number, string?]) => `${key && `${key}:`}${value}${unit}`).join('').replace(/\s+/g, ''));

    // Fonts differ, so compare the edges that face the pointer.
    const chart = svg.getBoundingClientRect();
    const rect = box.getBoundingClientRect();
    const facing = (left: number, right: number) => (left > pointer ? left : right);
    expectClose(
      [facing(rect.left - chart.left, rect.right - chart.left), rect.top - chart.top],
      [facing(reference.box.x, reference.box.x + reference.box.width), reference.box.y],
      `${what} box`,
    );
  }
}

/** x of the hovered place. recharts has no visible cursor where bars have no room, its box is 10px away from the place then. */
export function hoverCenter(svg: SVGSVGElement, { visible, cursor, box }: any): number {
  if (cursor) return cursorCenter(cursor);
  if (!visible) return NaN;
  const right = absolute(query(svg, 'svg > g')[0], attr(query(svg, 'clipPath rect')[0], 'width'), 0)[0];
  // The box moves to the left side when it does not fit on the right one
  const flipped = box.x + box.width + 10;
  return flipped + 10 + box.width > right ? flipped : box.x - 10;
}

/** y of the cursor of recharts with layout="vertical", again a line or a box */
export function hoveredRow(d: string): number {
  const box = /^M [\d.-]+,([\d.-]+) h [\d.-]+ v ([\d.-]+)/.exec(d);
  return box ? Number(box[1]) + Number(box[2]) / 2 : segments(d)[0][0][1];
}

/** x of the cursor of recharts, which is a line or, in bar charts, a box around the category */
export function cursorCenter(d: string): number {
  const box = /^M ([\d.-]+),[\d.-]+ h ([\d.-]+)/.exec(d);
  return box ? Number(box[1]) + Number(box[2]) / 2 : segments(d)[0][0][0];
}

export function useParityEnvironment() {
  const noTransitions = document.createElement('style');
  // Default fonts differ between machines, their line height decides on which side of the pointer the box fits.
  noTransitions.textContent = '* { transition: none !important; } .recharts-default-tooltip { line-height: 18px; }';

  // The tooltip box slides to its place, measure where it ends up.
  beforeAll(() => document.head.append(noTransitions));
  afterAll(() => noTransitions.remove());
}

/** Ends of the cursor line. The box of bar charts counts as the line through its center. */
export function cursorEnds(cursor: SVGGraphicsElement | undefined, vertical = false): number[] | undefined {
  if (!cursor) return undefined;
  if (cursor.tagName !== 'rect') {
    return [...absolute(cursor, attr(cursor, 'x1'), attr(cursor, 'y1')), ...absolute(cursor, attr(cursor, 'x2'), attr(cursor, 'y2'))];
  }
  const [x, y] = absolute(cursor, attr(cursor, 'x'), attr(cursor, 'y'));
  const [width, height] = [attr(cursor, 'width'), attr(cursor, 'height')];
  return vertical ? [x, y + height / 2, x + width, y + height / 2] : [x + width / 2, y, x + width / 2, y + height];
}

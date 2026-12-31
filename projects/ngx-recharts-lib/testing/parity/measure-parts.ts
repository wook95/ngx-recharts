import { ComponentFixture } from '@angular/core/testing';
import { expectClose, query, settle, svgOf } from './measure';

const KINDS = {
  sunburst: '.recharts-sunburst .recharts-sector',
  sankeyLink: '.recharts-sankey-link', sankeyNode: '.recharts-sankey-node',
  treemapNode: '[class*="recharts-treemap-depth"] .recharts-rectangle', treemapArrow: '[class*="recharts-treemap-depth"] .recharts-polygon',
  funnel: '.recharts-funnel-trapezoid path',
  radialBackground: '.recharts-radial-bar-background-sector', radialBar: '.recharts-radial-bar-sector', cursorSector: '.recharts-tooltip-cursor.recharts-sector',
  polarGridLine: '.recharts-polar-grid-angle line', polarGridRing: '.recharts-polar-grid-concentric-polygon, .recharts-polar-grid-concentric-circle',
  angleLine: '.recharts-polar-angle-axis-line', angleTick: '.recharts-polar-angle-axis-tick-line', radiusLine: '.recharts-polar-radius-axis-line',
  radarDot: '.recharts-radar-dot', radar: '.recharts-radar-polygon path',
  pieSector: '.recharts-pie-sector path', pieLabelLine: '.recharts-pie-label-line',
  brushSlide: '.recharts-brush-slide', brushTraveller: '.recharts-brush-traveller rect', brushGrip: '.recharts-brush-traveller line', brush: '.recharts-brush > rect',
  referenceLine: '.recharts-reference-line-line', referenceArea: '.recharts-reference-area rect, .recharts-reference-area path',
  referenceDot: '.recharts-reference-dot circle', errorBar: '.recharts-errorBar line',
  cursor: '.recharts-tooltip-cursor', background: '.recharts-bar-background-rectangle', bar: '.recharts-bar-rectangle',
  line: '.recharts-line-curve', areaFill: '.recharts-area-area', areaLine: '.recharts-area-curve',
  dot: '.recharts-line-dot, .recharts-area-dot', activeDot: '.recharts-radar-active-dot, .recharts-line-active-dot, .recharts-area-active-dot',
  symbol: 'g[ngx-symbols] path',
};
/** Shapes whose box says too little about them */
const LENGTHS = new Set(['sunburst', 'sankeyLink', 'funnel', 'radialBar', 'radialBackground', 'pieSector', 'radar', 'polarGridRing', 'angleLine']);

function measureParts(fixture: ComponentFixture<unknown>) {
  const svg = svgOf(fixture);
  const origin = svg.getBoundingClientRect();
  return (query(svg, 'path, circle, rect, line') as Element[]).flatMap(element => {
    const kind = Object.entries(KINDS).find(([, selector]) => element.matches(selector))?.[0];
    const { left, top, width, height } = element.getBoundingClientRect();
    if (!kind) return [];
    const { fill, stroke, strokeWidth, strokeDasharray, opacity, fillOpacity } = getComputedStyle(element);
    return [{
      kind, ...(LENGTHS.has(kind) ? { length: (element as SVGPathElement).getTotalLength() } : {}), box: [left - origin.left, top - origin.top, width, height], fill, stroke,
      strokeWidth: stroke === 'none' ? '' : strokeWidth, strokeDasharray: stroke === 'none' ? '' : strokeDasharray,
      opacity: Number(opacity) * (fill === 'none' ? 1 : Number(fillOpacity)),
    }];
  });
}

/** @param without kinds that differ on purpose */
export function expectParts(fixture: ComponentFixture<unknown>, all: any[], what: string, without: string[] = []) {
  const parts = measureParts(fixture).filter(({ kind }) => !without.includes(kind));
  const reference = all.filter(({ kind }) => !without.includes(kind));
  expect(parts.map(part => part.kind)).withContext(`${what} order`).toEqual(reference.map(part => part.kind));
  reference.forEach((expected, i) => {
    if (!parts[i]) return;
    const { box, length, ...look } = parts[i];
    const { box: expectedBox, length: expectedLength, ...expectedLook } = expected;
    expectClose(box, expectedBox, `${what} ${expected.kind} box`);
    if (expectedLength) expectClose(length, expectedLength, `${what} ${expected.kind} length`);
    expect(look).withContext(`${what} ${expected.kind} look`).toEqual(expectedLook);
  });
}

export function expectLabels(fixture: ComponentFixture<unknown>, reference: any[] = [], what: string) {
  const svg = svgOf(fixture);
  const origin = svg.getBoundingClientRect();
  const labels = query(svg, 'text.recharts-label, text.recharts-pie-label-text, .recharts-sunburst text, [class*="recharts-treemap-depth"] text, text.recharts-radial-bar-label, .recharts-polar-angle-axis-tick text, .recharts-polar-radius-axis-tick text, .recharts-brush-texts text').map(text => {
    const box = text.getBoundingClientRect();
    return { text: text.textContent!.trim(), box: [box.left - origin.left, box.top - origin.top, box.width, box.height], fill: getComputedStyle(text).fill };
  });
  expect(labels.map(({ text, fill }) => [text, fill])).withContext(`${what} labels`).toEqual(reference.map(({ text, fill }) => [text, fill]));
  reference.forEach(({ text, box }, i) => labels[i] && expectClose(labels[i].box, box, `${what} label ${text} box`));
}

export function expectLegend(fixture: ComponentFixture<unknown>, reference: any[] = [], what: string) {
  const document = fixture.nativeElement as HTMLElement;
  const legend = Array.from(document.querySelectorAll<HTMLElement>('.recharts-legend-item')).map(item => {
          const origin = svgOf(fixture).getBoundingClientRect();
          const boxOf = (e: Element | null) => {
            const box = e?.getBoundingClientRect();
            return box ? [box.left - origin.left, box.top - origin.top, box.width, box.height] : null;
          };
          const text = item.querySelector<HTMLElement>('.recharts-legend-item-text')!;
          const icon = item.querySelector('svg path, svg line, svg circle, svg rect');
          return { text: text.textContent!.trim(), color: getComputedStyle(text).color, textBox: boxOf(text), icon: boxOf(icon), fill: icon && getComputedStyle(icon).fill, stroke: icon && getComputedStyle(icon).stroke };
        });
  expect(legend.map(item => item.text)).withContext(`${what} legend`).toEqual(reference.map(item => item.text));
  reference.forEach((expected, i) => {
    if (!legend[i]) return;
    const { textBox, icon, ...look } = legend[i];
    const { textBox: expectedText, icon: expectedIcon, ...expectedLook } = expected;
    expectClose(textBox, expectedText, `${what} legend text ${i}`);
    expectClose(icon, expectedIcon, `${what} legend icon ${i}`);
    expect(look).withContext(`${what} legend look ${i}`).toEqual(expectedLook);
  });
}

/** Moves the mouse to every place and compares what shows up */
export async function expectHovers(fixture: ComponentFixture<unknown>, places: [number, number][], { plot, hover }: any, name: string) {
  let last: Element | undefined;
  for (const [step, [fx, fy]] of places.entries()) {
    const box = svgOf(fixture).getBoundingClientRect();
    const at = { bubbles: true, clientX: box.left + plot.x + plot.width * fx, clientY: box.top + plot.y + plot.height * fy };
    const target = document.elementsFromPoint(at.clientX, at.clientY).find(element => svgOf(fixture).contains(element)) ?? svgOf(fixture);
    if (last && last !== target) {
      last.dispatchEvent(new MouseEvent('mouseout', at));
      last.dispatchEvent(new MouseEvent('mouseleave', { ...at, bubbles: false }));
    }
    last = target;
    target.dispatchEvent(new MouseEvent('mouseover', at));
    target.dispatchEvent(new MouseEvent('mouseenter', { ...at, bubbles: false }));
    target.dispatchEvent(new MouseEvent('mousemove', at));
    await settle(fixture);
    const what = `${name} hover ${step}`;
    expectParts(fixture, hover[step].parts, what);
    expectLegend(fixture, hover[step].legend, what);

    const wrapper = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.tooltip-container .recharts-tooltip-wrapper');
    const shown = wrapper && getComputedStyle(wrapper).display !== 'none' ? {
      label: wrapper.querySelector('.recharts-tooltip-label')?.textContent?.trim() ?? '',
      items: Array.from(wrapper.querySelectorAll<HTMLElement>('.recharts-tooltip-item')).map(item => [item.textContent!.replace(/\s+/g, ' ').trim(), getComputedStyle(item).color]),
    } : null;
    const { box: tooltipBox, ...tooltip } = hover[step].tooltip ?? {};
    expect(shown).withContext(`${what} tooltip`).toEqual(hover[step].tooltip && { ...tooltip, items: tooltip.items.map(([text, color]: string[]) => [text.trim(), color]) });
    if (tooltipBox && shown) {
      const [tip, origin] = [wrapper!.getBoundingClientRect(), svgOf(fixture).getBoundingClientRect()];
      expectClose([tip.left - origin.left, tip.top - origin.top, tip.width, tip.height], tooltipBox, `${what} tooltip box`);
    }
  }
}

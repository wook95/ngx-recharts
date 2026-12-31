// Renders the parity cases with the original recharts and stores the measured coordinates.
// Not part of the test run: use it only to refresh the reference files.
//
//   mkdir /tmp/ref && cd /tmp/ref && npm i recharts@3.3.0 react@18 react-dom@18 react-is@18 esbuild playwright-core
//   REF_DIR=/tmp/ref node tools/parity/capture.mjs [kind…]
//
// Connects to CDP_URL when it is set, otherwise launches the local Chrome.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

/** Kinds to refresh, all of them without arguments */
const only = process.argv.slice(2);
const refDir = process.env.REF_DIR;
if (!refDir) throw new Error('Set REF_DIR to a folder with recharts installed');
const require = createRequire(path.join(refDir, 'package.json'));
const esbuild = require('esbuild');
const { chromium } = require('playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url));
const parityDir = path.resolve(here, '../../projects/ngx-recharts-lib/testing/parity');

const { outputFiles } = await esbuild.build({
  bundle: true, write: false, format: 'iife', jsx: 'transform',
  define: { 'process.env.NODE_ENV': '"production"' },
  nodePaths: [path.join(refDir, 'node_modules')],
  stdin: {
    resolveDir: parityDir, loader: 'tsx',
    contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import { flushSync } from 'react-dom';
      import { Brush, LabelList, Legend, AreaChart, Area, BarChart, Bar, CartesianGrid, ComposedChart, LineChart, Line, Scatter, ScatterChart, XAxis, YAxis, ZAxis, Tooltip, usePlotArea, ErrorBar, ReferenceArea, ReferenceDot, ReferenceLine, PieChart, Pie, Cell, RadarChart, RadialBarChart, RadialBar, FunnelChart, Funnel, Treemap, Sankey, SunburstChart, Radar, PolarAngleAxis, PolarRadiusAxis, PolarGrid } from 'recharts';
      import { LINE_CHART_CASES, HOVER_FRACTIONS } from './line-chart.cases';
      import { AREA_CHART_CASES } from './area-chart.cases';
      import { BAR_CHART_CASES } from './bar-chart.cases';
      import { COMPOSED_CHART_CASES } from './composed-chart.cases';
      import { SCATTER_CHART_CASES } from './scatter-chart.cases';
      import { AXIS_CASES, AXIS_CSS } from './axis.cases';
      import { PARTS_CASES } from './parts.cases';
      import { POLAR_CASES } from './polar.cases';
      import { VERTICAL_LAYOUT_CASES } from './vertical-layout.cases';
      const Probe = () => { (window as any).plot = usePlotArea(); return null; };
      const colors = ['#111111', '#222222', '#333333', '#444444'];
      let root: any;
      (window as any).names = { line: Object.keys(LINE_CHART_CASES), bar: Object.keys(BAR_CHART_CASES), area: Object.keys(AREA_CHART_CASES), composed: Object.keys(COMPOSED_CHART_CASES), scatter: Object.keys(SCATTER_CHART_CASES), vertical: Object.keys(VERTICAL_LAYOUT_CASES), axis: Object.keys(AXIS_CASES), parts: Object.keys(PARTS_CASES), polar: Object.keys(POLAR_CASES) };
      (window as any).fractions = HOVER_FRACTIONS;
      const render = (chart: any) => {
        root?.unmount();
        document.body.innerHTML = '<div id="r"></div>';
        root = createRoot(document.getElementById('r')!);
        flushSync(() => root.render(chart));
      };
      // Without items on axis 0 ngx-recharts follows the first item, recharts has to be told
      const tooltip = (items: any[], id = 'xAxisId') =>
        <Tooltip isAnimationActive={false} axisId={items.some(l => (l[id] ?? 0) === 0) ? 0 : items[0]?.[id]} />;
      const axes = (c: any) => [
        ...c.xAxes.map((a: any, i: number) => <XAxis key={'x' + i} label={a.label} orientation={a.orientation as any} xAxisId={a.id ?? 0} dataKey={a.dataKey} type={a.type ?? 'category'} hide={a.hide} reversed={a.reversed} padding={a.padding} domain={a.domain} name={a.name} unit={a.unit} />),
        ...c.yAxes.map((a: any, i: number) => <YAxis key={'y' + i} padding={a.padding} label={a.label} yAxisId={a.id ?? 0} type={a.type ?? 'number'} name={a.name} unit={a.unit} dataKey={a.dataKey} orientation={a.orientation as any} domain={a.domain} hide={a.hide} reversed={a.reversed} allowDataOverflow={a.allowDataOverflow} width={a.width} />),
      ];
      const showAxes = (c: any) => {
        const css = document.createElement('style');
        css.textContent = AXIS_CSS + (c.css ?? '');
        document.head.append(css);
        const [Chart, Item]: any[] = c.chart === 'bar' ? [BarChart, Bar] : [LineChart, Line];
        render(
          <Chart width={c.width} height={c.height} data={c.data} layout={c.layout}>
            <CartesianGrid {...c.grid} />
            <XAxis {...c.xAxis} />
            <YAxis {...c.yAxis} />
            <Item dataKey={c.dataKey} isAnimationActive={false} />
            <Probe />
          </Chart>);
      };
      const showParts = (c: any) => {
        const css = document.createElement('style');
        css.textContent = AXIS_CSS;
        document.head.append(css);
        const Chart: any = { bar: BarChart, line: LineChart, area: AreaChart, composed: ComposedChart, scatter: ScatterChart }[c.chart as string];
        const kinds: any = { Bar, Line, Area, Scatter, Tooltip, Legend, Brush, ReferenceLine, ReferenceArea, ReferenceDot };
        const chart = (width: number) =>
          <Chart width={width} height={c.height} data={c.data} layout={c.layout} margin={c.margin} accessibilityLayer={!c.drags}>
            <XAxis {...c.xAxis} />
            <YAxis {...c.yAxis} />
            {c.parts.map(({ is, errorBars, labelLists, cells, ...inputs }: any, i: number) => {
              const Part = kinds[is];
              const props = is.startsWith('Reference') || is === 'Legend' || is === 'Brush' ? inputs : { isAnimationActive: false, ...inputs };
              return errorBars || labelLists || cells
                ? <Part key={i} {...props}>
                    {cells?.map((look: any, j: number) => <Cell key={'c' + j} {...look} />)}
                    {errorBars?.map((bar: any, j: number) => <ErrorBar key={'e' + j} isAnimationActive={false} {...bar} />)}
                    {labelLists?.map((list: any, j: number) => <LabelList key={'l' + j} {...list} />)}
                  </Part>
                : <Part key={i} {...props} />;
            })}
            <Probe />
          </Chart>;
        render(chart(c.width));
        (window as any).resize = (width: number) => flushSync(() => root.render(chart(width)));
      };
      const showPolar = (c: any) => {
        const css = document.createElement('style');
        css.textContent = AXIS_CSS;
        document.head.append(css);
        const Chart: any = { pie: PieChart, radar: RadarChart, 'radial-bar': RadialBarChart, funnel: FunnelChart, treemap: Treemap, sankey: Sankey, sunburst: SunburstChart }[c.chart as string];
        const kinds: any = { Pie, Radar, RadialBar, Funnel, PolarAngleAxis, PolarRadiusAxis, PolarGrid, Tooltip, Legend };
        render(
          <Chart width={c.width} height={c.height} data={c.data} {...(c.chart === 'treemap' ? { isAnimationActive: false } : {})} {...c.inputs}>
            {c.parts.map(({ is, cells, labelLists, ...inputs }: any, i: number) => {
              const Part = kinds[is];
              const props = is === 'Legend' || is.startsWith('Polar') ? inputs : { isAnimationActive: false, ...inputs };
              return cells || labelLists
                ? <Part key={i} {...props}>
                    {cells?.map((look: any, j: number) => <Cell key={'c' + j} {...(typeof look === 'string' ? { fill: look } : look)} />)}
                    {labelLists?.map((list: any, j: number) => <LabelList key={'l' + j} {...list} />)}
                  </Part>
                : <Part key={i} {...props} />;
            })}
            <Probe />
          </Chart>);
      };
      // Everything visible of the parts in drawing order: what it is, its box, colors and strokes
      const partKinds = { sunburst: '.recharts-sunburst .recharts-sector', sankeyLink: '.recharts-sankey-link', sankeyNode: '.recharts-sankey-node', treemapNode: '[class*="recharts-treemap-depth"] .recharts-rectangle', treemapArrow: '[class*="recharts-treemap-depth"] .recharts-polygon', funnel: '.recharts-funnel-trapezoid path', radialBackground: '.recharts-radial-bar-background-sector', radialBar: '.recharts-radial-bar-sector', cursorSector: '.recharts-tooltip-cursor.recharts-sector', polarGridLine: '.recharts-polar-grid-angle line', polarGridRing: '.recharts-polar-grid-concentric-polygon, .recharts-polar-grid-concentric-circle', angleLine: '.recharts-polar-angle-axis-line', angleTick: '.recharts-polar-angle-axis-tick-line', radiusLine: '.recharts-polar-radius-axis-line', radarDot: '.recharts-radar-dot', radar: '.recharts-radar-polygon path', pieSector: '.recharts-pie-sector path', pieLabelLine: '.recharts-pie-label-line', brushSlide: '.recharts-brush-slide', brushTraveller: '.recharts-brush-traveller rect', brushGrip: '.recharts-brush-traveller line', brush: '.recharts-brush > rect', referenceLine: '.recharts-reference-line-line', referenceArea: '.recharts-reference-area-rect', referenceDot: '.recharts-reference-dot-dot', errorBar: '.recharts-errorBar line', cursor: '.recharts-tooltip-cursor', background: '.recharts-bar-background-rectangle, .recharts-bar-background-rectangle path', bar: '.recharts-bar-rectangle path', line: '.recharts-line-curve', areaFill: '.recharts-area-area', areaLine: '.recharts-area-curve', dot: '.recharts-line-dot, .recharts-area-dot', activeDot: '.recharts-active-dot circle', symbol: '.recharts-symbols' };
      const parts = () => {
        const svg = document.querySelector('.recharts-wrapper > .recharts-surface')!;
        const origin = svg.getBoundingClientRect();
        return Array.from(svg.querySelectorAll<SVGGraphicsElement>('path, circle, rect, line, polygon')).flatMap(e => {
          const kind = Object.entries(partKinds).find(([, selector]) => e.matches(selector))?.[0];
          if (!kind) return [];
          const { left, top, width, height } = e.getBoundingClientRect();
          const { fill, stroke, strokeWidth, strokeDasharray, opacity, fillOpacity } = getComputedStyle(e);
          return [{ kind, ...(['sunburst', 'sankeyLink', 'funnel', 'radialBar', 'radialBackground', 'pieSector', 'radar', 'polarGridRing', 'angleLine'].includes(kind) ? { length: (e as any).getTotalLength() } : {}), box: [left - origin.left, top - origin.top, width, height], fill, stroke, strokeWidth: stroke === 'none' ? '' : strokeWidth, strokeDasharray: stroke === 'none' ? '' : strokeDasharray, opacity: Number(opacity) * (fill === 'none' ? 1 : Number(fillOpacity)) }];
        });
      };
      (window as any).measureParts = () => {
        const wrapper = document.querySelector<HTMLElement>('.recharts-tooltip-wrapper');
        const visible = !!wrapper && getComputedStyle(wrapper).visibility === 'visible';
        const legend = Array.from(document.querySelectorAll<HTMLElement>('.recharts-legend-item')).map(item => {
          const origin = document.querySelector('.recharts-wrapper > .recharts-surface')!.getBoundingClientRect();
          const boxOf = (e: Element | null) => {
            const box = e?.getBoundingClientRect();
            return box ? [box.left - origin.left, box.top - origin.top, box.width, box.height] : null;
          };
          const text = item.querySelector<HTMLElement>('.recharts-legend-item-text')!;
          const icon = item.querySelector('svg path, svg line, svg circle, svg rect');
          return { text: text.textContent!.trim(), color: getComputedStyle(text).color, textBox: boxOf(text), icon: boxOf(icon), fill: icon && getComputedStyle(icon).fill, stroke: icon && getComputedStyle(icon).stroke };
        });
        const labels = Array.from(document.querySelectorAll<SVGTextElement>('.recharts-wrapper > .recharts-surface text.recharts-label, .recharts-wrapper > .recharts-surface text.recharts-pie-label-text, .recharts-wrapper > .recharts-surface .recharts-sunburst text, .recharts-wrapper > .recharts-surface [class*="recharts-treemap-depth"] text:not(:empty), .recharts-wrapper > .recharts-surface text.recharts-radial-bar-label, .recharts-wrapper > .recharts-surface .recharts-polar-angle-axis-tick text, .recharts-wrapper > .recharts-surface .recharts-polar-radius-axis-tick text, .recharts-wrapper > .recharts-surface .recharts-brush-texts text')).map(text => {
          const origin = document.querySelector('.recharts-wrapper > .recharts-surface')!.getBoundingClientRect();
          const box = text.getBoundingClientRect();
          return { text: text.textContent!.trim(), box: [box.left - origin.left, box.top - origin.top, box.width, box.height], fill: getComputedStyle(text).fill };
        });
        // The place of the tooltip is only compared where the charts have no axes
        const tooltipBox = () => {
          const [box, origin] = [wrapper!.getBoundingClientRect(), document.querySelector('.recharts-wrapper > .recharts-surface')!.getBoundingClientRect()];
          return { box: [box.left - origin.left, box.top - origin.top, box.width, box.height] };
        };
        return { parts: parts(), ...(labels.length ? { labels } : {}), ...(legend.length ? { legend } : {}), tooltip: visible ? { ...((window as any).kind === 'polar' ? tooltipBox() : {}), label: wrapper!.querySelector('.recharts-tooltip-label')?.textContent ?? '', items: Array.from(wrapper!.querySelectorAll<HTMLElement>('.recharts-tooltip-item')).map(i => [i.textContent, getComputedStyle(i).color]) } : null };
      };
      (window as any).hoverOf = (name: string) => (PARTS_CASES[name] ?? POLAR_CASES[name]).hover;
      (window as any).dragsOf = (name: string) => (PARTS_CASES[name]?.drags ?? []);
      const showLine = (c: any) => render(
          <LineChart width={c.width} height={c.height} margin={c.margin} data={c.data}>
            {axes(c)}
            {tooltip(c.lines)}
            {c.lines.map((l: any, i: number) => <Line key={i} data={l.data} dataKey={l.dataKey} yAxisId={l.yAxisId ?? 0} xAxisId={l.xAxisId ?? 0} connectNulls={l.connectNulls} hide={l.hide} stroke={colors[i]} isAnimationActive={false} />)}
            <Probe />
          </LineChart>);
      const showBar = (c: any) => render(
          <BarChart width={c.width} height={c.height} margin={c.margin} data={c.data} stackOffset={c.stackOffset}
            barSize={c.barSize} barGap={c.barGap} barCategoryGap={c.barCategoryGap}>
            {axes(c)}
            {tooltip(c.bars)}
            {c.bars.map((b: any, i: number) => <Bar key={i} dataKey={b.dataKey} stackId={b.stackId} xAxisId={b.xAxisId ?? 0} yAxisId={b.yAxisId ?? 0} hide={b.hide} barSize={b.barSize} maxBarSize={b.maxBarSize} fill={colors[i]} isAnimationActive={false} />)}
            <Probe />
          </BarChart>);
      const showArea = (c: any) => render(
          <AreaChart width={c.width} height={c.height} margin={c.margin} data={c.data} stackOffset={c.stackOffset}>
            {axes(c)}
            {tooltip(c.areas)}
            {c.areas.map((a: any, i: number) => <Area key={i} data={a.data} dataKey={a.dataKey} stackId={a.stackId} xAxisId={a.xAxisId ?? 0} yAxisId={a.yAxisId ?? 0} type={a.type} connectNulls={a.connectNulls} baseValue={a.baseValue} hide={a.hide} dot={a.dot} stroke={colors[i]} isAnimationActive={false} />)}
            <Probe />
          </AreaChart>);
      const composedItem = (item: any, i: number) => {
        const { kind, xAxisId = 0, yAxisId = 0, ...rest } = item;
        const props = { ...rest, xAxisId, yAxisId, isAnimationActive: false };
        return kind === 'bar' ? <Bar key={i} {...props} fill={colors[i]} />
          : kind === 'scatter' ? <Scatter key={i} {...props} fill={colors[i]} />
          : kind === 'area' ? <Area key={i} {...props} stroke={colors[i]} />
          : <Line key={i} {...props} stroke={colors[i]} />;
      };
      const showComposed = (c: any, Chart: any = ComposedChart, layout?: string) => render(
          <Chart layout={layout} width={c.width} height={c.height} margin={c.margin} data={c.data} stackOffset={c.stackOffset}
            barSize={c.barSize} barGap={c.barGap} barCategoryGap={c.barCategoryGap}>
            {axes(c)}
            {tooltip(c.items, layout === 'vertical' ? 'yAxisId' : 'xAxisId')}
            {c.items.map(composedItem)}
            <Probe />
          </Chart>);
      const showScatter = (c: any) => render(
          <ScatterChart width={c.width} height={c.height} margin={c.margin} data={c.data}>
            {axes(c)}
            {(c.zAxes ?? []).map(({ id = 0, ...z }: any, i: number) => <ZAxis key={'z' + i} zAxisId={id} {...z} />)}
            {tooltip(c.scatters)}
            {c.scatters.map((s: any, i: number) => <Scatter key={i} {...s} fill={colors[i]} isAnimationActive={false} />)}
            <Probe />
          </ScatterChart>);
      (window as any).show = (kind: string, name: string) => ((window as any).kind = kind) &&
        kind === 'parts' ? showParts(PARTS_CASES[name])
        : kind === 'polar' ? showPolar(POLAR_CASES[name])
        : kind === 'axis' ? showAxes(AXIS_CASES[name])
        : kind === 'vertical' ? showComposed(VERTICAL_LAYOUT_CASES[name], { bar: BarChart, line: LineChart, area: AreaChart, composed: ComposedChart }[VERTICAL_LAYOUT_CASES[name].chart], 'vertical')
        : kind === 'scatter' ? showScatter(SCATTER_CHART_CASES[name]) : kind === 'composed' ? showComposed(COMPOSED_CHART_CASES[name]) : kind === 'bar' ? showBar(BAR_CHART_CASES[name]) : kind === 'area' ? showArea(AREA_CHART_CASES[name]) : showLine(LINE_CHART_CASES[name]);
      const toValue = (text: string) => (text === '' || isNaN(Number(text)) ? text : Number(text));
      const num = (e: Element, k: string) => Number(e.getAttribute(k));
      const all = (s: string, p: ParentNode = document) => Array.from(p.querySelectorAll(s));
      const axis = (sel: string, along: 'x2' | 'y2') => all(sel).map(a => {
        const l = a.querySelector('.recharts-cartesian-axis-line')!;
        return {
          line: ['x1', 'y1', 'x2', 'y2'].map(k => num(l, k)),
          ticks: all('.recharts-cartesian-axis-tick', a).map(t => ({ value: t.textContent, at: num(t.querySelector('line')!, along) })),
        };
      });
      (window as any).measure = () => ({
        plot: (window as any).plot,
        // What one sees of every tick text, turned ones included
        texts: all('.recharts-cartesian-axis-tick-value').map(t => { const r = t.getBoundingClientRect(); const s = t.closest('svg')!.getBoundingClientRect(); return [r.left - s.left, r.top - s.top, r.right - s.left, r.bottom - s.top]; }),
        grid: ['horizontal', 'vertical'].map(d => all(\`.recharts-cartesian-grid-\${d} line\`).map(l => num(l, d === 'vertical' ? 'x1' : 'y1')).sort((a, b) => a - b)),
        xAxes: axis('.recharts-xAxis', 'x2'),
        yAxes: axis('.recharts-yAxis', 'y2'),
        // Bars are paths that may be drawn upwards, the box is what one sees
        bars: all('.recharts-bar').map(g => all('.recharts-bar-rectangle path', g).map(p => {
          const { x, y, width, height } = (p as SVGGraphicsElement).getBBox();
          return [x, y, width, height];
        })),
        areas: all('.recharts-area-area').map(p => p.getAttribute('d')),
        curves: all('.recharts-area-curve').map(p => p.getAttribute('d')),
        areaDots: all('.recharts-area-dot').map(d => [num(d, 'cx'), num(d, 'cy')]),
        symbols: all('.recharts-scatter').map(g => all('.recharts-symbols', g).map(p => {
          const [, x, y] = /translate\\(([^,]+), ?([^)]+)\\)/.exec(p.getAttribute('transform')!)!;
          const { width, height } = (p as SVGGraphicsElement).getBBox();
          return [Number(x), Number(y), width, height];
        })),
        scatterLines: all('.recharts-scatter-line path').map(p => p.getAttribute('d')),
        lines: all('.recharts-line-curve').map(p => p.getAttribute('d')),
        dots: all('.recharts-line-dots').map(g => all('circle', g).map(d => [num(d, 'cx'), num(d, 'cy')])),
      });
      (window as any).measureHover = () => {
        const box = document.querySelector('.recharts-tooltip-wrapper') as HTMLElement;
        const cursor = document.querySelector('.recharts-tooltip-cursor');
        return {
          visible: !!box && box.style.visibility === 'visible',
          box: box && (({ x, y, width, height }) => ({ x, y, width, height }))(box.getBoundingClientRect()),
          label: box?.querySelector('.recharts-tooltip-label')?.textContent ?? '',
          items: all('.recharts-tooltip-item').map(i => [i.querySelector('.recharts-tooltip-item-name')?.textContent ?? '', toValue(i.querySelector('.recharts-tooltip-item-value')?.textContent ?? ''), ...(i.querySelector('.recharts-tooltip-item-unit')?.textContent ? [i.querySelector('.recharts-tooltip-item-unit')!.textContent] : [])]),
          cursor: cursor?.getAttribute('d') ?? null,
          activeDots: all('.recharts-active-dot circle').map(d => [num(d, 'cx'), num(d, 'cy')]),
        };
      };
    `,
  },
});

const cdp = process.env.CDP_URL;
const browser = cdp ? await chromium.connectOverCDP(cdp) : await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
const reference = { line: {}, bar: {}, area: {}, composed: {}, scatter: {}, vertical: {}, axis: {}, parts: {}, polar: {} };
try {
  const open = async () => {
    const page = await context.newPage();
    await page.setContent('<style>body{margin:0}</style><body></body>');
    await page.addScriptTag({ content: outputFiles[0].text });
    return page;
  };
  const probe = await open();
  const [fractions, names] = await probe.evaluate(() => [window.fractions, window.names]);
  const measure = async (page, kind, name) => {
    await page.mouse.move(890, 690);
    await page.evaluate(([k, n]) => window.show(k, n), [kind, name]);
    await page.waitForTimeout(80);
    if (kind === 'parts' || kind === 'polar') {
      const [{ plot, xAxes, yAxes }, still, places] = await page.evaluate(n => [window.measure(), window.measureParts(), window.hoverOf(n)], name);
      const hover = [];
      for (const [fx, fy] of places) {
        await page.mouse.move(plot.x + plot.width * fx, plot.y + plot.height * fy);
        await page.waitForTimeout(80);
        hover.push(await page.evaluate(() => window.measureParts()));
      }
      const drags = [];
      for (const step of await page.evaluate(n => window.dragsOf(n), name)) {
        if (typeof step === 'number') {
          await page.evaluate(width => window.resize(width), step);
          await page.waitForTimeout(80);
          drags.push(await page.evaluate(() => window.measureParts()));
          continue;
        }
        const [x, y, dx] = step;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx / 2, y);
        await page.mouse.move(x + dx, y);
        await page.waitForTimeout(80);
        await page.mouse.up();
        await page.mouse.move(700, 550);
        await page.waitForTimeout(80);
        drags.push(await page.evaluate(() => window.measureParts()));
      }
      return { ...(drags.length ? { drags } : {}), plot, xAxes, yAxes, parts: still.parts, ...(still.labels ? { labels: still.labels } : {}), ...(still.legend ? { legend: still.legend } : {}), hover };
    }
    const { bars, lines, dots, areas, curves, areaDots, symbols, scatterLines, grid, texts, ...still } = await page.evaluate(() => window.measure());
    if (kind === 'axis') return { ...still, texts, grid, bars, lines };
    const hover = [];
    // Scatter charts react to their points, all others to the place on their category axis
    const targets = kind === 'scatter' ? symbols.flat()
      : kind === 'vertical' ? fractions.map(f => [still.plot.x + 50, still.plot.y + still.plot.height * f]) : fractions.map(f => [still.plot.x + still.plot.width * f, still.plot.y + 50]);
    for (const [x, y] of targets) {
      await page.mouse.move(x, y);
      await page.waitForTimeout(60);
      hover.push(await page.evaluate(() => window.measureHover()));
    }
    return { ...still, ...{ bar: { bars }, area: { areas, curves, dots: areaDots }, line: { lines, dots }, composed: { bars, areas, curves, lines, symbols }, scatter: { symbols, lines: scatterLines }, vertical: { bars, areas, curves, lines, symbols } }[kind], hover };
  };

  // Fixed order of cases, measured by several pages at the same time
  const queue = Object.entries(names).filter(([kind]) => !only.length || only.includes(kind)).flatMap(([kind, list]) => list.map(name => {
    reference[kind][name] = null;
    return [kind, name];
  }));
  await Promise.all(Array.from({ length: 8 }, async () => {
    const page = await open();
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [kind, name] = next;
      // recharts remembers text sizes without their font, so axes in another font need a page of their own
      const own = ['axis', 'parts', 'polar'].includes(kind) ? await open() : page;
      reference[kind][name] = await measure(own, kind, name);
      if (own !== page) await own.close();
    }
  }));
} finally {
  await context.close();
  await browser.close();
}
for (const [kind, cases] of Object.entries(reference)) {
  if (only.length && !only.includes(kind)) continue;
  fs.writeFileSync(
    path.join(parityDir, `${{ vertical: 'vertical-layout', axis: 'axis', parts: 'parts', polar: 'polar' }[kind] ?? `${kind}-chart`}.reference.ts`),
    `// Generated by tools/parity/capture.mjs from recharts 3.3.0. Do not edit.\n/* eslint-disable */\nexport const ${{ vertical: 'VERTICAL_LAYOUT', axis: 'AXIS', parts: 'PARTS', polar: 'POLAR' }[kind] ?? `${kind.toUpperCase()}_CHART`}_REFERENCE = ${JSON.stringify(cases, null, 1)};\n`,
  );
  console.log(`captured ${Object.keys(cases).length} ${kind} cases`);
}

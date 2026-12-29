// Renders LINE_CHART_CASES with the original recharts and stores the measured coordinates.
// Not part of the test run: use it only to refresh the reference file.
//
//   mkdir /tmp/ref && cd /tmp/ref && npm i recharts@3.3.0 react@18 react-dom@18 react-is@18 esbuild playwright-core
//   REF_DIR=/tmp/ref node tools/parity/capture.mjs
//
// Connects to CDP_URL when it is set, otherwise launches the local Chrome.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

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
      import { LineChart, Line, XAxis, YAxis, Tooltip, usePlotArea } from 'recharts';
      import { LINE_CHART_CASES, HOVER_FRACTIONS } from './line-chart.cases';
      const Probe = () => { (window as any).plot = usePlotArea(); return null; };
      const colors = ['#111111', '#222222', '#333333'];
      let root: any;
      (window as any).names = Object.keys(LINE_CHART_CASES);
      (window as any).fractions = HOVER_FRACTIONS;
      (window as any).show = (name: string) => {
        root?.unmount();
        document.body.innerHTML = '<div id="r"></div>';
        root = createRoot(document.getElementById('r')!);
        const c = LINE_CHART_CASES[name];
        flushSync(() => root.render(
          <LineChart width={c.width} height={c.height} margin={c.margin} data={c.data}>
            {c.xAxes.map((a, i) => <XAxis key={i} label={a.label} orientation={a.orientation as any} xAxisId={a.id ?? 0} dataKey={a.dataKey} type={a.type ?? 'category'} hide={a.hide} reversed={a.reversed} domain={a.domain} />)}
            {c.yAxes.map((a, i) => <YAxis key={i} label={a.label} yAxisId={a.id ?? 0} dataKey={a.dataKey} orientation={a.orientation as any} domain={a.domain} hide={a.hide} reversed={a.reversed} width={a.width} />)}
            {/* Without items on axis 0 ngx-recharts follows the first item, recharts has to be told */}
            <Tooltip isAnimationActive={false} axisId={c.lines.some(l => (l.xAxisId ?? 0) === 0) ? 0 : c.lines[0]?.xAxisId} />
            {c.lines.map((l, i) => <Line key={i} data={l.data} dataKey={l.dataKey} yAxisId={l.yAxisId ?? 0} xAxisId={l.xAxisId ?? 0} connectNulls={l.connectNulls} hide={l.hide} stroke={colors[i]} isAnimationActive={false} />)}
            <Probe />
          </LineChart>));
      };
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
        xAxes: axis('.recharts-xAxis', 'x2'),
        yAxes: axis('.recharts-yAxis', 'y2'),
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
          items: all('.recharts-tooltip-item').map(i => [i.querySelector('.recharts-tooltip-item-name')!.textContent, Number(i.querySelector('.recharts-tooltip-item-value')!.textContent)]),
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
const reference = {};
try {
  const page = await context.newPage();
  await page.setContent('<style>body{margin:0}</style><body></body>');
  await page.addScriptTag({ content: outputFiles[0].text });
  const fractions = await page.evaluate(() => window.fractions);
  for (const name of await page.evaluate(() => window.names)) {
    await page.mouse.move(890, 690);
    await page.evaluate(n => window.show(n), name);
    await page.waitForTimeout(80);
    const still = await page.evaluate(() => window.measure());
    const hover = [];
    for (const f of fractions) {
      await page.mouse.move(still.plot.x + still.plot.width * f, still.plot.y + 50);
      await page.waitForTimeout(60);
      hover.push(await page.evaluate(() => window.measureHover()));
    }
    reference[name] = { ...still, hover };
  }
} finally {
  await context.close();
  await browser.close();
}
fs.writeFileSync(
  path.join(parityDir, 'line-chart.reference.ts'),
  `// Generated by tools/parity/capture.mjs from recharts 3.3.0. Do not edit.\n/* eslint-disable */\nexport const LINE_CHART_REFERENCE = ${JSON.stringify(reference, null, 1)};\n`,
);
console.log(`captured ${Object.keys(reference).length} cases`);

/** Parts around the items: cursor, active and background bars, colors. See line-chart.cases.ts. */
export interface PartsParityCase {
  chart: 'bar' | 'line' | 'area' | 'composed' | 'scatter';
  layout?: 'horizontal' | 'vertical';
  width: number;
  height: number;
  data: Record<string, any>[];
  xAxis: Record<string, any>;
  yAxis: Record<string, any>;
  /** Children in drawing order, by their recharts names and inputs */
  parts: { is: 'Bar' | 'Line' | 'Area' | 'Scatter' | 'Tooltip' | 'Legend' | 'Brush' | 'ReferenceLine' | 'ReferenceArea' | 'ReferenceDot'; errorBars?: Record<string, any>[]; labelLists?: Record<string, any>[]; cells?: Record<string, any>[]; [input: string]: any }[];
  margin?: Record<string, number>;
  /** Drags with the mouse one after the other: from x and y in the chart by a number of pixels to the right. A single number is a new width of the chart. */
  drags?: ([number, number, number] | number)[];
  /** Places of the mouse inside the plot area, as fractions of its size */
  hover: [number, number][];
}

const data = [
  { name: 'A', a: 40, b: 24, n: -30, s: 0.2, z: 0 }, { name: 'B', a: 30, b: 13, n: 18, s: 30, z: null },
  { name: 'C', a: 20, b: 58, n: -12, s: -0.1, z: 3 }, { name: 'D', a: 27, b: 39, n: 25, s: 12, z: 20 },
];
const TOOLTIP = { is: 'Tooltip' as const };
const a = { is: 'Bar' as const, dataKey: 'a', fill: '#8884d8' };
const b = { is: 'Bar' as const, dataKey: 'b', fill: '#82ca9d' };
const line = { is: 'Line' as const, dataKey: 'a', stroke: '#ff7300' };
const area = { is: 'Area' as const, dataKey: 'b', stroke: '#8884d8', fill: '#82ca9d' };
const base: PartsParityCase = {
  chart: 'bar', width: 500, height: 300, data, xAxis: { dataKey: 'name' }, yAxis: {}, parts: [TOOLTIP, a, b], hover: [[0.1, 0.45], [0.6, 0.9]],
};
const down = { layout: 'vertical' as const, xAxis: { type: 'number' }, yAxis: { dataKey: 'name', type: 'category' } };
const cursor = (value: any) => ({ ...TOOLTIP, cursor: value });
const looks = { stroke: 'red', strokeWidth: 2, strokeDasharray: '4 2', fill: 'gold', fillOpacity: 0.4 };

const refLine = (inputs: Record<string, any>) => ({ is: 'ReferenceLine' as const, ...inputs });
const refArea = (inputs: Record<string, any>) => ({ is: 'ReferenceArea' as const, ...inputs });
const refDot = (inputs: Record<string, any>) => ({ is: 'ReferenceDot' as const, r: 6, ...inputs });
const still = { ...base, hover: [] as [number, number][] };
const onLine = { ...still, chart: 'line' as const };
const errorData = [
  { name: 'A', a: 40, b: 24, e: 5, f: [3, 12], x: 10, ex: 4 }, { name: 'B', a: 30, b: 13, e: 9, f: [10, 2], x: 25, ex: [6, 2] },
  { name: 'C', a: 20, b: 58, e: null, f: [4, 14], x: 40, ex: 3 }, { name: 'D', a: 27, b: 39, e: 2, f: [0, 7], x: 60, ex: 0 },
];
const errors = { ...still, data: errorData };
const numbers = { xAxis: { type: 'number', dataKey: 'x' }, yAxis: { type: 'number', dataKey: 'a' } };
const OVERFLOWS = ['discard', 'hidden', 'visible', 'extendDomain'] as const;

const REFERENCE_CASES: Record<string, PartsParityCase> = {
  refDefaults: { ...onLine, parts: [line, refLine({ y: 25 }), refArea({ x1: 'B', x2: 'C' }), refDot({ x: 'B', y: 30 })] },
  refLinesOnLine: { ...onLine, parts: [refLine({ x: 'B', stroke: 'red' }), refLine({ y: 25, stroke: 'blue', strokeWidth: 3, strokeDasharray: '4 2' }), line] },
  refLinesOnBar: { ...still, parts: [a, refLine({ x: 'B', stroke: 'red' }), refLine({ y: 25, stroke: 'blue' })] },
  refLinePositions: { ...still, parts: [a, refLine({ x: 'B', position: 'start' }), refLine({ x: 'B', position: 'middle' }), refLine({ x: 'B', position: 'end' })] },
  refLineSegment: { ...onLine, parts: [line, refLine({ segment: [{ x: 'A', y: 10 }, { x: 'C', y: 35 }], stroke: 'red' })] },
  refLineSegmentOnBar: { ...still, parts: [a, refLine({ segment: [{ x: 'A', y: 10 }, { x: 'C', y: 35 }], stroke: 'red' })] },
  refLineUnknown: { ...onLine, parts: [line, refLine({ x: 'Z' }), refLine({ y: 'text' })] },
  refLinesDown: { ...still, ...down, parts: [a, refLine({ x: 25, stroke: 'red' }), refLine({ y: 'C', stroke: 'blue' })] },
  refLinesReversed: { ...onLine, yAxis: { reversed: true }, parts: [line, refLine({ y: 10 }), refArea({ y1: 5, y2: 15 })] },
  refAreasOnLine: { ...onLine, parts: [line, refArea({ x1: 'B', x2: 'C', y1: 10, y2: 30, fill: 'gold', stroke: 'red', fillOpacity: 0.3 }), refArea({ y1: 5, y2: 15 }), refArea({ x1: 'C' }), refArea({ y2: 8 })] },
  refAreasOnBar: { ...still, parts: [refArea({ x1: 'B', x2: 'C' }), refArea({ x1: 'D', y1: 10 }), a] },
  refAreaDown: { ...still, ...down, parts: [a, refArea({ y1: 'B', y2: 'C', x1: 10, x2: 30 })] },
  refDots: { ...onLine, parts: [line, refDot({ x: 'C', y: 20, fill: 'gold', stroke: 'red', strokeWidth: 3 }), refDot({ x: 'A', y: 0, r: 10 })] },
  refDotsOnBar: { ...still, parts: [a, refDot({ x: 'B', y: 30 }), refDot({ x: 'B' })] },
  refsOnScatter: { ...still, chart: 'scatter', data: errorData, ...numbers, parts: [{ is: 'Scatter', dataKey: 'a', fill: '#8884d8' }, refLine({ x: 30 }), refArea({ x1: 20, x2: 50, y1: 5 }), refDot({ x: 45, y: 25 })] },
  refsSecondAxis: { ...onLine, yAxis: { yAxisId: 'v' }, parts: [{ ...line, yAxisId: 'v' }, refLine({ y: 25, yAxisId: 'v' }), refDot({ x: 'B', y: 10, yAxisId: 'v' })] },
  ...Object.fromEntries(OVERFLOWS.flatMap(ifOverflow => [
    [`refLine_${ifOverflow}`, { ...onLine, parts: [line, refLine({ y: 75, ifOverflow }), refLine({ y: -12, ifOverflow })] }],
    [`refArea_${ifOverflow}`, { ...onLine, parts: [line, refArea({ y1: 30, y2: 90, ifOverflow })] }],
    [`refDot_${ifOverflow}`, { ...onLine, parts: [line, refDot({ x: 'B', y: 90, ifOverflow })] }],
  ])),
  errorsOnBars: { ...errors, parts: [{ ...a, errorBars: [{ dataKey: 'e' }] }, { ...b, errorBars: [{ dataKey: 'f', stroke: 'red', strokeWidth: 3, width: 8 }] }] },
  errorsOnBarsDown: { ...errors, ...down, parts: [{ ...a, errorBars: [{ dataKey: 'e' }] }, { ...b, errorBars: [{ dataKey: 'f' }] }] },
  errorsOnStack: { ...errors, parts: [{ ...a, stackId: 's', errorBars: [{ dataKey: 'e' }] }, { ...b, stackId: 's', errorBars: [{ dataKey: 'f' }] }] },
  errorsOnLine: { ...errors, chart: 'line', parts: [{ ...line, errorBars: [{ dataKey: 'f' }] }] },
  errorsOnLineDown: { ...errors, chart: 'line', ...down, parts: [{ ...line, errorBars: [{ dataKey: 'e' }] }] },
  errorsOnScatter: { ...errors, chart: 'scatter', ...numbers, parts: [{ is: 'Scatter', dataKey: 'a', fill: '#8884d8', errorBars: [{ dataKey: 'e', direction: 'y' }, { dataKey: 'ex', direction: 'x' }] }] },
  errorsBeyondDomain: { ...errors, data: errorData.map(row => ({ ...row, e: 45 })), parts: [{ ...a, errorBars: [{ dataKey: 'e' }] }] },
};

const legend = (inputs: Record<string, any> = {}) => ({ is: 'Legend' as const, ...inputs });
const SYMBOLS = ['line', 'plainline', 'square', 'rect', 'circle', 'cross', 'diamond', 'star', 'triangle', 'wye'];
// Bars of the same data key share one place in recharts, so every bar gets a key of its own
const KEYS = Array.from({ length: 10 }, (_, i) => `k${i}`);
const manyKeys = data.map((row, r) => ({ ...row, ...Object.fromEntries(KEYS.map((key, i) => [key, 10 + ((r * 7 + i * 5) % 30)])) }));
const many = KEYS.slice(0, 9).map((dataKey, i) => ({ ...a, dataKey, name: `Series number ${9 - i}` }));

const LEGEND_CASES: Record<string, PartsParityCase> = {
  legend: { ...still, parts: [b, a, legend()] },
  legendOnLine: { ...onLine, parts: [line, { ...line, dataKey: 'b', stroke: 'blue', strokeDasharray: '4 2' }, legend()] },
  legendOnComposed: { ...still, chart: 'composed', parts: [area, { ...area, dataKey: 'n', stroke: 'none' }, a, { ...line, dataKey: 's' }, legend()] },
  legendOnScatter: { ...still, chart: 'scatter', data: errorData, ...numbers, parts: [{ is: 'Scatter', name: 'Points', dataKey: 'a', fill: '#8884d8' }, legend()] },
  legendHidden: { ...still, parts: [{ ...a, hide: true }, b, legend()] },
  legendInactiveColor: { ...still, parts: [{ ...a, hide: true }, b, legend({ inactiveColor: 'red' })] },
  legendTypes: { ...still, data: manyKeys, parts: [...SYMBOLS.map((legendType, i) => ({ ...a, dataKey: KEYS[i], name: legendType, legendType })), { ...b, legendType: 'none' }, legend()] },
  legendIconType: { ...still, parts: [a, b, legend({ iconType: 'star', iconSize: 30 })] },
  legendUnsorted: { ...still, parts: [b, a, legend({ itemSorter: null })] },
  legendWrapped: { ...still, data: manyKeys, parts: [...many, legend()] },
  legendWidth: { ...still, data: manyKeys, parts: [...many.slice(0, 4), legend({ width: 200 })] },
  legendSize: { ...still, parts: [a, b, legend({ layout: 'vertical', align: 'right', width: 120, height: 90 })] },
  legendMargin: { ...still, margin: { top: 20, right: 40, bottom: 30, left: 10 }, parts: [a, b, legend()] },
  legendStyled: { ...still, parts: [a, b, legend({ wrapperStyle: { top: 10, left: 90, paddingTop: 12 } })] },
  legendOnStack: { ...still, ...down, parts: [{ ...a, stackId: 's' }, { ...b, stackId: 's' }, legend({ verticalAlign: 'top' })] },
  ...Object.fromEntries(['horizontal', 'vertical'].flatMap(layout => ['left', 'center', 'right'].flatMap(align => ['top', 'middle', 'bottom'].map(verticalAlign =>
    [`legend_${layout}_${align}_${verticalAlign}`, { ...still, parts: [a, b, legend({ layout, align, verticalAlign })] }])))),
};

const POSITIONS = ['top', 'bottom', 'left', 'right', 'center', 'inside', 'insideLeft', 'insideRight', 'insideTop', 'insideBottom',
  'insideTopLeft', 'insideTopRight', 'insideBottomLeft', 'insideBottomRight'];
const negative = { ...a, dataKey: 'n' };

const LABEL_CASES: Record<string, PartsParityCase> = {
  labelOnBar: { ...still, parts: [{ ...a, label: true }, b] },
  labelOnLine: { ...onLine, parts: [{ ...line, label: true }] },
  labelOnArea: { ...still, chart: 'area', parts: [{ ...area, label: true }] },
  labelStyled: { ...still, parts: [{ ...a, label: { position: 'top', fill: 'red', offset: 12 } }] },
  labelAngled: { ...still, parts: [{ ...a, label: { position: 'insideTop', angle: -90, offset: 20 } }] },
  areaDots: { ...still, chart: 'area', parts: [{ ...area, dot: true }] },
  areaDotsDefault: { ...still, chart: 'area', parts: [{ is: 'Area', dataKey: 'b', dot: true }] },
  labelNull: { ...still, parts: [{ ...a, dataKey: 'z', label: { position: 'top' } }] },
  labelOnRange: { ...still, data: [{ name: 'A', r: [5, 20] }, { name: 'B', r: [10, 40] }], parts: [{ ...a, dataKey: 'r', label: { position: 'top' } }] },
  labelOnStack: { ...still, parts: [{ ...a, stackId: 's', label: true }, { ...b, stackId: 's', label: true }] },
  ...Object.fromEntries(POSITIONS.flatMap(position => [
    [`label_${position}`, { ...still, parts: [{ ...a, label: { position } }] }],
    [`labelNegative_${position}`, { ...still, parts: [{ ...negative, label: { position } }] }],
    [`labelDown_${position}`, { ...still, ...down, parts: [{ ...negative, label: { position } }] }],
    [`labelArea_${position}`, { ...onLine, parts: [line, refArea({ x1: 'B', x2: 'C', y1: 10, y2: 30, label: { value: 'Area', position } })] }],
  ])),
  listOnBar: { ...still, parts: [{ ...a, labelLists: [{ position: 'top' }, { dataKey: 'name', position: 'insideBottom', fill: 'white' }] }, b] },
  listOnLine: { ...onLine, parts: [{ ...line, labelLists: [{ position: 'top', offset: 10 }] }] },
  listOnArea: { ...still, chart: 'area', parts: [{ ...area, labelLists: [{ dataKey: 'name', position: 'top' }] }] },
  listOnScatter: { ...still, chart: 'scatter', data: errorData, ...numbers, parts: [{ is: 'Scatter', dataKey: 'a', fill: '#8884d8', labelLists: [{ dataKey: 'name', position: 'right' }] }] },
  listHidden: { ...still, parts: [{ ...a, hide: true, labelLists: [{ position: 'top' }] }, b] },
  refLabels: { ...onLine, parts: [line, refLine({ y: 25, label: 'Limit' }), refLine({ x: 'B', label: { value: 'Here', position: 'insideTopLeft' } }), refArea({ x1: 'B', x2: 'C', label: 'Range' }), refDot({ x: 'C', y: 30, label: { value: 'Dot', position: 'top' } })] },
  refLineLabelTop: { ...onLine, parts: [line, refLine({ y: 25, label: { value: 'Limit', position: 'top', fill: 'red' } }), refLine({ x: 'C', label: { value: 'Here', position: 'right' } })] },
  refLineLabelSegment: { ...onLine, parts: [line, refLine({ segment: [{ x: 'A', y: 10 }, { x: 'C', y: 35 }], label: { value: 'Segment', position: 'top' } })] },
  axisLabels: { ...onLine, xAxis: { dataKey: 'name', label: 'Names' }, yAxis: { label: 'Values' }, parts: [line] },
  axisLabelObjects: { ...onLine, xAxis: { dataKey: 'name', height: 50, label: { value: 'Names', position: 'insideBottom' } }, yAxis: { label: { value: 'Values', angle: -90, position: 'insideLeft', fill: 'red' } }, parts: [line] },
};

const brush = (inputs: Record<string, any> = {}) => ({ is: 'Brush' as const, ...inputs });
const weeks = Array.from({ length: 11 }, (_, i) => ({ name: `W${i}`, a: 10 + ((i * 17) % 40), b: 5 + ((i * 11) % 30) }));
const onWeeks = { ...onLine, data: weeks };
const partly = { startIndex: 2, endIndex: 7, alwaysShowText: true, dataKey: 'name' };

// The brush is 40 high and stands at the bottom: the middle of it is at y 275
const BRUSH_CASES: Record<string, PartsParityCase> = {
  brush: { ...onWeeks, parts: [line, brush()] },
  brushPart: { ...onWeeks, parts: [line, brush(partly)] },
  brushOnBar: { ...onWeeks, chart: 'bar', parts: [TOOLTIP, a, b, brush(partly)], hover: [[0.1, 0.5]] },
  brushStyled: { ...onWeeks, parts: [line, brush({ ...partly, height: 20, travellerWidth: 12, stroke: 'red', fill: 'gold' })] },
  brushPlaced: { ...onWeeks, parts: [line, brush({ x: 100, y: 20, width: 200, height: 30, alwaysShowText: true })] },
  brushWithLegend: { ...onWeeks, parts: [line, brush(partly), legend()] },
  brushMargin: { ...onWeeks, margin: { top: 10, right: 30, bottom: 20, left: 20 }, parts: [line, brush(partly)] },
  brushTopAxis: { ...onWeeks, xAxis: { dataKey: 'name', orientation: 'top' }, parts: [line, brush(partly)] },
  brushDragStart: { ...onWeeks, parts: [TOOLTIP, line, brush({ alwaysShowText: true })], drags: [[67, 275, 100]] },
  brushDragEnd: { ...onWeeks, parts: [TOOLTIP, line, brush({ alwaysShowText: true })], drags: [[492, 275, -150], [342, 275, 60]] },
  // Not with startIndex and endIndex: recharts moves the travellers back to them after the first drag, but not the data
  brushDragSlide: { ...onWeeks, parts: [TOOLTIP, line, brush({ alwaysShowText: true })], drags: [[492, 275, -150], [200, 275, 60], [250, 275, 400], [400, 275, -700]] },
  brushDragAcross: { ...onWeeks, parts: [TOOLTIP, line, brush({ alwaysShowText: true })], drags: [[492, 275, -150], [67, 275, 330]] },
  brushDragBeyond: { ...onWeeks, parts: [TOOLTIP, line, brush({ alwaysShowText: true })], drags: [[67, 275, -80], [492, 275, 90]] },
  brushResized: { ...onWeeks, parts: [TOOLTIP, line, brush({ alwaysShowText: true })], drags: [[67, 275, 150], 400, [391, 275, -100], 600] },
  brushGapPart: { ...onWeeks, parts: [TOOLTIP, line, brush({ gap: 3, startIndex: 2, endIndex: 7, alwaysShowText: true })], drags: [350] },
  brushOneRow: { ...onWeeks, data: weeks.slice(0, 1), parts: [TOOLTIP, line, brush({ alwaysShowText: true })] },
  brushGap: { ...onWeeks, parts: [TOOLTIP, line, brush({ gap: 3, alwaysShowText: true })], drags: [[67, 275, 120], [492, 275, -110]] },
};

/** Labels that are wider than their bar */
const described = data.map((row, i) => ({ ...row, text: ['one', 'two words', 'some more words', 'a label of six short words', 'x', 'incomprehensibilities'][i % 6] }));
const texts = (position: string) => [{ dataKey: 'text', position }];

const cells = [{ fill: 'red' }, { stroke: 'blue', strokeWidth: 3 }, { fill: 'gold', opacity: 0.5 }];
const painted = data.map((row, i) => ({ ...row, ...(i % 2 ? { fill: 'orange' } : { stroke: 'black' }) }));

export const PARTS_CASES: Record<string, PartsParityCase> = {
  barCells: { ...base, parts: [TOOLTIP, { ...a, cells, labelLists: [{ position: 'top' }] }, b] },
  barRowColors: { ...base, data: painted, parts: [TOOLTIP, { ...a, cells: [{}, { fill: 'red' }] }, b] },
  scatterCells: { ...base, chart: 'scatter', xAxis: { dataKey: 'a', type: 'number' }, yAxis: { dataKey: 'b', type: 'number' }, parts: [{ is: 'Scatter', fill: 'teal', cells, labelLists: [{ dataKey: 'name', position: 'top' }] }], hover: [] },
  scatterRowColors: { ...base, chart: 'scatter', data: painted, xAxis: { dataKey: 'a', type: 'number' }, yAxis: { dataKey: 'b', type: 'number' }, parts: [{ is: 'Scatter', fill: 'teal' }], hover: [] },
  tooltipUnits: { ...base, chart: 'composed', parts: [TOOLTIP, { ...a, unit: ' cm' }, { ...line, dataKey: 'b', unit: ' kg' }, { ...area, unit: '%' }] },
  barTextInside: { ...base, data: described, parts: [{ ...a, labelLists: texts('inside') }], hover: [] },
  barTextTop: { ...base, data: described, parts: [{ ...a, labelLists: texts('top') }, b], hover: [] },
  barTextInsideTop: { ...base, data: described, parts: [{ ...a, labelLists: texts('insideTop') }], hover: [] },
  barTextRight: { ...base, data: described, parts: [{ ...a, labelLists: texts('right') }], hover: [] },
  barTextLeft: { ...base, data: described, parts: [{ ...a, labelLists: texts('left') }], hover: [] },
  barTextLeftDown: { ...base, ...down, data: described, parts: [{ ...a, labelLists: texts('left') }], hover: [] },
  barTextLeftNegative: { ...base, data: described, parts: [{ ...negative, labelLists: texts('left') }], hover: [] },
  barTextRightNegativeDown: { ...base, ...down, data: described, parts: [{ ...negative, labelLists: texts('right') }], hover: [] },
  barRowFillOpacity: { ...base, data: data.map((row, i) => ({ ...row, fillOpacity: 0.2 + i / 10 })), parts: [a], hover: [] },
  barTextRightDown: { ...base, ...down, data: described, parts: [{ ...a, labelLists: texts('right') }], hover: [] },
  barTextInsideLeftDown: { ...base, ...down, data: described, parts: [{ ...a, labelLists: texts('insideLeft') }], hover: [] },
  scatterText: { ...base, chart: 'scatter', data: described, xAxis: { dataKey: 'a', type: 'number' }, yAxis: { dataKey: 'b', type: 'number' }, parts: [{ is: 'Scatter', fill: 'teal', labelLists: texts('right') }], hover: [] },
  ...BRUSH_CASES,
  ...LABEL_CASES,
  ...LEGEND_CASES,
  ...REFERENCE_CASES,
  barCursor: base,
  barCursorInFront: { ...base, parts: [a, b, TOOLTIP] },
  barCursorBetween: { ...base, parts: [a, TOOLTIP, b] },
  barCursorDown: { ...base, ...down },
  barCursorOff: { ...base, parts: [cursor(false), a] },
  barCursorStyled: { ...base, parts: [cursor(looks), a] },
  lineCursor: { ...base, chart: 'line', parts: [TOOLTIP, line] },
  lineCursorDown: { ...base, ...down, chart: 'line', parts: [TOOLTIP, line] },
  lineCursorStyled: { ...base, chart: 'line', parts: [cursor(looks), line] },
  areaCursor: { ...base, chart: 'area', parts: [area, TOOLTIP] },
  composedCursor: { ...base, chart: 'composed', parts: [TOOLTIP, area, a, line] },
  scatterCursor: { ...base, chart: 'scatter', xAxis: { dataKey: 'a', type: 'number' }, yAxis: { dataKey: 'b', type: 'number' }, parts: [TOOLTIP, { is: 'Scatter', fill: '#8884d8' }], hover: [[0.676, 0.348]] },
  notShared: { ...base, parts: [{ ...TOOLTIP, shared: false }, a, b], hover: [[0.08, 0.9], [0.17, 0.95], [0.5, 0.01], [0.92, 0.9]] },
  notSharedDown: { ...base, ...down, parts: [{ ...TOOLTIP, shared: false }, a, b], hover: [[0.05, 0.08], [0.95, 0.3], [0.05, 0.92]] },
  notSharedStacked: { ...base, parts: [{ ...TOOLTIP, shared: false }, { ...a, stackId: 's' }, { ...b, stackId: 's' }], hover: [[0.12, 0.95], [0.12, 0.4]] },
  activeBar: { ...base, parts: [TOOLTIP, { ...a, activeBar: { fill: 'gold', stroke: 'red', strokeWidth: 2 } }, b] },
  barOutline: { ...base, parts: [TOOLTIP, { ...a, activeBar: { fill: 'gold', stroke: 'red' } }, { ...b, stroke: 'blue' }] },
  activeBarNotShared: { ...base, parts: [{ ...TOOLTIP, shared: false }, { ...a, activeBar: { fill: 'gold' } }, { ...b, activeBar: { fill: 'pink' } }], hover: [[0.08, 0.9], [0.17, 0.95]] },
  minPointSize: { ...base, parts: [{ ...a, dataKey: 's', minPointSize: 8 }, { ...b, dataKey: 'z', minPointSize: 5 }], hover: [] },
  minPointSizeDown: { ...base, ...down, parts: [{ ...a, dataKey: 's', minPointSize: 8 }, { ...b, dataKey: 'z', minPointSize: 5 }], hover: [] },
  minPointSizeFunction: { ...base, parts: [{ ...a, dataKey: 's', minPointSize: (value: any) => (value < 0 ? 20 : 6) }], hover: [] },
  background: { ...base, parts: [{ ...a, background: true }, b], hover: [] },
  backgroundStyled: { ...base, parts: [{ ...a, background: { fill: '#def', stroke: 'navy' } }], hover: [] },
  backgroundDown: { ...base, ...down, parts: [{ ...a, background: true }, b], hover: [] },
  rounded: { ...base, parts: [{ ...a, radius: 6 }, { ...b, radius: [10, 0, 4, 0] }], hover: [] },
  roundedNegative: { ...base, parts: [{ ...a, dataKey: 'n', radius: [10, 10, 0, 0] }], hover: [] },
  defaultColors: { ...base, chart: 'composed', parts: [{ is: 'Area', dataKey: 'b' }, a, { is: 'Line', dataKey: 'n' }], hover: [] },
  styledItems: { ...base, chart: 'composed', parts: [{ ...area, fillOpacity: 0.2, strokeWidth: 3 }, { ...a, stroke: 'navy', strokeWidth: 2 }, { ...line, strokeWidth: 4, strokeDasharray: '5 5' }], hover: [] },
};

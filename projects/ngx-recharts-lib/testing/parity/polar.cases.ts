/** Cases of the polar charts. Drawn with recharts 3.3.0 by tools/parity/capture.mjs and with this library in polar.parity.spec.ts. */
export interface PolarPart {
  is: 'Pie' | 'Tooltip' | 'Legend';
  /** Colors of the Cell children */
  cells?: string[];
  labelLists?: Record<string, any>[];
  [input: string]: any;
}

export interface PolarParityCase {
  chart: 'pie';
  width: number;
  height: number;
  data?: Record<string, any>[];
  /** Inputs of the chart */
  inputs?: Record<string, any>;
  parts: PolarPart[];
  /** Places of the mouse as fractions of the plot area */
  hover: [number, number][];
}

const data = [{ name: 'A', v: 400, w: 24 }, { name: 'B', v: 300, w: 13 }, { name: 'C', v: 200, w: 98 }, { name: 'D', v: 100, w: 39 }];
const TOOLTIP: PolarPart = { is: 'Tooltip' };
const pie = (inputs: Record<string, any> = {}): PolarPart => ({ is: 'Pie', data, dataKey: 'v', ...inputs });
const pies = (...parts: PolarPart[]): PolarParityCase => ({ chart: 'pie', width: 400, height: 300, parts, hover: [] });

export const POLAR_CASES: Record<string, PolarParityCase> = {
  pie: pies(pie()),
  pieChartData: { ...pies({ is: 'Pie', dataKey: 'v' }), data },
  pieRing: pies(pie({ innerRadius: 40, outerRadius: 80 })),
  piePercent: pies(pie({ cx: '30%', cy: '60%', innerRadius: '20%', outerRadius: '50%' })),
  pieHalf: pies(pie({ startAngle: 180, endAngle: 0 })),
  pieClockwise: pies(pie({ startAngle: 90, endAngle: -270 })),
  piePadding: pies(pie({ innerRadius: 40, paddingAngle: 5 })),
  piePaddingPart: pies(pie({ innerRadius: 40, paddingAngle: 5, startAngle: 20, endAngle: 200 })),
  pieMinAngle: pies(pie({ minAngle: 30, data: [{ name: 'A', v: 990 }, { name: 'B', v: 5 }, { name: 'C', v: 0 }, { name: 'D', v: 5 }] })),
  // Without padding: recharts adds it for the zero too while drawing, away from its own angles and labels
  pieZero: pies(pie({ data: [{ name: 'A', v: 3 }, { name: 'B', v: 0 }, { name: 'C', v: null }, { name: 'D', v: 5 }] })),
  pieOne: pies(pie({ data: data.slice(0, 1), paddingAngle: 5 })),
  pieAllZero: pies(pie({ data: [{ name: 'A', v: 0 }, { name: 'B', v: 0 }] })),
  pieCorner: pies(pie({ innerRadius: 40, cornerRadius: 10 })),
  pieCells: pies(pie({ cells: ['red', 'green', 'blue', 'gold'] })),
  pieDataFill: pies(pie({ data: data.map((row, i) => ({ ...row, fill: ['red', 'green', 'blue', 'gold'][i] })) })),
  pieStyled: pies(pie({ fill: '#82ca9d', stroke: 'black', strokeWidth: 3 })),
  pieTwo: pies(pie({ outerRadius: 50, fill: '#8884d8' }), pie({ dataKey: 'w', innerRadius: 60, outerRadius: 80, fill: '#82ca9d', label: true })),
  pieHidden: pies(pie({ hide: true }), pie({ dataKey: 'w', outerRadius: 40 })),
  pieMargin: { ...pies(pie()), inputs: { margin: { top: 40, right: 10, bottom: 0, left: 60 } } },
  pieLabel: pies(pie({ label: true })),
  pieLabelNoLine: pies(pie({ label: true, labelLine: false, outerRadius: 80, fill: '#82ca9d' })),
  pieLabelStyled: pies(pie({ label: { fill: 'red', offsetRadius: 40 }, labelLine: { stroke: 'blue' }, outerRadius: 70 })),
  pieLabelCells: pies(pie({ label: true, outerRadius: 80, cells: ['red', 'green', 'blue', 'gold'] })),
  pieLabelList: pies(pie({ labelLists: [{ dataKey: 'name' }] })),
  pieLabelListOutside: pies(pie({ outerRadius: 80, labelLists: [{ dataKey: 'name', position: 'outside', offset: 12 }] })),
  pieLegend: pies(pie({ cells: ['red', 'green', 'blue', 'gold'] }), { is: 'Legend' }),
  pieLegendType: pies(pie({ legendType: 'circle' }), { is: 'Legend', verticalAlign: 'top' }),
  pieTooltip: { ...pies(pie(), TOOLTIP), hover: [[0.6, 0.35], [0.35, 0.5], [0.02, 0.02]] },
  pieTooltipTwo: { ...pies(pie({ outerRadius: 50 }), pie({ dataKey: 'w', innerRadius: 60, outerRadius: 80, name: 'ignored' }), TOOLTIP), hover: [[0.55, 0.4], [0.5, 0.26]] },
};

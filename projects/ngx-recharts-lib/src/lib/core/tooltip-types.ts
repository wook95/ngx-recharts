export interface TooltipViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AllowEscapeViewBox {
  x?: boolean;
  y?: boolean;
}

export type TooltipFormatter = (value: any, name: string, props: any) => string | [string, string];
export type LabelFormatter = (label: string, payload: any[]) => string;
export type ItemSorter = (a: any, b: any) => number;

export interface TooltipConfig {
  // Core properties
  separator?: string;
  offset?: number;
  filterNull?: boolean;
  
  // Style properties
  itemStyle?: Record<string, any>;
  wrapperStyle?: Record<string, any>;
  contentStyle?: Record<string, any>;
  labelStyle?: Record<string, any>;
  
  // Cursor properties
  cursor?: boolean | { stroke?: string; strokeWidth?: number; strokeDasharray?: string };
  
  // ViewBox properties
  viewBox?: TooltipViewBox;
  allowEscapeViewBox?: AllowEscapeViewBox;
  
  // Position properties
  position?: { x?: number; y?: number };
  
  // Formatter functions
  formatter?: TooltipFormatter;
  labelFormatter?: LabelFormatter;
  itemSorter?: ItemSorter;
  
  // Behavior properties
  shared?: boolean;
  /** Keeps the tooltip where the pointer left the chart */
  active?: boolean;
  /** Row with a tooltip until the pointer enters the chart */
  defaultIndex?: number | string;
  trigger?: 'hover' | 'click';
  /** Category axis whose rows the tooltip shows */
  axisId?: string | number;
  /** Puts the box on the left of the pointer, or above it */
  reverseDirection?: { x?: boolean; y?: boolean };
  snapToDataPoint?: boolean; // Snap tooltip to exact data point coordinates
  
  // Animation properties
  isAnimationActive?: boolean;
  animationDuration?: number;
  animationEasing?: 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'linear';
}

// Default tooltip configuration
export const DEFAULT_TOOLTIP_CONFIG: Required<TooltipConfig> = {
  separator: ' : ',
  offset: 10,
  filterNull: true,
  itemStyle: {},
  wrapperStyle: {},
  contentStyle: {},
  labelStyle: {},
  cursor: true,
  viewBox: undefined as any,
  allowEscapeViewBox: { x: false, y: false },
  position: undefined as any,
  formatter: undefined as any,
  labelFormatter: undefined as any,
  itemSorter: undefined as any,
  shared: true,
  active: false,
  defaultIndex: undefined as any,
  trigger: 'hover',
  axisId: 0,
  reverseDirection: { x: false, y: false },
  snapToDataPoint: false,
  isAnimationActive: true,
  animationDuration: 400,
  animationEasing: 'ease'
};
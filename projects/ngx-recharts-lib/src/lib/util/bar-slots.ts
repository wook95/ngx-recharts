import { GraphicalItemInfo } from '../services/graphical-item-registry.service';

/** Place of a bar, or of a whole stack of bars, measured from the start of its category band */
export interface BarSlot {
  offset: number;
  size: number;
}

export interface BarSlotOptions {
  barSize?: number;
  barGap: number;
  barCategoryGap: number | string;
  maxBarSize?: number;
}

/**
 * Divides a category band between the bars. A stack takes one slot, stacks come before plain bars.
 * Port of getBarPositions in recharts/src/state/selectors/barSelectors.ts, including its rounding.
 */
export function getBarSlot(
  bars: GraphicalItemInfo[],
  id: string,
  bandwidth: number,
  { barSize, barGap, barCategoryGap, maxBarSize }: BarSlotOptions,
): BarSlot {
  // A plain object like in recharts, because it puts numeric stack ids first
  const stacks: Record<string, GraphicalItemInfo[]> = {};
  for (const bar of bars) {
    if (bar.stackId != null) (stacks[bar.stackId] ??= []).push(bar);
  }
  const slots = [...Object.values(stacks), ...bars.filter(bar => bar.stackId == null).map(bar => [bar])];
  const index = Math.max(0, slots.findIndex(slot => slot.some(bar => bar.id === id)));
  const count = Math.max(1, slots.length);
  const sizes = slots.map(([first]) => first.barSize ?? barSize);

  if (sizes[0] !== undefined) {
    const total = sizes.reduce<number>((sum, size) => sum + (size ?? 0), 0);
    const overflows = total + (count - 1) * barGap >= bandwidth;
    const gap = overflows ? 0 : barGap;
    // Bars that do not even fit without gaps share 90% of the band, if there is one
    const fitted = overflows && total >= bandwidth && bandwidth > 0 ? sizes.map(() => (bandwidth / count) * 0.9) : sizes.map(size => size ?? 0);
    const used = fitted.reduce((sum, size) => sum + size, 0) + (count - 1) * gap;
    const start = Math.trunc((bandwidth - used) / 2);
    return {
      offset: start + fitted.slice(0, index).reduce((sum, size) => sum + size + gap, 0),
      size: fitted[index],
    };
  }

  const percent = typeof barCategoryGap === 'string' && barCategoryGap.endsWith('%');
  const margin = Math.min(bandwidth, percent ? (bandwidth * parseFloat(barCategoryGap)) / 100 : Number(barCategoryGap));
  const gap = bandwidth - 2 * margin - (count - 1) * barGap <= 0 ? 0 : barGap;
  let slotSize = (bandwidth - 2 * margin - (count - 1) * gap) / count;
  if (slotSize > 1) slotSize = Math.trunc(slotSize);
  // Negative when the margins are wider than the band. recharts draws such bars backwards.
  const size = maxBarSize === undefined ? slotSize : Math.min(slotSize, maxBarSize);
  return { offset: margin + (slotSize + gap) * index + (slotSize - size) / 2, size };
}

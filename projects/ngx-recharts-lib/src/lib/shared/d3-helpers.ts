import {
  Series,
  stackOffsetExpand,
  stackOffsetNone,
  stackOffsetWiggle,
  stackOffsetSilhouette,
} from 'd3-shape';
import { StackOffsetType } from '../services/chart-data.service';

/**
 * Positive values pile up above zero, negative ones below. Unlike stackOffsetDiverging of d3 every
 * item starts at the end that is closest to zero. Port of offsetSign in recharts/src/util/ChartUtils.ts.
 */
function stackOffsetSign(series: Series<any, any>): void {
  for (let row = 0; row < (series[0]?.length ?? 0); row++) {
    let positive = 0;
    let negative = 0;
    for (const item of series as unknown as [number, number][][]) {
      const value = item[row][1] - item[row][0] || 0;
      item[row][0] = value >= 0 ? positive : negative;
      item[row][1] = item[row][0] + value;
      if (value >= 0) positive += value;
      else negative += value;
    }
  }
}

export function getD3StackOffset(type: StackOffsetType) {
  switch (type) {
    case 'expand': return stackOffsetExpand;
    case 'wiggle': return stackOffsetWiggle;
    case 'silhouette': return stackOffsetSilhouette;
    case 'sign': return stackOffsetSign;
    case 'none':
    default:
      return stackOffsetNone;
  }
}

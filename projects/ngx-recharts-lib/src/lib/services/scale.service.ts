import { Injectable } from '@angular/core';
import {
  scaleBand, scaleIdentity, scaleLinear, scaleLog, scalePow, scaleRadial, scaleSqrt, scaleSymlog, scaleTime, scaleUtc, ScaleLinear, ScaleBand, ScaleTime,
} from 'd3-scale';
import { AxisScale } from '../core/axis-types';
import { ChartData, getNumericDataValue } from '../core/types';

export type Scale = ScaleLinear<number, number> | ScaleBand<string> | ScaleTime<number, number>;

const NUMBER_SCALES: Record<string, () => any> = {
  auto: scaleLinear, linear: scaleLinear, log: scaleLog, pow: scalePow, sqrt: scaleSqrt, symlog: scaleSymlog,
  radial: scaleRadial, identity: scaleIdentity, time: scaleTime, utc: scaleUtc,
};

@Injectable({
  providedIn: 'root'
})
export class ScaleService {

  createLinearScale(domain: [number, number], range: [number, number]): ScaleLinear<number, number> {
    return scaleLinear()
      .domain(domain)
      .range(range);
  }

  /** Scale of a number axis. It is called like a linear scale, whatever its kind. */
  createNumberScale(scale: AxisScale, domain: [number, number], range: [number, number]): ScaleLinear<number, number> {
    const created = typeof scale === 'function' ? scale.copy() : (NUMBER_SCALES[scale] ?? scaleLinear)();
    return created.domain(domain).range(range);
  }

  createBandScale(domain: string[], range: [number, number]): ScaleBand<string> {
    return scaleBand()
      .domain(domain)
      .range(range)
      .padding(0.1);
  }

  createTimeScale(domain: [Date, Date], range: [number, number]): ScaleTime<number, number> {
    return scaleTime()
      .domain(domain)
      .range(range);
  }

  // Extract domain from data
  getLinearDomain(data: ChartData[], dataKey: string): [number, number] {
    if (data.length === 0) return [0, 0];
    const values = data.map(item => getNumericDataValue(item, dataKey));
    let min = values[0], max = values[0];
    for (const v of values) {
      if (v < min) min = v;
      if (v > max) max = v;
    }

    // Include 0 in domain for better visualization (recharts behavior)
    const domainMin = min > 0 ? 0 : min;
    const domainMax = max < 0 ? 0 : max;

    return [domainMin, domainMax];
  }

  getCategoryDomain(data: ChartData[], dataKey: string): string[] {
    return data.map(item => String(item[dataKey] || ''));
  }

  // Generate ticks for axes
  generateLinearTicks(scale: ScaleLinear<number, number>, count: number = 5) {
    return scale.ticks(count).map(value => ({
      value,
      coordinate: scale(value)
    }));
  }

  generateBandTicks(scale: ScaleBand<string>) {
    return scale.domain().map(value => ({
      value,
      coordinate: (scale(value) || 0) + scale.bandwidth() / 2
    }));
  }
  
  // For Area/Line charts - use band start position, not center
  generateContinuousTicks(scale: ScaleBand<string>) {
    return scale.domain().map(value => ({
      value,
      coordinate: scale(value) || 0  // Start at band beginning for continuous data
    }));
  }
}
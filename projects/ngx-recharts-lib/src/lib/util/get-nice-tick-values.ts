import Decimal from 'decimal.js-light';

/**
 * Port of recharts/src/util/scale/getNiceTickValues.ts.
 * Decimal keeps steps such as 0.1 free of floating point drift.
 */
function getDigitCount(value: number): number {
  return value === 0 ? 1 : Math.floor(new Decimal(value).abs().log(10).toNumber()) + 1;
}

function rangeStep(start: Decimal, end: Decimal, step: Decimal): number[] {
  const result: number[] = [];
  for (let num = start; num.lt(end) && result.length < 100000; num = num.add(step)) {
    result.push(num.toNumber());
  }
  return result;
}

function getFormatStep(roughStep: Decimal, allowDecimals: boolean, correctionFactor: number): Decimal {
  if (roughStep.lte(0)) return new Decimal(0);

  const digitCount = getDigitCount(roughStep.toNumber());
  const magnitude = new Decimal(10).pow(digitCount);
  const ratioScale = digitCount !== 1 ? 0.05 : 0.1;
  const step = new Decimal(Math.ceil(roughStep.div(magnitude).div(ratioScale).toNumber()))
    .add(correctionFactor)
    .mul(ratioScale)
    .mul(magnitude)
    .toNumber();

  return new Decimal(allowDecimals ? step : Math.ceil(step));
}

function getTicksOfSingleValue(value: number, tickCount: number, allowDecimals: boolean): number[] {
  let step = new Decimal(1);
  let middle = new Decimal(value);

  if (!middle.isint() && allowDecimals) {
    if (Math.abs(value) < 1) {
      step = new Decimal(10).pow(getDigitCount(value) - 1);
      middle = new Decimal(Math.floor(middle.div(step).toNumber())).mul(step);
    } else {
      middle = new Decimal(Math.floor(value));
    }
  } else if (value === 0) {
    middle = new Decimal(Math.floor((tickCount - 1) / 2));
  } else if (!allowDecimals) {
    middle = new Decimal(Math.floor(value));
  }

  const middleIndex = Math.floor((tickCount - 1) / 2);
  return Array.from({ length: tickCount }, (_, n) =>
    middle.add(new Decimal(n - middleIndex).mul(step)).toNumber());
}

function calculateStep(min: number, max: number, tickCount: number, allowDecimals: boolean, correctionFactor = 0):
  { step: Decimal; tickMin: Decimal; tickMax: Decimal } {
  const step = getFormatStep(new Decimal(max).sub(min).div(tickCount - 1), allowDecimals, correctionFactor);

  // 0 is always a tick when the interval contains it
  let middle = new Decimal(0);
  if (min > 0 || max < 0) {
    middle = new Decimal(min).add(max).div(2);
    middle = middle.sub(middle.mod(step));
  }

  let belowCount = Math.ceil(middle.sub(min).div(step).toNumber());
  let upCount = Math.ceil(new Decimal(max).sub(middle).div(step).toNumber());
  const scaleCount = belowCount + upCount + 1;

  if (scaleCount > tickCount) {
    return calculateStep(min, max, tickCount, allowDecimals, correctionFactor + 1);
  }
  if (scaleCount < tickCount) {
    if (max > 0) upCount += tickCount - scaleCount;
    else belowCount += tickCount - scaleCount;
  }

  return {
    step,
    tickMin: middle.sub(new Decimal(belowCount).mul(step)),
    tickMax: middle.add(new Decimal(upCount).mul(step)),
  };
}

/** Rounded ticks that cover the domain. The first and last tick may lie outside of it. */
export function getNiceTickValues(domain: [number, number], tickCount = 6, allowDecimals = true): number[] {
  const min = Math.min(...domain);
  const max = Math.max(...domain);
  if (min === max) return getTicksOfSingleValue(min, tickCount, allowDecimals);

  const { step, tickMin, tickMax } = calculateStep(min, max, Math.max(tickCount, 2), allowDecimals);
  const values = rangeStep(tickMin, tickMax.add(step.mul(0.1)), step);
  return domain[0] > domain[1] ? values.reverse() : values;
}

/** Ticks that never leave the domain, for domains fixed by the user. */
export function getTickValuesFixedDomain(domain: [number, number], tickCount: number, allowDecimals = true): number[] {
  const min = Math.min(...domain);
  const max = Math.max(...domain);
  if (min === max) return [min];

  const step = getFormatStep(new Decimal(max).sub(min).div(Math.max(tickCount, 2) - 1), allowDecimals, 0);
  let values = [...rangeStep(new Decimal(min), new Decimal(max), step), max];
  if (!allowDecimals) values = values.map(Math.round);
  return domain[0] > domain[1] ? values.reverse() : values;
}

export function getTickValuesOfScale(scale: any): any[] {
  if (scale && typeof scale.ticks === 'function') {
    return scale.ticks();
  }
  if (scale && typeof scale.domain === 'function') {
    return scale.domain();
  }
  return [];
}

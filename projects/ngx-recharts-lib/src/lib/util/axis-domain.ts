export type NumberDomain = [number, number];
export type AxisDomainInput = [number | string, number | string];

/** recharts default: start at zero unless the data goes below it. */
export const DEFAULT_NUMBER_DOMAIN: AxisDomainInput = [0, 'auto'];

/** 'dataMin', 'dataMin - 10', 'dataMax', 'dataMax + 10'; anything else means the data boundary itself. */
function parseBoundary(boundary: number | string, dataValue: number | undefined, offset: RegExp, sign: 1 | -1) {
  if (typeof boundary === 'number') return boundary;
  if (dataValue === undefined) return undefined;
  const match = offset.exec(boundary);
  return match ? dataValue + sign * Number(match[1]) : dataValue;
}

/**
 * Combines the domain given by the user with the extent of the data.
 * Without allowDataOverflow the user can widen the domain but not cut data off.
 */
export function resolveNumberDomain(
  input: AxisDomainInput,
  dataDomain: NumberDomain | undefined,
  allowDataOverflow: boolean,
): NumberDomain | undefined {
  const min = parseBoundary(input[0], dataDomain?.[0], /^dataMin\s*-\s*(\d+(?:\.\d+)?)$/, -1);
  const max = parseBoundary(input[1], dataDomain?.[1], /^dataMax\s*\+\s*(\d+(?:\.\d+)?)$/, 1);
  if (min === undefined || max === undefined || !isFinite(min) || !isFinite(max)) return undefined;
  if (allowDataOverflow || !dataDomain) return [min, max];
  return [Math.min(min, dataDomain[0]), Math.max(max, dataDomain[1])];
}

import {
  CurveFactory, curveBasis, curveBasisClosed, curveBasisOpen, curveBumpX, curveBumpY, curveCardinal, curveLinear,
  curveLinearClosed, curveMonotoneX, curveMonotoneY, curveNatural, curveStep, curveStepAfter, curveStepBefore,
} from 'd3-shape';

const CURVES = {
  basis: curveBasis,
  basisClosed: curveBasisClosed,
  basisOpen: curveBasisOpen,
  bump: curveBumpX,
  bumpX: curveBumpX,
  bumpY: curveBumpY,
  cardinal: curveCardinal,
  linear: curveLinear,
  linearClosed: curveLinearClosed,
  monotone: curveMonotoneX,
  monotoneX: curveMonotoneX,
  monotoneY: curveMonotoneY,
  natural: curveNatural,
  step: curveStep,
  stepAfter: curveStepAfter,
  stepBefore: curveStepBefore,
};

export type CurveType = keyof typeof CURVES | CurveFactory;

export function getCurveFactory(type: CurveType): CurveFactory {
  return typeof type === 'function' ? type : CURVES[type] ?? curveLinear;
}

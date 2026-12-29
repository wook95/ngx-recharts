import { computed, Injectable, signal, Signal } from '@angular/core';

export interface AxisRegistration {
  axisId: string;
  type: 'x' | 'y' | 'z';
  scale: any; // D3 scale function
  domain: [any, any];
  range: [number, number];
  ticks: any[];
  dataKey?: string;
  orientation?: string;
  allowDataOverflow?: boolean;
}

@Injectable()
export class AxisRegistryService {
  private readonly _axes = signal<Map<string, AxisRegistration>>(new Map());

  /** Axes resolved elsewhere, see CartesianAxisService */
  private readonly _source = signal<Signal<ReadonlyMap<string, AxisRegistration>> | null>(null);

  readonly axes = computed<ReadonlyMap<string, AxisRegistration>>(() => {
    const source = this._source();
    return source ? new Map([...source(), ...this._axes()]) : this._axes();
  });

  connect(source: Signal<ReadonlyMap<string, AxisRegistration>>): void {
    this._source.set(source);
  }

  registerAxis(registration: AxisRegistration): void {
    this._axes.update(map => {
      const newMap = new Map(map);
      newMap.set(`${registration.type}-${registration.axisId}`, registration);
      return newMap;
    });
  }

  unregisterAxis(type: 'x' | 'y' | 'z', axisId: string): void {
    this._axes.update(map => {
      const newMap = new Map(map);
      newMap.delete(`${type}-${axisId}`);
      return newMap;
    });
  }

  getXAxis(axisId: string = '0'): AxisRegistration | undefined {
    return this.axes().get(`x-${axisId}`);
  }

  getYAxis(axisId: string = '0'): AxisRegistration | undefined {
    return this.axes().get(`y-${axisId}`);
  }

  getZAxis(axisId: string = '0'): AxisRegistration | undefined {
    return this.axes().get(`z-${axisId}`);
  }

  getXAxisScale(axisId: string = '0'): any {
    return this.getXAxis(axisId)?.scale;
  }

  getYAxisScale(axisId: string = '0'): any {
    return this.getYAxis(axisId)?.scale;
  }

  getXAxisDomain(axisId: string = '0'): [any, any] | undefined {
    return this.getXAxis(axisId)?.domain;
  }

  getYAxisDomain(axisId: string = '0'): [any, any] | undefined {
    return this.getYAxis(axisId)?.domain;
  }

  getXAxisTicks(axisId: string = '0'): any[] {
    return this.getXAxis(axisId)?.ticks ?? [];
  }

  getYAxisTicks(axisId: string = '0'): any[] {
    return this.getYAxis(axisId)?.ticks ?? [];
  }
}

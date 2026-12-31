import { AxisInterval } from '../core/axis-types';

export interface TickOptions {
  interval: AxisInterval;
  minTickGap: number;
  /** Space of the axis: where it starts and ends */
  start: number;
  end: number;
  /** Space the text of a tick takes along the axis */
  sizeOf(value: any, index: number): number;
}

interface Tick { value: any; coordinate: number }

const everyNth = <T>(ticks: T[], n: number) => ticks.filter((_, index) => index % n === 0);

export interface VisibleTick extends Tick {
  /** Center of the text, which moves inwards when it would cross the end of the axis */
  textCoordinate: number;
}

/** Leaves out ticks whose texts would overlap, by the same rules as recharts */
export function getVisibleTicks(ticks: Tick[], options: TickOptions): VisibleTick[] {
  const texts = new Map<Tick, number>();
  return chooseTicks(ticks, options, texts).map(tick => ({ ...tick, textCoordinate: texts.get(tick) ?? tick.coordinate }));
}

function chooseTicks(ticks: Tick[], { interval, minTickGap, start, end, sizeOf }: TickOptions, texts: Map<Tick, number>): Tick[] {
  if (!ticks.length) return [];
  if (typeof interval === 'number') return everyNth(ticks, interval + 1);

  // Work from low to high coordinates, reversed axes are mirrored
  const sign = ticks.length > 1 && ticks[1].coordinate < ticks[0].coordinate ? -1 : 1;
  const [low, high] = sign === 1 ? [start, end] : [-end, -start];
  const places = ticks.map(tick => sign * tick.coordinate);
  const sizes: number[] = [];
  const half = (index: number) => (sizes[index] ??= sizeOf(ticks[index].value, index)) / 2;
  const fits = (index: number, at: number, from: number, to: number) =>
    at >= from && at <= to && at - half(index) >= from && at + half(index) <= to;

  if (interval === 'equidistantPreserveStart') {
    for (let step = 1; step <= ticks.length; step++) {
      let from = low;
      let index = 0;
      while (index < ticks.length && (index === 0 || fits(index, places[index], from, high))) {
        from = places[index] + half(index) + minTickGap;
        index += step;
      }
      if (index >= ticks.length) return everyNth(ticks, step);
    }
    return [];
  }

  const last = ticks.length - 1;
  const shown = new Set<number>();
  let [from, to] = [low, high];
  // The text at an end of the axis may move inwards to fit
  const showFromEnd = (index: number) => {
    const at = index === last ? Math.min(places[index], high - half(index)) : places[index];
    if (!fits(index, at, from, to)) return;
    shown.add(index);
    texts.set(ticks[index], sign * at);
    to = at - half(index) - minTickGap;
  };
  const showFromStart = (index: number) => {
    const at = index === 0 ? Math.max(places[index], low + half(index)) : places[index];
    if (!fits(index, at, from, to)) return;
    shown.add(index);
    texts.set(ticks[index], sign * at);
    from = at + half(index) + minTickGap;
  };

  if (interval === 'preserveStart' || interval === 'preserveStartEnd') {
    const keepsLast = interval === 'preserveStartEnd';
    if (keepsLast) showFromEnd(last);
    for (let index = 0; index < (keepsLast ? last : last + 1); index++) showFromStart(index);
  } else {
    for (let index = last; index >= 0; index--) showFromEnd(index);
  }
  return ticks.filter((_, index) => shown.has(index));
}

/** The part of the text style that recharts takes over from the ticks. The rest comes from the page. */
export interface TickTextStyle {
  fontSize: string;
  letterSpacing: string;
}

const MAX_REMEMBERED_SIZES = 2000;
const sizes = new Map<string, { width: number; height: number }>();
let ruler: HTMLSpanElement | undefined;

/** Size of a text on the page, undefined where there is no browser to measure it */
export function createTextMeasure(style?: TickTextStyle): ((text: string) => { width: number; height: number }) | undefined {
  if (typeof document === 'undefined') return undefined;
  const { font, lineHeight, letterSpacing } = getComputedStyle(document.body);
  const page = [font, lineHeight, letterSpacing, style?.fontSize, style?.letterSpacing].join('|');
  return text => {
    const key = `${page}|${text}`;
    let size = sizes.get(key);
    if (!size) {
      if (!ruler) {
        ruler = document.createElement('span');
        ruler.setAttribute('aria-hidden', 'true');
        ruler.style.cssText = 'position:absolute;top:-20000px;left:0;padding:0;margin:0;border:none;white-space:pre';
      }
      if (!ruler.isConnected) document.body.append(ruler);
      ruler.style.fontSize = style?.fontSize ?? '';
      ruler.style.letterSpacing = style?.letterSpacing ?? '';
      ruler.textContent = text;
      const { width, height } = ruler.getBoundingClientRect();
      size = { width, height };
      if (sizes.size >= MAX_REMEMBERED_SIZES) sizes.clear();
      sizes.set(key, size);
    }
    return size;
  };
}

/** Width a turned text takes along a horizontal axis */
export function getAngledWidth({ width, height }: { width: number; height: number }, angle: number): number {
  const radians = ((((angle % 180) + 180) % 180) * Math.PI) / 180;
  const threshold = Math.atan(height / width);
  return Math.abs(radians > threshold && radians < Math.PI - threshold ? height / Math.sin(radians) : width / Math.cos(radians));
}

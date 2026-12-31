import { ChangeDetectionStrategy, Component, input, computed, ElementRef, inject, PLATFORM_ID } from '@angular/core';
import { createTextMeasure } from '../util/visible-ticks';
import { isPlatformBrowser } from '@angular/common';

export type TextAnchor = 'start' | 'middle' | 'end' | 'inherit';
export type TextVerticalAnchor = 'start' | 'middle' | 'end';

interface WordWithComputedWidth {
  word: string;
  width: number;
}

interface WordLine {
  words: string[];
  width?: number;
}

@Component({
  selector: 'svg:text[ngx-text]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (line of wordsByLines(); track $index; let i = $index) {
      <svg:tspan
        [attr.x]="finalX()"
        [attr.dy]="i === 0 ? startDy() : lineHeight()"
        [attr.key]="line.words.join(breakAll() ? '' : ' ') + '-' + i">{{ line.words.join(breakAll() ? '' : ' ') }}</svg:tspan>
    }
  `,
  host: {
    '[attr.x]': 'finalX()',
    '[attr.y]': 'finalY()',
    '[attr.text-anchor]': 'textAnchor()',
    '[attr.fill]': 'finalFill()',
    // Colors of the lines around a text are not meant for the text
    stroke: 'none',
    '[attr.transform]': 'transform()',
    '[class]': '"recharts-text " + (className() || "")'
  }
})
export class TextComponent {
  private elementRef = inject(ElementRef);
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  // Inputs
  x = input<number>(0);
  y = input<number>(0);
  dx = input<number>(0);
  dy = input<number>(0);
  lineHeight = input<string | number>('1em');
  capHeight = input<string>('0.71em');
  scaleToFit = input<boolean>(false);
  textAnchor = input<TextAnchor>('start');
  verticalAnchor = input<TextVerticalAnchor>('end');
  fill = input<string>('#808080');
  angle = input<number>();
  width = input<number>();
  maxLines = input<number>();
  breakAll = input<boolean>(false);
  className = input<string>('');
  children = input<string | number>('');

  // Computed properties
  finalX = computed(() => {
    const baseX = this.x();
    const deltaX = this.dx();
    return baseX + (typeof deltaX === 'number' ? deltaX : 0);
  });

  finalY = computed(() => {
    const baseY = this.y();
    const deltaY = this.dy();
    return baseY + (typeof deltaY === 'number' ? deltaY : 0);
  });

  finalFill = computed(() => {
    const fillValue = this.fill();
    return fillValue.includes('url') ? '#808080' : fillValue;
  });

  // Word processing with proper text measurement
  wordsByLines = computed(() => {
    const text = this.children()?.toString() || '';
    const width = this.width();
    const scaleToFit = this.scaleToFit();
    const breakAll = this.breakAll();
    const maxLines = this.maxLines();

    if (!text) return [];

    // SSR or no width constraint - simple split
    if (!this.isBrowser || (!width && !scaleToFit)) {
      const words = text.split(/[ \f\n\r\t\v\u2028\u2029]+/);
      return [{ words }];
    }

    // Calculate word widths
    const wordsWithWidth = this.calculateWordWidths(text, breakAll);
    const spaceWidth = breakAll ? 0 : createTextMeasure()?.('\u00A0').width ?? 0;

    // Calculate lines
    return this.calculateWordsByLines(wordsWithWidth, spaceWidth, width!, scaleToFit, maxLines);
  });

  private calculateWordWidths(text: string, breakAll: boolean): WordWithComputedWidth[] {
    // recharts measures texts in the font of the page as well
    const measure = createTextMeasure();
    const words = breakAll ? text.split('') : text.split(/[ \f\n\r\t\v\u2028\u2029]+/);
    return words.map(word => ({
      word,
      width: measure?.(word).width ?? 0
    }));
  }

  private calculateWordsByLines(
    words: WordWithComputedWidth[],
    spaceWidth: number,
    lineWidth: number | undefined,
    scaleToFit: boolean,
    maxLines?: number
  ): WordLine[] {
    const calculate = (wordsToCalc: WordWithComputedWidth[]): WordLine[] => {
      return wordsToCalc.reduce((result, { word, width }) => {
        const currentLine = result[result.length - 1];

        if (
          currentLine &&
          (scaleToFit || !lineWidth || currentLine.width! + width + spaceWidth < lineWidth)
        ) {
          currentLine.words.push(word);
          currentLine.width! += width + spaceWidth;
        } else {
          result.push({ words: [word], width });
        }

        return result;
      }, [] as WordLine[]);
    };

    const originalResult = calculate(words);

    // No maxLines or scaleToFit - return as is
    if (!maxLines || scaleToFit) {
      return originalResult;
    }

    // Check overflow
    const findLongestLine = (lines: WordLine[]) =>
      lines.reduce((a, b) => (a.width! > b.width! ? a : b));

    const overflows = lineWidth
      ? originalResult.length > maxLines || findLongestLine(originalResult).width! > lineWidth
      : originalResult.length > maxLines;

    if (!overflows) {
      return originalResult;
    }

    // Binary search for ellipsis truncation
    const text = this.children()?.toString() || '';
    const suffix = '…';
    let start = 0;
    let end = text.length - 1;
    let trimmedResult: WordLine[] | undefined;

    while (start <= end) {
      const middle = Math.floor((start + end) / 2);
      const tempText = text.slice(0, middle) + suffix;
      const tempWords = this.calculateWordWidths(tempText, this.breakAll());
      const result = calculate(tempWords);

      const doesOverflow = lineWidth
        ? result.length > maxLines || findLongestLine(result).width! > lineWidth
        : result.length > maxLines;

      if (doesOverflow) {
        end = middle - 1;
      } else {
        trimmedResult = result;
        start = middle + 1;
      }
    }

    return trimmedResult || originalResult;
  }

  /** Moves the first line, so that all lines together sit below, around or above the place of the text */
  startDy = computed(() => {
    const moreLines = this.wordsByLines().length - 1;
    const [lineHeight, capHeight] = [String(this.lineHeight()), this.capHeight()];
    const [lines, caps] = { start: [0, 1], middle: [-moreLines / 2, 0.5], end: [-moreLines, 0] }[this.verticalAnchor()];
    const inEm = (length: string) => /^-?[\d.]+em$/.test(length);
    return inEm(lineHeight) && inEm(capHeight)
      ? `${Number((lines * parseFloat(lineHeight) + caps * parseFloat(capHeight)).toFixed(4))}em`
      : `calc(${lines} * ${lineHeight} + ${caps} * ${capHeight})`;
  });

  transform = computed(() => {
    const transforms: string[] = [];

    if (this.scaleToFit() && this.width()) {
      const firstLine = this.wordsByLines()[0];
      if (firstLine && firstLine.width) {
        const scale = this.width()! / firstLine.width;
        transforms.push(`scale(${scale})`);
      }
    }

    const angle = this.angle();
    if (angle) {
      const x = this.finalX();
      const y = this.finalY();
      transforms.push(`rotate(${angle}, ${x}, ${y})`);
    }

    return transforms.length > 0 ? transforms.join(' ') : undefined;
  });
}
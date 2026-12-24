import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  fitSheetsToPage,
  LANDSCAPE_CLASS_NAME,
  orientationForWidth,
  PORTRAIT_CLASS_NAME,
  printOrientationClass,
  scaleForWidth,
  WRAP_CELL_CLASS_NAME,
} from '@/pages/print/pageOrientation';

// A4 portrait minus the 12mm @page margins is 186mm ≈ 703px.
const FITS_PORTRAIT_PX = 700;
const TOO_WIDE_FOR_PORTRAIT_PX = 800;

function createSheet(className = ''): HTMLElement {
  const sheet = document.createElement('section');
  sheet.className = ['print-sheet', className].filter(Boolean).join(' ');
  sheet.appendChild(document.createElement('table'));
  document.body.appendChild(sheet);

  return sheet;
}

describe('pageOrientation', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  describe('printOrientationClass', () => {
    it('maps an explicit template orientation to its sheet class', () => {
      expect(printOrientationClass('portrait')).toBe(PORTRAIT_CLASS_NAME);
      expect(printOrientationClass('landscape')).toBe(LANDSCAPE_CLASS_NAME);
    });

    it('leaves the sheet unclassed for auto', () => {
      expect(printOrientationClass(undefined)).toBe('');
    });
  });

  describe('orientationForWidth', () => {
    it('keeps a table that fits the printable width portrait', () => {
      expect(orientationForWidth(FITS_PORTRAIT_PX)).toBe('portrait');
    });

    it('turns a wider table landscape', () => {
      expect(orientationForWidth(TOO_WIDE_FOR_PORTRAIT_PX)).toBe('landscape');
    });
  });

  describe('scaleForWidth', () => {
    it('never enlarges a table that fits', () => {
      expect(scaleForWidth(100, 'portrait')).toBe(1);
      expect(scaleForWidth(TOO_WIDE_FOR_PORTRAIT_PX, 'landscape')).toBe(1);
    });

    it('shrinks a table to the width of its page', () => {
      // A4 landscape minus margins is 273mm ≈ 1032px.
      expect(scaleForWidth(2064, 'landscape')).toBeCloseTo(0.5, 2);
      expect(scaleForWidth(1406, 'portrait')).toBeCloseTo(0.5, 2);
    });
  });

  describe('fitSheetsToPage', () => {
    it.each([PORTRAIT_CLASS_NAME, LANDSCAPE_CLASS_NAME])(
      'does not touch a sheet already set to %s',
      (className) => {
        const sheet = createSheet(className);

        fitSheetsToPage();

        expect(sheet.className.split(' ')).toEqual(['print-sheet', className]);
      },
    );

    it('assigns an orientation to a sheet that has none', () => {
      const sheet = createSheet();

      fitSheetsToPage();

      expect(
        sheet.classList.contains(PORTRAIT_CLASS_NAME) ||
          sheet.classList.contains(LANDSCAPE_CLASS_NAME),
      ).toBe(true);
    });

    it('falls back to portrait when the sheet holds no table', () => {
      const sheet = createSheet();
      sheet.querySelector('table')?.remove();

      fitSheetsToPage();

      expect(sheet.classList.contains(PORTRAIT_CLASS_NAME)).toBe(true);
    });

    // happy-dom has no layout, so the measured widths are stubbed.
    function stubTableWidth(sheet: HTMLElement, width: number) {
      const table = sheet.querySelector('table')!;
      Object.defineProperty(table, 'scrollWidth', { value: width });
      return table;
    }

    it('shrinks a table too wide for the orientation it was given', () => {
      const table = stubTableWidth(createSheet(PORTRAIT_CLASS_NAME), 1406);

      const [fit] = fitSheetsToPage();

      expect(fit?.orientation).toBe('portrait');
      expect(fit?.scale).toBeCloseTo(0.5, 2);
      expect(Number(table.style.zoom)).toBeCloseTo(0.5, 2);
    });

    it('prefers landscape over shrinking when free to choose', () => {
      const table = stubTableWidth(createSheet(), TOO_WIDE_FOR_PORTRAIT_PX);

      expect(fitSheetsToPage()).toEqual([
        { orientation: 'landscape', scale: 1 },
      ]);
      expect(table.style.zoom).toBeFalsy();
    });

    it('keeps short wrapping columns at their width and caps long ones', () => {
      const table = createSheet().querySelector('table')!;
      const headers = [80, 900].map((width) => {
        const th = document.createElement('th');
        th.className = WRAP_CELL_CLASS_NAME;
        th.getBoundingClientRect = () => ({ width }) as DOMRect;
        return th;
      });
      const thead = document.createElement('thead');
      thead.append(...headers);
      table.append(thead);

      fitSheetsToPage();

      expect(headers.map((th) => th.style.minWidth)).toEqual(['80px', '200px']);
    });
  });

  describe('print layout', () => {
    // The class names are the contract between this module and the @page rules
    // in PrintLayout; nothing else ties them together.
    const layout = readFileSync(
      resolve(process.cwd(), 'src/layouts/PrintLayout.vue'),
      'utf8',
    );

    const namedPageFor = (className: string): string | undefined =>
      layout.match(
        new RegExp(String.raw`\.${className}\s*\{\s*page:\s*([\w-]+);`),
      )?.[1];

    it('maps the portrait sheet class to an A4 portrait page', () => {
      const page = namedPageFor(PORTRAIT_CLASS_NAME);

      expect(page).toBeDefined();
      expect(layout).toMatch(
        new RegExp(String.raw`@page ${page}\s*\{\s*size:\s*A4 portrait;`),
      );
    });

    it('maps the landscape sheet class to an A4 landscape page', () => {
      const page = namedPageFor(LANDSCAPE_CLASS_NAME);

      expect(page).toBeDefined();
      expect(layout).toMatch(
        new RegExp(String.raw`@page ${page}\s*\{\s*size:\s*A4 landscape;`),
      );
    });
  });
});

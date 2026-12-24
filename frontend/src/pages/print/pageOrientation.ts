export const PORTRAIT_CLASS_NAME = 'print-sheet--portrait';
export const LANDSCAPE_CLASS_NAME = 'print-sheet--landscape';

export type PrintOrientation = 'portrait' | 'landscape';

/** Marks the cells of a column whose text may break over several lines. */
export const WRAP_CELL_CLASS_NAME = 'print-cell--wrap';
const WRAPPED_TABLE_CLASS_NAME = 'print-table--wrapped';

export interface SheetFit {
  orientation: PrintOrientation;
  /** Below 1 when the table had to shrink to fit the page. */
  scale: number;
}

// A4 minus the 12mm @page margins declared in PrintLayout, at the fixed CSS
// resolution of 96px per inch.
const PRINTABLE_WIDTH_PX: Record<PrintOrientation, number> = {
  portrait: ((210 - 2 * 12) / 25.4) * 96,
  landscape: ((297 - 2 * 12) / 25.4) * 96,
};

// About 30 characters: narrower, long text turns into a tall, thin column.
const MIN_WRAPPED_WIDTH_PX = 200;

/** Class for a template that picked its orientation; empty string for auto. */
export function printOrientationClass(
  orientation: PrintOrientation | undefined,
): string {
  if (orientation === 'landscape') {
    return LANDSCAPE_CLASS_NAME;
  }
  if (orientation === 'portrait') {
    return PORTRAIT_CLASS_NAME;
  }

  return '';
}

export function orientationForWidth(minContentWidth: number): PrintOrientation {
  return minContentWidth > PRINTABLE_WIDTH_PX.portrait
    ? 'landscape'
    : 'portrait';
}

/** Factor that makes a table of this width fit the page; never enlarges. */
export function scaleForWidth(
  minContentWidth: number,
  orientation: PrintOrientation,
): number {
  const available = PRINTABLE_WIDTH_PX[orientation];

  return minContentWidth > available ? available / minContentWidth : 1;
}

/**
 * Runs `measure` with the table squeezed to its narrowest width.
 * `ResultTablePrint` sets `table { width: 100% }`, so measuring as is would
 * report the viewport of whatever iframe or window the print page happens to
 * run in; `min-content` keeps it intrinsic, and so identical on every client.
 */
function withMinContentWidth<T>(table: HTMLTableElement, measure: () => T): T {
  const width = table.style.width;
  table.style.width = 'min-content';
  const result = measure();
  table.style.width = width;

  return result;
}

/**
 * Lets the marked columns wrap, but no narrower than their unwrapped width or
 * `MIN_WRAPPED_WIDTH_PX`, whichever is less: short values stay on one line.
 */
function wrapColumns(table: HTMLTableElement): void {
  const headers = Array.from(
    table.querySelectorAll<HTMLElement>(`thead .${WRAP_CELL_CLASS_NAME}`),
  );
  const widths = withMinContentWidth(table, () =>
    headers.map((header) => Math.ceil(header.getBoundingClientRect().width)),
  );

  headers.forEach((header, i) => {
    header.style.minWidth = `${Math.min(widths[i] ?? 0, MIN_WRAPPED_WIDTH_PX)}px`;
  });
  table.classList.add(WRAPPED_TABLE_CLASS_NAME);
}

function chosenOrientation(sheet: HTMLElement): PrintOrientation | undefined {
  if (sheet.classList.contains(LANDSCAPE_CLASS_NAME)) {
    return 'landscape';
  }

  return sheet.classList.contains(PORTRAIT_CLASS_NAME) ? 'portrait' : undefined;
}

/**
 * Fits every sheet's table to its page: long text wraps, a sheet that did not
 * bring its own orientation gets one, and a table still too wide is shrunk, as
 * a column off the page would be lost. Returns one entry per sheet, in order.
 */
export function fitSheetsToPage(root: ParentNode = document): SheetFit[] {
  const sheets = root.querySelectorAll<HTMLElement>('.print-sheet');

  return Array.from(sheets, (sheet) => {
    // IMPORTANT: target the actual <table>, not q-table wrappers
    const table = sheet.querySelector<HTMLTableElement>('table');

    if (table) {
      wrapColumns(table);
    }
    const width = table
      ? withMinContentWidth(table, () => table.scrollWidth)
      : 0;

    const orientation = chosenOrientation(sheet) ?? orientationForWidth(width);
    sheet.classList.add(printOrientationClass(orientation));

    const scale = scaleForWidth(width, orientation);
    if (table && scale < 1) {
      // Unlike a transform, zoom takes part in layout, so pages still break
      // between rows and repeat the header.
      table.style.zoom = String(scale);
    }

    return { orientation, scale };
  });
}

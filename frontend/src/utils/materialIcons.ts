import iconExportNames from '@quasar/extras/material-icons/icons.json';

/**
 * `@quasar/extras` ships the icon list as SVG export names (e.g. `mat3dRotation`,
 * `matAccountBox`). The app renders icons through the Material Icons *web font*,
 * which is addressed by ligature names (`3d_rotation`, `account_box`).
 *
 * The export names are generated from the ligatures by stripping `_`, capitalising
 * each segment and prefixing `mat`, so the transform is reversible: drop the `mat`
 * prefix, insert `_` before every capital letter and before a number that
 * follows a letter (`battery_0_bar`), lowercase the result.
 */
// Names whose digits the export rule can't restore.
const IRREGULAR: Record<string, string> = {
  Co2: 'co2',
  Crop169: 'crop_16_9',
  Crop32: 'crop_3_2',
  Crop54: 'crop_5_4',
  Crop75: 'crop_7_5',
  Grid3x3: 'grid_3x3',
  Grid4x4: 'grid_4x4',
  StarPurple500: 'star_purple500',
  StarBorderPurple500: 'star_border_purple500',
};

export function exportNameToLigature(name: string): string {
  const base = name.slice(3);
  if (IRREGULAR[base]) {
    return IRREGULAR[base];
  }
  return base
    .replace(/([a-z])(\d)/g, '$1_$2')
    .replace(/([A-Z])/g, '_$1')
    .replace(/^_/, '')
    .toLowerCase();
}

export const materialIconNames: string[] = iconExportNames
  .map(exportNameToLigature)
  .sort();

/** Icon names are English ligatures; spaces read better than underscores. */
export function iconLabel(icon: string): string {
  return icon.replace(/_/g, ' ');
}

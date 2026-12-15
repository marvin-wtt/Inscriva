import { describe, expect, it } from 'vitest';
import { exportNameToLigature } from './materialIcons';

describe('exportNameToLigature', () => {
  it.each([
    ['matAccountBox', 'account_box'],
    ['mat3dRotation', '3d_rotation'],
    ['mat18UpRating', '18_up_rating'],
    ['matBattery0Bar', 'battery_0_bar'],
    ['matPersonAddAlt1', 'person_add_alt_1'],
    ['matRotate90DegreesCcw', 'rotate_90_degrees_ccw'],
    ['matCo2', 'co2'],
    ['matGrid3x3', 'grid_3x3'],
  ])('turns %s into the font ligature %s', (name, ligature) => {
    expect(exportNameToLigature(name)).toBe(ligature);
  });
});

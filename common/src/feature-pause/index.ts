/**
 * Self-service features a system administrator can pause for the whole
 * instance (architecture/feature-pauses.md). Every feature runs unless paused.
 * Adding one here and gating its route with `pausable()` is all it takes: the
 * database stores feature names as plain strings.
 */
export const PAUSABLE_FEATURES = [
  'signup',
  'registrations',
  'organizations',
  'events',
  'newsletterSignups',
  'uploads',
  'messages',
  'receiptScan',
  'translation',
] as const;

export type PausableFeature = (typeof PAUSABLE_FEATURES)[number];

export function isPausableFeature(value: string): value is PausableFeature {
  return (PAUSABLE_FEATURES as readonly string[]).includes(value);
}

/** Error code of a request refused because its feature is paused. */
export const FEATURE_PAUSED = 'FEATURE_PAUSED';

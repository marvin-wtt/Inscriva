/** An action in a menu, e.g. `ResponsiveMenu`; also how actions are built. */
export interface ResponsiveMenuItem {
  label: string;
  icon: string;
  /** A color role, e.g. `negative` for a destructive action. */
  color?: string | undefined;
  hidden?: boolean | undefined;
  /** Shown but not usable, e.g. while what it changes is locked. */
  disable?: boolean | undefined;
  onClick: () => void;
}

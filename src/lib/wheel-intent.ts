// What a mouse wheel over the map does. Plain logic, no browser, so it is unit
// tested and shared by the map's script.
//
// The home page holds the map in its first screen, with more of the page below.
// There a plain wheel scrolls the page, so a reader is never trapped; Ctrl or
// Command with the wheel zooms the map. A trackpad pinch arrives as a wheel with
// Ctrl, so it zooms too. On the map page the map is the page, and the wheel
// zooms as it always has; so it does full screen on a phone.

export type WheelAction = 'zoom' | 'scroll';

export interface WheelContext {
  /** The map is on the home page. */
  home: boolean;
  /** The map is open full screen (phone only), with no page behind it to scroll. */
  full: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

export function wheelAction(c: WheelContext): WheelAction {
  if (!c.home || c.full) return 'zoom';
  return c.ctrlKey || c.metaKey ? 'zoom' : 'scroll';
}

/** Shown on the map the first time a plain wheel scrolls past it on the home page. */
export const WHEEL_HINT = 'Hold Ctrl or ⌘ and scroll to zoom.';

/** How long the hint stays before it fades, in milliseconds. */
export const WHEEL_HINT_MS = 3500;

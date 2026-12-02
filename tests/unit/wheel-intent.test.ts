// What a mouse wheel over the map does. On the home page a plain wheel scrolls
// the page; Ctrl or Command with it (and a trackpad pinch, which arrives as a
// wheel with Ctrl) zooms the map. On the map page, and full screen on a phone,
// the wheel zooms as before.
import { describe, expect, it } from 'vitest';
import { WHEEL_HINT, wheelAction } from '../../src/lib/wheel-intent';

const plain = { ctrlKey: false, metaKey: false };

describe('the wheel over the map', () => {
  it('scrolls the home page with a plain wheel', () => {
    expect(wheelAction({ home: true, full: false, ...plain })).toBe('scroll');
  });
  it('zooms the home page map with Ctrl, Command or a trackpad pinch', () => {
    expect(wheelAction({ home: true, full: false, ctrlKey: true, metaKey: false })).toBe('zoom');
    expect(wheelAction({ home: true, full: false, ctrlKey: false, metaKey: true })).toBe('zoom');
  });
  it('zooms on the map page with or without a key, as before', () => {
    expect(wheelAction({ home: false, full: false, ...plain })).toBe('zoom');
    expect(wheelAction({ home: false, full: false, ctrlKey: true, metaKey: false })).toBe('zoom');
  });
  it('zooms full screen, where there is no page to scroll', () => {
    expect(wheelAction({ home: true, full: true, ...plain })).toBe('zoom');
  });
  it('gives the approved hint', () => {
    expect(WHEEL_HINT).toBe('Hold Ctrl or ⌘ and scroll to zoom.');
  });
});

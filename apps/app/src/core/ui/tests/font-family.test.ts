import { describe, expect, it } from 'vitest';
import { fontFamily } from '../index';
import { fonts } from '../tokens';

// On native a family names one face, so the Arabic face is chosen when the text holds Arabic script.
describe('fontFamily on native', () => {
  it.each(['ios', 'android'] as const)(
    '%s: Latin text takes the Latin face',
    (os) => {
      expect(fontFamily('regular', 'Morrow', os)).toBe(fonts.latin.regular);
      expect(fontFamily('bold', undefined, os)).toBe(fonts.latin.bold);
    },
  );

  it.each([
    ['Arabic', 'مورو'],
    ['Arabic Supplement', 'ݐ'],
    ['Arabic Extended-A', 'ࢠ'],
    ['Presentation Forms-A', 'ﷲ'],
    ['Presentation Forms-B', 'ﻻ'],
    ['mixed with Latin', 'Morrow · مورو'],
    ['Arabic-Indic digits', '٤٢'],
  ])('takes the Arabic face for %s', (_, text) => {
    expect(fontFamily('medium', text, 'ios')).toBe(fonts.arabic.medium);
  });

  it('keeps the Latin face for Hebrew, Western digits and punctuation', () => {
    expect(fontFamily('regular', 'שלום 42 — ok', 'android')).toBe(
      fonts.latin.regular,
    );
  });
});

describe('fontFamily on web', () => {
  it('stacks both faces, whatever the text', () => {
    expect(fontFamily('regular', 'Morrow', 'web')).toBe(
      `${fonts.latin.regular}, ${fonts.arabic.regular}, system-ui, sans-serif`,
    );
  });
});

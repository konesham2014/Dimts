import { describe, expect, it } from 'vitest';
import { satisfies } from '../lib/versions.mjs';

describe('satisfies', () => {
  it('accepts versions inside the range', () => {
    expect(satisfies('26.13.1', '>=26.13.0 <27')).toBe(true);
    expect(satisfies('v26.99.0', '>=26.13.0 <27')).toBe(true);
  });

  it('rejects versions outside the range', () => {
    expect(satisfies('22.23.2', '>=26.13.0 <27')).toBe(false);
    expect(satisfies('24.22.3', '>=26.13.0 <27')).toBe(false);
    expect(satisfies('26.12.9', '>=26.13.0 <27')).toBe(false);
    expect(satisfies('27.0.0', '>=26.13.0 <27')).toBe(false);
  });

  it('rejects unparseable versions and unsupported ranges', () => {
    expect(satisfies('not-a-version', '>=1.0.0')).toBe(false);
    expect(() => satisfies('1.0.0', '^1.0.0')).toThrow(/Unsupported/);
  });
});

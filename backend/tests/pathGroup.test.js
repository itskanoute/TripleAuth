import { describe, expect, it } from 'vitest';
import { pathGroup } from '../src/services/metrics.js';

describe('pathGroup', () => {
  it('groupe /webauthn', () => {
    expect(pathGroup('/webauthn/register')).toBe('/webauthn/*');
  });

  it('laisse /metrics', () => {
    expect(pathGroup('/metrics')).toBe('/metrics');
  });
});

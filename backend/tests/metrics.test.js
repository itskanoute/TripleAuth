import { describe, expect, it } from 'vitest';
import { incPassword, renderMetrics } from '../src/services/metrics.js';

describe('metrics', () => {
  it('incPassword ne jette pas', () => {
    expect(() => incPassword('success', 'ok')).not.toThrow();
  });

  it('renderMetrics renvoie metrics prom', async () => {
    let body = '';
    const res = {
      setHeader() {},
      end(s) {
        body = s;
      },
    };
    await renderMetrics(res);
    expect(body).toContain('tripleauth');
  });
});

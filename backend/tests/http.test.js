import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/createApp.js';

const app = createApp();

describe('HTTP sans MySQL (contrôle basique)', () => {
  it('GET /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('GET /metrics exposition Prometheus', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/tripleauth/);
  });

  it('POST /register valide les entrées', async () => {
    const res = await request(app).post('/register').send({ email: 'pasunemail', password: ' court ' });
    expect(res.status).toBe(400);
  });

  it('POST /login refuse un corps vide', async () => {
    const res = await request(app).post('/login').send({ email: '', password: '' });
    expect(res.status).toBe(400);
  });

  it('404 sur route inconnue', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
  });
});

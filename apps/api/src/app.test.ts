import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type BuiltApp } from './app.js';

let current: BuiltApp | null = null;

afterEach(async () => {
  if (current) {
    await current.app.close();
    current = null;
  }
});

async function createTestApp() {
  current = await buildApp({
    nodeEnv: 'test',
    isProduction: false,
    dbPath: ':memory:',
    staticDir: null,
    appOrigin: 'https://bellflow.example.com',
    householdUser: 'haushalt',
    initialPassword: 'SuperSecure-TestPassword-2026!',
  });
  return current.app;
}

describe('BellFlow API Security & Auth', () => {
  it('exposes minimal /api/health and /robots.txt without auth', async () => {
    const app = await createTestApp();

    const health = await app.inject({ method: 'GET', url: '/api/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ status: 'ok' });
    expect(health.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(health.headers['x-content-type-options']).toBe('nosniff');

    const robots = await app.inject({ method: 'GET', url: '/robots.txt' });
    expect(robots.statusCode).toBe(200);
    expect(robots.body).toContain('Disallow: /');
  });

  it('enforces default-deny on /api/bootstrap before login', async () => {
    const app = await createTestApp();

    const res = await app.inject({ method: 'GET', url: '/api/bootstrap' });
    expect(res.statusCode).toBe(401);

    const status = await app.inject({ method: 'GET', url: '/api/auth/status' });
    expect(status.statusCode).toBe(200);
    expect(status.json()).toEqual({ authenticated: false });
  });

  it('rejects foreign Origin header (CSRF guard) and non-JSON content type', async () => {
    const app = await createTestApp();

    const badOrigin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: {
        origin: 'https://evil.example.com',
        'content-type': 'application/json',
      },
      payload: { username: 'haushalt', password: 'x' },
    });
    expect(badOrigin.statusCode).toBe(403);

    const badContentType = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: {
        origin: 'https://bellflow.example.com',
        'content-type': 'text/plain',
      },
      payload: 'username=haushalt',
    });
    expect(badContentType.statusCode).toBe(415);
  });

  it('logs in with Argon2id, sets HttpOnly SameSite=Strict cookie, loads bootstrap, updates profile, and revokes on logout', async () => {
    const app = await createTestApp();

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: {
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: {
        username: 'haushalt',
        password: 'SuperSecure-TestPassword-2026!',
      },
    });
    expect(loginRes.statusCode).toBe(200);
    const setCookie = loginRes.headers['set-cookie'];
    expect(typeof setCookie).toBe('string');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');

    const cookieHeader = String(setCookie).split(';')[0]!;

    const boot = await app.inject({
      method: 'GET',
      url: '/api/bootstrap',
      headers: { cookie: cookieHeader },
    });
    expect(boot.statusCode).toBe(200);
    const data = boot.json();
    expect(data.profiles).toHaveLength(2);
    expect(data.workouts.length).toBeGreaterThanOrEqual(4);
    expect(data.exercises.length).toBeGreaterThanOrEqual(10);

    // Reject unknown fields (Zod strict)
    const badPatch = await app.inject({
      method: 'PATCH',
      url: '/api/profiles/profile-a',
      headers: {
        cookie: cookieHeader,
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: { displayName: 'Marcus', hacked: true },
    });
    expect(badPatch.statusCode).toBe(400);

    // Valid profile update
    const okPatch = await app.inject({
      method: 'PATCH',
      url: '/api/profiles/profile-a',
      headers: {
        cookie: cookieHeader,
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: { displayName: 'Marcus', themePreference: 'dark' },
    });
    expect(okPatch.statusCode).toBe(200);
    expect(okPatch.json().displayName).toBe('Marcus');

    // Logout revokes session server-side
    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: {
        cookie: cookieHeader,
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: {},
    });
    expect(logoutRes.statusCode).toBe(200);

    const afterLogout = await app.inject({
      method: 'GET',
      url: '/api/bootstrap',
      headers: { cookie: cookieHeader },
    });
    expect(afterLogout.statusCode).toBe(401);
  });

  it('rate-limits brute-force login attempts after 5 tries', async () => {
    const app = await createTestApp();

    for (let i = 0; i < 5; i++) {
      const attempt = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: {
          origin: 'https://bellflow.example.com',
          'content-type': 'application/json',
        },
        payload: { username: 'haushalt', password: 'wrong-password' },
      });
      expect(attempt.statusCode).toBe(401);
    }

    const blocked = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: {
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: { username: 'haushalt', password: 'wrong-password' },
    });
    expect(blocked.statusCode).toBe(429);
  });
});

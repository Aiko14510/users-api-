
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRedis } from '../src/redis.js';
import { TokenService } from '../src/services/token.service.js';

describe('Access token denylist + Redis', () => {
  let redis;
  let tokens;

  before(async () => {
    redis = createRedis();
    await redis.ping();

    tokens = new TokenService(
      {},
      redis,
      {
        jwtSecret: 'test-secret-for-access-token-tests',
        accessTokenTtlSeconds: 900,
        refreshTokenTtlDays: 7,
        issuer: 'users-api',
        audience: 'users-api',
      },
    );
  });

  after(async () => {
    if (redis) await redis.quit();
  });

  it('signs access tokens with a JWT ID', () => {
    const token = tokens.signAccessToken({
      id: 'test-user',
      role: 'customer',
    });

    const payload = tokens.verifyAccessToken(token);

    assert.equal(payload.id, 'test-user');
    assert.equal(payload.role, 'customer');
    assert.ok(payload.jti);
    assert.ok(payload.exp);
  });

  it('denies an access token after it is denylisted', async () => {
    const token = tokens.signAccessToken({
      id: 'denylist-test-user',
      role: 'customer',
    });

    const payload = tokens.verifyAccessToken(token);

    assert.equal(
      await tokens.isAccessTokenDenied(payload.jti),
      false,
    );

    await tokens.denylistAccessToken(token);

    assert.equal(
      await tokens.isAccessTokenDenied(payload.jti),
      true,
    );
  });

  it('does not denylist a missing token', async () => {
    await tokens.denylistAccessToken(null);
  });

  it('does not denylist an invalid token', async () => {
    await tokens.denylistAccessToken('not-a-valid-jwt');
  });
});

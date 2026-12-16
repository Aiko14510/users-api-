
import { createHash } from 'node:crypto';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRedis } from '../src/redis.js';
import { RefreshTokensRepository } from '../src/repositories/refresh-tokens.repository.js';

const hash = (value) =>
  createHash('sha256').update(value).digest('hex');

describe('RefreshTokensRepository + Redis', () => {
  let redis;
  let repository;

  before(async () => {
    redis = createRedis();
    await redis.ping();
    repository = new RefreshTokensRepository(redis);
  });

  after(async () => {
    await redis.quit();
  });

  it('creates and finds a refresh token by hash', async () => {
    const row = await repository.create({
      userId: 'redis-test-user',
      tokenHash: hash('redis-test-token'),
      familyId: 'redis-test-family',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    });

    const found = await repository.findByHash(row.tokenHash);

    assert.equal(found.id, row.id);
    assert.equal(found.userId, 'redis-test-user');
  });

  it('updates a refresh token', async () => {
    const row = await repository.create({
      userId: 'redis-update-user',
      tokenHash: hash('redis-update-token'),
      familyId: 'redis-update-family',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    });

    const updated = await repository.update(row.id, {
      replacedBy: 'replacement-id',
    });

    assert.equal(updated.replacedBy, 'replacement-id');
  });

  it('revokes every token in a family', async () => {
    const familyId = 'redis-revoke-family';
    const expiresAt = new Date(Date.now() + 60000).toISOString();

    const first = await repository.create({
      userId: 'redis-family-user',
      tokenHash: hash('family-token-1'),
      familyId,
      expiresAt,
    });

    await repository.create({
      userId: 'redis-family-user',
      tokenHash: hash('family-token-2'),
      familyId,
      expiresAt,
    });

    await repository.revokeFamily(familyId);

    const revoked = await repository.findByHash(first.tokenHash);
    assert.ok(revoked.revokedAt);
  });

  it('revokes every token belonging to a user', async () => {
    const userId = 'redis-revoke-user';
    const expiresAt = new Date(Date.now() + 60000).toISOString();

    const first = await repository.create({
      userId,
      tokenHash: hash('user-token-1'),
      familyId: 'user-family-1',
      expiresAt,
    });

    await repository.create({
      userId,
      tokenHash: hash('user-token-2'),
      familyId: 'user-family-2',
      expiresAt,
    });

    await repository.revokeAllForUser(userId);

    const revoked = await repository.findByHash(first.tokenHash);
    assert.ok(revoked.revokedAt);
  });
});

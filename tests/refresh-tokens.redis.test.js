
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createRedis } from '../src/redis.js';
import { RefreshTokensRepository } from '../src/repositories/refresh-tokens.repository.js';
import { TokenService } from '../src/services/token.service.js';
import { config } from '../src/config/env.js';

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
    if (redis) await redis.quit();
  });

  it('creates and finds a refresh token by hash', async () => {
    const token = randomBytes(32).toString('base64url');

    const row = await repository.create({
      userId: randomUUID(),
      tokenHash: hash(token),
      familyId: randomUUID(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      revokedAt: null,
      replacedBy: null,
    });

    const found = await repository.findByHash(hash(token));

    assert.equal(found.id, row.id);
    assert.equal(found.tokenHash, hash(token));
  });

  it('updates a refresh token', async () => {
    const token = randomBytes(32).toString('base64url');

    const row = await repository.create({
      userId: randomUUID(),
      tokenHash: hash(token),
      familyId: randomUUID(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      revokedAt: null,
      replacedBy: null,
    });

    const revokedAt = new Date().toISOString();

    await repository.update(row.id, {
      revokedAt,
      replacedBy: 'replacement-id',
    });

    const updated = await repository.findByHash(hash(token));

    assert.equal(updated.revokedAt, revokedAt);
    assert.equal(updated.replacedBy, 'replacement-id');
  });

  it('revokes every token in a family', async () => {
    const userId = randomUUID();
    const familyId = randomUUID();

    const firstToken = randomBytes(32).toString('base64url');
    const secondToken = randomBytes(32).toString('base64url');

    await repository.create({
      userId,
      tokenHash: hash(firstToken),
      familyId,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      revokedAt: null,
      replacedBy: null,
    });

    await repository.create({
      userId,
      tokenHash: hash(secondToken),
      familyId,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      revokedAt: null,
      replacedBy: null,
    });

    await repository.revokeFamily(familyId);

    const first = await repository.findByHash(hash(firstToken));
    const second = await repository.findByHash(hash(secondToken));

    assert.ok(first.revokedAt);
    assert.ok(second.revokedAt);
  });

  it('revokes every token belonging to a user', async () => {
    const userId = randomUUID();

    const firstToken = randomBytes(32).toString('base64url');
    const secondToken = randomBytes(32).toString('base64url');

    await repository.create({
      userId,
      tokenHash: hash(firstToken),
      familyId: randomUUID(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      revokedAt: null,
      replacedBy: null,
    });

    await repository.create({
      userId,
      tokenHash: hash(secondToken),
      familyId: randomUUID(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      revokedAt: null,
      replacedBy: null,
    });

    await repository.revokeAllForUser(userId);

    const first = await repository.findByHash(hash(firstToken));
    const second = await repository.findByHash(hash(secondToken));

    assert.ok(first.revokedAt);
    assert.ok(second.revokedAt);
  });

  it('detects refresh-token reuse and revokes the entire token family', async () => {
    const userId = randomUUID();
    const familyId = randomUUID();

    const tokenService = new TokenService(
      repository,
      redis,
      {
        ...config.auth,
        refreshTokenTtlDays: 1,
      },
    );

    // Create the original refresh token.
    const original = await tokenService.issueRefreshToken(userId, familyId);

    // Rotate it once. The original token is now revoked.
    const rotated = await tokenService.rotateRefreshToken(original.token);

    assert.equal(rotated.userId, userId);
    assert.ok(rotated.refresh.token);

    // Reusing the original token must be rejected.
    await assert.rejects(
      () => tokenService.rotateRefreshToken(original.token),
      (error) =>
        error.status === 401 &&
        error.message.includes('reuse detected'),
    );

    // Reuse detection must revoke the replacement token too.
    const replacement = await repository.findByHash(
      hash(rotated.refresh.token),
    );

    assert.ok(replacement);
    assert.ok(replacement.revokedAt);
  });
});

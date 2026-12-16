
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createContainer } from '../src/container.js';
import { createRedis } from '../src/redis.js';
import { resetTestDb } from './setup/postgres.js';

describe('UsersService + PostgreSQL persistence', () => {
  let pool;
  let redis;
  let container;

  before(async () => {
    pool = await resetTestDb();

    redis = createRedis();
    await redis.ping();

    container = createContainer({ pool, redis });
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE users CASCADE;');
  });

  after(async () => {
    await pool.end();

    if (redis) {
      await redis.quit();
    }
  });

  it('persists registered users across container instances', async () => {
    const created = await container.usersService.create({
      firstName: 'Sita',
      lastName: 'Sharma',
      email: 'Sita@Example.com',
      password: 'Secret123!',
    });

    assert.equal(created.email, 'sita@example.com');

    const restarted = createContainer({ pool, redis });

    const found = await restarted.usersRepository.findById(
      created.id,
    );

    assert.equal(found.email, 'sita@example.com');
  });

  it('rejects duplicate emails case-insensitively with 409 Conflict', async () => {
    await container.usersService.create({
      firstName: 'Sita',
      lastName: 'Sharma',
      email: 'sita@example.com',
      password: 'Secret123!',
    });

    await assert.rejects(
      () =>
        container.usersService.create({
          firstName: 'Sita',
          lastName: 'Two',
          email: 'SITA@example.com',
          password: 'Secret123!',
        }),
      (err) => err.status === 409,
    );
  });
});

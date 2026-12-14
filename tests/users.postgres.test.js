import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createContainer } from "../src/container.js";
import { resetTestDb } from "./setup/postgres.js";

describe("UsersService + PostgreSQL persistence", () => {
  let pool;
  let container;

  before(async () => {
    pool = await resetTestDb();
    container = createContainer({ pool });
  });

  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE;");
  });

  after(async () => {
    await pool.end();
  });

  it("persists registered users across container instances", async () => {
    const created = await container.usersService.create({
      firstName: "Sita",
      lastName: "Sharma",
      email: "Sita@Example.com",
      password: "Secret123!",
    });
    assert.equal(created.email, "sita@example.com");
    const restarted = createContainer({ pool });
    const found = await restarted.usersRepository.findById(created.id);
    assert.equal(found.email, "sita@example.com");
  });

  it("rejects duplicate emails case-insensitively with 409 Conflict", async () => {
    await container.usersService.create({
      firstName: "Sita",
      lastName: "Sharma",
      email: "sita@example.com",
      password: "Secret123!",
    });
    await assert.rejects(
      () => container.usersService.create({
        firstName: "Sita",
        lastName: "Two",
        email: "SITA@example.com",
        password: "Secret123!",
      }),
      (err) => err.status === 409,
    );
  });
});

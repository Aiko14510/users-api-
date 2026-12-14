
import { randomUUID } from 'node:crypto';

export class RefreshTokensRepository {
  constructor() {
    this.tokens = new Map();
  }

  async create(tokenRecord) {
    const row = {
      id: tokenRecord.id ?? randomUUID(),
      ...tokenRecord,
    };

    this.tokens.set(row.id, row);
    return row;
  }

  async save(tokenRecord) {
    return this.create(tokenRecord);
  }

  async findById(id) {
    return this.tokens.get(id) ?? null;
  }

  async findByHash(tokenHash) {
    for (const row of this.tokens.values()) {
      if (row.tokenHash === tokenHash) {
        return row;
      }
    }

    return null;
  }

  async findAll() {
    return [...this.tokens.values()];
  }

  async findByToken(token) {
    return this.findByHash(token);
  }

  async update(id, changes) {
    const existing = this.tokens.get(id);

    if (!existing) {
      return null;
    }

    const updated = {
      ...existing,
      ...changes,
    };

    this.tokens.set(id, updated);
    return updated;
  }

  async revokeFamily(familyId) {
    const revokedAt = new Date().toISOString();

    for (const [id, row] of this.tokens.entries()) {
      if (row.familyId === familyId && !row.revokedAt) {
        this.tokens.set(id, {
          ...row,
          revokedAt,
        });
      }
    }
  }

  async revokeAllForUser(userId) {
    const revokedAt = new Date().toISOString();

    for (const [id, row] of this.tokens.entries()) {
      if (row.userId === userId && !row.revokedAt) {
        this.tokens.set(id, {
          ...row,
          revokedAt,
        });
      }
    }
  }

  async delete(id) {
    this.tokens.delete(id);
  }
}

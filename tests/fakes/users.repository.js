
import { randomUUID } from 'node:crypto';

export class InMemoryUsersRepository {
  #rows = new Map();

  async create(data) {
    const now = new Date().toISOString();

    const row = {
      phone: null,
      dateOfBirth: null,
      address: null,
      githubId: null,
      avatar: null,
      ...structuredClone(data),
      id: randomUUID(),
      email: data.email.toLowerCase(),
      createdAt: now,
      updatedAt: now,
    };

    this.#rows.set(row.id, row);
    return structuredClone(row);
  }

  async findById(id) {
    const row = this.#rows.get(id);
    return row ? structuredClone(row) : null;
  }

  async findByEmail(email) {
    const normalized = email.toLowerCase();

    for (const row of this.#rows.values()) {
      if (row.email.toLowerCase() === normalized) {
        return structuredClone(row);
      }
    }

    return null;
  }

  async findByGithubId(githubId) {
    for (const row of this.#rows.values()) {
      if (row.githubId === githubId) {
        return structuredClone(row);
      }
    }

    return null;
  }

  async findAll() {
    return [...this.#rows.values()].map((row) => structuredClone(row));
  }

  async update(id, changes) {
    const existing = this.#rows.get(id);
    if (!existing) return null;

    const row = {
      ...existing,
      ...structuredClone(changes),
      email: (changes.email ?? existing.email).toLowerCase(),
      id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    this.#rows.set(id, row);
    return structuredClone(row);
  }

  async delete(id) {
    this.#rows.delete(id);
  }
}

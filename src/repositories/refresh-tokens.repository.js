export class RefreshTokensRepository {
  constructor() {
    this.tokens = new Map();
  }

  async create(tokenRecord) {
    this.tokens.set(tokenRecord.token, tokenRecord);
    return tokenRecord;
  }

  async save(tokenRecord) {
    return this.create(tokenRecord);
  }

  async findByToken(token) {
    return this.tokens.get(token) ?? null;
  }

  async delete(token) {
    this.tokens.delete(token);
  }
}

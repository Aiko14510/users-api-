import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

/**
 * Shared connection pool — create once per process.
 */
export function createPool(connectionString = env.databaseUrl) {
  return new Pool({
    connectionString,
    connectionTimeoutMillis: 5_000,
  });
}
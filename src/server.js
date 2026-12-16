
import 'dotenv/config';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { createContainer } from './container.js';
import { migrate } from './db/migrate.js';
import { bootstrapAdmin } from './data/bootstrap-admin.js';

const container = createContainer();

await migrate(container.pool);

await bootstrapAdmin(container.usersService, config.admin);

const app = createApp(container);

const server = app.listen(config.port, config.host, () => {
  console.log(
    `👤 Users API on http://${config.host}:${config.port} (${config.env}, pid ${process.pid})`,
  );

  if (!container.githubClient.isConfigured) {
    console.log(
      'ℹ️ GitHub login disabled (GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET not set)',
    );
  }
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log(`${signal} received — shutting down`);

  server.close(async () => {
    try {
      await container.pool.end();
      console.log('Database pool closed');

      if (container.redis) {
        await container.redis.quit();
        console.log('Redis connection closed');
      }

      process.exit(0);
    } catch (error) {
      console.error('Error during shutdown:', error);
      process.exit(1);
    }
  });

  server.closeIdleConnections();

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

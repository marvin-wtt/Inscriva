import config from '#config/index';
import logger from '#core/logger';
import { errorTrackingRegistry } from '#core/errorTracking/errorTracking.registry';
import { createApp } from './app.js';
import { boot, shutdown } from './boot.js';

const FLUSH_TIMEOUT_MS = 2_000;

// Error trackers send asynchronously: give the reports of a crash (or of a
// failed shutdown) a moment to leave before the process ends.
async function exit(code: number): Promise<never> {
  // Kept if the event loop drains during the flush and Node exits on its own.
  process.exitCode = code;
  await errorTrackingRegistry.flush(FLUSH_TIMEOUT_MS);
  process.exit(code);
}

async function main() {
  // Boot must happen before the app is created is it registers routes and middlewares
  await boot();

  const app = createApp();

  const server = app.listen(config.port, () => {
    logger.info(
      { version: config.version },
      `Inscriva ${config.version} listening on port ${config.port.toString()}`,
    );
  });

  const exitHandler = (signalOrErr?: unknown) => {
    // Signal handlers pass the signal name (a string); the crash handlers
    // (uncaughtException/unhandledRejection) pass an Error. Only the latter is
    // an actual failure — a plain SIGTERM/SIGINT is a normal shutdown.
    const isError = signalOrErr instanceof Error;
    if (isError) {
      logger.fatal(signalOrErr);
    } else if (typeof signalOrErr === 'string') {
      logger.info(`Received ${signalOrErr}, shutting down`);
    }

    server.close(() => {
      logger.info('HTTP server closed');
      shutdown()
        .catch((err: unknown) => {
          logger.error({ err }, 'Failed to shutdown');
        })
        .finally(() => {
          void exit(isError ? 1 : 0);
        });
    });

    // Drop idle keep-alive sockets right away so they don't hold the server open.
    server.closeIdleConnections();

    // Long-lived SSE realtime streams (text/event-stream, keep-alive) never end
    // on their own, so server.close() would otherwise wait forever for them and
    // its callback — and thus shutdown() — would never run. Give normal in-flight
    // requests a grace window to drain, then force-drop whatever's left (SSE
    // streams, stuck requests) so the close callback can fire.
    setTimeout(() => {
      server.closeAllConnections();
    }, 5_000).unref();

    setTimeout(() => {
      logger.fatal('Forcing process exit');
      void exit(1);
    }, 10_000).unref();
  };

  process.on('uncaughtException', exitHandler);
  process.on('unhandledRejection', exitHandler);

  process.on('SIGINT', exitHandler);
  process.on('SIGTERM', exitHandler);
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'Failed to start');
  void exit(1);
});

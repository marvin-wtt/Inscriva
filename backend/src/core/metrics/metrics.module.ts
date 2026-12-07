import type { Server } from 'node:http';
import type { CoreModule } from '#core/base/CoreModule';
import { metrics } from '#core/metrics/metrics.registry';
import { PrometheusMetricsBackend } from '#core/metrics/prometheus.backend';
import { startMetricsServer } from '#core/metrics/metrics.server';
import config from '#config/index';
import logger from '#core/logger';

/**
 * Opt-in (`METRICS_ENABLED`). Disabled, every instrument stays a no-op and no
 * port is opened. Enabled, the scrape endpoint listens on `METRICS_PORT`,
 * apart from the public app.
 */
export class MetricsModule implements CoreModule {
  private server: Server | undefined;

  async configure() {
    if (!config.metrics.enabled) {
      logger.info('Metrics disabled.');
      return;
    }

    metrics.configure(new PrometheusMetricsBackend());
    // Constant 1; the version is the point, to join onto other series.
    metrics.observableGauge<'version'>(
      {
        name: 'inscriva.build.info',
        description: 'The Inscriva version this instance runs.',
        unit: '1',
        labels: ['version'],
      },
      () => [{ value: 1, labels: { version: config.version } }],
    );

    const { port, host, token } = config.metrics;
    this.server = await startMetricsServer(metrics, { port, host, token });

    logger.info(
      `Serving ${metrics.backendName ?? '?'} metrics on ${host}:${port.toString()}/metrics` +
        (token ? '' : ' without a token'),
    );
  }

  async shutdown() {
    const server = this.server;
    if (!server) {
      return;
    }

    this.server = undefined;
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
      server.closeAllConnections();
    });
  }
}

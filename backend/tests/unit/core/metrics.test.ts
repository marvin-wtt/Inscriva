import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { MetricsRegistry } from '#core/metrics/metrics.registry';
import {
  PrometheusMetricsBackend,
  prometheusName,
} from '#core/metrics/prometheus.backend';
import { startMetricsServer } from '#core/metrics/metrics.server';

vi.mock('#core/logger', () => ({
  default: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

describe('prometheusName', () => {
  it('converts OpenTelemetry names the way its Prometheus exporter does', () => {
    expect(
      prometheusName(
        { name: 'inscriva.mail.sent', description: '' },
        'counter',
      ),
    ).toBe('inscriva_mail_sent_total');
    expect(
      prometheusName(
        { name: 'inscriva.queue.job.duration', description: '', unit: 's' },
        'histogram',
      ),
    ).toBe('inscriva_queue_job_duration_seconds');
    expect(
      prometheusName(
        { name: 'inscriva.queue.jobs', description: '', unit: '{job}' },
        'gauge',
      ),
    ).toBe('inscriva_queue_jobs');
  });
});

describe('MetricsRegistry', () => {
  it('records nothing and throws on exposition while disabled', async () => {
    const registry = new MetricsRegistry();
    const counter = registry.counter({ name: 'test.count', description: 'x' });

    expect(() => {
      counter.add();
    }).not.toThrow();
    expect(registry.enabled).toBe(false);
    await expect(registry.exposition()).rejects.toThrow();
  });

  it('binds instruments declared before the backend is configured', async () => {
    const registry = new MetricsRegistry();
    const counter = registry.counter<'outcome'>({
      name: 'test.events',
      description: 'Events',
      labels: ['outcome'],
    });
    counter.add(1, { outcome: 'dropped' }); // before: discarded

    registry.configure(new PrometheusMetricsBackend());
    counter.add(2, { outcome: 'sent' });

    const { body } = await registry.exposition();
    expect(body).toContain('test_events_total{outcome="sent"} 2');
    expect(body).not.toContain('dropped');
  });

  it('tracks up-down counters and histograms', async () => {
    const registry = new MetricsRegistry();
    registry.configure(new PrometheusMetricsBackend());
    const open = registry.upDownCounter({
      name: 'test.open',
      description: 'o',
    });
    const duration = registry.histogram({
      name: 'test.duration',
      description: 'd',
      unit: 's',
      buckets: [1, 5],
    });

    open.add(1);
    open.add(1);
    open.add(-1);
    duration.record(3);

    const { body } = await registry.exposition();
    expect(body).toContain('test_open 1');
    expect(body).toContain('test_duration_seconds_bucket{le="1"} 0');
    expect(body).toContain('test_duration_seconds_bucket{le="5"} 1');
  });

  it('reads gauges on collection, using the latest collector', async () => {
    const registry = new MetricsRegistry();
    registry.configure(new PrometheusMetricsBackend());
    const definition = {
      name: 'test.depth',
      description: 'd',
      labels: ['queue'] as const,
    };

    registry.observableGauge(definition, () => [
      { value: 1, labels: { queue: 'old' } },
    ]);
    registry.observableGauge(definition, () => [
      { value: 7, labels: { queue: 'mail' } },
    ]);

    const { body } = await registry.exposition();
    expect(body).toContain('test_depth{queue="mail"} 7');
    expect(body).not.toContain('queue="old"');
  });

  it('refuses to redeclare a name as another kind', () => {
    const registry = new MetricsRegistry();
    registry.counter({ name: 'test.clash', description: 'c' });

    expect(() =>
      registry.histogram({ name: 'test.clash', description: 'c' }),
    ).toThrow(/already declared/);
  });

  it('refuses to redeclare a name with other labels', () => {
    const registry = new MetricsRegistry();
    registry.counter({ name: 'test.shape', description: 'c', labels: ['a'] });

    expect(() =>
      registry.counter({ name: 'test.shape', description: 'c', labels: ['b'] }),
    ).toThrow(/already declared/);
    expect(() =>
      registry.counter({ name: 'test.shape', description: 'c', labels: ['a'] }),
    ).not.toThrow();
  });
});

describe('metrics server', () => {
  let server: Server | undefined;

  afterEach(async () => {
    await new Promise((resolve) => server?.close(resolve));
    server = undefined;
  });

  async function serve(token?: string) {
    const registry = new MetricsRegistry();
    registry.configure(new PrometheusMetricsBackend());
    server = await startMetricsServer(registry, {
      port: 0,
      host: '127.0.0.1',
      token,
    });
    const { port } = server.address() as AddressInfo;
    return `http://127.0.0.1:${port.toString()}`;
  }

  it('serves /metrics and nothing else', async () => {
    const base = await serve();

    const metrics = await fetch(`${base}/metrics`);
    expect(metrics.status).toBe(200);
    expect(await metrics.text()).toContain('process_cpu_user_seconds_total');

    expect((await fetch(`${base}/`)).status).toBe(404);
    expect((await fetch(`${base}/metrics`, { method: 'POST' })).status).toBe(
      404,
    );
  });

  it('requires the bearer token when one is configured', async () => {
    const token = 'a-long-enough-scrape-token';
    const base = await serve(token);

    expect((await fetch(`${base}/metrics`)).status).toBe(401);
    expect(
      (
        await fetch(`${base}/metrics`, {
          headers: { Authorization: 'Bearer wrong' },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await fetch(`${base}/metrics`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ).status,
    ).toBe(200);
  });
});

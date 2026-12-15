import {
  Counter as PromCounter,
  Gauge,
  Histogram as PromHistogram,
  Registry,
  collectDefaultMetrics,
} from 'prom-client';
import type {
  Counter,
  GaugeCollector,
  Histogram,
  HistogramDefinition,
  MetricDefinition,
  MetricsBackend,
  MetricUnit,
  UpDownCounter,
} from '#core/metrics/metrics.types';

const UNIT_SUFFIXES: Partial<Record<MetricUnit, string>> = {
  s: 'seconds',
  By: 'bytes',
};

/**
 * The name OpenTelemetry's Prometheus exporter would give the same metric —
 * dots to underscores, the unit as a suffix, `_total` on counters — so
 * dashboards keep working should the backend switch to OpenTelemetry.
 */
export function prometheusName(
  definition: MetricDefinition,
  type: 'counter' | 'gauge' | 'histogram',
): string {
  let name = definition.name.replace(/[^a-zA-Z0-9_:]/g, '_');

  const suffix = definition.unit && UNIT_SUFFIXES[definition.unit];
  if (suffix && !name.endsWith(`_${suffix}`)) {
    name += `_${suffix}`;
  }
  if (type === 'counter' && !name.endsWith('_total')) {
    name += '_total';
  }

  return name;
}

export class PrometheusMetricsBackend implements MetricsBackend {
  readonly name = 'prometheus';
  private readonly registry = new Registry();

  constructor() {
    // Process and runtime metrics (CPU, memory, event loop lag, GC) under the
    // standard names public Node.js dashboards expect.
    collectDefaultMetrics({ register: this.registry });
  }

  counter(definition: MetricDefinition): Counter {
    const counter = new PromCounter(this.common(definition, 'counter'));
    return {
      add: (value = 1, labels = {}) => {
        counter.inc(labels, value);
      },
    };
  }

  upDownCounter(definition: MetricDefinition): UpDownCounter {
    const gauge = new Gauge(this.common(definition, 'gauge'));
    return {
      add: (value, labels = {}) => {
        gauge.inc(labels, value);
      },
    };
  }

  histogram(definition: HistogramDefinition): Histogram {
    const histogram = new PromHistogram({
      ...this.common(definition, 'histogram'),
      ...(definition.buckets && { buckets: [...definition.buckets] }),
    });
    return {
      record: (value, labels = {}) => {
        histogram.observe(labels, value);
      },
    };
  }

  observableGauge(definition: MetricDefinition, collect: GaugeCollector): void {
    new Gauge({
      ...this.common(definition, 'gauge'),
      async collect() {
        const observations = await collect();
        // Label sets that vanished since the last scrape must not linger.
        this.reset();
        for (const { value, labels = {} } of observations) {
          this.set(labels, value);
        }
      },
    });
  }

  async exposition() {
    return {
      contentType: this.registry.contentType,
      body: await this.registry.metrics(),
    };
  }

  private common(
    definition: MetricDefinition,
    type: 'counter' | 'gauge' | 'histogram',
  ) {
    return {
      name: prometheusName(definition, type),
      help: definition.description,
      labelNames: [...(definition.labels ?? [])],
      registers: [this.registry],
    };
  }
}

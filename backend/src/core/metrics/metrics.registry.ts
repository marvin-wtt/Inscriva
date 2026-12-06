import type {
  Counter,
  GaugeCollector,
  Histogram,
  HistogramDefinition,
  Labels,
  MetricDefinition,
  MetricsBackend,
  UpDownCounter,
} from '#core/metrics/metrics.types';

type Instrument =
  | { kind: 'counter'; definition: MetricDefinition; bound?: Counter }
  | {
      kind: 'upDownCounter';
      definition: MetricDefinition;
      bound?: UpDownCounter;
    }
  | { kind: 'histogram'; definition: HistogramDefinition; bound?: Histogram }
  | {
      kind: 'observableGauge';
      definition: MetricDefinition;
      collect: GaugeCollector;
    };

type InstrumentOf<K extends Instrument['kind']> = Extract<
  Instrument,
  { kind: K }
>;

// What a backend instrument is built from: a redeclaration must agree on it.
function shape(instrument: Instrument): string {
  const { unit, labels, buckets } =
    instrument.definition as HistogramDefinition;
  return JSON.stringify([instrument.kind, unit, labels, buckets]);
}

function sameShape(a: Instrument, b: Instrument): boolean {
  return shape(a) === shape(b);
}

/**
 * The app's single entry point for metrics, a module-level singleton like the
 * logger so code outside the container (queue drivers, middleware) can record
 * too.
 *
 * Instruments are declared where they are recorded, usually at module load,
 * and stay no-ops until `configure()` hands over a backend — so with metrics
 * disabled (the default) recording costs a property check and nothing else.
 */
export class MetricsRegistry {
  private backend: MetricsBackend | undefined;
  private readonly instruments = new Map<string, Instrument>();

  get enabled(): boolean {
    return this.backend !== undefined;
  }

  get backendName(): string | undefined {
    return this.backend?.name;
  }

  configure(backend: MetricsBackend | undefined): void {
    this.backend = backend;
    for (const instrument of this.instruments.values()) {
      this.bind(instrument);
    }
  }

  counter<L extends string = never>(
    definition: MetricDefinition<L>,
  ): Counter<L> {
    const instrument = this.declare<InstrumentOf<'counter'>>({
      kind: 'counter',
      definition,
    });
    return {
      add: (value = 1, labels?: Labels<L>) => {
        instrument.bound?.add(value, labels);
      },
    };
  }

  upDownCounter<L extends string = never>(
    definition: MetricDefinition<L>,
  ): UpDownCounter<L> {
    const instrument = this.declare<InstrumentOf<'upDownCounter'>>({
      kind: 'upDownCounter',
      definition,
    });
    return {
      add: (value: number, labels?: Labels<L>) => {
        instrument.bound?.add(value, labels);
      },
    };
  }

  histogram<L extends string = never>(
    definition: HistogramDefinition<L>,
  ): Histogram<L> {
    const instrument = this.declare<InstrumentOf<'histogram'>>({
      kind: 'histogram',
      definition,
    });
    return {
      record: (value: number, labels?: Labels<L>) => {
        instrument.bound?.record(value, labels);
      },
    };
  }

  /**
   * A value read on every collection. Declaring the same name again replaces
   * the collector, so a module that is configured twice (tests) stays valid.
   */
  observableGauge<L extends string = never>(
    definition: MetricDefinition<L>,
    collect: GaugeCollector<L>,
  ): void {
    this.declare({
      kind: 'observableGauge',
      definition,
      collect: collect,
    });
  }

  async exposition(): Promise<{ contentType: string; body: string }> {
    if (!this.backend) {
      throw new Error('Metrics are disabled');
    }

    return this.backend.exposition();
  }

  private declare<I extends Instrument>(instrument: I): I {
    const { name } = instrument.definition;
    const existing = this.instruments.get(name);
    if (existing && !sameShape(existing, instrument)) {
      throw new Error(
        `Metric ${name} is already declared with another kind, unit, ` +
          'labels or buckets',
      );
    }
    if (existing) {
      // The same metric declared again shares the existing binding; a gauge
      // takes the newer collector.
      if (existing.kind === 'observableGauge' && 'collect' in instrument) {
        existing.collect = instrument.collect;
      }
      return existing as I;
    }

    this.instruments.set(name, instrument);
    this.bind(instrument);
    return instrument;
  }

  private bind(instrument: Instrument): void {
    const backend = this.backend;
    switch (instrument.kind) {
      case 'counter':
        instrument.bound = backend?.counter(instrument.definition);
        break;
      case 'upDownCounter':
        instrument.bound = backend?.upDownCounter(instrument.definition);
        break;
      case 'histogram':
        instrument.bound = backend?.histogram(instrument.definition);
        break;
      case 'observableGauge':
        // Through the instrument, so a redeclared collector takes effect.
        backend?.observableGauge(instrument.definition, () =>
          instrument.collect(),
        );
        break;
    }
  }
}

export const metrics = new MetricsRegistry();

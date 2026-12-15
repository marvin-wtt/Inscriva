/**
 * The metrics API the app records through. Deliberately the common subset of
 * OpenTelemetry and Prometheus, so the backend behind it can change without
 * touching a call site:
 *
 * - names are OpenTelemetry-style (`inscriva.mail.sent`) with the unit kept
 *   apart; a backend derives its own naming from them
 * - labels are a small fixed set per metric, declared up front — never ids
 * - current values (queue depth) are read when collected, not pushed
 */

/**
 * `s` and `By` are the only real units in use; a `{curly}` annotation names
 * what is counted and carries no unit.
 */
export type MetricUnit = 's' | 'By' | '1' | `{${string}}`;

export type Labels<L extends string = string> = Partial<Record<L, string>>;

export interface MetricDefinition<L extends string = string> {
  name: string;
  description: string;
  unit?: MetricUnit;
  labels?: readonly L[];
}

export interface HistogramDefinition<
  L extends string = string,
> extends MetricDefinition<L> {
  /** Upper bounds, in the metric's unit. */
  buckets?: readonly number[];
}

export interface Observation<L extends string = string> {
  value: number;
  labels?: Labels<L>;
}

export type GaugeCollector<L extends string = string> = () =>
  Observation<L>[] | Promise<Observation<L>[]>;

/** Monotonic: events that happened. */
export interface Counter<L extends string = string> {
  add(value?: number, labels?: Labels<L>): void;
}

/** Goes both ways: things currently open, held, connected. */
export interface UpDownCounter<L extends string = string> {
  add(value: number, labels?: Labels<L>): void;
}

export interface Histogram<L extends string = string> {
  record(value: number, labels?: Labels<L>): void;
}

/** What a metrics implementation (Prometheus, OpenTelemetry) provides. */
export interface MetricsBackend {
  readonly name: string;

  counter(definition: MetricDefinition): Counter;

  upDownCounter(definition: MetricDefinition): UpDownCounter;

  histogram(definition: HistogramDefinition): Histogram;

  observableGauge(definition: MetricDefinition, collect: GaugeCollector): void;

  /** The scrape response, in the Prometheus text exposition format. */
  exposition(): Promise<{ contentType: string; body: string }>;
}

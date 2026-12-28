import { ConditionRunner } from 'survey-core';

export class ExpressionEvaluator {
  private readonly runner: ConditionRunner;

  constructor(expression: string) {
    this.runner = new ConditionRunner(expression);
  }

  evaluate(data: object): boolean {
    return this.runner.runValues(data as Record<string, unknown>);
  }
}

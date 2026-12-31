#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/3cff66f05905bea45777cac88968e8447621c2d29d35c78447ead02db26ca969/contract';
import endContract from '../../snapshots/3cff66f05905bea45777cac88968e8447621c2d29d35c78447ead02db26ca969/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/cba26831a46cac3a323274cd7b9f8501ce111704293fbf6565b40a6512c3767d/contract';
import startContract from '../../snapshots/cba26831a46cac3a323274cd7b9f8501ce111704293fbf6565b40a6512c3767d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'payments',
        constraint: 'payments_event_id_finance_fkey',
        kind: 'foreignKey',
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);

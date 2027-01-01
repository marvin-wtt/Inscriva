// PreToolUse(Bash|PowerShell): require explicit approval for destructive commands.
//
// Covers database resets/truncations, schema changes without a migration, and git
// commands that rewrite history or drop work: cheap to type, expensive to undo.
import { readFileSync } from 'node:fs';

const DESTRUCTIVE =
  /db:reset|db:truncate|migrate\s+reset|--force-reset|--accept-data-loss|push\s+\S.*(--force|\s-f\b)|push\s+(--force|-f)\b|reset\s+--hard|prisma\s+db\s+update|git\s+clean\s+-\w*f|down\s+(-v|--volumes)\b/;

let command = '';
try {
  command = JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '';
} catch {
  process.exit(0);
}

if (!DESTRUCTIVE.test(command)) {
  process.exit(0);
}

console.log(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
      permissionDecisionReason:
        'Risky command guard: destructive command - explicit approval required.',
    },
  }),
);

// PostToolUse(Write|Edit): format the file that was just written.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

let file = '';
try {
  file = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path ?? '';
} catch {
  process.exit(0);
}

if (file) {
  // Without a shell, which would read special characters in the path.
  const prettier = join(root, 'node_modules/prettier/bin/prettier.cjs');
  spawnSync(process.execPath, [prettier, '--write', '--ignore-unknown', file], {
    cwd: root,
    stdio: 'ignore',
  });
}

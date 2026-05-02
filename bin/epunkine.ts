#!/usr/bin/env node

import { Command } from 'commander';
import { runInit } from '../src/cli/init.js';
import { runInitRepo } from '../src/cli/init-repo.js';
import { runInspect } from '../src/cli/inspect.js';
import { runCi } from '../src/cli/ci.js';
import { runDashboard } from '../src/cli/dashboard.js';
import { VERSION } from '../src/version.js';

const program = new Command();

program
  .name('epunkine')
  .description('AI-era repository health auditor')
  .version(VERSION);

program
  .command('init')
  .description('Initialize global config and health policy')
  .action(async () => {
    await runInit();
  });

program
  .command('init-repo')
  .description('Initialize repository-specific config and health policy')
  .action(async () => {
    await runInitRepo();
  });

program
  .command('inspect')
  .description('Audit repository health')
  .action(async () => {
    await runInspect();
  });

program
  .command('dashboard')
  .description('Start local dashboard')
  .option('--port <number>', 'port number (default: from config)')
  .option('--data-dir <path>', 'data directory (default: .epunkine/results)')
  .action(async (opts: { port?: string; dataDir?: string }) => {
    await runDashboard({
      port: opts.port !== undefined ? parseInt(opts.port, 10) : undefined,
      dataDir: opts.dataDir,
    });
  });

program
  .command('ci')
  .description('Run audit in CI mode')
  .option(
    '--fail-on <severity>',
    'exit with code 1 if findings at or above this severity exist (high|medium|low|info)',
    'high'
  )
  .option('--output <format>', 'output format (text|json)', 'text')
  .option('--report-dir <path>', 'directory to write report files', '.epunkine/reports')
  .action(async (opts: { failOn: string; output: string; reportDir: string }) => {
    await runCi({
      failOn: opts.failOn,
      output: opts.output,
      reportDir: opts.reportDir,
    });
  });

await program.parseAsync(process.argv);

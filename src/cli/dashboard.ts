import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import chalk from 'chalk';
import { loadConfig } from '../config/loader.js';
import { startDashboardServer } from '../dashboard/server.js';

export interface DashboardOptions {
  port?: number;
  dataDir?: string;
}

export async function runDashboard(options: DashboardOptions = {}): Promise<void> {
  const config = loadConfig();

  const port: number = options.port ?? config.dashboard.port ?? 3000;
  const dataDir: string = options.dataDir ?? '.epunkine/results';

  // Reject --data-dir values that escape the current working directory
  const resolvedDataDir = path.resolve(dataDir);
  const cwd = process.cwd();
  if (!resolvedDataDir.startsWith(cwd + path.sep) && resolvedDataDir !== cwd) {
    console.error(chalk.red(`\n✗ --data-dir must be inside the current directory.`));
    console.error(chalk.red(`  Resolved path: ${resolvedDataDir}`));
    process.exit(1);
  }

  const dataFilePath = path.join(resolvedDataDir, 'dashboard-data.json');
  if (!fs.existsSync(dataFilePath)) {
    console.error(chalk.red(`\n✗ dashboard-data.json not found: ${dataFilePath}`));
    console.error(chalk.yellow('  Run `epunkine inspect` first to generate the data.\n'));
    process.exit(1);
  }

  let server: http.Server;
  try {
    server = startDashboardServer(port, resolvedDataDir);
  } catch (err) {
    console.error(chalk.red(`\n✗ Failed to start server on port ${port}`));
    if (err instanceof Error) {
      console.error(chalk.red(`  ${err.message}\n`));
    }
    process.exit(1);
  }

  const url = `http://localhost:${port}`;
  console.log(chalk.green(`\n✅ Dashboard running at ${chalk.bold(url)}`));
  console.log(chalk.gray(`   Data directory: ${resolvedDataDir}`));
  console.log(chalk.gray('   Press Ctrl+C to stop.\n'));

  try {
    const { default: open } = await import('open');
    await open(url);
  } catch {
    // Continue even if open fails (user can open the browser manually)
    console.log(chalk.yellow(`   Could not open browser automatically. Please open ${url} manually.`));
  }

  // Keep the process alive until SIGINT.
  // Wrapping in a Promise ensures runDashboard() does not resolve early,
  // which would let Node.js exit before the server is intentionally stopped.
  await new Promise<void>((resolve) => {
    process.on('SIGINT', () => {
      console.log(chalk.gray('\n\nShutting down dashboard...'));
      // Force-close keep-alive / SSE connections first so server.close() callback fires immediately.
      server.closeAllConnections();
      server.close(() => {
        console.log(chalk.green('✅ Dashboard stopped.'));
        resolve();
        process.exit(0);
      });
    });
  });
}

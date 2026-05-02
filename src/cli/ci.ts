import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import { loadConfig } from '../config/loader.js';
import { runInspectorAgent } from '../agents/inspector.js';
import { Finding, InspectionResult, Severity } from '../types/index.js';
import { FindingSummary, buildCiSummary } from '../utils/findings.js';

/** Higher numbers indicate greater severity. */
const SEVERITY_ORDER: Record<Severity, number> = {
  high: 3,
  medium: 2,
  low: 1,
  info: 0,
};

/**
 * Returns true if any finding has a severity at or above failOn.
 */
function hasFailingFindings(findings: Finding[], failOn: Severity): boolean {
  const threshold = SEVERITY_ORDER[failOn];
  return findings.some(f => SEVERITY_ORDER[f.severity] >= threshold);
}

function printTextOutput(summary: FindingSummary, passed: boolean, failOn: Severity): void {
  console.log('');
  console.log('epunkine ci result');
  console.log('==================');
  console.log(`Total findings: ${summary.total}`);
  console.log(`  high: ${summary.high}`);
  console.log(`  medium: ${summary.medium}`);
  console.log(`  low: ${summary.low}`);
  console.log(`  info: ${summary.info}`);
  console.log('');

  if (passed) {
    console.log(chalk.green(`✅ Passed: no findings at or above severity '${failOn}'`));
  } else {
    const threshold = SEVERITY_ORDER[failOn];
    const failingSeverities = (Object.keys(SEVERITY_ORDER) as Severity[])
      .filter(s => SEVERITY_ORDER[s] >= threshold)
      .sort((a, b) => SEVERITY_ORDER[b] - SEVERITY_ORDER[a]);
    console.log(
      chalk.red(
        `❌ Failed: found ${failingSeverities.join('/')} findings (fail-on: ${failOn})`
      )
    );
  }
}

function printJsonOutput(
  passed: boolean,
  failOn: Severity,
  summary: FindingSummary,
  findings: Finding[]
): void {
  const output = {
    passed,
    failOn,
    summary,
    findings,
  };
  console.log(JSON.stringify(output, null, 2));
}

export interface CiOptions {
  failOn?: string;
  output?: string;
  reportDir?: string;
}

export async function runCi(options: CiOptions = {}): Promise<void> {
  const targetDir = process.cwd();
  const gitignorePath = path.join(targetDir, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    console.error(chalk.red('❌ .gitignore not found in current directory.'));
    console.error(chalk.red(`   Directory: ${targetDir}`));
    console.error(chalk.yellow('   CI requires a .gitignore to avoid scanning unwanted files.'));
    process.exit(1);
  }

  const config = loadConfig();

  const failOn: Severity = (() => {
    const raw = (options.failOn ?? config.ci.fail_on ?? 'high').toLowerCase();
    if (raw === 'high' || raw === 'medium' || raw === 'low' || raw === 'info') {
      return raw as Severity;
    }
    console.error(`[epunkine] Unknown --fail-on value: '${raw}'. Falling back to 'high'.`);
    return 'high';
  })();

  const outputFormat: 'text' | 'json' = (() => {
    const raw = (options.output ?? 'text').toLowerCase();
    if (raw === 'json') return 'json';
    return 'text';
  })();

  const reportDir: string = options.reportDir ?? '.epunkine/reports';

  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }

  if (outputFormat === 'text') {
    console.log(chalk.cyan('🔍 Running repository inspection...'));
  }

  const result: InspectionResult = await runInspectorAgent();

  const latestPath = path.join(reportDir, 'latest.json');
  fs.writeFileSync(latestPath, JSON.stringify(result, null, 2), 'utf-8');

  const summary = buildCiSummary(result.findings);
  const passed = !hasFailingFindings(result.findings, failOn);

  if (outputFormat === 'json') {
    printJsonOutput(passed, failOn, summary, result.findings);
  } else {
    printTextOutput(summary, passed, failOn);
  }

  if (!passed) {
    process.exit(1);
  }
}

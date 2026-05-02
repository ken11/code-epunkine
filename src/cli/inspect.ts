import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import ora from 'ora';
import { getRepoConfigDir } from '../config/loader.js';
import { runInspectorAgent } from '../agents/inspector.js';
import { Finding, InspectionResult, InspectionLogEntry, Severity } from '../types/index.js';
import { verdictMessage, buildSummary } from '../utils/findings.js';

const RESULTS_DIR = path.join(getRepoConfigDir(), 'results');
const LOGS_DIR = path.join(RESULTS_DIR, 'logs');

/** Filters findings by severity and generates a Markdown section. */
function renderFindingsSection(findings: Finding[], severity: Severity): string {
  const filtered = findings.filter(f => f.severity === severity);
  if (filtered.length === 0) {
    return '_No findings._\n';
  }
  return filtered
    .map(f => {
      return [
        `### ${f.title}`,
        `- **Category**: ${f.category}`,
        `- **Files**: ${f.files.join(', ')}`,
        `- **Reason**: ${f.reason}`,
        `- **Recommendation**: ${f.recommendation}`,
      ].join('\n');
    })
    .join('\n\n');
}

/** Generates the content of report.md from an InspectionResult. */
function buildReportMd(result: InspectionResult): string {
  const date = new Date(result.createdAt).toLocaleString();
  const highCount = result.findings.filter(f => f.severity === 'high').length;
  const mediumCount = result.findings.filter(f => f.severity === 'medium').length;
  const lowCount = result.findings.filter(f => f.severity === 'low').length;

  const recommendations = result.findings
    .map((f, i) => `${i + 1}. ${f.recommendation}`)
    .join('\n');

  return `# Code Epunkine Report

Generated: ${date}

## Verdict

${verdictMessage(result.overallSeverity)}

## Summary

Score: ${result.score}/100
Files scanned: ${result.stats.files}
Findings: ${highCount} high, ${mediumCount} medium, ${lowCount} low

## High Severity Findings

${renderFindingsSection(result.findings, 'high')}
## Medium Severity Findings

${renderFindingsSection(result.findings, 'medium')}
## Low Severity Findings

${renderFindingsSection(result.findings, 'low')}
## Recommended Next Actions

${recommendations || '_No recommendations._'}
`;
}

/**
 * Converts an ISO 8601 timestamp to a filesystem-safe string.
 * Example: "2025-05-01T15:30:00.000Z" → "2025-05-01T15-30-00"
 */
function toSafeTimestamp(isoString: string): string {
  return isoString
    .replace(/\.\d+Z$/, '')
    .replace(/:/g, '-');
}

/**
 * Saves an InspectionResult to logs/ and returns an InspectionLogEntry.
 */
export function saveInspectionLog(result: InspectionResult): InspectionLogEntry {
  if (!fs.existsSync(LOGS_DIR)) {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
  }

  const filename = `${toSafeTimestamp(result.createdAt)}.json`;
  const logPath = path.join(LOGS_DIR, filename);
  fs.writeFileSync(logPath, JSON.stringify(result, null, 2), 'utf-8');

  const entry: InspectionLogEntry = {
    createdAt: result.createdAt,
    filename,
    score: result.score,
    overallSeverity: result.overallSeverity,
    findingCounts: {
      high: result.findings.filter(f => f.severity === 'high').length,
      medium: result.findings.filter(f => f.severity === 'medium').length,
      low: result.findings.filter(f => f.severity === 'low').length,
      info: result.findings.filter(f => f.severity === 'info').length,
    },
  };

  return entry;
}

/**
 * Returns a list of InspectionLogEntry from the logs/ directory (newest first).
 * Returns an empty array if no logs exist.
 */
export function loadInspectionLogs(): InspectionLogEntry[] {
  if (!fs.existsSync(LOGS_DIR)) return [];

  const files = fs.readdirSync(LOGS_DIR)
    .filter(f => f.endsWith('.json'))
    .sort()
    .reverse();

  const entries: InspectionLogEntry[] = [];
  for (const filename of files) {
    try {
      const raw = fs.readFileSync(path.join(LOGS_DIR, filename), 'utf-8');
      const result: InspectionResult = JSON.parse(raw);
      entries.push({
        createdAt: result.createdAt,
        filename,
        score: result.score,
        overallSeverity: result.overallSeverity,
        findingCounts: {
          high: result.findings.filter(f => f.severity === 'high').length,
          medium: result.findings.filter(f => f.severity === 'medium').length,
          low: result.findings.filter(f => f.severity === 'low').length,
          info: result.findings.filter(f => f.severity === 'info').length,
        },
      });
    } catch {
      // Skip corrupted log files
    }
  }

  return entries;
}

export async function runInspect(options: { onProgress?: (msg: string) => void } = {}): Promise<void> {
  const { onProgress } = options;

  if (!fs.existsSync(RESULTS_DIR)) {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
  }

  const targetDir = process.cwd();

  // Spinner is suppressed when onProgress is provided (dashboard streaming mode)
  const useSpinner = !onProgress;

  if (useSpinner) {
    console.log(chalk.bold('Target directory: ') + targetDir);
  } else {
    onProgress(`Target directory: ${targetDir}`);
  }

  const gitignorePath = path.join(targetDir, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    const msg = '.gitignore not found in current directory. Inspect requires a .gitignore to avoid scanning unwanted files.';
    if (useSpinner) {
      console.error(chalk.red('❌ ' + msg));
      process.exit(1);
    } else {
      throw new Error(msg);
    }
  }

  let spinner = useSpinner ? ora({ text: 'Scanning repository...', color: 'cyan' }).start() : null;
  if (!useSpinner) onProgress?.('Scanning repository...');

  spinner?.succeed('Repository scanned.');
  spinner = useSpinner ? ora({ text: 'Running inspector agent (this may take a while)...', color: 'cyan' }).start() : null;
  if (!useSpinner) onProgress?.('Running inspector agent (this may take a while)...');

  const result = await runInspectorAgent();

  spinner?.succeed('Inspector agent finished.');
  if (!useSpinner) onProgress?.('Inspector agent finished.');

  const latestPath = path.join(RESULTS_DIR, 'latest.json');
  fs.writeFileSync(latestPath, JSON.stringify(result, null, 2), 'utf-8');

  const reportPath = path.join(RESULTS_DIR, 'report.md');
  fs.writeFileSync(reportPath, buildReportMd(result), 'utf-8');

  const summary = buildSummary(result.findings);
  const dashboardData = {
    ...result,
    summary,
  };
  const dashboardPath = path.join(RESULTS_DIR, 'dashboard-data.json');
  fs.writeFileSync(dashboardPath, JSON.stringify(dashboardData, null, 2), 'utf-8');

  spinner = useSpinner ? ora({ text: 'Saving inspection log...', color: 'cyan' }).start() : null;
  saveInspectionLog(result);
  spinner?.succeed('Inspection log saved.');
  if (!useSpinner) onProgress?.('Inspection log saved.');

  const highCount = result.findings.filter((f: Finding) => f.severity === 'high').length;
  const mediumCount = result.findings.filter((f: Finding) => f.severity === 'medium').length;
  const lowCount = result.findings.filter((f: Finding) => f.severity === 'low').length;

  if (useSpinner) {
    console.log(chalk.green('\n✅ Inspection complete'));
    console.log(chalk.bold(`Score: ${result.score}/100`));
    console.log(`Findings: ${highCount} high, ${mediumCount} medium, ${lowCount} low`);
    console.log(`\nResults saved to:`);
    console.log(`  ${latestPath}`);
    console.log(`  ${reportPath}`);
    console.log(`  ${dashboardPath}`);
  } else {
    onProgress?.(`Inspection complete. Score: ${result.score}/100. Findings: ${highCount} high, ${mediumCount} medium, ${lowCount} low`);
  }
}

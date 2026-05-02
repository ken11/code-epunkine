import { Agent } from '@strands-agents/sdk';
import { createModel } from '../models/factory.js';
import { loadConfig, loadEffectiveHealthPolicy } from '../config/loader.js';
import { scanRepository } from '../scanner/index.js';
import { createInspectorTools } from '../tools/inspector-tools.js';
import { Finding, InspectionResult, Severity } from '../types/index.js';

export interface InspectorOptions {
  rootDir?: string;
}

/** Calculates a fallback score from findings. */
export function calculateFallbackScore(findings: Finding[]): number {
  const highCount = findings.filter(f => f.severity === 'high').length;
  const mediumCount = findings.filter(f => f.severity === 'medium').length;
  let score = 100;
  score -= highCount * 15;
  score -= mediumCount * 5;
  return Math.max(0, Math.min(100, score));
}

/** Determines overallSeverity from the number of findings. */
export function determineOverallSeverity(findings: Finding[]): Severity {
  if (findings.some(f => f.severity === 'high')) return 'high';
  if (findings.some(f => f.severity === 'medium')) return 'medium';
  if (findings.some(f => f.severity === 'low')) return 'low';
  return 'info';
}

export async function runInspectorAgent(
  options: InspectorOptions = {}
): Promise<InspectionResult> {
  const rootDir = options.rootDir ?? process.cwd();

  const config = loadConfig();
  const healthPolicy = loadEffectiveHealthPolicy();
  const scanResult = await scanRepository(rootDir);

  const findings: Finding[] = [];
  const tools = createInspectorTools(rootDir, findings);
  const model = createModel(config.model);

  const systemPrompt = `You are a repository health inspector. Your job is to audit a codebase and identify health issues.

You have access to the following tools:
- read_lines: Read specific lines from a file
- list_directory: List directory contents
- file_search: Search for patterns in files
- search_files: Find files by name pattern
- add_finding: Register a single health finding (call once per issue)

Health Policy (the user's definition of "good code" - follow it strictly):
${healthPolicy ?? 'No health policy defined. Use general best practices.'}

Repository Statistics:
- Total files: ${scanResult.stats.files}
- Total lines: ${scanResult.stats.totalLines}
- Large files (300+ lines): ${scanResult.stats.largeFiles.length}
- TODO count: ${scanResult.stats.todoCount}
- FIXME count: ${scanResult.stats.fixmeCount}
- Duplicate candidates: ${scanResult.stats.duplicateCandidates}

Large files:
${scanResult.stats.largeFiles.slice(0, 10).map(f => `  - ${f.path} (${f.lines} lines)`).join('\n')}

Instructions:
1. Start by exploring the repository structure with list_directory
2. Read key files to understand the architecture
3. Look for issues in these categories: structure, duplication, complexity, abstraction, temporary_workaround, testability
4. Use file_search to find TODO/FIXME, duplicate patterns, suspicious code
5. Read suspicious files in detail with read_lines
6. Be thorough - actually read the code, don't just rely on statistics
7. For EACH issue you find, call add_finding immediately (one call per issue, do not batch)
8. When you have finished the full audit, reply with a single line: "AUDIT_COMPLETE"

Always respond in English. Do not use any other language regardless of the health policy language or repository content.`;

  const agent = new Agent({
    model,
    systemPrompt,
    tools,
    printer: false,
  });

  const initialPrompt = `Please audit this repository for health issues.
Repository root: ${rootDir}

Start by listing the root directory, then explore the structure and read key files.
Apply the health policy strictly when evaluating findings.
Register each finding with add_finding as you discover it.
When done, reply with: AUDIT_COMPLETE`;

  await agent.invoke(initialPrompt);

  const overallSeverity: Severity = determineOverallSeverity(findings);
  const score: number = calculateFallbackScore(findings);

  const result: InspectionResult = {
    version: 1,
    createdAt: new Date().toISOString(),
    score,
    overallSeverity,
    stats: {
      files: scanResult.stats.files,
      largeFiles: scanResult.stats.largeFiles,
      duplicateCandidates: scanResult.stats.duplicateCandidates,
    },
    findings,
  };

  return result;
}

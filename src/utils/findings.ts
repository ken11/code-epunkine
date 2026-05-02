import { Finding, Severity, HealthCategory } from '../types/index.js';

// ─────────────────────────────────────────────
// Shared finding utilities
// ─────────────────────────────────────────────

/** Returns a verdict message based on overallSeverity. */
export function verdictMessage(severity: Severity): string {
  switch (severity) {
    case 'high':
      return 'Stop. Address critical issues before proceeding.';
    case 'medium':
      return 'Proceed with debt. Address medium issues soon.';
    case 'low':
      return 'Good shape. Minor improvements recommended.';
    case 'info':
      return 'Excellent. Repository is in great health.';
  }
}

/** Returns aggregated counts of findings by severity and category. */
export function buildSummary(findings: Finding[]): {
  bySeverity: Record<Severity, number>;
  byCategory: Record<HealthCategory, number>;
} {
  const bySeverity: Record<Severity, number> = {
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };
  const byCategory: Record<HealthCategory, number> = {
    structure: 0,
    duplication: 0,
    complexity: 0,
    abstraction: 0,
    temporary_workaround: 0,
    testability: 0,
  };

  for (const f of findings) {
    bySeverity[f.severity] = (bySeverity[f.severity] ?? 0) + 1;
    byCategory[f.category] = (byCategory[f.category] ?? 0) + 1;
  }

  return { bySeverity, byCategory };
}

/** Aggregated counts of findings by severity, including total. Used by the CI command. */
export interface FindingSummary {
  total: number;
  high: number;
  medium: number;
  low: number;
  info: number;
}

/** Returns aggregated counts of findings by severity with a total. Used by the CI command. */
export function buildCiSummary(findings: Finding[]): FindingSummary {
  const summary: FindingSummary = { total: findings.length, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) {
    summary[f.severity] += 1;
  }
  return summary;
}

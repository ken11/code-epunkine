import { describe, it, expect } from 'vitest';
import { verdictMessage, buildSummary, buildCiSummary } from './findings.js';
import type { Finding } from '../types/index.js';

// ─── helpers ────────────────────────────────────────────────────────────────

function makeFindings(specs: Array<{ severity: Finding['severity']; category: Finding['category'] }>): Finding[] {
  return specs.map(({ severity, category }) => ({
    severity,
    category,
    title: 'test',
    files: [],
    reason: '',
    recommendation: '',
  }));
}

// ─── verdictMessage ──────────────────────────────────────────────────────────

describe('verdictMessage', () => {
  it('returns stop message for high severity', () => {
    expect(verdictMessage('high')).toBe('Stop. Address critical issues before proceeding.');
  });

  it('returns proceed-with-debt message for medium severity', () => {
    expect(verdictMessage('medium')).toBe('Proceed with debt. Address medium issues soon.');
  });

  it('returns good-shape message for low severity', () => {
    expect(verdictMessage('low')).toBe('Good shape. Minor improvements recommended.');
  });

  it('returns excellent message for info severity', () => {
    expect(verdictMessage('info')).toBe('Excellent. Repository is in great health.');
  });
});

// ─── buildSummary ────────────────────────────────────────────────────────────

describe('buildSummary', () => {
  it('returns all-zero counts for empty findings', () => {
    const result = buildSummary([]);
    expect(result.bySeverity).toEqual({ high: 0, medium: 0, low: 0, info: 0 });
    expect(result.byCategory).toEqual({
      structure: 0,
      duplication: 0,
      complexity: 0,
      abstraction: 0,
      temporary_workaround: 0,
      testability: 0,
    });
  });

  it('counts bySeverity correctly', () => {
    const findings = makeFindings([
      { severity: 'high', category: 'structure' },
      { severity: 'high', category: 'duplication' },
      { severity: 'medium', category: 'complexity' },
      { severity: 'low', category: 'abstraction' },
      { severity: 'info', category: 'testability' },
    ]);
    const { bySeverity } = buildSummary(findings);
    expect(bySeverity.high).toBe(2);
    expect(bySeverity.medium).toBe(1);
    expect(bySeverity.low).toBe(1);
    expect(bySeverity.info).toBe(1);
  });

  it('counts byCategory correctly', () => {
    const findings = makeFindings([
      { severity: 'high', category: 'structure' },
      { severity: 'medium', category: 'structure' },
      { severity: 'low', category: 'duplication' },
      { severity: 'info', category: 'testability' },
      { severity: 'info', category: 'testability' },
    ]);
    const { byCategory } = buildSummary(findings);
    expect(byCategory.structure).toBe(2);
    expect(byCategory.duplication).toBe(1);
    expect(byCategory.complexity).toBe(0);
    expect(byCategory.testability).toBe(2);
  });

  it('handles single finding', () => {
    const findings = makeFindings([{ severity: 'high', category: 'complexity' }]);
    const { bySeverity, byCategory } = buildSummary(findings);
    expect(bySeverity.high).toBe(1);
    expect(byCategory.complexity).toBe(1);
  });
});

// ─── buildCiSummary ──────────────────────────────────────────────────────────

describe('buildCiSummary', () => {
  it('returns all-zero counts and total=0 for empty findings', () => {
    const result = buildCiSummary([]);
    expect(result).toEqual({ total: 0, high: 0, medium: 0, low: 0, info: 0 });
  });

  it('counts total as findings.length', () => {
    const findings = makeFindings([
      { severity: 'high', category: 'structure' },
      { severity: 'medium', category: 'duplication' },
      { severity: 'low', category: 'complexity' },
    ]);
    expect(buildCiSummary(findings).total).toBe(3);
  });

  it('counts each severity correctly', () => {
    const findings = makeFindings([
      { severity: 'high', category: 'structure' },
      { severity: 'high', category: 'duplication' },
      { severity: 'medium', category: 'complexity' },
      { severity: 'info', category: 'testability' },
    ]);
    const result = buildCiSummary(findings);
    expect(result.high).toBe(2);
    expect(result.medium).toBe(1);
    expect(result.low).toBe(0);
    expect(result.info).toBe(1);
    expect(result.total).toBe(4);
  });

  it('handles all-same severity', () => {
    const findings = makeFindings([
      { severity: 'low', category: 'abstraction' },
      { severity: 'low', category: 'abstraction' },
      { severity: 'low', category: 'abstraction' },
    ]);
    const result = buildCiSummary(findings);
    expect(result.low).toBe(3);
    expect(result.total).toBe(3);
  });
});

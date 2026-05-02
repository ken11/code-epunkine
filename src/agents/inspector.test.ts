import { describe, it, expect, vi } from 'vitest';

// inspector.ts has external dependencies (@strands-agents/sdk, etc.),
// so mocks are set up to isolate and test only the pure functions.
vi.mock('@strands-agents/sdk', () => ({
  Agent: vi.fn(),
  tool: vi.fn((def: unknown) => def),
  BedrockModel: vi.fn(),
}));
vi.mock('@strands-agents/sdk/openai', () => ({
  OpenAIModel: vi.fn(),
}));
vi.mock('../models/factory.js', () => ({
  createModel: vi.fn(),
}));
vi.mock('../config/loader.js', () => ({
  loadConfig: vi.fn(() => ({
    model: { provider: 'bedrock', name: 'test' },
    scan: { include: ['src'], exclude: [] },
    ci: { fail_on: 'high', warn_on: 'medium' },
    dashboard: { port: 3761 },
  })),
  loadEffectiveHealthPolicy: vi.fn(() => null),
}));
vi.mock('../scanner/index.js', () => ({
  scanRepository: vi.fn(),
}));
vi.mock('../tools/inspector-tools.js', () => ({
  createInspectorTools: vi.fn(() => []),
}));

import { calculateFallbackScore, determineOverallSeverity } from './inspector.js';
import type { Finding } from '../types/index.js';

// ─── helpers ────────────────────────────────────────────────────────────────

function makeFindings(severities: Array<Finding['severity']>): Finding[] {
  return severities.map(severity => ({
    severity,
    category: 'structure' as Finding['category'],
    title: 'test',
    files: [],
    reason: '',
    recommendation: '',
  }));
}

// ─── calculateFallbackScore ──────────────────────────────────────────────────

describe('calculateFallbackScore', () => {
  it('returns 100 for empty findings', () => {
    expect(calculateFallbackScore([])).toBe(100);
  });

  it('deducts 15 per high finding', () => {
    expect(calculateFallbackScore(makeFindings(['high']))).toBe(85);
    expect(calculateFallbackScore(makeFindings(['high', 'high']))).toBe(70);
  });

  it('deducts 5 per medium finding', () => {
    expect(calculateFallbackScore(makeFindings(['medium']))).toBe(95);
    expect(calculateFallbackScore(makeFindings(['medium', 'medium', 'medium']))).toBe(85);
  });

  it('deducts for both high and medium findings', () => {
    // 100 - 15 - 5 = 80
    expect(calculateFallbackScore(makeFindings(['high', 'medium']))).toBe(80);
  });

  it('does not deduct for low or info findings', () => {
    expect(calculateFallbackScore(makeFindings(['low']))).toBe(100);
    expect(calculateFallbackScore(makeFindings(['info']))).toBe(100);
    expect(calculateFallbackScore(makeFindings(['low', 'info', 'low']))).toBe(100);
  });

  it('clamps score to minimum 0', () => {
    // 7 high findings: 100 - 7*15 = -5 → clamped to 0
    expect(calculateFallbackScore(makeFindings(['high', 'high', 'high', 'high', 'high', 'high', 'high']))).toBe(0);
  });

  it('clamps score to maximum 100 (never exceeds 100)', () => {
    // No findings → 100, not above
    expect(calculateFallbackScore(makeFindings([]))).toBe(100);
  });

  it('handles mixed severities with clamping', () => {
    // 6 high + 5 medium: 100 - 90 - 25 = -15 → 0
    const findings = makeFindings(['high', 'high', 'high', 'high', 'high', 'high', 'medium', 'medium', 'medium', 'medium', 'medium']);
    expect(calculateFallbackScore(findings)).toBe(0);
  });
});

// ─── determineOverallSeverity ────────────────────────────────────────────────

describe('determineOverallSeverity', () => {
  it('returns info for empty findings', () => {
    expect(determineOverallSeverity([])).toBe('info');
  });

  it('returns high when any finding is high', () => {
    expect(determineOverallSeverity(makeFindings(['high']))).toBe('high');
  });

  it('returns high even when mixed with lower severities', () => {
    expect(determineOverallSeverity(makeFindings(['low', 'medium', 'high', 'info']))).toBe('high');
  });

  it('returns medium when highest severity is medium', () => {
    expect(determineOverallSeverity(makeFindings(['medium']))).toBe('medium');
    expect(determineOverallSeverity(makeFindings(['low', 'medium', 'info']))).toBe('medium');
  });

  it('returns low when highest severity is low', () => {
    expect(determineOverallSeverity(makeFindings(['low']))).toBe('low');
    expect(determineOverallSeverity(makeFindings(['info', 'low']))).toBe('low');
  });

  it('returns info when all findings are info', () => {
    expect(determineOverallSeverity(makeFindings(['info', 'info']))).toBe('info');
  });

  it('high takes priority over all other severities', () => {
    // Even if there are many medium/low/info, one high dominates
    const findings = makeFindings(['info', 'info', 'low', 'low', 'medium', 'high']);
    expect(determineOverallSeverity(findings)).toBe('high');
  });
});

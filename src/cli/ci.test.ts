import { describe, it, expect, beforeEach, afterEach, vi, type MockInstance } from 'vitest';

// ─── vi.mock must be declared at the top of the file due to hoisting ───────

vi.mock('fs');
vi.mock('../config/loader.js', () => ({
  loadConfig: vi.fn(() => ({
    model: { provider: 'bedrock', name: 'test' },
    scan: { include: ['src'], exclude: [] },
    ci: { fail_on: 'high', warn_on: 'medium' },
    dashboard: { port: 3761 },
  })),
  loadEffectiveHealthPolicy: vi.fn(() => null),
  getRepoConfigDir: vi.fn(() => '/mock/.epunkine'),
  REPO_CONFIG_DIR: '/mock/.epunkine',
}));
vi.mock('../agents/inspector.js', () => ({
  runInspectorAgent: vi.fn(),
}));
vi.mock('chalk', () => ({
  default: {
    green: (s: string) => s,
    red: (s: string) => s,
    yellow: (s: string) => s,
    cyan: (s: string) => s,
  },
}));

import * as fs from 'fs';
import { runCi } from './ci.js';
import { runInspectorAgent } from '../agents/inspector.js';
import { loadConfig } from '../config/loader.js';
import type { InspectionResult } from '../types/index.js';

// ─── Test fixtures ───────────────────────────────────────────────────────────

function makeResult(severities: Array<'high' | 'medium' | 'low' | 'info'>): InspectionResult {
  return {
    version: 1,
    createdAt: '2025-01-01T00:00:00.000Z',
    score: 100 - severities.filter(s => s === 'high').length * 15,
    overallSeverity: severities.includes('high')
      ? 'high'
      : severities.includes('medium')
        ? 'medium'
        : severities.includes('low')
          ? 'low'
          : 'info',
    stats: { files: 5, largeFiles: [], duplicateCandidates: 0 },
    findings: severities.map(severity => ({
      severity,
      category: 'structure' as const,
      title: `${severity} finding`,
      files: ['src/foo.ts'],
      reason: 'test reason',
      recommendation: 'test recommendation',
    })),
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function setupFsMocks({
  gitignoreExists,
  reportDirExists = true,
}: {
  gitignoreExists: boolean;
  reportDirExists?: boolean;
}): void {
  vi.mocked(fs.existsSync).mockImplementation((p: fs.PathLike) => {
    const s = String(p);
    if (s.endsWith('.gitignore')) return gitignoreExists;
    return reportDirExists;
  });
  vi.mocked(fs.mkdirSync).mockReturnValue(undefined);
  vi.mocked(fs.writeFileSync).mockReturnValue(undefined);
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('runCi', () => {
  let exitSpy: MockInstance;
  let consoleSpy: MockInstance;

  beforeEach(() => {
    vi.clearAllMocks();
    exitSpy = vi.spyOn(process, 'exit').mockImplementation((_code?: string | number | null) => {
      throw new Error('process.exit called');
    });
    // Suppress console.log / console.error output during tests
    consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    exitSpy.mockRestore();
    consoleSpy.mockRestore();
  });

  // ─── Happy path ───────────────────────────────────────────────────────────

  describe('happy path: no findings (failOn: high)', () => {
    it('does not call process.exit', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult([]));

      await runCi({ failOn: 'high' });

      expect(exitSpy).not.toHaveBeenCalled();
    });

    it('calls runInspectorAgent', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult([]));

      await runCi({ failOn: 'high' });

      expect(runInspectorAgent).toHaveBeenCalledOnce();
    });

    it('writes latest.json via writeFileSync', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult([]));

      await runCi({ failOn: 'high' });

      const calls = vi.mocked(fs.writeFileSync).mock.calls;
      const latestCall = calls.find(([p]) => String(p).endsWith('latest.json'));
      expect(latestCall).toBeDefined();
    });
  });

  describe('happy path: medium findings only (failOn: high)', () => {
    it('does not call process.exit (medium does not exceed high threshold)', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult(['medium']));

      await runCi({ failOn: 'high' });

      expect(exitSpy).not.toHaveBeenCalled();
    });
  });

  describe('happy path: output json option', () => {
    it('outputs JSON to console.log', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult([]));
      // Re-setup console.log spy to actually capture output
      consoleSpy.mockRestore();
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await runCi({ output: 'json' });

      // Output is via JSON.stringify, so the call args should contain a JSON string
      const jsonCall = logSpy.mock.calls.find(([arg]) => {
        try {
          const parsed = JSON.parse(String(arg));
          return 'passed' in parsed && 'findings' in parsed;
        } catch {
          return false;
        }
      });
      expect(jsonCall).toBeDefined();
      logSpy.mockRestore();
    });
  });

  describe('happy path: reportDir option', () => {
    it('writes latest.json to the specified directory', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult([]));

      await runCi({ reportDir: '/custom/reports' });

      const calls = vi.mocked(fs.writeFileSync).mock.calls;
      const latestCall = calls.find(([p]) => String(p).includes('/custom/reports'));
      expect(latestCall).toBeDefined();
      expect(String(latestCall![0])).toContain('latest.json');
    });
  });

  describe('happy path: options.failOn takes precedence over config', () => {
    it('options.failOn: medium overrides config.ci.fail_on: high', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(loadConfig).mockReturnValue({
        model: { provider: 'bedrock', name: 'test' },
        scan: { include: ['src'], exclude: [] },
        ci: { fail_on: 'high', warn_on: 'medium' },
        dashboard: { port: 3761 },
      });
      // With a medium finding and failOn: medium, exit(1) should be triggered
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult(['medium']));

      await expect(runCi({ failOn: 'medium' })).rejects.toThrow('process.exit called');
      expect(exitSpy).toHaveBeenCalledWith(1);
    });
  });

  // ─── Error cases ──────────────────────────────────────────────────────────

  describe('error: no .gitignore', () => {
    it('calls process.exit(1)', async () => {
      setupFsMocks({ gitignoreExists: false });

      await expect(runCi()).rejects.toThrow('process.exit called');
      expect(exitSpy).toHaveBeenCalledWith(1);
    });

    it('does not call runInspectorAgent', async () => {
      setupFsMocks({ gitignoreExists: false });

      await expect(runCi()).rejects.toThrow('process.exit called');
      expect(runInspectorAgent).not.toHaveBeenCalled();
    });
  });

  describe('error: high finding present (failOn: high)', () => {
    it('calls process.exit(1)', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult(['high']));

      await expect(runCi({ failOn: 'high' })).rejects.toThrow('process.exit called');
      expect(exitSpy).toHaveBeenCalledWith(1);
    });
  });

  describe('error: medium finding present (failOn: medium)', () => {
    it('calls process.exit(1)', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult(['medium']));

      await expect(runCi({ failOn: 'medium' })).rejects.toThrow('process.exit called');
      expect(exitSpy).toHaveBeenCalledWith(1);
    });
  });

  describe('error: high + medium findings present (failOn: high)', () => {
    it('calls process.exit(1)', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult(['high', 'medium']));

      await expect(runCi({ failOn: 'high' })).rejects.toThrow('process.exit called');
      expect(exitSpy).toHaveBeenCalledWith(1);
    });
  });

  describe('error: reportDir does not exist', () => {
    it('calls mkdirSync', async () => {
      setupFsMocks({ gitignoreExists: true, reportDirExists: false });
      vi.mocked(runInspectorAgent).mockResolvedValue(makeResult([]));

      await runCi();

      expect(fs.mkdirSync).toHaveBeenCalledWith(
        expect.any(String),
        { recursive: true }
      );
    });
  });
});

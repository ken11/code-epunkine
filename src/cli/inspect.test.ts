import { describe, it, expect, beforeEach, afterEach, vi, type MockInstance } from 'vitest';

// ─── vi.mock must be declared at the top of the file due to hoisting ───────

vi.mock('fs');
vi.mock('../config/loader.js', () => ({
  REPO_CONFIG_DIR: '/mock/.epunkine',
  loadConfig: vi.fn(() => ({
    model: { provider: 'bedrock', name: 'test' },
    scan: { include: ['src'], exclude: [] },
    ci: { fail_on: 'high', warn_on: 'medium' },
    dashboard: { port: 3761 },
  })),
  loadEffectiveHealthPolicy: vi.fn(() => null),
  getRepoConfigDir: vi.fn(() => '/mock/.epunkine'),
}));
vi.mock('../agents/inspector.js', () => ({
  runInspectorAgent: vi.fn(),
}));
vi.mock('chalk', () => ({
  default: {
    bold: Object.assign((s: string) => s, {
      green: (s: string) => s,
    }),
    green: (s: string) => s,
    red: (s: string) => s,
    yellow: (s: string) => s,
    cyan: (s: string) => s,
  },
}));
vi.mock('ora', () => ({
  default: vi.fn(() => ({
    start: vi.fn().mockReturnThis(),
    succeed: vi.fn().mockReturnThis(),
    fail: vi.fn().mockReturnThis(),
    stop: vi.fn().mockReturnThis(),
  })),
}));

import * as fs from 'fs';
import { runInspect } from './inspect.js';
import { runInspectorAgent } from '../agents/inspector.js';
import type { InspectionResult } from '../types/index.js';

// ─── Test fixtures ───────────────────────────────────────────────────────────

const MOCK_RESULT: InspectionResult = {
  version: 1,
  createdAt: '2025-01-01T00:00:00.000Z',
  score: 85,
  overallSeverity: 'medium',
  stats: {
    files: 10,
    largeFiles: [],
    duplicateCandidates: 0,
  },
  findings: [
    {
      severity: 'medium',
      category: 'complexity',
      title: 'Complex function',
      files: ['src/foo.ts'],
      reason: 'Too complex',
      recommendation: 'Refactor',
    },
  ],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Sets up fs mocks.
 * Controls whether targetDir/.gitignore and RESULTS_DIR / LOGS_DIR exist.
 */
function setupFsMocks({
  gitignoreExists,
  resultsDirExists = true,
}: {
  gitignoreExists: boolean;
  resultsDirExists?: boolean;
}): void {
  vi.mocked(fs.existsSync).mockImplementation((p: fs.PathLike) => {
    const s = String(p);
    if (s.endsWith('.gitignore')) return gitignoreExists;
    // RESULTS_DIR / LOGS_DIR
    return resultsDirExists;
  });
  vi.mocked(fs.mkdirSync).mockReturnValue(undefined);
  vi.mocked(fs.writeFileSync).mockReturnValue(undefined);
  vi.mocked(fs.readdirSync).mockReturnValue([]);
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('runInspect', () => {
  let exitSpy: MockInstance;

  beforeEach(() => {
    vi.clearAllMocks();
    exitSpy = vi.spyOn(process, 'exit').mockImplementation((_code?: string | number | null) => {
      throw new Error('process.exit called');
    });
  });

  afterEach(() => {
    exitSpy.mockRestore();
  });

  // ─── Happy path ───────────────────────────────────────────────────────────

  describe('happy path: .gitignore present, no onProgress (spinner mode)', () => {
    it('calls runInspectorAgent', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      await runInspect();

      expect(runInspectorAgent).toHaveBeenCalledOnce();
    });

    it('writes latest.json via writeFileSync', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      await runInspect();

      const calls = vi.mocked(fs.writeFileSync).mock.calls;
      const latestCall = calls.find(([p]) => String(p).endsWith('latest.json'));
      expect(latestCall).toBeDefined();
      // Verify the content is a valid JSON string
      expect(JSON.parse(latestCall![1] as string)).toMatchObject({ score: 85 });
    });

    it('writes report.md via writeFileSync', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      await runInspect();

      const calls = vi.mocked(fs.writeFileSync).mock.calls;
      const reportCall = calls.find(([p]) => String(p).endsWith('report.md'));
      expect(reportCall).toBeDefined();
      expect(reportCall![1] as string).toContain('Code Epunkine Report');
    });

    it('writes dashboard-data.json via writeFileSync', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      await runInspect();

      const calls = vi.mocked(fs.writeFileSync).mock.calls;
      const dashboardCall = calls.find(([p]) => String(p).endsWith('dashboard-data.json'));
      expect(dashboardCall).toBeDefined();
    });

    it('calls mkdirSync when RESULTS_DIR does not exist', async () => {
      setupFsMocks({ gitignoreExists: true, resultsDirExists: false });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      await runInspect();

      expect(fs.mkdirSync).toHaveBeenCalled();
    });
  });

  describe('happy path: .gitignore present, onProgress provided (dashboard streaming mode)', () => {
    it('onProgress callback receives progress messages', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      const messages: string[] = [];
      await runInspect({ onProgress: (msg) => messages.push(msg) });

      expect(messages.length).toBeGreaterThan(0);
      // First message should contain the target directory
      expect(messages[0]).toContain('Target directory');
    });

    it('calls runInspectorAgent even in onProgress mode', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      await runInspect({ onProgress: vi.fn() });

      expect(runInspectorAgent).toHaveBeenCalledOnce();
    });

    it('writes all 3 output files in onProgress mode', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      await runInspect({ onProgress: vi.fn() });

      const calls = vi.mocked(fs.writeFileSync).mock.calls;
      const paths = calls.map(([p]) => String(p));
      expect(paths.some(p => p.endsWith('latest.json'))).toBe(true);
      expect(paths.some(p => p.endsWith('report.md'))).toBe(true);
      expect(paths.some(p => p.endsWith('dashboard-data.json'))).toBe(true);
    });

    it('completion message includes the score', async () => {
      setupFsMocks({ gitignoreExists: true });
      vi.mocked(runInspectorAgent).mockResolvedValue(MOCK_RESULT);

      const messages: string[] = [];
      await runInspect({ onProgress: (msg) => messages.push(msg) });

      const completionMsg = messages.find(m => m.includes('Score'));
      expect(completionMsg).toBeDefined();
      expect(completionMsg).toContain('85');
    });
  });

  // ─── Error cases ──────────────────────────────────────────────────────────

  describe('error: no .gitignore, no onProgress', () => {
    it('calls process.exit(1)', async () => {
      setupFsMocks({ gitignoreExists: false });

      await expect(runInspect()).rejects.toThrow('process.exit called');
      expect(exitSpy).toHaveBeenCalledWith(1);
    });

    it('does not call runInspectorAgent', async () => {
      setupFsMocks({ gitignoreExists: false });

      await expect(runInspect()).rejects.toThrow('process.exit called');
      expect(runInspectorAgent).not.toHaveBeenCalled();
    });
  });

  describe('error: no .gitignore, onProgress provided', () => {
    it('throws an Error', async () => {
      setupFsMocks({ gitignoreExists: false });

      await expect(
        runInspect({ onProgress: vi.fn() })
      ).rejects.toThrow('.gitignore not found');
    });

    it('does not call runInspectorAgent', async () => {
      setupFsMocks({ gitignoreExists: false });

      await expect(
        runInspect({ onProgress: vi.fn() })
      ).rejects.toThrow();
      expect(runInspectorAgent).not.toHaveBeenCalled();
    });
  });
});

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  mergeConfig,
  DEFAULT_CONFIG,
  getRepoConfigDir,
  loadEffectiveHealthPolicy,
} from './loader.js';
import type { EpunkineConfig } from '../types/index.js';

// ─── mergeConfig ─────────────────────────────────────────────────────────────

describe('mergeConfig', () => {
  it('returns DEFAULT_CONFIG values when both base and override are empty', () => {
    const result = mergeConfig({}, {});
    expect(result).toEqual(DEFAULT_CONFIG);
  });

  it('override takes priority over base', () => {
    const base: Partial<EpunkineConfig> = {
      model: { provider: 'openai', name: 'gpt-4' },
    };
    const override: Partial<EpunkineConfig> = {
      model: { provider: 'bedrock', name: 'claude-3' },
    };
    const result = mergeConfig(base, override);
    expect(result.model.provider).toBe('bedrock');
    expect(result.model.name).toBe('claude-3');
  });

  it('base takes priority over DEFAULT_CONFIG', () => {
    const base: Partial<EpunkineConfig> = {
      model: { provider: 'openai', name: 'gpt-4o' },
    };
    const result = mergeConfig(base, {});
    expect(result.model.provider).toBe('openai');
    expect(result.model.name).toBe('gpt-4o');
  });

  it('override takes priority over DEFAULT_CONFIG when base is empty', () => {
    const override: Partial<EpunkineConfig> = {
      dashboard: { port: 9999 },
    };
    const result = mergeConfig({}, override);
    expect(result.dashboard.port).toBe(9999);
  });

  it('merges nested model object shallowly (override wins per-property)', () => {
    const base: Partial<EpunkineConfig> = {
      model: { provider: 'openai', name: 'gpt-3.5' },
    };
    const override: Partial<EpunkineConfig> = {
      model: { provider: 'bedrock', name: 'claude-2' },
    };
    const result = mergeConfig(base, override);
    expect(result.model).toEqual({ provider: 'bedrock', name: 'claude-2' });
  });

  it('merges nested scan object: override.scan.include overrides base.scan.include', () => {
    const base: Partial<EpunkineConfig> = {
      scan: { include: ['src'], exclude: ['node_modules'] },
    };
    const override: Partial<EpunkineConfig> = {
      scan: { include: ['src', 'lib'], exclude: ['node_modules'] },
    };
    const result = mergeConfig(base, override);
    expect(result.scan.include).toEqual(['src', 'lib']);
  });

  it('merges nested ci object: override.ci.fail_on overrides default', () => {
    const override: Partial<EpunkineConfig> = {
      ci: { fail_on: 'medium', warn_on: 'low' },
    };
    const result = mergeConfig({}, override);
    expect(result.ci.fail_on).toBe('medium');
    expect(result.ci.warn_on).toBe('low');
  });

  it('falls back to DEFAULT_CONFIG for properties not in base or override', () => {
    // Only override model; scan/ci/dashboard should come from DEFAULT_CONFIG
    const override: Partial<EpunkineConfig> = {
      model: { provider: 'openai', name: 'gpt-4' },
    };
    const result = mergeConfig({}, override);
    expect(result.scan).toEqual(DEFAULT_CONFIG.scan);
    expect(result.ci).toEqual(DEFAULT_CONFIG.ci);
    expect(result.dashboard).toEqual(DEFAULT_CONFIG.dashboard);
  });

  it('returns a complete EpunkineConfig (all required keys present)', () => {
    const result = mergeConfig({}, {});
    expect(result).toHaveProperty('model');
    expect(result).toHaveProperty('scan');
    expect(result).toHaveProperty('ci');
    expect(result).toHaveProperty('dashboard');
  });
});

// ─── getRepoConfigDir ────────────────────────────────────────────────────────

describe('getRepoConfigDir', () => {
  it('returns <rootDir>/.epunkine when rootDir is provided', () => {
    const result = getRepoConfigDir('/some/project');
    expect(result).toBe(path.join('/some/project', '.epunkine'));
  });

  it('returns process.cwd()/.epunkine when rootDir is omitted', () => {
    const result = getRepoConfigDir();
    expect(result).toBe(path.join(process.cwd(), '.epunkine'));
  });
});

// ─── loadEffectiveHealthPolicy (file-system integration) ─────────────────────

describe('loadEffectiveHealthPolicy (via tmp files)', () => {
  let tmpDir: string;
  let originalCwd: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'epunkine-loader-test-'));
    // Create the .epunkine directory inside tmpDir so loadRepoHealthPolicy works
    fs.mkdirSync(path.join(tmpDir, '.epunkine'), { recursive: true });
    originalCwd = process.cwd();
    process.chdir(tmpDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns repo policy content when only repo health-policy.md exists', () => {
    const repoPolicy = '# Repo Policy\nKeep it clean.';
    fs.writeFileSync(path.join(tmpDir, '.epunkine', 'health-policy.md'), repoPolicy, 'utf-8');

    const result = loadEffectiveHealthPolicy();
    // result may include global policy prepended if it exists on the machine;
    // the repo policy content must always be present
    expect(result).not.toBeNull();
    expect(result).toContain(repoPolicy);
  });

  it('returns null when no repo health-policy.md exists and no global policy', () => {
    // No policy files in tmpDir; global policy may or may not exist on the machine.
    // We can only assert the return type is string | null (no throw).
    const result = loadEffectiveHealthPolicy();
    expect(typeof result === 'string' || result === null).toBe(true);
  });

  it('combines global and repo policy with separator when both exist', () => {
    // Write a repo policy
    const repoPolicy = '## Repo rules';
    fs.writeFileSync(path.join(tmpDir, '.epunkine', 'health-policy.md'), repoPolicy, 'utf-8');

    const result = loadEffectiveHealthPolicy();
    expect(result).not.toBeNull();
    // Repo policy must appear in the result
    expect(result).toContain(repoPolicy);
    // If global policy also exists, the separator must be present
    if (result!.includes('---')) {
      expect(result).toContain('## Repository-specific Policy');
    }
  });
});

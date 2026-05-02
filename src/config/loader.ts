import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { EpunkineConfig } from '../types/index.js';

export const GLOBAL_CONFIG_DIR: string = path.join(os.homedir(), '.config', 'epunkine');

/**
 * Returns the repository config directory path.
 * Resolved at call time so that the working directory is always current.
 * @param rootDir Repository root (defaults to process.cwd())
 */
export function getRepoConfigDir(rootDir?: string): string {
  return path.join(rootDir ?? process.cwd(), '.epunkine');
}

export const DEFAULT_CONFIG: EpunkineConfig = {
  model: {
    provider: 'bedrock',
    name: 'us.anthropic.claude-sonnet-4-20250514-v1:0',
  },
  scan: {
    include: ['src'],
    exclude: ['node_modules', 'dist', 'build', '.git', '.epunkine'],
  },
  ci: {
    fail_on: 'high',
    warn_on: 'medium',
  },
  dashboard: {
    port: 3761,
  },
};

/**
 * Reads a YAML file at the given path.
 * Returns {} if the file does not exist.
 * Returns {} (with a console.error) if the YAML fails to parse.
 */
function loadYamlFile(filePath: string): Partial<EpunkineConfig> {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const parsed = yaml.load(content);
    if (parsed === null || parsed === undefined) {
      return {};
    }
    return parsed as Partial<EpunkineConfig>;
  } catch (err: unknown) {
    if (
      err instanceof Error &&
      (err as NodeJS.ErrnoException).code === 'ENOENT'
    ) {
      return {};
    }
    console.error(`[epunkine] Failed to parse YAML file: ${filePath}`, err);
    return {};
  }
}

export function loadGlobalConfig(): Partial<EpunkineConfig> {
  return loadYamlFile(path.join(GLOBAL_CONFIG_DIR, 'config.yaml'));
}

export function loadRepoConfig(): Partial<EpunkineConfig> {
  return loadYamlFile(path.join(getRepoConfigDir(), 'config.yaml'));
}

/**
 * Merges global and repo configs and returns the final EpunkineConfig.
 * Priority: repo > global > DEFAULT_CONFIG
 * Nested objects (model, scan, ci, dashboard) are merged property-by-property
 * (shallow merge).
 */
export function mergeConfig(
  base: Partial<EpunkineConfig>,
  override: Partial<EpunkineConfig>
): EpunkineConfig {
  return {
    model: { ...DEFAULT_CONFIG.model, ...base.model, ...override.model },
    scan: { ...DEFAULT_CONFIG.scan, ...base.scan, ...override.scan },
    ci: { ...DEFAULT_CONFIG.ci, ...base.ci, ...override.ci },
    dashboard: { ...DEFAULT_CONFIG.dashboard, ...base.dashboard, ...override.dashboard },
  };
}

export function loadConfig(): EpunkineConfig {
  const globalConfig = loadGlobalConfig();
  const repoConfig = loadRepoConfig();
  return mergeConfig(globalConfig, repoConfig);
}

function loadTextFile(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (err: unknown) {
    if (
      err instanceof Error &&
      (err as NodeJS.ErrnoException).code === 'ENOENT'
    ) {
      return null;
    }
    throw err;
  }
}

export function loadGlobalHealthPolicy(): string | null {
  return loadTextFile(path.join(GLOBAL_CONFIG_DIR, 'health-policy.md'));
}

export function loadRepoHealthPolicy(): string | null {
  return loadTextFile(path.join(getRepoConfigDir(), 'health-policy.md'));
}

/**
 * Combines global and repo health-policy.md and returns the result.
 * - Only global exists: returns global as-is
 * - Only repo exists: returns repo as-is
 * - Both exist: returns global + "\n\n---\n\n## Repository-specific Policy\n\n" + repo
 * - Neither exists: returns null
 */
export function loadEffectiveHealthPolicy(): string | null {
  const globalPolicy = loadGlobalHealthPolicy();
  const repoPolicy = loadRepoHealthPolicy();

  if (globalPolicy !== null && repoPolicy !== null) {
    return globalPolicy + '\n\n---\n\n## Repository-specific Policy\n\n' + repoPolicy;
  }
  if (globalPolicy !== null) {
    return globalPolicy;
  }
  if (repoPolicy !== null) {
    return repoPolicy;
  }
  return null;
}

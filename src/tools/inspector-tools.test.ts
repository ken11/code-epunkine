import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// inspector-tools.ts depends on @strands-agents/sdk,
// so mocks are set up to test only the pure functions.
vi.mock('@strands-agents/sdk', () => ({
  tool: vi.fn((def: unknown) => def),
}));

import { assertInRoot, buildIgnoreFilter } from './inspector-tools.js';

// ─── assertInRoot ────────────────────────────────────────────────────────────

describe('assertInRoot', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'epunkine-assert-test-'))
    );
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('does not throw for a file directly inside rootDir', () => {
    expect(() => assertInRoot(tmpDir, 'file.ts')).not.toThrow();
  });

  it('does not throw for a file in a subdirectory', () => {
    expect(() => assertInRoot(tmpDir, 'sub/dir/file.ts')).not.toThrow();
  });

  it('does not throw when targetPath resolves to rootDir itself', () => {
    expect(() => assertInRoot(tmpDir, '.')).not.toThrow();
  });

  it('throws for path traversal with ../', () => {
    expect(() => assertInRoot(tmpDir, '../outside.ts')).toThrow(
      'Access denied: path is outside repository root'
    );
  });

  it('throws for deep path traversal (../../etc/passwd)', () => {
    expect(() => assertInRoot(tmpDir, '../../etc/passwd')).toThrow(
      'Access denied: path is outside repository root'
    );
  });

  it('throws for absolute path outside rootDir', () => {
    expect(() => assertInRoot(tmpDir, '/etc/passwd')).toThrow(
      'Access denied: path is outside repository root'
    );
  });

  it('throws for sibling directory (prefix attack)', () => {
    // e.g. rootDir = /tmp/abc, targetPath tries to reach /tmp/abc-evil
    const siblingName = path.basename(tmpDir) + '-evil';
    expect(() => assertInRoot(tmpDir, path.join('..', siblingName))).toThrow(
      'Access denied: path is outside repository root'
    );
  });

  it('does not throw for a nested path that stays within rootDir', () => {
    expect(() => assertInRoot(tmpDir, 'a/b/c/../../d/file.ts')).not.toThrow();
  });
});

// ─── buildIgnoreFilter ───────────────────────────────────────────────────────

describe('buildIgnoreFilter', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'epunkine-ignore-test-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns an ignore instance that ignores nothing when no .gitignore exists', () => {
    const ig = buildIgnoreFilter(tmpDir);
    // Without any rules, nothing should be ignored
    expect(ig.ignores('node_modules/foo.js')).toBe(false);
    expect(ig.ignores('src/index.ts')).toBe(false);
  });

  it('returns an ignore instance that respects .gitignore patterns', () => {
    fs.writeFileSync(
      path.join(tmpDir, '.gitignore'),
      'node_modules\ndist\n*.log\n',
      'utf-8'
    );
    const ig = buildIgnoreFilter(tmpDir);
    expect(ig.ignores('node_modules/lodash/index.js')).toBe(true);
    expect(ig.ignores('dist/bundle.js')).toBe(true);
    expect(ig.ignores('app.log')).toBe(true);
  });

  it('does not ignore files not matching .gitignore patterns', () => {
    fs.writeFileSync(
      path.join(tmpDir, '.gitignore'),
      'node_modules\n',
      'utf-8'
    );
    const ig = buildIgnoreFilter(tmpDir);
    expect(ig.ignores('src/index.ts')).toBe(false);
    expect(ig.ignores('README.md')).toBe(false);
  });

  it('handles empty .gitignore file without throwing', () => {
    fs.writeFileSync(path.join(tmpDir, '.gitignore'), '', 'utf-8');
    expect(() => buildIgnoreFilter(tmpDir)).not.toThrow();
    const ig = buildIgnoreFilter(tmpDir);
    expect(ig.ignores('src/index.ts')).toBe(false);
  });

  it('handles .gitignore with comments and blank lines', () => {
    fs.writeFileSync(
      path.join(tmpDir, '.gitignore'),
      '# This is a comment\n\ndist\n\n# Another comment\n*.tmp\n',
      'utf-8'
    );
    const ig = buildIgnoreFilter(tmpDir);
    expect(ig.ignores('dist/app.js')).toBe(true);
    expect(ig.ignores('temp.tmp')).toBe(true);
    expect(ig.ignores('src/main.ts')).toBe(false);
  });
});

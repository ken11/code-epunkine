import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// scanner/index.ts は loadConfig を使うため、ファイルシステムへの依存を排除する
vi.mock('../config/loader.js', () => ({
  loadConfig: vi.fn(() => ({
    model: { provider: 'bedrock', name: 'test' },
    scan: { include: ['src'], exclude: ['node_modules', 'dist'] },
    ci: { fail_on: 'high', warn_on: 'medium' },
    dashboard: { port: 3761 },
  })),
}));

import {
  collectFileStats,
  aggregateStats,
  detectDuplicateCandidates,
} from './index.js';
import type { FileStats } from '../types/index.js';

// ─── helpers ────────────────────────────────────────────────────────────────

function makeFileStats(overrides: Partial<FileStats> & { path: string }): FileStats {
  return {
    lines: 10,
    size: 100,
    todoCount: 0,
    fixmeCount: 0,
    ...overrides,
  };
}

// ─── detectDuplicateCandidates ───────────────────────────────────────────────

describe('detectDuplicateCandidates', () => {
  it('returns 0 for empty array', () => {
    expect(detectDuplicateCandidates([])).toBe(0);
  });

  it('returns 0 when all basenames are unique', () => {
    const files = [
      makeFileStats({ path: 'src/foo.ts' }),
      makeFileStats({ path: 'src/bar.ts' }),
      makeFileStats({ path: 'src/baz.ts' }),
    ];
    expect(detectDuplicateCandidates(files)).toBe(0);
  });

  it('returns 1 when one basename appears in 2 different directories', () => {
    const files = [
      makeFileStats({ path: 'src/index.ts' }),
      makeFileStats({ path: 'lib/index.ts' }),
    ];
    expect(detectDuplicateCandidates(files)).toBe(1);
  });

  it('returns 1 when one basename appears 3 times', () => {
    const files = [
      makeFileStats({ path: 'a/index.ts' }),
      makeFileStats({ path: 'b/index.ts' }),
      makeFileStats({ path: 'c/index.ts' }),
    ];
    expect(detectDuplicateCandidates(files)).toBe(1);
  });

  it('returns 2 when two different basenames each appear twice', () => {
    const files = [
      makeFileStats({ path: 'src/index.ts' }),
      makeFileStats({ path: 'lib/index.ts' }),
      makeFileStats({ path: 'src/utils.ts' }),
      makeFileStats({ path: 'lib/utils.ts' }),
    ];
    expect(detectDuplicateCandidates(files)).toBe(2);
  });

  it('ignores file extension when grouping (ts vs js same basename)', () => {
    const files = [
      makeFileStats({ path: 'src/helper.ts' }),
      makeFileStats({ path: 'lib/helper.js' }),
    ];
    expect(detectDuplicateCandidates(files)).toBe(1);
  });

  it('returns 0 for a single file', () => {
    expect(detectDuplicateCandidates([makeFileStats({ path: 'src/only.ts' })])).toBe(0);
  });
});

// ─── aggregateStats ──────────────────────────────────────────────────────────

describe('aggregateStats', () => {
  it('returns zero stats for empty array', () => {
    const result = aggregateStats([]);
    expect(result.files).toBe(0);
    expect(result.totalLines).toBe(0);
    expect(result.todoCount).toBe(0);
    expect(result.fixmeCount).toBe(0);
    expect(result.largeFiles).toEqual([]);
    expect(result.duplicateCandidates).toBe(0);
  });

  it('sums totalLines across all files', () => {
    const files = [
      makeFileStats({ path: 'a.ts', lines: 100 }),
      makeFileStats({ path: 'b.ts', lines: 200 }),
      makeFileStats({ path: 'c.ts', lines: 50 }),
    ];
    expect(aggregateStats(files).totalLines).toBe(350);
  });

  it('sums todoCount and fixmeCount', () => {
    const files = [
      makeFileStats({ path: 'a.ts', todoCount: 3, fixmeCount: 1 }),
      makeFileStats({ path: 'b.ts', todoCount: 2, fixmeCount: 4 }),
    ];
    const result = aggregateStats(files);
    expect(result.todoCount).toBe(5);
    expect(result.fixmeCount).toBe(5);
  });

  it('sets files count to array length', () => {
    const files = [
      makeFileStats({ path: 'a.ts' }),
      makeFileStats({ path: 'b.ts' }),
      makeFileStats({ path: 'c.ts' }),
    ];
    expect(aggregateStats(files).files).toBe(3);
  });

  it('includes files with lines >= 300 in largeFiles', () => {
    const files = [
      makeFileStats({ path: 'small.ts', lines: 299 }),
      makeFileStats({ path: 'exact.ts', lines: 300 }),
      makeFileStats({ path: 'large.ts', lines: 500 }),
    ];
    const { largeFiles } = aggregateStats(files);
    expect(largeFiles).toHaveLength(2);
    expect(largeFiles.map(f => f.path)).toContain('exact.ts');
    expect(largeFiles.map(f => f.path)).toContain('large.ts');
  });

  it('excludes files with lines < 300 from largeFiles', () => {
    const files = [
      makeFileStats({ path: 'small.ts', lines: 100 }),
      makeFileStats({ path: 'medium.ts', lines: 299 }),
    ];
    expect(aggregateStats(files).largeFiles).toHaveLength(0);
  });

  it('sorts largeFiles by lines descending', () => {
    const files = [
      makeFileStats({ path: 'a.ts', lines: 300 }),
      makeFileStats({ path: 'b.ts', lines: 500 }),
      makeFileStats({ path: 'c.ts', lines: 400 }),
    ];
    const { largeFiles } = aggregateStats(files);
    expect(largeFiles[0].lines).toBe(500);
    expect(largeFiles[1].lines).toBe(400);
    expect(largeFiles[2].lines).toBe(300);
  });

  it('counts duplicateCandidates via detectDuplicateCandidates', () => {
    const files = [
      makeFileStats({ path: 'src/index.ts' }),
      makeFileStats({ path: 'lib/index.ts' }),
    ];
    expect(aggregateStats(files).duplicateCandidates).toBe(1);
  });
});

// ─── collectFileStats ────────────────────────────────────────────────────────

describe('collectFileStats', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'epunkine-test-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns null for non-existent file', async () => {
    const result = await collectFileStats('nonexistent.ts', tmpDir);
    expect(result).toBeNull();
  });

  it('returns null for binary file (contains null byte)', async () => {
    const binaryContent = Buffer.from([0x00, 0x01, 0x02, 0x03]);
    fs.writeFileSync(path.join(tmpDir, 'binary.bin'), binaryContent);
    const result = await collectFileStats('binary.bin', tmpDir);
    expect(result).toBeNull();
  });

  it('returns FileStats for a normal text file', async () => {
    const content = 'line1\nline2\nline3\n';
    fs.writeFileSync(path.join(tmpDir, 'sample.ts'), content, 'utf-8');
    const result = await collectFileStats('sample.ts', tmpDir);
    expect(result).not.toBeNull();
    expect(result!.path).toBe('sample.ts');
    // 'line1\nline2\nline3\n'.split('\n') → ['line1','line2','line3',''] → 4 elements
    expect(result!.lines).toBe(4);
    expect(result!.size).toBe(Buffer.byteLength(content));
    expect(result!.todoCount).toBe(0);
    expect(result!.fixmeCount).toBe(0);
  });

  it('counts TODO: and TODO  occurrences', async () => {
    const content = '// TODO: fix this\n// TODO  later\n// not a todo\n';
    fs.writeFileSync(path.join(tmpDir, 'todos.ts'), content, 'utf-8');
    const result = await collectFileStats('todos.ts', tmpDir);
    expect(result!.todoCount).toBe(2);
  });

  it('counts FIXME: and FIXME  occurrences', async () => {
    const content = '// FIXME: broken\n// FIXME  urgent\n// normal line\n';
    fs.writeFileSync(path.join(tmpDir, 'fixmes.ts'), content, 'utf-8');
    const result = await collectFileStats('fixmes.ts', tmpDir);
    expect(result!.fixmeCount).toBe(2);
  });

  it('counts both TODO and FIXME in the same file', async () => {
    const content = '// TODO: a\n// FIXME: b\n// TODO: c\n';
    fs.writeFileSync(path.join(tmpDir, 'mixed.ts'), content, 'utf-8');
    const result = await collectFileStats('mixed.ts', tmpDir);
    expect(result!.todoCount).toBe(2);
    expect(result!.fixmeCount).toBe(1);
  });

  it('returns todoCount=0 and fixmeCount=0 for file with no annotations', async () => {
    const content = 'const x = 1;\nconst y = 2;\n';
    fs.writeFileSync(path.join(tmpDir, 'clean.ts'), content, 'utf-8');
    const result = await collectFileStats('clean.ts', tmpDir);
    expect(result!.todoCount).toBe(0);
    expect(result!.fixmeCount).toBe(0);
  });

  it('preserves the relative filePath in the returned stats', async () => {
    const subDir = path.join(tmpDir, 'sub');
    fs.mkdirSync(subDir);
    fs.writeFileSync(path.join(subDir, 'file.ts'), 'hello\n', 'utf-8');
    const result = await collectFileStats('sub/file.ts', tmpDir);
    expect(result!.path).toBe('sub/file.ts');
  });
});

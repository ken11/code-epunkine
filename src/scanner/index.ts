import * as fs from 'fs';
import * as path from 'path';
import { glob } from 'glob';
import ignore from 'ignore';
import { loadConfig } from '../config/loader.js';
import { FileStats, ScanResult, ScanStats } from '../types/index.js';

const LARGE_FILE_THRESHOLD = 300;

/**
 * Collects statistics for a single file.
 * Returns null for binary files (containing \0) or on read errors.
 */
async function collectFileStats(
  filePath: string,
  rootDir: string
): Promise<FileStats | null> {
  const absolutePath = path.join(rootDir, filePath);
  try {
    const buffer = fs.readFileSync(absolutePath);
    if (buffer.includes(0)) {
      return null;
    }
    const content = buffer.toString('utf-8');
    const lines = content.split('\n');
    const lineCount = lines.length;
    const size = buffer.length;

    let todoCount = 0;
    let fixmeCount = 0;
    for (const line of lines) {
      if (/TODO[: ]/.test(line)) todoCount++;
      if (/FIXME[: ]/.test(line)) fixmeCount++;
    }

    return {
      path: filePath,
      lines: lineCount,
      size,
      todoCount,
      fixmeCount,
    };
  } catch {
    return null;
  }
}

/**
 * Returns the number of duplicate candidates (simplified implementation).
 * Groups files by their basename (without extension) and returns the count
 * of groups that have 2 or more members.
 */
function detectDuplicateCandidates(files: FileStats[]): number {
  const nameGroups = new Map<string, number>();
  for (const file of files) {
    const basename = path.basename(file.path, path.extname(file.path));
    nameGroups.set(basename, (nameGroups.get(basename) ?? 0) + 1);
  }
  let count = 0;
  for (const cnt of nameGroups.values()) {
    if (cnt >= 2) count++;
  }
  return count;
}

/**
 * Aggregates statistics across all files.
 */
function aggregateStats(files: FileStats[]): ScanStats {
  let totalLines = 0;
  let todoCount = 0;
  let fixmeCount = 0;

  for (const f of files) {
    totalLines += f.lines;
    todoCount += f.todoCount;
    fixmeCount += f.fixmeCount;
  }

  const largeFiles = files
    .filter(f => f.lines >= LARGE_FILE_THRESHOLD)
    .sort((a, b) => b.lines - a.lines);

  const duplicateCandidates = detectDuplicateCandidates(files);

  return {
    files: files.length,
    totalLines,
    largeFiles,
    duplicateCandidates,
    todoCount,
    fixmeCount,
  };
}

/**
 * Scans repository files and returns statistics.
 * @param rootDir Root directory to scan (defaults to process.cwd())
 */
async function scanRepository(rootDir?: string): Promise<ScanResult> {
  const root = rootDir ?? process.cwd();
  const config = loadConfig();

  const patterns = config.scan.include.map(dir => `${dir}/**/*`);
  const rawFiles = await glob(patterns, {
    cwd: root,
    nodir: true,
    absolute: false,
    ignore: config.scan.exclude.map(e => `${e}/**`),
  });

  const ig = ignore();
  const gitignorePath = path.join(root, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const content = fs.readFileSync(gitignorePath, 'utf-8');
    ig.add(content);
  }
  const filteredFiles = rawFiles.filter(f => !ig.ignores(f));

  const fileStatsResults = await Promise.all(
    filteredFiles.map(f => collectFileStats(f, root))
  );
  const fileStats: FileStats[] = fileStatsResults.filter(
    (s): s is FileStats => s !== null
  );

  const stats = aggregateStats(fileStats);

  return {
    rootDir: root,
    stats,
    files: fileStats,
    scannedAt: new Date().toISOString(),
  };
}

export { scanRepository, collectFileStats, aggregateStats, detectDuplicateCandidates };

import * as fs from 'fs';
import * as path from 'path';
import { glob } from 'glob';
import ignore from 'ignore';
import { tool } from '@strands-agents/sdk';
import { z } from 'zod';
import { Finding } from '../types/index.js';

/**
 * Checks that targetPath is within rootDir; throws an Error on violation.
 *
 * Security notes:
 *  - path.resolve() normalises `../` sequences and absolute paths.
 *  - fs.realpathSync() additionally resolves symlinks so that a symlink
 *    inside rootDir that points outside cannot bypass the check.
 *    If the target does not yet exist (e.g. a new file path), realpathSync
 *    is skipped and the lexically-resolved path is used instead.
 */
export function assertInRoot(rootDir: string, targetPath: string): void {
  let realRoot: string;
  try {
    realRoot = fs.realpathSync(path.resolve(rootDir));
  } catch {
    realRoot = path.resolve(rootDir);
  }

  const lexicalTarget = path.resolve(rootDir, targetPath);
  let realTarget: string;
  try {
    realTarget = fs.realpathSync(lexicalTarget);
  } catch {
    realTarget = lexicalTarget;
  }

  if (!realTarget.startsWith(realRoot + path.sep) && realTarget !== realRoot) {
    throw new Error('Access denied: path is outside repository root');
  }
}

export function buildIgnoreFilter(rootDir: string): ReturnType<typeof ignore> {
  const ig = ignore();
  const gitignorePath = path.join(rootDir, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    ig.add(fs.readFileSync(gitignorePath, 'utf-8'));
  }
  return ig;
}

function isBinary(content: string): boolean {
  return content.includes('\0');
}

function countLines(filePath: string): number {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    if (isBinary(content)) return 0;
    return content.split('\n').length;
  } catch {
    return 0;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type InvokableTool = ReturnType<typeof tool<any, any>>;

/**
 * Generates and returns the set of tools passed to the Inspector Agent.
 * rootDir and .gitignore contents are captured in the closure.
 * By passing the findings array from outside, the caller can directly
 * reference the results accumulated by the add_finding tool.
 */
export function createInspectorTools(rootDir: string, findings: Finding[]): InvokableTool[] {
  const ig = buildIgnoreFilter(rootDir);

  const readLinesTool = tool({
    name: 'read_lines',
    description:
      'Read specific lines from a file in the repository. Use this to examine code in detail.',
    inputSchema: z.object({
      file_path: z.string().describe('Relative path from repository root'),
      start_line: z
        .int()
        .min(1)
        .describe('Start line number (1-indexed, inclusive)'),
      end_line: z
        .int()
        .min(1)
        .describe('End line number (1-indexed, inclusive)'),
    }),
    callback: ({
      file_path,
      start_line,
      end_line,
    }: {
      file_path: string;
      start_line: number;
      end_line: number;
    }) => {
      try {
        assertInRoot(rootDir, file_path);
      } catch {
        return JSON.stringify({ error: 'Access denied: path is outside repository root' });
      }
      if (ig.ignores(file_path)) {
        return JSON.stringify({ error: 'Access denied: file is gitignored' });
      }

      const absolutePath = path.resolve(rootDir, file_path);

      if (!fs.existsSync(absolutePath)) {
        return JSON.stringify({ error: `File not found: ${file_path}` });
      }

      let content: string;
      try {
        content = fs.readFileSync(absolutePath, 'utf-8');
      } catch {
        return JSON.stringify({ error: `Failed to read file: ${file_path}` });
      }

      if (isBinary(content)) {
        return JSON.stringify({ error: 'Access denied: binary file' });
      }

      const lines = content.split('\n');
      const totalLines = lines.length;

      // Capped at 500 lines per call to prevent excessive output
      const effectiveEnd = Math.min(end_line, start_line + 499);
      const sliceStart = Math.max(0, start_line - 1);
      const sliceEnd = Math.min(totalLines, effectiveEnd);

      const selectedLines = lines.slice(sliceStart, sliceEnd);
      const numbered = selectedLines
        .map((line, idx) => {
          const lineNum = start_line + idx;
          return `${String(lineNum).padStart(4)} | ${line}`;
        })
        .join('\n');

      return JSON.stringify({
        file: file_path,
        start_line,
        end_line: sliceEnd,
        total_lines: totalLines,
        content: numbered,
      });
    },
  });

  const listDirectoryTool = tool({
    name: 'list_directory',
    description:
      'List files and directories in a given directory. Respects .gitignore.',
    inputSchema: z.object({
      dir_path: z
        .string()
        .describe('Relative path from repository root. Use "." for root.'),
      recursive: z
        .boolean()
        .optional()
        .describe('List recursively (default false)'),
    }),
    callback: ({
      dir_path,
      recursive,
    }: {
      dir_path: string;
      recursive?: boolean;
    }) => {
      try {
        assertInRoot(rootDir, dir_path);
      } catch {
        return JSON.stringify({ error: 'Access denied: path is outside repository root' });
      }

      const absoluteDir = path.resolve(rootDir, dir_path);

      if (!fs.existsSync(absoluteDir)) {
        return JSON.stringify({ error: `Directory not found: ${dir_path}` });
      }

      interface DirEntry {
        name: string;
        type: 'file' | 'directory';
        path: string;
        size?: number;
        lines?: number;
      }

      function collectEntries(absDir: string, relBase: string): DirEntry[] {
        let dirents: fs.Dirent[];
        try {
          dirents = fs.readdirSync(absDir, { withFileTypes: true });
        } catch {
          return [];
        }

        const entries: DirEntry[] = [];

        for (const dirent of dirents) {
          const relPath = relBase ? `${relBase}/${dirent.name}` : dirent.name;

          if (ig.ignores(relPath)) continue;

          if (dirent.isDirectory()) {
            entries.push({
              name: dirent.name,
              type: 'directory',
              path: relPath,
            });
            if (recursive) {
              const subEntries = collectEntries(
                path.join(absDir, dirent.name),
                relPath
              );
              entries.push(...subEntries);
            }
          } else if (dirent.isFile()) {
            const absFilePath = path.join(absDir, dirent.name);
            let size = 0;
            let lines: number | undefined;
            try {
              const stat = fs.statSync(absFilePath);
              size = stat.size;
              const fileContent = fs.readFileSync(absFilePath, 'utf-8');
              if (!isBinary(fileContent)) {
                lines = fileContent.split('\n').length;
              }
            } catch {
              // Skip on read failure
            }
            entries.push({
              name: dirent.name,
              type: 'file',
              path: relPath,
              size,
              lines,
            });
          }
        }

        return entries;
      }

      const relBase = dir_path === '.' ? '' : dir_path;
      const entries = collectEntries(absoluteDir, relBase);

      return JSON.stringify({ dir: dir_path, entries });
    },
  });

  const fileSearchTool = tool({
    name: 'file_search',
    description:
      'Search for a pattern (string or regex) within files. Returns matching lines with context.',
    inputSchema: z.object({
      pattern: z.string().describe('Search pattern (string or regex)'),
      file_path: z
        .string()
        .optional()
        .describe('If specified, search only this file; otherwise search all files'),
      is_regex: z
        .boolean()
        .optional()
        .describe('Treat pattern as regex (default false)'),
      context_lines: z
        .int()
        .min(0)
        .max(5)
        .optional()
        .describe('Number of context lines before/after match (default 2)'),
    }),
    callback: async ({
      pattern,
      file_path,
      is_regex,
      context_lines,
    }: {
      pattern: string;
      file_path?: string;
      is_regex?: boolean;
      context_lines?: number;
    }) => {
      const ctx = context_lines ?? 2;
      const useRegex = is_regex ?? false;

      let regex: RegExp;
      try {
        regex = useRegex ? new RegExp(pattern) : new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      } catch {
        return JSON.stringify({ error: `Invalid regex pattern: ${pattern}` });
      }

      let targetFiles: string[];

      if (file_path) {
        try {
          assertInRoot(rootDir, file_path);
        } catch {
          return JSON.stringify({ error: 'Access denied: path is outside repository root' });
        }
        if (ig.ignores(file_path)) {
          return JSON.stringify({ error: 'Access denied: file is gitignored' });
        }
        targetFiles = [file_path];
      } else {
        const rawFiles = await glob('**/*', {
          cwd: rootDir,
          nodir: true,
          absolute: false,
        });
        targetFiles = rawFiles.filter(f => !ig.ignores(f));
      }

      interface Match {
        file: string;
        line: number;
        content: string;
        context_before: string[];
        context_after: string[];
      }

      const matches: Match[] = [];
      let totalMatches = 0;
      let truncated = false;

      for (const relFile of targetFiles) {
        const absFile = path.resolve(rootDir, relFile);
        let content: string;
        try {
          content = fs.readFileSync(absFile, 'utf-8');
        } catch {
          continue;
        }
        if (isBinary(content)) continue;

        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          if (regex.test(lines[i])) {
            totalMatches++;
            if (matches.length >= 50) {
              truncated = true;
              continue;
            }
            const before = lines.slice(Math.max(0, i - ctx), i);
            const after = lines.slice(i + 1, Math.min(lines.length, i + 1 + ctx));
            matches.push({
              file: relFile,
              line: i + 1,
              content: lines[i],
              context_before: before,
              context_after: after,
            });
          }
        }
      }

      return JSON.stringify({ pattern, matches, total_matches: totalMatches, truncated });
    },
  });

  const searchFilesTool = tool({
    name: 'search_files',
    description:
      'Search for files by name pattern. Useful for finding similar or duplicate files.',
    inputSchema: z.object({
      pattern: z.string().describe('Filename pattern (glob or substring match)'),
      dir_path: z
        .string()
        .optional()
        .describe('Search within this directory (default: entire repo)'),
    }),
    callback: async ({
      pattern,
      dir_path,
    }: {
      pattern: string;
      dir_path?: string;
    }) => {
      const searchBase = dir_path ?? '.';

      try {
        assertInRoot(rootDir, searchBase);
      } catch {
        return JSON.stringify({ error: 'Access denied: path is outside repository root' });
      }

      const searchDir = path.resolve(rootDir, searchBase);

      // Both glob-pattern and substring-match forms are tried and merged
      const globPattern1 = `**/${pattern}`;
      const globPattern2 = `**/*${pattern}*`;

      let files1: string[] = [];
      let files2: string[] = [];

      try {
        files1 = await glob(globPattern1, { cwd: searchDir, nodir: true, absolute: false });
      } catch {
        files1 = [];
      }
      try {
        files2 = await glob(globPattern2, { cwd: searchDir, nodir: true, absolute: false });
      } catch {
        files2 = [];
      }

      const merged = Array.from(new Set([...files1, ...files2]));

      const filtered = merged.filter(f => {
        const relFromRoot = searchBase === '.' ? f : `${searchBase}/${f}`;
        return !ig.ignores(relFromRoot);
      });

      interface FileEntry {
        path: string;
        size: number;
        lines: number;
      }

      const result: FileEntry[] = [];

      for (const relFile of filtered) {
        const relFromRoot = searchBase === '.' ? relFile : `${searchBase}/${relFile}`;
        const absFile = path.resolve(rootDir, relFromRoot);
        let size = 0;
        let lines = 0;
        try {
          const stat = fs.statSync(absFile);
          size = stat.size;
          lines = countLines(absFile);
        } catch {
          // Skip
        }
        result.push({ path: relFromRoot, size, lines });
      }

      return JSON.stringify({ pattern, files: result, total: result.length });
    },
  });

  const addFindingTool = tool({
    name: 'add_finding',
    description:
      'Register a single health finding. Call this once per issue found. ' +
      'Do NOT batch multiple findings into one call.',
    inputSchema: z.object({
      severity: z
        .enum(['high', 'medium', 'low', 'info'])
        .describe('Severity of the finding'),
      category: z
        .enum(['structure', 'duplication', 'complexity', 'abstraction', 'temporary_workaround', 'testability'])
        .describe('Category of the finding'),
      title: z.string().describe('Concise title of the finding'),
      files: z
        .array(z.string())
        .describe('Relative file paths related to this finding'),
      reason: z
        .string()
        .describe('Why this is a problem, referencing the health policy'),
      recommendation: z
        .string()
        .describe('Specific actionable recommendation'),
    }),
    callback: ({
      severity,
      category,
      title,
      files,
      reason,
      recommendation,
    }: {
      severity: Finding['severity'];
      category: Finding['category'];
      title: string;
      files: string[];
      reason: string;
      recommendation: string;
    }) => {
      findings.push({ severity, category, title, files, reason, recommendation });
      return JSON.stringify({ ok: true, registered: findings.length });
    },
  });

  return [readLinesTool, listDirectoryTool, fileSearchTool, searchFilesTool, addFindingTool];
}

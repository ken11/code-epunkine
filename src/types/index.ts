// Severity levels
export type Severity = 'high' | 'medium' | 'low' | 'info';

// Health categories
export type HealthCategory =
  | 'structure'
  | 'duplication'
  | 'complexity'
  | 'abstraction'
  | 'temporary_workaround'
  | 'testability';

// Config types
export interface ModelConfig {
  provider: 'openai' | 'bedrock';
  name: string;
}

export interface ScanConfig {
  include: string[];
  exclude: string[];
}

export interface CiConfig {
  fail_on: Severity;
  warn_on: Severity;
}

export interface DashboardConfig {
  port: number;
}

export interface EpunkineConfig {
  model: ModelConfig;
  scan: ScanConfig;
  ci: CiConfig;
  dashboard: DashboardConfig;
}

// Scan result types
export interface FileStats {
  path: string;
  lines: number;
  size: number;
  todoCount: number;
  fixmeCount: number;
}

export interface ScanStats {
  files: number;
  totalLines: number;
  largeFiles: FileStats[];
  duplicateCandidates: number;
  todoCount: number;
  fixmeCount: number;
}

export interface ScanResult {
  rootDir: string;
  stats: ScanStats;
  files: FileStats[];
  scannedAt: string;
}

// Finding types
export interface Finding {
  severity: Severity;
  category: HealthCategory;
  title: string;
  files: string[];
  reason: string;
  recommendation: string;
}

// Inspection result types
export interface InspectionResult {
  version: number;
  createdAt: string;
  score: number;
  overallSeverity: Severity;
  stats: {
    files: number;
    largeFiles: FileStats[];
    duplicateCandidates: number;
  };
  findings: Finding[];
}

// Log entry stored in .epunkine/results/logs/
export interface InspectionLogEntry {
  /** ISO 8601 timestamp of the inspection */
  createdAt: string;
  /** Filename inside logs/ directory (e.g. "2025-05-01T15-30-00.json") */
  filename: string;
  score: number;
  overallSeverity: Severity;
  findingCounts: {
    high: number;
    medium: number;
    low: number;
    info: number;
  };
}

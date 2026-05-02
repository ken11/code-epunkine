// ─────────────────────────────────────────────
// Dashboard CSS — Diagnostic Minimalist design
// ─────────────────────────────────────────────

export function getCss(): string {
  return `
    /* ── Reset & Base ─────────────────────────── */
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      --bg:              #060e20;
      --surface:         #0b1326;
      --surface-low:     #131b2e;
      --surface-mid:     #171f33;
      --surface-high:    #222a3d;
      --surface-highest: #2d3449;
      --border:          #1e293b;
      --border-mid:      #444749;
      --text:            #dae2fd;
      --text-dim:        #c4c7c9;
      --text-muted:      #8e9193;
      --accent:          #ffffff;
      --secondary:       #b7c8e1;
      --error:           #ffb4ab;
      --error-bg:        rgba(255,180,171,0.08);
      --error-border:    rgba(255,180,171,0.35);
      --warn:            #eab308;
      --warn-bg:         rgba(234,179,8,0.08);
      --ok:              #4ade80;
      --info:            #b7c8e1;
    }

    html, body {
      height: 100%;
      overflow: hidden;
    }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      background: var(--bg);
      color: var(--text);
      font-size: 0.875rem;
      line-height: 1.25rem;
      -webkit-font-smoothing: antialiased;
    }

    /* ── Scrollbar ────────────────────────────── */
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: var(--surface); border-left: 1px solid var(--border); }
    ::-webkit-scrollbar-thumb { background: var(--surface-highest); border: 1px solid var(--border); }
    ::-webkit-scrollbar-thumb:hover { background: var(--border-mid); }

    /* ── App Shell ────────────────────────────── */
    #app { display: flex; flex-direction: column; height: 100vh; }

    /* ── Top Bar ──────────────────────────────── */
    #topbar {
      flex-shrink: 0;
      height: 3rem;
      background: #020810;
      border-bottom: 1px solid #1e293b;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 1rem;
      z-index: 50;
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
    }
    #topbar .brand {
      font-size: 1.1rem;
      font-weight: 700;
      color: #fff;
      letter-spacing: 0.02em;
    }
    #topbar .meta {
      display: flex;
      align-items: center;
      gap: 1rem;
      color: var(--text-muted);
      font-size: 0.75rem;
    }
    #topbar .meta #scan-date { color: var(--text-dim); }
    .run-inspect-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 5px 14px;
      background: transparent;
      border: 1px solid var(--border-mid);
      color: var(--text-dim);
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      cursor: pointer;
      transition: border-color 0.15s, color 0.15s, background 0.15s;
    }
    .run-inspect-btn:hover:not(:disabled) {
      border-color: var(--accent);
      color: var(--accent);
      background: rgba(255,255,255,0.04);
    }
    .run-inspect-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    /* ── Body Layout ──────────────────────────── */
    #body { display: flex; flex: 1; overflow: hidden; }

    /* ── Sidebar ──────────────────────────────── */
    #sidebar {
      width: 240px;
      flex-shrink: 0;
      background: #020810;
      border-right: 1px solid #1e293b;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    #sidebar .repo-info {
      padding: 1rem;
      border-bottom: 1px solid #1e293b;
    }
    #sidebar .repo-name {
      font-family: 'Space Grotesk', monospace;
      font-weight: 700;
      color: #fff;
      font-size: 0.875rem;
    }
    #sidebar .repo-sub {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: 2px;
    }
    #sidebar nav {
      flex: 1;
      padding: 0.5rem 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 2px;
      overflow-y: auto;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      color: #64748b;
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      cursor: pointer;
      border: none;
      background: transparent;
      text-align: left;
      width: 100%;
      border-right: 2px solid transparent;
      transition: color 0.15s, background 0.15s;
    }
    .nav-item:hover { color: #cbd5e1; background: #0f172a; }
    .nav-item.active {
      color: #fff;
      background: #0f172a;
      border-right-color: #fff;
    }
    .nav-item .nav-icon {
      font-family: 'Material Symbols Outlined';
      font-size: 18px;
      font-weight: 400;
      font-style: normal;
      line-height: 1;
      letter-spacing: normal;
      text-transform: none;
      white-space: nowrap;
      word-wrap: normal;
      direction: ltr;
      -webkit-font-feature-settings: 'liga';
      font-feature-settings: 'liga';
      -webkit-font-smoothing: antialiased;
    }

    /* ── Main Content ─────────────────────────── */
    #main {
      flex: 1;
      overflow-y: auto;
      background: var(--bg);
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    /* ── Inspect Progress ─────────────────────── */
    .inspect-progress {
      background: var(--surface-mid);
      border: 1px solid var(--border);
      padding: 16px 20px;
      display: none;
    }
    .inspect-progress.visible { display: block; }
    .inspect-progress-title {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-dim);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .spinner {
      width: 14px; height: 14px;
      border: 2px solid var(--border);
      border-top-color: var(--text-dim);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      flex-shrink: 0;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .inspect-log {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      color: var(--text-muted);
      line-height: 1.7;
      max-height: 180px;
      overflow-y: auto;
    }
    .inspect-log .log-line { padding: 1px 0; }
    .inspect-log .log-line.done { color: var(--ok); }

    /* ── Section Header ───────────────────────── */
    .section-header {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding-bottom: 0.5rem;
      border-bottom: 1px solid var(--border);
      margin-bottom: 0.75rem;
    }

    /* ── Verdict Card ─────────────────────────── */
    .verdict-card {
      border: 1px solid var(--border);
      background: var(--surface);
    }
    .verdict-card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 16px;
      background: var(--surface-mid);
      border-bottom: 1px solid var(--border);
    }
    .verdict-card-header .label {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .verdict-card-body {
      display: flex;
      align-items: flex-start;
      gap: 2rem;
      padding: 1.5rem;
    }
    .health-index-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      border: 1px solid var(--border);
      background: var(--surface-low);
      padding: 1rem;
      min-width: 110px;
      flex-shrink: 0;
    }
    .health-index-num {
      font-family: 'Inter', sans-serif;
      font-size: 3rem;
      font-weight: 700;
      line-height: 1;
      color: var(--accent);
      margin-bottom: 6px;
    }
    .health-index-num.sev-high   { color: var(--error); }
    .health-index-num.sev-medium { color: var(--warn); }
    .health-index-num.sev-low    { color: var(--ok); }
    .health-index-num.sev-info   { color: var(--secondary); }
    .health-index-label {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }
    .verdict-meta { flex: 1; display: flex; flex-direction: column; gap: 0.75rem; }
    .verdict-badges { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .verdict-badge {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      padding: 3px 8px;
      border: 1px solid;
    }
    .verdict-badge.high   { border-color: var(--error); color: var(--error); background: var(--error-bg); }
    .verdict-badge.medium { border-color: var(--warn);  color: var(--warn);  background: var(--warn-bg); }
    .verdict-badge.low    { border-color: var(--ok);    color: var(--ok);    background: rgba(74,222,128,0.08); }
    .verdict-badge.info   { border-color: var(--secondary); color: var(--secondary); background: rgba(183,200,225,0.08); }
    .verdict-prompt {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.875rem;
      color: var(--accent);
    }
    .verdict-prompt::before { content: '> '; color: var(--text-muted); }
    .verdict-desc {
      font-size: 0.875rem;
      color: var(--text-dim);
      line-height: 1.6;
    }
    .ci-badge {
      margin-left: auto;
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border: 1px solid var(--border);
      padding: 3px 8px;
    }

    /* ── Category Grid ────────────────────────── */
    .category-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
    }
    @media (max-width: 900px) { .category-grid { grid-template-columns: repeat(2, 1fr); } }
    .category-card {
      border: 1px solid var(--border);
      background: var(--surface);
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      cursor: pointer;
      transition: background 0.15s;
      position: relative;
      overflow: hidden;
    }
    .category-card:hover { background: var(--surface-mid); }
    .category-card.sev-high { border-color: var(--error-border); }
    .category-card.sev-high::after {
      content: '';
      position: absolute;
      top: 0; right: 0;
      width: 6px; height: 6px;
      background: var(--error);
    }
    .category-card-top { display: flex; justify-content: space-between; align-items: flex-start; }
    .category-name {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--accent);
    }
    .category-name.sev-high { color: var(--error); }
    .category-score {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      color: var(--text-muted);
    }
    .category-score.sev-high { color: var(--error); }
    .category-bar-track {
      height: 3px;
      background: var(--surface-highest);
      width: 100%;
    }
    .category-bar-fill {
      height: 100%;
      background: rgba(255,255,255,0.5);
    }
    .category-bar-fill.sev-high { background: var(--error); }
    .category-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 0.5rem;
      border-top: 1px solid var(--border);
    }
    .category-sev {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      color: var(--text-muted);
      text-transform: uppercase;
    }
    .category-sev.sev-high { color: var(--error); }
    .category-count {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      color: var(--accent);
    }

    /* ── Two-column row ───────────────────────── */
    .two-col { display: flex; gap: 1.5rem; }
    .two-col > * { flex: 1; }

    /* ── Priority Queue (top findings) ───────────*/
    .priority-list {
      border: 1px solid var(--border);
      background: var(--surface);
    }
    .priority-item {
      border-bottom: 1px solid var(--border);
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 6px;
      cursor: pointer;
      transition: background 0.15s;
    }
    .priority-item:last-child { border-bottom: none; }
    .priority-item:hover { background: var(--surface-mid); }
    .priority-item-top { display: flex; align-items: center; gap: 8px; }
    .priority-dot {
      width: 6px; height: 6px;
      flex-shrink: 0;
    }
    .priority-dot.high   { background: var(--error); }
    .priority-dot.medium { background: var(--warn); }
    .priority-dot.low    { background: var(--ok); }
    .priority-dot.info   { background: var(--secondary); }
    .priority-sev-label {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .priority-sev-label.high   { color: var(--error); }
    .priority-sev-label.medium { color: var(--warn); }
    .priority-sev-label.low    { color: var(--ok); }
    .priority-sev-label.info   { color: var(--secondary); }
    .priority-title {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.875rem;
      color: var(--accent);
    }
    .priority-files {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      color: var(--text-muted);
    }

    /* ── Stat Grid ────────────────────────────── */
    .stat-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
      gap: 1px;
      background: var(--border);
      border: 1px solid var(--border);
    }
    .stat-card {
      background: var(--surface);
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .stat-value {
      font-family: 'Inter', sans-serif;
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--accent);
      line-height: 1;
    }
    .stat-value.high   { color: var(--error); }
    .stat-value.medium { color: var(--warn); }
    .stat-value.low    { color: var(--ok); }
    .stat-value.info   { color: var(--secondary); }
    .stat-label {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    /* ── Findings ─────────────────────────────── */
    .findings-toolbar {
      border: 1px solid var(--border);
      background: var(--surface-low);
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      margin-bottom: 0.75rem;
    }
    .findings-toolbar-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .findings-title {
      font-family: 'Inter', sans-serif;
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--accent);
      letter-spacing: -0.02em;
      text-transform: uppercase;
    }
    .findings-counts {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      color: var(--text-muted);
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .findings-counts .dot {
      width: 8px; height: 8px;
      display: inline-block;
    }
    .findings-filter-row {
      display: flex;
      align-items: center;
      gap: 1rem;
      border-top: 1px solid var(--border-mid);
      padding-top: 0.75rem;
      flex-wrap: wrap;
    }
    .filter-select-wrap {
      display: flex;
      align-items: center;
      border: 1px solid var(--border-mid);
      background: var(--surface);
    }
    .filter-select-label {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 4px 8px;
      border-right: 1px solid var(--border-mid);
    }
    .filter-select {
      background: transparent;
      border: none;
      color: var(--text);
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      padding: 4px 8px;
      outline: none;
      cursor: pointer;
      appearance: none;
      -webkit-appearance: none;
    }
    .filter-select option { background: var(--surface-mid); }
    .findings-list { display: flex; flex-direction: column; gap: 6px; }
    .finding-row {
      border: 1px solid var(--border-mid);
      background: var(--surface-low);
      padding: 0.75rem 1rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      cursor: pointer;
      transition: background 0.15s;
    }
    .finding-row:hover { background: var(--surface-highest); }
    .finding-row.high   { border-color: var(--error-border); }
    .finding-row.medium { border-color: rgba(234,179,8,0.3); }
    .sev-badge {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      padding: 2px 8px;
      border: 1px solid;
      flex-shrink: 0;
      min-width: 3.5rem;
      text-align: center;
    }
    .sev-badge.high   { border-color: var(--error); color: var(--error); background: var(--error-bg); }
    .sev-badge.medium { border-color: var(--warn);  color: var(--warn);  background: var(--warn-bg); }
    .sev-badge.low    { border-color: var(--border-mid); color: var(--text-muted); }
    .sev-badge.info   { border-color: var(--border-mid); color: var(--text-muted); }
    .finding-row-title {
      flex: 1;
      font-size: 0.875rem;
      color: var(--text);
    }
    .finding-row-file {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 200px;
    }
    /* expanded finding card */
    .finding-expanded {
      border: 1px solid var(--error-border);
      background: var(--bg);
    }
    .finding-expanded.medium { border-color: rgba(234,179,8,0.3); }
    .finding-expanded.low    { border-color: var(--border); }
    .finding-expanded.info   { border-color: var(--border); }
    .finding-exp-header {
      padding: 1rem;
      border-bottom: 1px solid var(--error-border);
      background: var(--error-bg);
      display: flex;
      align-items: flex-start;
      gap: 1rem;
    }
    .finding-exp-header.medium { border-color: rgba(234,179,8,0.3); background: var(--warn-bg); }
    .finding-exp-header.low    { border-color: var(--border); background: var(--surface-low); }
    .finding-exp-header.info   { border-color: var(--border); background: var(--surface-low); }
    .finding-exp-title-wrap { flex: 1; display: flex; flex-direction: column; gap: 4px; }
    .finding-exp-title {
      font-family: 'Inter', sans-serif;
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--accent);
      letter-spacing: -0.02em;
    }
    .finding-exp-meta {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      color: var(--text-muted);
      display: flex;
      gap: 1rem;
    }
    .finding-exp-body {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 2rem;
      padding: 1.5rem;
    }
    .finding-exp-left { display: flex; flex-direction: column; gap: 1.5rem; }
    .finding-exp-right {
      min-width: 220px;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      border-left: 1px solid var(--border);
      padding-left: 1.5rem;
    }
    .finding-exp-section-title {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-bottom: 1px solid var(--border);
      padding-bottom: 4px;
      margin-bottom: 8px;
    }
    .finding-exp-text {
      font-size: 0.875rem;
      color: var(--text);
      line-height: 1.6;
    }
    .finding-exp-files { display: flex; flex-direction: column; gap: 6px; }
    .finding-exp-file {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      color: var(--secondary);
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
    }
    .finding-exp-file:hover { color: var(--accent); }

    /* ── Files ────────────────────────────────── */
    .hotspot-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1px;
      background: var(--border);
      border: 1px solid var(--border);
      margin-bottom: 1.5rem;
    }
    @media (max-width: 900px) { .hotspot-grid { grid-template-columns: 1fr; } }
    .hotspot-card {
      background: var(--surface-mid);
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 6px;
      cursor: pointer;
      transition: background 0.15s;
    }
    .hotspot-card:hover { background: var(--surface-high); }
    .hotspot-path {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      word-break: break-all;
    }
    .hotspot-path.high   { color: var(--error); }
    .hotspot-path.medium { color: var(--warn); }
    .hotspot-path.low    { color: var(--text-dim); }
    .hotspot-tags { display: flex; gap: 6px; flex-wrap: wrap; }
    .hotspot-tag {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 1px 6px;
      border: 1px solid;
    }
    .hotspot-tag.high   { border-color: var(--error); color: var(--error); }
    .hotspot-tag.medium { border-color: var(--warn);  color: var(--warn); }
    .hotspot-tag.low    { border-color: var(--border-mid); color: var(--text-muted); }
    .data-table { width: 100%; border-collapse: collapse; }
    .data-table thead { background: var(--surface-mid); position: sticky; top: 0; z-index: 1; }
    .data-table th {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      padding: 8px 14px;
      text-align: left;
      border-bottom: 1px solid var(--border);
    }
    .data-table th.r { text-align: right; }
    .data-table td {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      padding: 8px 14px;
      border-bottom: 1px solid var(--border);
      color: var(--text);
    }
    .data-table td.r { text-align: right; color: var(--text-muted); }
    .data-table tbody tr { cursor: pointer; transition: background 0.1s; }
    .data-table tbody tr:hover td { background: var(--surface-mid); }
    .risk-tag {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 1px 6px;
      border: 1px solid;
    }
    .risk-tag.high   { border-color: var(--error); color: var(--error); }
    .risk-tag.medium { border-color: var(--warn);  color: var(--warn); }
    .risk-tag.low    { border-color: var(--border-mid); color: var(--text-muted); }
    .risk-tag.info   { border-color: var(--border-mid); color: var(--text-muted); }

    /* ── Runs ─────────────────────────────────── */
    .runs-grid { display: grid; grid-template-columns: 1fr auto; gap: 1.5rem; align-items: start; }
    @media (max-width: 900px) { .runs-grid { grid-template-columns: 1fr; } }
    .runs-table-wrap { border: 1px solid var(--border); background: var(--surface); }
    .runs-table-header {
      display: flex;
      align-items: center;
      background: var(--surface-mid);
      border-bottom: 1px solid var(--border);
      padding: 6px 8px;
      font-family: 'Space Grotesk', monospace;
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
    }
    .runs-table-header .col-sts  { width: 3rem; text-align: center; }
    .runs-table-header .col-ts   { flex: 1; padding-left: 1rem; }
    .runs-table-header .col-sc   { width: 5rem; text-align: right; }
    .runs-table-header .col-sev  { width: 5rem; text-align: center; }
    .runs-table-header .col-fc   { width: 8rem; text-align: center; }
    .run-row {
      display: flex;
      align-items: center;
      padding: 8px;
      border-bottom: 1px solid var(--border);
      cursor: pointer;
      transition: background 0.1s;
    }
    .run-row:last-child { border-bottom: none; }
    .run-row:hover { background: var(--surface-mid); }
    .run-row .col-sts  { width: 3rem; display: flex; justify-content: center; }
    .run-row .col-ts   { flex: 1; padding-left: 1rem; font-family: 'Space Grotesk', monospace; font-size: 0.8125rem; color: var(--text); }
    .run-row .col-sc   { width: 5rem; text-align: right; font-family: 'Space Grotesk', monospace; font-size: 0.8125rem; color: var(--text); }
    .run-row .col-sev  { width: 5rem; display: flex; justify-content: center; }
    .run-row .col-fc   { width: 8rem; display: flex; justify-content: center; gap: 4px; font-family: 'Space Grotesk', monospace; font-size: 0.8125rem; }
    .run-dot { width: 8px; height: 8px; background: var(--border-mid); }
    .score-delta { font-size: 0.75rem; margin-left: 4px; }
    .score-delta.up   { color: var(--ok); }
    .score-delta.down { color: var(--error); }
    .score-delta.same { color: var(--text-muted); }

    /* ── Policy ───────────────────────────────── */
    .policy-grid { display: grid; grid-template-columns: 1fr auto; gap: 1.5rem; align-items: start; }
    @media (max-width: 900px) { .policy-grid { grid-template-columns: 1fr; } }
    .policy-doc {
      border: 1px solid var(--border);
      background: var(--bg);
    }
    .policy-doc-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 16px;
      background: var(--surface-mid);
      border-bottom: 1px solid var(--border);
    }
    .policy-doc-header .label {
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--accent);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .policy-doc-body {
      padding: 1.5rem;
      overflow-y: auto;
      max-height: 70vh;
    }
    .policy-doc-body pre {
      white-space: pre-wrap;
      word-break: break-word;
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      line-height: 1.7;
      color: var(--text-dim);
    }

    /* ── Score Trend Chart ────────────────────── */
    .score-chart-wrap {
      border: 1px solid var(--border);
      background: var(--surface);
      padding: 1.25rem;
      height: 340px;
      position: relative;
      margin-bottom: 0.75rem;
    }
    .trend-legend {
      display: flex;
      gap: 1.25rem;
      padding: 0.5rem 0;
      font-family: 'Space Grotesk', monospace;
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    .trend-legend-item {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .trend-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    /* ── Empty / Error / Loading ──────────────── */
    .empty-state {
      text-align: center;
      padding: 4rem 1rem;
      color: var(--text-muted);
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
    }
    .empty-state .icon { font-size: 2.5rem; margin-bottom: 0.75rem; }
    .loading {
      text-align: center;
      padding: 4rem;
      color: var(--text-muted);
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
    }
    .error-banner {
      background: var(--error-bg);
      border: 1px solid var(--error-border);
      padding: 12px 16px;
      color: var(--error);
      font-family: 'Space Grotesk', monospace;
      font-size: 0.8125rem;
      margin-bottom: 1rem;
    }
  `;
}

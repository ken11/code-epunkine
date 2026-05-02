// ─────────────────────────────────────────────
// Dashboard HTML Layout — Diagnostic Minimalist
// ─────────────────────────────────────────────

export function getLayout(): string {
  return `
<body>
<div id="app">
  <!-- Top Bar -->
  <header id="topbar">
    <span class="brand">&gt; epunkine_</span>
    <div class="meta">
      <span id="scan-date"></span>
      <button class="run-inspect-btn" id="run-inspect-btn" onclick="startInspect()">
        <span id="run-inspect-icon">▶</span>
        <span id="run-inspect-label">RUN INSPECT</span>
      </button>
    </div>
  </header>

  <div id="body">
    <!-- Sidebar -->
    <aside id="sidebar">
      <div class="repo-info">
        <div class="repo-name" id="repo-name">&gt; repo</div>
        <div class="repo-sub" id="repo-sub">epunkine</div>
      </div>
      <nav>
        <button class="nav-item active" data-tab="overview" onclick="switchTab('overview')">
          <span class="nav-icon">dashboard</span>Overview
        </button>
        <button class="nav-item" data-tab="findings" onclick="switchTab('findings')">
          <span class="nav-icon">troubleshoot</span>Findings
        </button>
        <button class="nav-item" data-tab="files" onclick="switchTab('files')">
          <span class="nav-icon">folder_open</span>Files
        </button>
        <button class="nav-item" data-tab="policy" onclick="switchTab('policy')">
          <span class="nav-icon">gavel</span>Policy
        </button>
        <button class="nav-item" data-tab="runs" onclick="switchTab('runs')">
          <span class="nav-icon">history</span>Runs
        </button>
        <button class="nav-item" data-tab="trend" onclick="switchTab('trend')">
          <span class="nav-icon">show_chart</span>Trend
        </button>
      </nav>
    </aside>

    <!-- Main Content -->
    <main id="main">
      <!-- Inspect Progress -->
      <div class="inspect-progress" id="inspect-progress">
        <div class="inspect-progress-title">
          <div class="spinner" id="inspect-spinner"></div>
          <span>RUNNING INSPECT...</span>
        </div>
        <div class="inspect-log" id="inspect-log"></div>
      </div>

      <!-- Overview -->
      <div id="tab-overview" class="tab-panel">
        <div class="loading">Loading...</div>
      </div>

      <!-- Findings -->
      <div id="tab-findings" class="tab-panel" style="display:none">
        <div class="loading">Loading...</div>
      </div>

      <!-- Files -->
      <div id="tab-files" class="tab-panel" style="display:none">
        <div class="loading">Loading...</div>
      </div>

      <!-- Policy -->
      <div id="tab-policy" class="tab-panel" style="display:none">
        <div class="loading">Loading...</div>
      </div>

      <!-- Runs -->
      <div id="tab-runs" class="tab-panel" style="display:none">
        <div class="loading">Loading...</div>
      </div>

      <!-- Trend -->
      <div id="tab-trend" class="tab-panel" style="display:none">
        <div class="loading">Loading...</div>
      </div>
    </main>
  </div>
</div>
`;
}

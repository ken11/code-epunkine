// ─────────────────────────────────────────────
// Dashboard client-side JavaScript
// ─────────────────────────────────────────────

export function getScripts(): string {
  return `
  <script>
    // ── Tab switching ──────────────────────────────
    function switchTab(name) {
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => { p.style.display = 'none'; });
      document.querySelector('[data-tab="' + name + '"]').classList.add('active');
      document.getElementById('tab-' + name).style.display = '';
      if (name === 'runs') loadRuns();
      if (name === 'policy') loadPolicy();
      if (name === 'trend') loadTrend();
    }

    // ── Utilities ────────────────────────────
    function sevColor(s) {
      return { high: 'var(--error)', medium: 'var(--warn)', low: 'var(--ok)', info: 'var(--secondary)' }[s] || 'var(--text-muted)';
    }
    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function fmtNum(n) {
      return n != null ? Number(n).toLocaleString() : '-';
    }

    // ── Data fetching ────────────────────────────
    let dashData = null;
    let activeSevFilter = 'ALL';
    let activeCatFilter = 'ALL CATEGORIES';

    async function loadData() {
      try {
        const res = await fetch('/api/data');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        dashData = await res.json();
        renderOverview(dashData);
        renderFindings(dashData.findings || []);
        renderFiles(dashData);
        if (dashData.createdAt) {
          document.getElementById('scan-date').textContent =
            new Date(dashData.createdAt).toLocaleString();
        }
      } catch (e) {
        ['overview','findings','files'].forEach(tab => {
          document.getElementById('tab-' + tab).innerHTML =
            '<div class="error-banner">⚠ Failed to load data: ' + escapeHtml(e.message) + '</div>';
        });
      }
    }

    async function loadPolicy() {
      const panel = document.getElementById('tab-policy');
      if (panel.dataset.loaded) return;
      try {
        const res = await fetch('/api/policy');
        const text = await res.text();
        if (!text.trim()) {
          panel.innerHTML = '<div class="empty-state"><div class="icon">📄</div><p>No health policy found.<br>Run <code>epunkine init</code> to create one.</p></div>';
        } else {
          panel.innerHTML = \`
            <div class="policy-grid">
              <div class="policy-doc">
                <div class="policy-doc-header">
                  <span class="nav-icon" style="font-family:'Material Symbols Outlined';font-size:16px;color:var(--accent)">gavel</span>
                  <span class="label">Effective Policy Document</span>
                </div>
                <div class="policy-doc-body">
                  <pre>\${escapeHtml(text)}</pre>
                </div>
              </div>
            </div>
          \`;
        }
        panel.dataset.loaded = '1';
      } catch (e) {
        panel.innerHTML = '<div class="error-banner">⚠ Failed to load policy: ' + escapeHtml(e.message) + '</div>';
      }
    }

    async function loadRuns() {
      const panel = document.getElementById('tab-runs');
      panel.innerHTML = '<div class="loading">Loading...</div>';
      try {
        const res = await fetch('/api/logs');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const logs = await res.json();
        renderRuns(logs);
      } catch (e) {
        panel.innerHTML = '<div class="error-banner">⚠ Failed to load runs: ' + escapeHtml(e.message) + '</div>';
      }
    }

    // ── Run Inspect ───────────────────────────────
    let inspectRunning = false;

    async function startInspect() {
      if (inspectRunning) return;
      inspectRunning = true;

      const btn    = document.getElementById('run-inspect-btn');
      const icon   = document.getElementById('run-inspect-icon');
      const label  = document.getElementById('run-inspect-label');
      const prog   = document.getElementById('inspect-progress');
      const logEl  = document.getElementById('inspect-log');
      const spin   = document.getElementById('inspect-spinner');

      btn.disabled = true;
      icon.textContent = '⏳';
      label.textContent = 'RUNNING...';
      prog.classList.add('visible');
      logEl.innerHTML = '';
      spin.style.display = 'block';

      try {
        const res = await fetch('/api/inspect', { method: 'POST' });
        if (!res.ok) throw new Error('HTTP ' + res.status);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const msg = line.slice(6);
              const div = document.createElement('div');
              div.className = 'log-line';
              if (msg === 'DONE') {
                div.className += ' done';
                div.textContent = '✓ Inspection complete';
              } else if (msg.startsWith('ERROR: ')) {
                div.style.color = 'var(--error)';
                div.textContent = '✗ ' + msg.slice(7);
              } else {
                div.textContent = '› ' + msg;
              }
              logEl.appendChild(div);
              logEl.scrollTop = logEl.scrollHeight;
            }
          }
        }

        // Reload
        delete document.getElementById('tab-policy').dataset.loaded;
        await loadData();

      } catch (e) {
        const div = document.createElement('div');
        div.className = 'log-line';
        div.style.color = 'var(--error)';
        div.textContent = '✗ ' + e.message;
        logEl.appendChild(div);
      } finally {
        inspectRunning = false;
        btn.disabled = false;
        icon.textContent = '▶';
        label.textContent = 'RUN INSPECT';
        spin.style.display = 'none';
      }
    }

    // ── Overview rendering ─────────────────────
    function renderOverview(data) {
      const sev      = data.overallSeverity || 'info';
      const score    = data.score ?? 0;
      const findings = data.findings || [];
      const stats    = data.stats || {};
      const high     = findings.filter(f => f.severity === 'high').length;
      const medium   = findings.filter(f => f.severity === 'medium').length;
      const low      = findings.filter(f => f.severity === 'low').length;
      const info     = findings.filter(f => f.severity === 'info').length;

      const verdictText = {
        high:   'Stop. Address critical issues before proceeding.',
        medium: 'Proceed with debt.',
        low:    'Good shape. Minor improvements recommended.',
        info:   'Excellent. Repository is in great health.',
      };
      const ciText = sev === 'high' ? 'CI: WOULD FAIL' : 'CI: PASSING';

      // Category health — derive from findings categories
      const categories = ['Structure','Duplication','Complexity','Abstraction','Workarounds','Testability'];
      const catFindings = {};
      categories.forEach(c => { catFindings[c] = { count: 0, sev: 'info' }; });
      findings.forEach(f => {
        const cat = f.category || '';
        const matched = categories.find(c => cat.toLowerCase().includes(c.toLowerCase()));
        if (matched) {
          catFindings[matched].count++;
          const order = ['high','medium','low','info'];
          if (order.indexOf(f.severity) < order.indexOf(catFindings[matched].sev)) {
            catFindings[matched].sev = f.severity;
          }
        }
      });

      const categoryCards = categories.map(c => {
        const cf = catFindings[c];
        const isHigh = cf.sev === 'high';
        const scoreVal = Math.max(0, 100 - cf.count * 8);
        return \`
          <div class="category-card \${isHigh ? 'sev-high' : ''}">
            <div class="category-card-top">
              <span class="category-name \${isHigh ? 'sev-high' : ''}">\${escapeHtml(c)}</span>
              <span class="category-score \${isHigh ? 'sev-high' : ''}">\${scoreVal}</span>
            </div>
            <div class="category-bar-track">
              <div class="category-bar-fill \${isHigh ? 'sev-high' : ''}" style="width:\${scoreVal}%"></div>
            </div>
            <div class="category-footer">
              <span class="category-sev \${isHigh ? 'sev-high' : ''}">SEV: \${cf.sev.toUpperCase()}</span>
              <span class="category-count">\${cf.count} Finding\${cf.count !== 1 ? 's' : ''}</span>
            </div>
          </div>
        \`;
      }).join('');

      // Top findings (up to 3, sorted by severity)
      const sevOrder = { high: 0, medium: 1, low: 2, info: 3 };
      const topFindings = [...findings]
        .sort((a, b) => (sevOrder[a.severity] ?? 9) - (sevOrder[b.severity] ?? 9))
        .slice(0, 3);

      const priorityItems = topFindings.length === 0
        ? '<div class="empty-state" style="padding:2rem"><p>No findings.</p></div>'
        : topFindings.map(f => \`
          <div class="priority-item">
            <div class="priority-item-top">
              <span class="priority-dot \${escapeHtml(f.severity)}"></span>
              <span class="priority-sev-label \${escapeHtml(f.severity)}">\${escapeHtml(f.severity.toUpperCase())} · \${escapeHtml(f.category || '')}</span>
            </div>
            <div class="priority-title">\${escapeHtml(f.title || '')}</div>
            \${f.files && f.files.length ? '<div class="priority-files">' + f.files.length + ' file' + (f.files.length !== 1 ? 's' : '') + ' affected</div>' : ''}
          </div>
        \`).join('');

      document.getElementById('tab-overview').innerHTML = \`
        <!-- Verdict Card -->
        <div class="verdict-card" style="margin-bottom:1.5rem">
          <div class="verdict-card-header">
            <span class="label">SYSTEM_VERDICT</span>
            <span class="label">ONLINE</span>
          </div>
          <div class="verdict-card-body">
            <div class="health-index-box">
              <div class="health-index-num sev-\${escapeHtml(sev)}">\${score}</div>
              <div class="health-index-label">Health Index</div>
            </div>
            <div class="verdict-meta">
              <div class="verdict-badges">
                <span class="verdict-badge \${escapeHtml(sev)}">\${escapeHtml(sev.toUpperCase())}</span>
                <span class="verdict-prompt">\${escapeHtml(verdictText[sev] || '')}</span>
                <span class="ci-badge">\${ciText}</span>
              </div>
              <div class="verdict-desc">Score: \${score}/100 &nbsp;·&nbsp; \${high} high &nbsp;·&nbsp; \${medium} medium &nbsp;·&nbsp; \${low} low &nbsp;·&nbsp; \${info} info</div>
            </div>
          </div>
        </div>

        <!-- Category Health -->
        <div class="section-header" style="margin-bottom:0.75rem">DIAGNOSTIC_VECTORS</div>
        <div class="category-grid" style="margin-bottom:1.5rem">
          \${categoryCards}
        </div>

        <!-- Priority Queue + Stats -->
        <div class="two-col">
          <div>
            <div class="section-header" style="display:flex;justify-content:space-between;align-items:center">
              <span>PRIORITY_QUEUE</span>
            </div>
            <div class="priority-list">\${priorityItems}</div>
          </div>
          <div>
            <div class="section-header">EXEC_METADATA</div>
            <div class="stat-grid">
              <div class="stat-card">
                <div class="stat-value">\${fmtNum(stats.files)}</div>
                <div class="stat-label">Files Scanned</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">\${fmtNum(stats.totalLines)}</div>
                <div class="stat-label">Lines Analyzed</div>
              </div>
              <div class="stat-card">
                <div class="stat-value high">\${high}</div>
                <div class="stat-label">High Findings</div>
              </div>
              <div class="stat-card">
                <div class="stat-value medium">\${medium}</div>
                <div class="stat-label">Medium Findings</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">\${fmtNum(stats.todoCount)}</div>
                <div class="stat-label">TODO Comments</div>
              </div>
              <div class="stat-card">
                <div class="stat-value">\${stats.duplicateCandidates ?? '-'}</div>
                <div class="stat-label">Dup. Candidates</div>
              </div>
            </div>
          </div>
        </div>
      \`;
    }

    // ── Findings rendering ─────────────────────
    function renderFindings(findings) {
      const panel = document.getElementById('tab-findings');

      const categories = [...new Set(findings.map(f => f.category).filter(Boolean))];
      const high   = findings.filter(f => f.severity === 'high').length;
      const total  = findings.length;

      function render() {
        let filtered = findings;
        if (activeSevFilter !== 'ALL') {
          filtered = filtered.filter(f => f.severity === activeSevFilter.toLowerCase());
        }
        if (activeCatFilter !== 'ALL CATEGORIES') {
          filtered = filtered.filter(f => (f.category || '') === activeCatFilter);
        }

        const catOptions = ['ALL CATEGORIES', ...categories].map(c =>
          \`<option \${c === activeCatFilter ? 'selected' : ''}>\${escapeHtml(c)}</option>\`
        ).join('');

        const sevOptions = ['ALL','HIGH','MED','LOW'].map(s =>
          \`<option \${s === activeSevFilter ? 'selected' : ''}>\${escapeHtml(s)}</option>\`
        ).join('');

        const cards = filtered.map(f => \`
          <div class="finding-row \${escapeHtml(f.severity)}">
            <span class="sev-badge \${escapeHtml(f.severity)}">\${escapeHtml(f.severity.toUpperCase())}</span>
            <span class="finding-row-title">\${escapeHtml(f.title || '')}</span>
            \${f.files && f.files.length ? '<span class="finding-row-file">' + escapeHtml(f.files[0]) + '</span>' : ''}
          </div>
        \`).join('') || '<div class="empty-state"><div class="icon">✓</div><p>No findings in this filter.</p></div>';

        panel.innerHTML = \`
          <div class="findings-toolbar">
            <div class="findings-toolbar-top">
              <span class="findings-title">Active Findings</span>
              <span class="findings-counts">
                <span class="dot" style="background:var(--error);display:inline-block"></span> \${high} Critical
                &nbsp;
                <span class="dot" style="background:var(--secondary);display:inline-block;margin-left:8px"></span> \${total - high} Watch
              </span>
            </div>
            <div class="findings-filter-row">
              <div class="filter-select-wrap">
                <span class="filter-select-label">SEV</span>
                <select class="filter-select" id="sev-filter" onchange="setSevFilter(this.value)">\${sevOptions}</select>
              </div>
              <div class="filter-select-wrap">
                <span class="filter-select-label">CAT</span>
                <select class="filter-select" id="cat-filter" onchange="setCatFilter(this.value)">\${catOptions}</select>
              </div>
            </div>
          </div>
          <div class="findings-list">\${cards}</div>
        \`;
      }

      window.setSevFilter = function(v) {
        activeSevFilter = v;
        render();
      };
      window.setCatFilter = function(v) {
        activeCatFilter = v;
        render();
      };

      render();
    }

    // ── Files rendering ────────────────────────────
    function renderFiles(data) {
      const stats      = data.stats || {};
      const largeFiles = stats.largeFiles || [];
      const panel      = document.getElementById('tab-files');

      // Hotspots: top 3 large files with findings
      const findings = data.findings || [];
      const fileFindings = {};
      findings.forEach(f => {
        (f.files || []).forEach(fp => {
          if (!fileFindings[fp]) fileFindings[fp] = { count: 0, sev: 'info' };
          fileFindings[fp].count++;
          const order = ['high','medium','low','info'];
          if (order.indexOf(f.severity) < order.indexOf(fileFindings[fp].sev)) {
            fileFindings[fp].sev = f.severity;
          }
        });
      });

      const hotspotFiles = Object.entries(fileFindings)
        .sort((a, b) => {
          const order = ['high','medium','low','info'];
          return order.indexOf(a[1].sev) - order.indexOf(b[1].sev);
        })
        .slice(0, 3);

      const hotspotHtml = hotspotFiles.length === 0
        ? '<div class="empty-state" style="padding:1.5rem"><p>No hotspots detected.</p></div>'
        : hotspotFiles.map(([fp, info]) => \`
          <div class="hotspot-card">
            <div class="hotspot-path \${escapeHtml(info.sev)}">\${escapeHtml(fp)}</div>
            <div class="hotspot-tags">
              <span class="hotspot-tag \${escapeHtml(info.sev)}">\${escapeHtml(info.sev.toUpperCase())} RISK</span>
              <span class="hotspot-tag low">\${info.count} FINDING\${info.count !== 1 ? 'S' : ''}</span>
            </div>
          </div>
        \`).join('');

      const tableRows = largeFiles.length === 0
        ? '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--text-muted)">No large files detected.</td></tr>'
        : largeFiles.map(f => {
            const fileSev = fileFindings[f.path]?.sev || 'info';
            return \`
              <tr>
                <td>\${escapeHtml(f.path || '')}</td>
                <td><span class="risk-tag \${escapeHtml(fileSev)}">\${escapeHtml(fileSev.toUpperCase())}</span></td>
                <td class="r">\${fmtNum(f.lines)}</td>
                <td class="r">\${f.size != null ? (f.size / 1024).toFixed(1) + ' KB' : '-'}</td>
                <td class="r">\${(f.todoCount ?? 0) + (f.fixmeCount ?? 0)}</td>
              </tr>
            \`;
          }).join('');

      panel.innerHTML = \`
        <div class="section-header" style="margin-bottom:0.75rem">Critical Hotspots</div>
        <div class="hotspot-grid">\${hotspotHtml}</div>

        <div class="stat-grid" style="margin-bottom:1.5rem">
          <div class="stat-card"><div class="stat-value">\${fmtNum(stats.files)}</div><div class="stat-label">Total Files</div></div>
          <div class="stat-card"><div class="stat-value">\${fmtNum(stats.totalLines)}</div><div class="stat-label">Total Lines</div></div>
          <div class="stat-card"><div class="stat-value">\${fmtNum(stats.todoCount)}</div><div class="stat-label">TODO Comments</div></div>
          <div class="stat-card"><div class="stat-value">\${fmtNum(stats.fixmeCount)}</div><div class="stat-label">FIXME Comments</div></div>
        </div>

        <div class="section-header" style="margin-bottom:0.75rem">File Risk Topology</div>
        <div style="border:1px solid var(--border);overflow-x:auto">
          <table class="data-table">
            <thead><tr>
              <th>File</th>
              <th>Risk</th>
              <th class="r">Lines</th>
              <th class="r">Size</th>
              <th class="r">TODOs/FIXMEs</th>
            </tr></thead>
            <tbody>\${tableRows}</tbody>
          </table>
        </div>
      \`;
    }

    // ── Trend ─────────────────────────────────────
    let trendChartInstance = null;

    async function loadTrend() {
      const panel = document.getElementById('tab-trend');
      panel.innerHTML = '<div class="loading">Loading...</div>';
      try {
        const res = await fetch('/api/logs');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const logs = await res.json();
        renderTrend(logs);
      } catch (e) {
        panel.innerHTML = '<div class="error-banner">⚠ Failed to load trend data: ' + escapeHtml(e.message) + '</div>';
      }
    }

    function renderTrend(logs) {
      const panel = document.getElementById('tab-trend');

      if (!logs || logs.length < 2) {
        panel.innerHTML = '<div class="empty-state"><div class="icon">📈</div><p>Not enough data yet.<br>Run inspect at least twice to see the trend.</p></div>';
        return;
      }

      // Sort in ascending order (graph flows left → right chronologically)
      const sorted = [...logs].reverse();

      const labels  = sorted.map(e => new Date(e.createdAt).toLocaleString());
      const scores  = sorted.map(e => e.score ?? null);
      const colors  = sorted.map(e => ({
        high:   'rgba(255,180,171,1)',
        medium: 'rgba(234,179,8,1)',
        low:    'rgba(74,222,128,1)',
        info:   'rgba(183,200,225,1)',
      }[e.overallSeverity] || 'rgba(183,200,225,1)'));

      // Destroy existing instance
      if (trendChartInstance) {
        trendChartInstance.destroy();
        trendChartInstance = null;
      }

      panel.innerHTML = \`
        <div class="section-header" style="margin-bottom:0.75rem">SCORE_TREND</div>
        <div class="score-chart-wrap">
          <canvas id="score-trend-canvas"></canvas>
        </div>
        <div class="trend-legend">
          <span class="trend-legend-item"><span class="trend-dot" style="background:rgba(255,180,171,1)"></span>High</span>
          <span class="trend-legend-item"><span class="trend-dot" style="background:rgba(234,179,8,1)"></span>Medium</span>
          <span class="trend-legend-item"><span class="trend-dot" style="background:rgba(74,222,128,1)"></span>Low</span>
          <span class="trend-legend-item"><span class="trend-dot" style="background:rgba(183,200,225,1)"></span>Info</span>
        </div>
      \`;

      const ctx = document.getElementById('score-trend-canvas').getContext('2d');
      trendChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [{
            label: 'Health Score',
            data: scores,
            borderColor: 'rgba(255,255,255,0.4)',
            borderWidth: 2,
            pointBackgroundColor: colors,
            pointBorderColor: colors,
            pointRadius: 6,
            pointHoverRadius: 8,
            tension: 0.3,
            fill: false,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          scales: {
            x: {
              ticks: {
                color: 'rgba(142,145,147,1)',
                font: { family: "'Space Grotesk', monospace", size: 11 },
                maxRotation: 30,
              },
              grid: { color: 'rgba(30,41,59,1)' },
              border: { color: 'rgba(30,41,59,1)' },
            },
            y: {
              min: 0,
              max: 100,
              ticks: {
                color: 'rgba(142,145,147,1)',
                font: { family: "'Space Grotesk', monospace", size: 11 },
                stepSize: 20,
              },
              grid: { color: 'rgba(30,41,59,0.8)' },
              border: { color: 'rgba(30,41,59,1)' },
            },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: 'rgba(11,19,38,0.95)',
              borderColor: 'rgba(68,71,73,1)',
              borderWidth: 1,
              titleColor: 'rgba(218,226,253,1)',
              bodyColor: 'rgba(196,199,201,1)',
              titleFont: { family: "'Space Grotesk', monospace", size: 11 },
              bodyFont: { family: "'Space Grotesk', monospace", size: 11 },
              callbacks: {
                label: function(ctx) {
                  const entry = sorted[ctx.dataIndex];
                  const fc = entry.findingCounts || {};
                  return [
                    'Score: ' + (ctx.parsed.y ?? '-'),
                    'Severity: ' + (entry.overallSeverity || '-').toUpperCase(),
                    'H: ' + (fc.high ?? 0) + '  M: ' + (fc.medium ?? 0) + '  L: ' + (fc.low ?? 0),
                  ];
                },
              },
            },
          },
        },
      });
    }

    // ── Runs rendering ─────────────────────────
    function renderRuns(logs) {
      const panel = document.getElementById('tab-runs');

      if (!logs || logs.length === 0) {
        panel.innerHTML = '<div class="empty-state"><div class="icon">📊</div><p>No inspection history yet.<br>Click <strong>RUN INSPECT</strong> to get started.</p></div>';
        return;
      }

      const rows = logs.map((entry, i) => {
        const prev = logs[i + 1];
        let deltaHtml = '';
        if (prev != null) {
          const diff = entry.score - prev.score;
          if (diff > 0)      deltaHtml = \`<span class="score-delta up">▲\${diff}</span>\`;
          else if (diff < 0) deltaHtml = \`<span class="score-delta down">▼\${Math.abs(diff)}</span>\`;
          else               deltaHtml = \`<span class="score-delta same">—</span>\`;
        }
        const sev = entry.overallSeverity || 'info';
        const fc  = entry.findingCounts || {};
        return \`
          <div class="run-row">
            <div class="col-sts"><div class="run-dot"></div></div>
            <div class="col-ts">\${escapeHtml(new Date(entry.createdAt).toLocaleString())}</div>
            <div class="col-sc">
              <span style="color:\${sevColor(sev)};font-weight:700">\${entry.score ?? '-'}</span>
              \${deltaHtml}
            </div>
            <div class="col-sev">
              <span class="sev-badge \${escapeHtml(sev)}">\${escapeHtml(sev.toUpperCase())}</span>
            </div>
            <div class="col-fc">
              <span style="color:var(--error)">\${fc.high ?? 0}</span>
              <span style="color:var(--text-muted)">/</span>
              <span style="color:var(--warn)">\${fc.medium ?? 0}</span>
              <span style="color:var(--text-muted)">/</span>
              <span style="color:var(--ok)">\${fc.low ?? 0}</span>
            </div>
          </div>
        \`;
      }).join('');

      panel.innerHTML = \`
        <div class="section-header" style="margin-bottom:0.75rem">Run History (\${logs.length} runs)</div>
        <div class="runs-table-wrap">
          <div class="runs-table-header">
            <div class="col-sts">STS</div>
            <div class="col-ts">Timestamp</div>
            <div class="col-sc" style="text-align:right">Score</div>
            <div class="col-sev" style="text-align:center">Severity</div>
            <div class="col-fc" style="text-align:center">H / M / L</div>
          </div>
          \${rows}
        </div>
      \`;
    }

    // ── Initialization ────────────────────────────────────
    loadData();
  </script>
`;
}

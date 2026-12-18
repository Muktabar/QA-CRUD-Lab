const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

const formatDate = (value) => {
  if (!value) return 'Never';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? escapeHtml(value) : date.toLocaleString();
};

const link = (url, label) => {
  if (!url) return escapeHtml(label);
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return escapeHtml(label);
    return '<a href="' + escapeHtml(parsed.href) + '">' + escapeHtml(label) + '</a>';
  } catch {
    return escapeHtml(label);
  }
};

const resultLabel = (row) => row.stale && row.status !== 'NOT EXECUTED'
  ? 'STALE (' + row.status + ')' : row.status;

export function generateReadinessHtmlReport(report, options = {}) {
  if (!report || !report.counts || !Array.isArray(report.rows)) {
    throw new TypeError('A readiness report produced by calculateReadinessReport() is required.');
  }

  const projectKey = options.projectKey || 'QACR';
  const title = options.title || 'QA Readiness Report';
  const release = options.release || 'Not specified';
  const generatedAt = options.generatedAt || report.generatedAt || new Date().toISOString();
  const freshnessDays = report.freshnessThresholdDays ?? options.freshnessDays ?? 7;
  const counts = report.counts;
  const resultCounts = {
    passed: report.rows.filter((row) => row.status === 'PASSED').length,
    failed: report.rows.filter((row) => row.status === 'FAILED').length,
    errors: report.rows.filter((row) => row.status === 'ERROR').length,
    missing: report.rows.filter((row) => row.status === 'NOT EXECUTED').length,
  };
  const distributionTotal = Object.values(resultCounts).reduce((sum, value) => sum + value, 0);
  const pct = (value) => distributionTotal ? (value / distributionTotal) * 100 : 0;
  let cursor = 0;
  const segments = [
    ['passed', '#15966a'], ['failed', '#c83d4b'], ['errors', '#d39a28'], ['missing', '#8793a3'],
  ];
  const gradient = segments.map(([key, color]) => {
    const start = cursor;
    cursor += pct(resultCounts[key]);
    return color + ' ' + start + '% ' + cursor + '%';
  }).join(', ');
  const exceptionDetails = (report.exceptionRows || []).map((row) => {
    const exception = (options.exceptions || []).find((item) => item.issueKey === row.key) || {};
    const bugList = (row.bugs || []).map((bug) => link(bug.url, bug.key) + ' — ' + escapeHtml(bug.summary)).join('<br>') || 'No linked open defects';
    return '<tr><td>' + link(row.jiraUrl, row.testId || row.key) + '<br><span class="muted">' + escapeHtml(row.summary) + '</span></td><td>' +
      escapeHtml(exception.reason || 'Reason not supplied') + '</td><td>' + bugList + '</td><td>' +
      escapeHtml(formatDate(exception.createdAt)) + '</td></tr>';
  }).join('');
  const layers = [...new Set(report.rows.map((row) => row.layer || 'Unknown'))].sort();
  const layerOptions = layers.map((layer) => '<option value="' + escapeHtml(layer) + '">' + escapeHtml(layer) + '</option>').join('');
  const evidenceRows = report.rows.map((row) => {
    const stories = (row.stories || []).map((story) =>
      link(story.url, story.key) + '<br><span class="muted">' + escapeHtml(story.summary) + '</span>'
    ).join('<br>') || '—';
    const bugs = (row.bugs || []).map((bug) => link(bug.url, bug.key)).join(', ') || '—';
    const status = row.status || 'NOT EXECUTED';
    const freshness = status === 'NOT EXECUTED' ? 'missing' : row.stale ? 'stale' : 'fresh';
    const searchText = [
      row.testId, row.key, row.summary, row.jiraUrl,
      ...(row.stories || []).flatMap((story) => [story.key, story.summary]),
      ...(row.bugs || []).map((bug) => bug.key),
    ].join(' ');
    return '<tr data-search="' + escapeHtml(searchText.toLowerCase()) + '" data-layer="' + escapeHtml(row.layer || 'Unknown') +
      '" data-status="' + escapeHtml(status) + '" data-freshness="' + freshness + '" data-executed="' +
      escapeHtml(row.executedAt || '') + '" data-bug-count="' + (row.bugs || []).length + '"><td>' +
      stories + '</td><td>' + link(row.jiraUrl, row.testId || row.key) + '<br><span class="muted">' + escapeHtml(row.summary) +
      '</span></td><td>' + escapeHtml(row.layer || 'Unknown') + '</td><td><span class="pill ' +
      (row.stale ? 'amber' : status === 'PASSED' ? 'green' : status === 'FAILED' || status === 'ERROR' ? 'red' : 'grey') +
      '">' + escapeHtml(resultLabel(row)) + '</span></td><td>' + escapeHtml(formatDate(row.executedAt)) +
      '</td><td>' + bugs + '</td></tr>';
  }).join('');
  const readiness = report.readiness || 'UNKNOWN';
  const statusClass = readiness === 'READY' ? 'good' : 'warning';
  const latest = report.latestWorkflow;
  const workflowBlock = latest ? '<div class="meta-grid"><div><span>Workflow</span><b>' +
    escapeHtml(latest.workflowName || latest.workflowType || 'Unknown') + '</b></div><div><span>Workflow result</span><b>' +
    escapeHtml(latest.workflowStatus || 'Unknown') + '</b></div><div><span>Started</span><b>' +
    escapeHtml(formatDate(latest.startedAt)) + '</b></div></div><p class="links">' +
    (latest.reportUrl ? link(latest.reportUrl, 'Playwright HTML report') : '') + ' ' +
    (latest.runUrl ? link(latest.runUrl, 'GitHub Actions run') : '') + '</p>'
    : '<p class="muted">No eligible TEST workflow execution has been recorded.</p>';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light"><title>${escapeHtml(title)} · ${escapeHtml(projectKey)}</title>
<style>
:root{--ink:#172033;--muted:#647084;--line:#e2e7ef;--canvas:#f3f5f8;--blue:#2867c7;--green:#15966a;--red:#c83d4b;--amber:#a96812}
*{box-sizing:border-box}body{margin:0;background:var(--canvas);color:var(--ink);font:14px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
.page{max-width:1120px;margin:32px auto;padding:0 24px 48px}.top{display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid var(--line);padding-bottom:18px}
.brand{font-weight:750;letter-spacing:.03em}.tag{font-size:11px;font-weight:700;color:var(--blue);background:#e9f1ff;padding:5px 9px;border-radius:999px}
h1{font-size:30px;line-height:1.15;letter-spacing:-.03em;margin:28px 0 6px}h2{font-size:17px;margin:0 0 14px}p{margin:0}.muted{color:var(--muted);font-size:12px}
.meta{display:flex;flex-wrap:wrap;gap:8px 22px;margin-top:14px;color:var(--muted);font-size:12px}
.status{margin:24px 0;padding:18px 20px;border:1px solid #efd6a9;border-left:5px solid var(--amber);border-radius:10px;background:#fff8eb}
.status.good{border-color:#b9e3d2;border-left-color:var(--green);background:#effaf5}.status strong{font-size:19px}.status p{margin-top:7px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.metric,.panel{background:#fff;border:1px solid var(--line);border-radius:10px}
.metric{padding:15px;min-height:96px}.metric span{display:block;color:var(--muted);font-size:12px;font-weight:650}.metric b{display:block;font-size:29px;letter-spacing:-.04em;margin-top:5px}
.section{margin-top:28px}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.panel{padding:20px}
.distribution{display:flex;align-items:center;gap:25px;min-height:160px}.donut{width:142px;height:142px;border-radius:50%;flex:none;background:conic-gradient(${gradient});display:grid;place-items:center}
.hole{width:94px;height:94px;border-radius:50%;background:#fff;display:grid;place-content:center;text-align:center}.hole b{font-size:27px;line-height:1.1}.hole span{font-size:11px;color:var(--muted)}
.legend{display:grid;gap:8px;font-size:12px;color:var(--muted)}.legend span{display:flex;align-items:center;gap:8px}.dot{width:9px;height:9px;border-radius:50%}
table{width:100%;border-collapse:collapse;min-width:650px;font-size:12px}th,td{text-align:left;vertical-align:top;padding:10px;border-bottom:1px solid var(--line)}th{background:#f8f9fb;color:var(--muted);font-weight:700}.sort-button{border:0;background:transparent;color:inherit;font:inherit;font-weight:700;padding:0;cursor:pointer;text-align:left}.sort-button:hover{color:var(--blue)}.sort-button[aria-sort="ascending"]::after{content:" ↑"}.sort-button[aria-sort="descending"]::after{content:" ↓"}
.table-wrap{overflow-x:auto}.evidence-filters{display:grid;grid-template-columns:minmax(220px,2fr) repeat(3,minmax(135px,1fr)) auto;gap:10px;align-items:end;margin-bottom:14px}
.filter-field{display:grid;gap:5px;color:var(--muted);font-size:11px;font-weight:700}.filter-field input,.filter-field select{width:100%;min-width:0;height:38px;padding:0 10px;border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--ink);font:inherit;font-size:12px}
.reset-filters{height:38px;padding:0 12px;border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--blue);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.reset-filters:hover{background:#f5f8ff}
.filter-summary{margin:0 0 8px;color:var(--muted);font-size:11px}.no-results{text-align:center;color:var(--muted);padding:22px}
@media(max-width:850px){.evidence-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.filter-field:first-child{grid-column:1/-1}}
@media(max-width:430px){.evidence-filters{grid-template-columns:1fr}.filter-field:first-child{grid-column:auto}}
.pill{display:inline-block;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:700}.green{color:#08744e;background:#e5f6ef}.red{color:#a52b39;background:#fdebed}.amber{color:#89530d;background:#ffedc9}.grey{color:#586476;background:#edf0f4}
.meta-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.meta-grid div{background:#f8f9fb;padding:12px;border-radius:8px}.meta-grid span{display:block;color:var(--muted);font-size:11px}.meta-grid b{display:block;margin-top:4px}
a{color:var(--blue);text-decoration:none}a:hover{text-decoration:underline}.links{display:flex;gap:18px;margin-top:14px}
ul{margin:0;padding-left:20px}.foot{border-top:1px solid var(--line);margin-top:28px;padding-top:14px;color:var(--muted);font-size:11px}
@media(max-width:720px){.page{margin:18px auto;padding:0 14px 32px}h1{font-size:25px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.two{grid-template-columns:1fr}}
@media(max-width:430px){.distribution{flex-direction:column;align-items:flex-start}.meta-grid{grid-template-columns:1fr}.metric{padding:12px}}
@media print{body{background:#fff}.page{max-width:none;margin:0;padding:0}.metric,.panel,.status{break-inside:avoid}a{color:inherit}}
</style></head><body><main class="page">
<header class="top"><div class="brand">QA-CRUD-LAB <span class="muted">/ QUALITY ENGINEERING</span></div><span class="tag">WORKFLOW EXECUTION REPORT</span></header>
<h1>${escapeHtml(title)}</h1><p class="muted">Release evidence report for project ${escapeHtml(projectKey)}.</p>
<div class="meta"><span><b>Project:</b> ${escapeHtml(projectKey)}</span><span><b>Release:</b> ${escapeHtml(release)}</span><span><b>Generated:</b> ${escapeHtml(formatDate(generatedAt))}</span><span><b>Freshness:</b> ${escapeHtml(freshnessDays)} days</span></div>
<section class="status ${statusClass}"><strong>${escapeHtml(readiness)}${report.exceptionCount ? ' WITH EXCEPTIONS' : ''}</strong>
<p>Evaluated Test Cases require passing TEST evidence within the configured freshness window. Failed, errored, missing or stale evidence prevents READY. ${escapeHtml(report.exceptionCount || 0)} manually excepted Test Cases are excluded from this calculation and should be reviewed before sign-off.</p></section>
<section class="section"><h2>Quality overview</h2><div class="grid">
<div class="metric"><span>Fresh passed</span><b>${counts.passed ?? 0}</b></div><div class="metric"><span>Failed</span><b>${counts.failed ?? 0}</b></div><div class="metric"><span>Errors</span><b>${counts.errors ?? 0}</b></div>
<div class="metric"><span>Missing</span><b>${counts.missing ?? 0}</b></div><div class="metric"><span>Stale</span><b>${counts.stale ?? 0}</b></div><div class="metric"><span>Distinct open Bugs</span><b>${counts.openBugLinks ?? 0}</b></div>
</div><p class="muted" style="margin-top:10px">Freshness can overlap with execution outcomes. Open Bug links are informational and do not automatically block readiness.</p></section>
<section class="section two"><article class="panel"><h2>Execution distribution</h2><div class="distribution"><div class="donut"><div class="hole"><b>${distributionTotal}</b><span>test cases</span></div></div><div class="legend">
${segments.map(([key,color]) => '<span><i class="dot" style="background:'+color+'"></i>'+({passed:'Passed',failed:'Failed',errors:'Errors',missing:'Not executed'}[key])+' <b>'+resultCounts[key]+' ('+Math.round(pct(resultCounts[key]))+'%)</b></span>').join('')}
</div></div></article><article class="panel"><h2>Test Case exceptions (${report.exceptionCount || 0})</h2>
${report.exceptionCount ? '<p class="muted">Manually excluded Test Cases are listed below with their reasons and related defects.</p>' : '<p class="muted">No active exceptions.</p>'}</article></section>
<section class="section"><h2>Exception details</h2><div class="panel table-wrap"><table><thead><tr><th>Test Case</th><th>Reason</th><th>Related open defects</th><th>Added</th></tr></thead><tbody>
${exceptionDetails || '<tr><td colspan="4">No active exceptions.</td></tr>'}</tbody></table></div></section>
<section class="section"><h2>Latest eligible execution</h2><div class="panel">${workflowBlock}</div></section>
<section class="section"><h2>Test Case evidence</h2><div class="panel">
<div class="evidence-filters" role="search" aria-label="Filter Test Case evidence">
<label class="filter-field">Search Test Cases<input id="evidence-search" type="search" placeholder="Search by Test Case or User Story..." autocomplete="off"></label>
<label class="filter-field">Layer<select id="evidence-layer"><option value="">All layers</option>${layerOptions}</select></label>
<label class="filter-field">Latest result<select id="evidence-status"><option value="">All results</option><option value="PASSED">Passed</option><option value="FAILED">Failed</option><option value="ERROR">Error</option><option value="NOT EXECUTED">Not executed</option></select></label>
<label class="filter-field">Freshness<select id="evidence-freshness"><option value="">All freshness</option><option value="fresh">Fresh</option><option value="stale">Stale</option><option value="missing">Missing</option></select></label>
<button class="reset-filters" id="evidence-reset" type="button">Reset filters</button>
</div>
<p class="filter-summary" id="evidence-count" aria-live="polite">${report.rows.length} of ${report.rows.length} Test Cases shown</p>
<div class="table-wrap"><table><thead><tr><th><button class="sort-button" type="button" data-sort-column="0">User Stories</button></th><th><button class="sort-button" type="button" data-sort-column="1">Test Case</button></th><th><button class="sort-button" type="button" data-sort-column="2">Layer</button></th><th><button class="sort-button" type="button" data-sort-column="3">Latest result</button></th><th><button class="sort-button" type="button" data-sort-column="4">Executed</button></th><th><button class="sort-button" type="button" data-sort-column="5">Open Bugs</button></th></tr></thead><tbody id="evidence-body">
${evidenceRows || '<tr><td colspan="6">No in-scope Test Cases.</td></tr>'}
<tr id="evidence-no-results" class="no-results" hidden><td colspan="6">No Test Cases match the selected filters.</td></tr></tbody></table></div></div></section>
<section class="section"><h2>Scope and methodology</h2><div class="panel"><ul>
<li>Eligible evidence: TEST Smoke, TEST Regression and Single Test workflows.</li><li>Production Smoke and local infrastructure runs are excluded.</li>
<li>Evidence older than ${escapeHtml(freshnessDays)} days is stale.</li><li>Failed, errored, missing or stale evidence prevents READY.</li>
<li>Manually excepted Test Cases are excluded from readiness and reported separately.</li><li>Open Bug links are informational; they do not automatically block readiness.</li>
</ul><p class="muted" style="margin-top:12px">${counts.total ?? report.rows.length} evaluated Test Cases · ${report.exceptionCount || 0} exception-excluded · ${report.excludedCount || 0} opt-in / infrastructure excluded · ${report.supersededCount || 0} superseded excluded</p></div></section>
<footer class="foot">Generated from the shared QA readiness model. This report reflects the supplied evidence at the generation time; it is not an immutable Release Snapshot.</footer>
</main>
<script>
(() => {
  const search = document.getElementById('evidence-search');
  const layer = document.getElementById('evidence-layer');
  const status = document.getElementById('evidence-status');
  const freshness = document.getElementById('evidence-freshness');
  const reset = document.getElementById('evidence-reset');
  const count = document.getElementById('evidence-count');
  const noResults = document.getElementById('evidence-no-results');
  const body = document.getElementById('evidence-body');
  const rows = [...body.querySelectorAll('tr[data-search]')];
  let sortColumn = -1;
  let sortDirection = 'ascending';
  const sortButtons = [...document.querySelectorAll('[data-sort-column]')];
  sortButtons.forEach((button) => button.addEventListener('click', () => {
    const column = Number(button.dataset.sortColumn);
    sortDirection = sortColumn === column && sortDirection === 'ascending' ? 'descending' : 'ascending';
    sortColumn = column;
    sortButtons.forEach((item) => item.removeAttribute('aria-sort'));
    button.setAttribute('aria-sort', sortDirection);
    rows.sort((a, b) => {
      let left;
      let right;
      if (column === 4) {
        left = Date.parse(a.dataset.executed || '') || 0;
        right = Date.parse(b.dataset.executed || '') || 0;
      } else if (column === 5) {
        left = Number(a.dataset.bugCount || 0);
        right = Number(b.dataset.bugCount || 0);
      } else {
        left = a.cells[column].textContent.trim().toLocaleLowerCase();
        right = b.cells[column].textContent.trim().toLocaleLowerCase();
      }
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right : String(left).localeCompare(String(right));
      return sortDirection === 'ascending' ? comparison : -comparison;
    });
    rows.forEach((row) => body.insertBefore(row, noResults));
  }));
  const applyFilters = () => {
    const query = search.value.trim().toLocaleLowerCase();
    let visible = 0;
    rows.forEach((row) => {
      const matches = (!query || row.dataset.search.includes(query)) &&
        (!layer.value || row.dataset.layer === layer.value) &&
        (!status.value || row.dataset.status === status.value) &&
        (!freshness.value || row.dataset.freshness === freshness.value);
      row.hidden = !matches;
      if (matches) visible += 1;
    });
    noResults.hidden = visible !== 0;
    count.textContent = visible + ' of ' + rows.length + ' Test Cases shown';
  };
  [search, layer, status, freshness].forEach((control) => {
    control.addEventListener(control === search ? 'input' : 'change', applyFilters);
  });
  reset.addEventListener('click', () => {
    search.value = '';
    layer.value = '';
    status.value = '';
    freshness.value = '';
    applyFilters();
    search.focus();
  });
})();
</script>
</body></html>`;
}

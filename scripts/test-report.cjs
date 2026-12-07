// Runs the tests and writes a dashboard to test-report/index.html.
// Usage: npm run test:report
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'test-report');
const resultsFile = path.join(out, 'results.json');
const coverageFile = path.join(out, 'coverage', 'coverage-summary.json');

// remove old output so a crashed run can never show stale results
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const run = spawnSync('npx', [
    'vitest', 'run', '--reporter=default', '--reporter=json', `--outputFile=${resultsFile}`,
    '--coverage.enabled', `--coverage.reportsDirectory=${path.join(out, 'coverage')}`,
    '--coverage.reporter=json-summary',
], { cwd: root, env: { ...process.env, CI: 'true' }, stdio: 'inherit' });

if (!fs.existsSync(resultsFile)) {
    console.error('Tests did not produce results; no dashboard written.');
    process.exit(1);
}

const results = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
const coverage = fs.existsSync(coverageFile) ? JSON.parse(fs.readFileSync(coverageFile, 'utf8')) : {};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = (s) => s.replace(/\u001b\[[0-9;]*m/g, '');
const label = { passed: 'Passed', failed: 'Failed', pending: 'Skipped', skipped: 'Skipped', todo: 'To do' };

const suites = results.testResults.map((suite) => {
    const groups = {};
    suite.assertionResults.forEach((t) => {
        const key = t.ancestorTitles.join(' › ') || 'General';
        (groups[key] = groups[key] || []).push(t);
    });
    const rows = Object.entries(groups).map(([group, tests]) => `
        <h3>${esc(group)}</h3>
        <ul>${tests.map((t) => `
            <li data-status="${t.status}">
                <span class="badge ${t.status}">${label[t.status] || t.status}</span>
                <span>${esc(t.title)}</span>
                <time>${t.duration != null ? `${Math.round(t.duration)} ms` : ''}</time>
                ${t.failureMessages.length ? `<pre>${esc(plain(t.failureMessages.join('\n')))}</pre>` : ''}
            </li>`).join('')}
        </ul>`).join('');
    // a file that fails to load has no tests, only a message
    const crashed = !suite.assertionResults.length && suite.message ? `<pre>${esc(plain(suite.message))}</pre>` : '';
    return `<section><h2>${esc(path.relative(root, suite.name))}</h2>${crashed}${rows}</section>`;
}).join('');

const files = Object.entries(coverage).filter(([name]) => name !== 'total');
const coverageTable = files.length ? `
    <section><h2>Code coverage</h2>
    <table><tr><th>File</th><th>Lines</th><th>Branches</th><th>Functions</th></tr>
    ${files.map(([name, c]) => `<tr><td>${esc(path.relative(root, name))}</td><td>${c.lines.pct}%</td><td>${c.branches.pct}%</td><td>${c.functions.pct}%</td></tr>`).join('')}
    </table></section>` : '';

const ok = results.success;
const tile = (name, value) => `<div class="tile"><strong>${value}</strong>${name}</div>`;

fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Trading demo tests</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;margin:0 auto;max-width:900px;padding:24px;background:#14141f;color:#eee}
h1{margin:0}h2{font-size:17px;margin:0 0 8px}h3{font-size:13px;color:#aaa;margin:14px 0 4px}
.status{padding:12px 16px;border-radius:10px;margin:16px 0;font-weight:700;background:${ok ? '#1f6f4a' : '#9b2c2c'}}
.tiles{display:flex;gap:10px;flex-wrap:wrap}.tile{flex:1;min-width:110px;background:#1f1f30;border-radius:10px;padding:12px}
.tile strong{display:block;font-size:28px}
section{background:#1f1f30;border-radius:10px;padding:16px;margin-top:16px;overflow-x:auto}
ul{list-style:none;margin:0;padding:0}li{display:flex;flex-wrap:wrap;gap:10px;padding:4px 0;border-top:1px solid #2e2e44}
time{margin-left:auto;color:#888}pre{width:100%;overflow-x:auto;background:#000;padding:10px;font-size:12px}
.badge{font-size:12px;font-weight:700;border-radius:6px;padding:0 8px;min-width:52px;text-align:center}
.passed{background:#1f6f4a}.failed{background:#9b2c2c}.pending,.skipped,.todo{background:#8a6d1d}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:4px 8px;border-top:1px solid #2e2e44}
label{display:block;margin-top:16px}
body.only-problems li[data-status="passed"]{display:none}
</style></head><body>
<h1>Trading demo tests</h1>
<div>Run on ${esc(new Date(results.startTime).toLocaleString())}</div>
<div class="status">${ok ? 'All tests passing' : 'Something is failing'}</div>
<div class="tiles">
${tile('Passed', results.numPassedTests)}${tile('Failed', results.numFailedTests)}${tile('Skipped', results.numPendingTests)}${tile('Total', results.numTotalTests)}
${coverage.total ? tile('Lines covered', `${coverage.total.lines.pct}%`) : ''}
</div>
<label><input type="checkbox" onchange="document.body.classList.toggle('only-problems', this.checked)"> Show only failed and skipped tests</label>
${suites}${coverageTable}
</body></html>`);

console.log(`\nDashboard: ${path.join(out, 'index.html')}`);
process.exit(run.status);

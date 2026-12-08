import { appendFile, lstat, mkdir, readFile, realpath } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { isAbsolute, join, relative, resolve, sep, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyReport } from '../core/index.mjs';
import { reportToHtml, reportToMarkdown } from '../core/export.mjs';
import { writeReport } from '../cli/output.mjs';

const execute = promisify(execFile);
const cliPath = fileURLToPath(new URL('../cli/silentchange.mjs', import.meta.url));
const environment = process.env;
const outputs = {
  status: 'error', 'exit-code': '2', 'report-path': '', 'html-path': '',
  'markdown-path': '', 'artifact-path': '', total: '0', regressions: '0',
  'baseline-drift': '0', errors: '0',
};

function input(name, fallback) {
  const value = environment[name] ?? fallback;
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing required input: ${name.replace('SILENTCHANGE_', '').toLowerCase()}.`);
  if (/[\x00-\x1f\x7f]/.test(value)) throw new Error('Action inputs must not contain control characters.');
  return value;
}

async function withinWorkspace(workspace, value, { directory = false, create = false } = {}) {
  if (isAbsolute(value) || win32.isAbsolute(value) || value.includes('\\')) throw new Error('Action file paths must be repository-relative and use forward slashes.');
  const parts = value.split('/');
  if (parts.some(part => part === '..' || ['.git', '.openai'].includes(part))) throw new Error('Action paths must stay within the checkout and outside repository metadata.');
  const target = resolve(workspace, value);
  const local = relative(workspace, target);
  if (!local || local === '..' || local.startsWith(`..${sep}`) || isAbsolute(local)) throw new Error('Choose a path below the checkout root.');
  let current = workspace;
  const components = local.split(sep);
  for (const [index, part] of components.entries()) {
    current = join(current, part);
    const final = index === components.length - 1;
    let info;
    try { info = await lstat(current); }
    catch (error) {
      if (error.code !== 'ENOENT' || !create) throw new Error(`Required path does not exist: ${value}`);
      await mkdir(current);
      info = await lstat(current);
    }
    if (info.isSymbolicLink()) throw new Error('Action paths must not contain symbolic links.');
    if (!final || directory) {
      if (!info.isDirectory()) throw new Error(`Expected a directory: ${value}`);
    } else if (!info.isFile()) throw new Error(`Expected a file: ${value}`);
  }
  return { absolute: target, local: local.split(sep).join('/') };
}

function printable(message) {
  // Adapter failures and filenames may contain workflow-command syntax.
  return String(message).replace(/::/g, ': :').replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 3000);
}

async function publishOutputs() {
  if (!environment.GITHUB_OUTPUT) throw new Error('GITHUB_OUTPUT is missing; run this script through the composite action.');
  await appendFile(environment.GITHUB_OUTPUT, Object.entries(outputs).map(([name, value]) => `${name}=${value}\n`).join(''));
}

async function main() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 12)) throw new Error('SilentChange requires Node.js 22.12 or later.');
  if (!environment.GITHUB_WORKSPACE || !environment.GITHUB_OUTPUT) throw new Error('GitHub workspace/output environment is missing.');
  const failOnFindings = input('SILENTCHANGE_FAIL_ON_FINDINGS', 'true');
  if (!['true', 'false'].includes(failOnFindings)) throw new Error('fail-on-findings must be true or false.');
  const timeout = input('SILENTCHANGE_TIMEOUT', '5000');
  if (!/^\d+$/.test(timeout) || Number(timeout) < 50 || Number(timeout) > 60000) throw new Error('timeout must be an integer from 50 to 60000 milliseconds.');
  const workspace = await realpath(environment.GITHUB_WORKSPACE);
  const baseline = await withinWorkspace(workspace, input('SILENTCHANGE_BASELINE'));
  const candidate = await withinWorkspace(workspace, input('SILENTCHANGE_CANDIDATE'));
  const contract = await withinWorkspace(workspace, input('SILENTCHANGE_CONTRACT'));
  const reportDirectory = await withinWorkspace(workspace, input('SILENTCHANGE_REPORT_DIRECTORY', 'silentchange-report'), { directory: true, create: true });
  const paths = {
    json: join(reportDirectory.absolute, 'evidence.json'),
    html: join(reportDirectory.absolute, 'report.html'),
    markdown: join(reportDirectory.absolute, 'report.md'),
  };
  for (const path of Object.values(paths)) {
    try { await lstat(path); throw new Error('Report files already exist. Use a new report-directory for each comparison.'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }

  const childEnvironment = { ...environment };
  for (const name of ['GITHUB_OUTPUT', 'GITHUB_ENV', 'GITHUB_PATH', 'GITHUB_STEP_SUMMARY', 'GITHUB_STATE']) delete childEnvironment[name];
  let cliCode = 0;
  let diagnostics = '';
  try {
    const result = await execute(process.execPath, [cliPath, '--baseline', baseline.absolute, '--candidate', candidate.absolute, '--contract', contract.absolute, '--timeout', timeout, '--out', paths.json], {
      cwd: workspace, env: childEnvironment, maxBuffer: 2_000_000,
    });
    diagnostics = result.stderr;
  } catch (error) {
    if (![1, 2].includes(error.code)) throw new Error(`Comparison process failed: ${printable(error.message)}`);
    cliCode = error.code;
    diagnostics = error.stderr ?? '';
  }

  let report;
  try { report = JSON.parse(await readFile(paths.json, 'utf8')); }
  catch { throw new Error(`Comparison produced no valid JSON report. ${printable(diagnostics)}`); }
  const verification = await verifyReport(report);
  if (!verification.valid) throw new Error(`Comparison report failed validation: ${verification.errors.join('; ')}`);
  const summary = report.summary;
  const expectedCode = summary.errors ? 2 : summary.regressions || summary.baselineDrift ? 1 : 0;
  if (cliCode !== expectedCode) throw new Error('Comparison exit status does not agree with its report.');
  outputs['report-path'] = `${reportDirectory.local}/evidence.json`;
  outputs['artifact-path'] = reportDirectory.local;
  outputs.total = String(summary.total);
  outputs.regressions = String(summary.regressions);
  outputs['baseline-drift'] = String(summary.baselineDrift);
  outputs.errors = String(summary.errors);

  await writeReport(paths.html, await reportToHtml(report));
  outputs['html-path'] = `${reportDirectory.local}/report.html`;
  await writeReport(paths.markdown, await reportToMarkdown(report));
  outputs['markdown-path'] = `${reportDirectory.local}/report.md`;
  outputs.status = cliCode === 0 ? 'passed' : cliCode === 1 ? 'findings' : 'error';
  outputs['exit-code'] = String(cliCode);
  await publishOutputs();
  if (environment.GITHUB_STEP_SUMMARY) {
    await appendFile(environment.GITHUB_STEP_SUMMARY, `## SilentChange: ${outputs.status}\n\n| Scenarios | Regressions | Baseline drift | Execution errors |\n| --- | --- | --- | --- |\n| ${summary.total} | ${summary.regressions} | ${summary.baselineDrift} | ${summary.errors} |\n\nJSON, HTML, and Markdown reports are ready for the artifact upload step. Coverage is limited to the contract's scenarios and named expected fields.\n`);
  }
  console.log(`SilentChange: ${summary.total} scenarios; ${summary.regressions} regressions; ${summary.baselineDrift} baseline drift; ${summary.errors} errors.`);
  // The following composite step enforces the result after outputs are saved.
}

async function gate() {
  const code = input('SILENTCHANGE_EXIT_CODE');
  const failOnFindings = input('SILENTCHANGE_FAIL_ON_FINDINGS', 'true');
  if (!['0', '1', '2'].includes(code) || !['true', 'false'].includes(failOnFindings)) throw new Error('The comparison gate received an invalid outcome or failure policy.');
  if (code === '2') {
    console.error('::error::SilentChange encountered an execution error. Review the report artifact.');
    process.exitCode = 1;
  } else if (code === '1' && failOnFindings === 'true') {
    console.error('::error::SilentChange found regressions or baseline drift. Review the report artifact.');
    process.exitCode = 1;
  }
}

const gating = process.argv[2] === '--gate';
(gating ? gate() : main()).catch(async error => {
  outputs.status = 'error';
  outputs['exit-code'] = '2';
  if (!gating) await publishOutputs().catch(() => {});
  console.error(`SilentChange Action: ${printable(error.message)}`);
  process.exitCode = 2;
});

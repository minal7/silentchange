#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { dirname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { FIXTURES, runComparison, runAdapterComparison, validateReport } from '../core/index.mjs';
import { reportToHtml, reportToMarkdown } from '../core/export.mjs';
import { createLocalEvaluator, resolveAdapter } from './adapters.mjs';
import { validateOutputTarget, writeReport } from './output.mjs';
import { readContract } from './contract-file.mjs';
import { initializeProject, inspectProject, validateSetupDirectoryArgument } from './onboarding.mjs';

const HELP = `SilentChange — compare behavior against an independent contract

Usage:
  silentchange init [directory]    Create a starter; defaults to .silentchange.
  silentchange doctor [directory]  Check setup files without executing adapters.
  silentchange --fixture checkout-redesign [options]
  silentchange --baseline path.mjs --candidate path.mjs --contract path.json [options]

Options:
  --fixture <id>       Run an explicitly seeded, controlled fixture.
  --baseline <file>    Trusted local ESM module exporting evaluate(input).
  --candidate <file>   Trusted local ESM module exporting evaluate(input).
  --contract <file>    Frozen JSON business contract; defaults to sample contract for fixtures.
  --format <format>    json (default), markdown, or html.
  --out <file>         Save the report instead of writing to stdout.
  --force              Allow replacing an existing --out file.
  --title <text>       Set the comparison title.
  --timeout <ms>       Per-scenario adapter timeout, 50–60000 ms; default 5000.
  --list              List available controlled fixtures.
  --help              Show this help.
  --version           Print the installed package version.

Exit codes: 0 no failing checks; 1 regressions/baseline drift; 2 invalid input or execution error.

Local adapters execute trusted code with your OS permissions. Fresh child processes
enforce a timeout but are not a security sandbox. Hosted SilentChange never executes uploaded code.
`;

export function parseArgs(argv) {
  const options = { format: 'json', timeout: 5000 };
  if (['init', 'doctor'].includes(argv[0])) {
    if (argv.length === 2 && ['--help', '-h'].includes(argv[1])) return { ...options, help: true };
    if (argv.length > 2) throw new Error(`${argv[0]} accepts one optional directory. Compare options and --force do not apply.`);
    return { ...options, command: argv[0], directory: validateSetupDirectoryArgument(argv[1] ?? '.silentchange') };
  }
  const seen = new Set();
  const valueOptions = new Set(['fixture', 'baseline', 'candidate', 'contract', 'format', 'out', 'title', 'timeout']);
  for (let i = 0; i < argv.length; i += 1) {
    const argument = argv[i] === '-h' ? '--help' : argv[i] === '-v' ? '--version' : argv[i];
    if (seen.has(argument)) throw new Error(`Duplicate option: ${argument}`);
    seen.add(argument);
    if (['--help', '--version', '--list', '--force'].includes(argument)) { options[argument.slice(2)] = true; continue; }
    if (!argument.startsWith('--') || !valueOptions.has(argument.slice(2))) throw new Error(`Unknown argument: ${argument}`);
    const name = argument.slice(2);
    const value = argv[++i];
    if (value === undefined || !value.trim() || value.startsWith('--')) throw new Error(`Missing value for ${argument}.`);
    options[name] = value;
  }
  if (!['json', 'markdown', 'html'].includes(options.format)) throw new Error('--format must be json, markdown, or html.');
  options.timeout = Number(options.timeout);
  if (!Number.isInteger(options.timeout) || options.timeout < 50 || options.timeout > 60_000) throw new Error('--timeout must be an integer between 50 and 60000 milliseconds.');
  if (options.fixture && (options.baseline || options.candidate)) throw new Error('Choose either --fixture or --baseline and --candidate.');
  if ((options.baseline || options.candidate) && !(options.baseline && options.candidate && options.contract)) throw new Error('Local comparisons require --baseline, --candidate, and --contract.');
  if ((options.help || options.version || options.list) && seen.size !== 1) throw new Error('Use --help, --version, or --list on its own.');
  if (options.force && !options.out) throw new Error('--force requires an --out file.');
  if (argv.length && !options.fixture && !options.baseline && !options.help && !options.version && !options.list) throw new Error('Choose --fixture or provide --baseline, --candidate, and --contract.');
  return options;
}

function gitEvidence(filePath) {
  try {
    const cwd = dirname(filePath);
    const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 }).trim().length > 0;
    return { revision, worktreeDirty: dirty };
  } catch { return { revision: null, worktreeDirty: null }; }
}

async function sourceHash(filePath) {
  return createHash('sha256').update(await readFile(filePath)).digest('hex');
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) { process.stdout.write(HELP); return 0; }
  if (options.command === 'init') { process.stdout.write(await initializeProject(options.directory)); return 0; }
  if (options.command === 'doctor') {
    const result = await inspectProject(options.directory);
    process.stdout.write(result.output);
    return result.valid ? 0 : 2;
  }
  if (options.version) {
    const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
    process.stdout.write(`${version}\n`);
    return 0;
  }
  if (options.list) {
    for (const fixture of FIXTURES) process.stdout.write(`${fixture.id}\t${fixture.title ?? fixture.name ?? fixture.description}\n`);
    return 0;
  }
  if (!options.fixture && !options.baseline) { process.stdout.write(HELP); return 0; }
  const contract = await readContract(options.contract);
  const outputOptions = { force: options.force, protectedPaths: [options.baseline, options.candidate, options.contract].filter(Boolean) };
  if (options.out) await validateOutputTarget(options.out, outputOptions);
  let report;
  if (options.fixture) {
    report = await runComparison({ fixtureId: options.fixture, contract });
    if (options.title) report = { ...report, title: options.title };
  } else {
    const baselinePath = await resolveAdapter(options.baseline);
    const candidatePath = await resolveAdapter(options.candidate);
    const baselineSha256 = await sourceHash(baselinePath);
    const candidateSha256 = await sourceHash(candidatePath);
    report = await runAdapterComparison({
      contract,
      baseline: { label: basename(baselinePath), evaluate: createLocalEvaluator(baselinePath, options.timeout) },
      candidate: { label: basename(candidatePath), evaluate: createLocalEvaluator(candidatePath, options.timeout) },
      title: options.title ?? `${basename(baselinePath)} → ${basename(candidatePath)}`,
      provenance: {
        kind: 'local-adapter',
        description: 'Trusted local adapters executed in fresh child processes against an independent, frozen contract.',
        baselineFile: basename(baselinePath), candidateFile: basename(candidatePath),
        baselineSha256, candidateSha256,
        baselineGit: gitEvidence(baselinePath), candidateGit: gitEvidence(candidatePath),
        timeoutMs: options.timeout,
        isolation: 'Fresh process per scenario; timeout enforcement, not a security sandbox.',
        sourceScope: 'Adapter entry files are hashed before and after execution. Imported dependency trees are not snapshotted.',
      },
    });
    if (await sourceHash(baselinePath) !== baselineSha256 || await sourceHash(candidatePath) !== candidateSha256) {
      throw new Error('An adapter entry file changed during the comparison. Results were not exported; retry against stable source files.');
    }
  }
  const validation = validateReport(report);
  if (!validation.valid) throw new Error(`Comparison produced invalid evidence: ${validation.errors.join('; ')}`);
  const output = options.format === 'html' ? await reportToHtml(report) : options.format === 'markdown' ? await reportToMarkdown(report) : JSON.stringify(report, null, 2) + '\n';
  if (options.out) {
    const target = await writeReport(options.out, output, outputOptions);
    process.stderr.write(`Saved ${target}\n`);
  } else process.stdout.write(output);
  const s = report.summary;
  process.stderr.write(`${s.total} ${s.total === 1 ? 'scenario' : 'scenarios'} · ${s.passed} passed · ${s.regressions} ${s.regressions === 1 ? 'regression' : 'regressions'} · ${s.baselineDrift} baseline drift · ${s.fixed} fixed · ${s.errors} ${s.errors === 1 ? 'error' : 'errors'}\n`);
  if (s.errors > 0) return 2;
  return s.regressions > 0 || s.baselineDrift > 0 ? 1 : 0;
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  process.stderr.write(`SilentChange: ${error?.message ?? String(error)}\n`);
  process.exitCode = 2;
});

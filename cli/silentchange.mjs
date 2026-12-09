#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { dirname, basename, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { FIXTURES, runComparison, runAdapterComparison, validateReport } from '../core/index.mjs';
import { reportToHtml, reportToMarkdown } from '../core/export.mjs';
import { createLocalEvaluator, resolveAdapter } from './adapters.mjs';
import { validateOutputTarget, writeReport } from './output.mjs';
import { readContract } from './contract-file.mjs';
import { initializeProject, inspectProject, validateSetupDirectoryArgument } from './onboarding.mjs';
import { readProjectConfiguration, readStoreSetup } from './project-config.mjs';
import { readSnapshot } from './snapshots.mjs';

const HELP = `SilentChange — compare behavior against an independent contract

Usage:
  silentchange init [directory] [setup options]
  silentchange run [directory] [report options]  Use saved paths; defaults to .silentchange.
  silentchange doctor [directory]  Check setup files without executing adapters.
  silentchange --fixture checkout-redesign [options]
  silentchange --baseline path.mjs --candidate path.mjs --contract path.json [options]
  silentchange --baseline before.json --candidate after.json --contract contract.json

Setup options:
  --preset <name>      retail (default), digital, subscription, or custom.
  --currency <code>    ISO currency code; defaults to USD. Money uses integer minor units.
  --store-name <name>  Name the starter contract; defaults to My store.
  --mode <mode>        adapter (default) or snapshot (JSON observations; no code execution).
  --config <file>      Read store setup JSON; explicit setup flags override its values.

Options:
  --fixture <id>       Run an explicitly seeded, controlled fixture.
  --baseline <file>    Trusted ESM adapter or a .json observations snapshot.
  --candidate <file>   Trusted ESM adapter or a .json observations snapshot.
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
  if (['init', 'doctor', 'run'].includes(argv[0])) {
    if (argv.length === 2 && ['--help', '-h'].includes(argv[1])) return { ...options, help: true };
    options.command = argv[0];
    if (options.command === 'doctor') {
      if (argv.length > 2) throw new Error('doctor accepts one optional directory. Compare options and --force do not apply.');
      return { ...options, directory: validateSetupDirectoryArgument(argv[1] ?? '.silentchange') };
    }
    if (options.command === 'init') {
      const setupOptions = { preset: 'preset', currency: 'currency', 'store-name': 'storeName', mode: 'mode', config: 'config' };
      const overrides = {};
      const seen = new Set();
      let directory;
      let config;
      for (let index = 1; index < argv.length; index += 1) {
        const argument = argv[index];
        if (!argument.startsWith('-')) {
          if (directory !== undefined) throw new Error('init accepts only one directory.');
          directory = validateSetupDirectoryArgument(argument);
          continue;
        }
        const name = argument.slice(2);
        if (!argument.startsWith('--') || !Object.hasOwn(setupOptions, name)) throw new Error(`Unknown init option: ${argument}.`);
        if (seen.has(name)) throw new Error(`Duplicate option: ${argument}`);
        seen.add(name);
        const value = argv[++index];
        if (value === undefined || !value.trim() || value.startsWith('--')) throw new Error(`Missing value for ${argument}.`);
        if (name === 'config') config = value;
        else overrides[setupOptions[name]] = value;
      }
      return { ...options, directory: validateSetupDirectoryArgument(directory ?? '.silentchange'), setupOverrides: overrides, setupConfig: config };
    }
    argv = argv.slice(1);
    options.directory = validateSetupDirectoryArgument(argv.length && !argv[0].startsWith('-') ? argv.shift() : '.silentchange');
  }
  const seen = new Set();
  const valueOptions = new Set(options.command === 'run' ? ['format', 'out', 'title', 'timeout'] : ['fixture', 'baseline', 'candidate', 'contract', 'format', 'out', 'title', 'timeout']);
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
  if (options.command === 'run') options.timeoutSpecified = seen.has('--timeout');
  if (!Number.isInteger(options.timeout) || options.timeout < 50 || options.timeout > 60_000) throw new Error('--timeout must be an integer between 50 and 60000 milliseconds.');
  if (options.fixture && (options.baseline || options.candidate)) throw new Error('Choose either --fixture or --baseline and --candidate.');
  if ((options.baseline || options.candidate) && !(options.baseline && options.candidate && options.contract)) throw new Error('Local comparisons require --baseline, --candidate, and --contract.');
  if ((options.help || options.version || options.list) && seen.size !== 1) throw new Error('Use --help, --version, or --list on its own.');
  if (options.force && !options.out) throw new Error('--force requires an --out file.');
  if (options.command === 'run' && (options.version || options.list || options.help)) throw new Error('Use --help, --version, or --list on its own.');
  if (argv.length && options.command !== 'run' && !options.fixture && !options.baseline && !options.help && !options.version && !options.list) throw new Error('Choose --fixture or provide --baseline, --candidate, and --contract.');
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
  let options = parseArgs(process.argv.slice(2));
  if (options.help) { process.stdout.write(HELP); return 0; }
  if (options.command === 'init') {
    const setup = await readStoreSetup(options.setupConfig, options.setupOverrides);
    process.stdout.write(await initializeProject(options.directory, setup));
    return 0;
  }
  if (options.command === 'doctor') {
    const result = await inspectProject(options.directory);
    process.stdout.write(result.output);
    return result.valid ? 0 : 2;
  }
  if (options.command === 'run') {
    const config = await readProjectConfiguration(options.directory);
    options = { ...config, ...options, timeout: options.timeoutSpecified ? options.timeout : config.timeout };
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
  const outputOptions = { force: options.force, protectedPaths: [options.baseline, options.candidate, options.contract, options.configPath].filter(Boolean) };
  if (options.out) await validateOutputTarget(options.out, outputOptions);
  let report;
  if (options.fixture) {
    report = await runComparison({ fixtureId: options.fixture, contract });
    if (options.title) report = { ...report, title: options.title };
  } else {
    const baselinePath = await resolveAdapter(options.baseline);
    const candidatePath = await resolveAdapter(options.candidate);
    const snapshotBaseline = extname(baselinePath).toLowerCase() === '.json';
    const snapshotCandidate = extname(candidatePath).toLowerCase() === '.json';
    const baselineSnapshot = snapshotBaseline ? await readSnapshot(baselinePath) : null;
    const candidateSnapshot = snapshotCandidate ? await readSnapshot(candidatePath) : null;
    const baselineEvaluation = baselineSnapshot?.evaluate ?? createLocalEvaluator(baselinePath, options.timeout);
    const candidateEvaluation = candidateSnapshot?.evaluate ?? createLocalEvaluator(candidatePath, options.timeout);
    const baselineSha256 = baselineSnapshot?.sha256 ?? await sourceHash(baselinePath);
    const candidateSha256 = candidateSnapshot?.sha256 ?? await sourceHash(candidatePath);
    report = await runAdapterComparison({
      contract,
      baseline: { label: basename(baselinePath), evaluate: baselineEvaluation },
      candidate: { label: basename(candidatePath), evaluate: candidateEvaluation },
      title: options.title ?? `${basename(baselinePath)} → ${basename(candidatePath)}`,
      provenance: {
        kind: snapshotBaseline && snapshotCandidate ? 'json-snapshot' : 'local-adapter',
        description: snapshotBaseline && snapshotCandidate
          ? 'User-supplied JSON observations compared against an independent, frozen contract. No application code was executed; the original capture is not authenticated.'
          : 'Trusted local adapters and/or supplied JSON observations compared against an independent, frozen contract. Snapshot inputs do not execute application code.',
        baselineFile: basename(baselinePath), candidateFile: basename(candidatePath),
        baselineSha256, candidateSha256,
        baselineGit: gitEvidence(baselinePath), candidateGit: gitEvidence(candidatePath),
        inputModes: { baseline: snapshotBaseline ? 'json-snapshot' : 'local-adapter', candidate: snapshotCandidate ? 'json-snapshot' : 'local-adapter' },
        timeoutMs: options.timeout,
        isolation: snapshotBaseline && snapshotCandidate ? 'JSON data only; no application code execution.' : 'Fresh process per adapter scenario; timeout enforcement, not a security sandbox. JSON snapshots do not execute code.',
        sourceScope: 'Adapter entry files and snapshot files are hashed before and after comparison. Imported dependency trees and original snapshot capture are not authenticated.',
      },
    });
    if (await sourceHash(baselinePath) !== baselineSha256 || await sourceHash(candidatePath) !== candidateSha256) {
      throw new Error('A comparison input file changed during the comparison. Results were not exported; retry against stable source files.');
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

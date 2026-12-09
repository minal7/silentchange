import { mkdir, stat, writeFile } from 'node:fs/promises';
import { basename, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStoreContract, normalizeStoreSetup, STORE_PRESETS } from '../core/store-presets.mjs';
import { readContract } from './contract-file.mjs';
import { readProjectConfiguration } from './project-config.mjs';
import { readSnapshot } from './snapshots.mjs';
import { starterAdapterSource, starterSnapshot } from './starter-examples.mjs';

function shellQuote(value) {
  return /^[a-zA-Z0-9_./:@+-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`;
}

function displayPath(path) {
  return relative(process.cwd(), path) || '.';
}

function compareCommand(directory, setup, passing = false) {
  const cli = displayPath(fileURLToPath(new URL('./silentchange.mjs', import.meta.url)));
  const extension = setup.mode === 'snapshot' ? 'json' : 'mjs';
  if (!passing) return ['node', cli, 'run', directory, '--format', 'html', '--out', join(directory, 'reports', 'regression.html')].map(shellQuote).join(' ');
  return ['node', cli, '--baseline', join(directory, `baseline.${extension}`),
    '--candidate', join(directory, `baseline.${extension}`),
    '--contract', join(directory, 'contract.json'), '--format', 'html',
    '--out', join(directory, 'reports', passing ? 'passing.html' : 'regression.html')]
    .map(shellQuote).join(' ');
}

function workflowSource(directory, setup) {
  let folder = relative(process.cwd(), directory);
  if (folder === '..' || folder.startsWith(`..${sep}`) || isAbsolute(folder)) folder = basename(directory);
  folder = folder.split(sep).join('/');
  const path = name => JSON.stringify(`${folder}/${name}`);
  const extension = setup.mode === 'snapshot' ? 'json' : 'mjs';
  return `# Review this example, then copy it to .github/workflows/silentchange.yml.
# Paths are relative to the consuming repository root. Adjust nested locations.
# Install your application's dependencies before the comparison if required.
# The starter candidate deliberately fails one check; wire real code before enabling.
name: Business behavior
on:
  pull_request:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  compare:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - name: Compare declared behavior
        id: behavior
        # For a production workflow, pin this release to its reviewed full commit SHA.
        # SilentChange's composite action sets up Node.js 24.
        uses: minal7/silentchange@v0.3.0
        with:
          baseline: ${path(`baseline.${extension}`)}
          candidate: ${path(`candidate.${extension}`)}
          contract: ${path('contract.json')}
          report-directory: silentchange-report
      - name: Preserve evidence even when a check fails
        if: ${'${{'} always() && steps.behavior.outputs.report-path != '' }}
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: silentchange-evidence
          path: ${'${{'} steps.behavior.outputs.artifact-path }}
          if-no-files-found: error
          retention-days: 14
`;
}

function starterReadme(directory, setup, contract) {
  const preset = STORE_PRESETS.find(item => item.id === setup.preset);
  const extension = setup.mode === 'snapshot' ? 'json' : 'mjs';
  return `# Your first SilentChange contract

This folder is a working **controlled example**, not coverage of your application.
Preset: **${preset.name}**. Boundary: **${preset.boundary}**.
It contains ${contract.rules.length} rules and ${contract.scenarios.length} scenarios.
Amounts in the contract are integer ${setup.currency} minor units.

- \`contract.json\`: independent expected outcomes to review with the business owner.
- \`baseline.${extension}\`: a controlled example that meets the promises.
- \`candidate.${extension}\`: a separate example with a deliberate boundary regression.
- \`silentchange.json\`: saved paths and timeout for the one-command \`run\` workflow.
- \`store.json\`: the setup options used to create this starter; changing it does not silently rewrite the contract.
- \`github-action.example.yml\`: a workflow to review after connecting real code.
- \`.gitignore\`: keeps this folder's generated \`reports/\` out of version control.

## Run the controls

From the directory in which you ran \`init\`, run each command separately:

\`\`\`sh
${compareCommand(displayPath(directory), setup)}
\`\`\`

This deliberately exits **1** with at least one regression and saves an HTML
report. It proves that the example mutation is detected.

\`\`\`sh
${compareCommand(displayPath(directory), setup, true)}
\`\`\`

This compares the baseline to itself and exits **0**, with all **${contract.scenarios.length} passed**.
Existing reports are protected; choose another output filename for another run,
or deliberately add \`--force\` after reviewing what will be replaced.

## Connect your application

1. Review the intended promise with the business owner. Edit the contract's
   scenarios and expected fields independently of candidate output.
2. ${setup.mode === 'snapshot' ? 'Replace each snapshot with observed JSON outputs from the corresponding application version. Record one full output per exact input; missing observations are errors. Do not copy expected values into observations.' : 'Replace each adapter with a call into the corresponding application version. Do not point both at the same live implementation for a before/after review.'}
3. Run the real comparison and inspect the input, expected value, and both outputs.
4. Confirm the integration can detect a small, reversible mutation before relying
   on it in CI. Restore the implementation after that check.

The input schema supports carts, returns, and arbitrary \`{kind:"custom",data:{...}}\`
inputs. Cart and return inputs may include a \`context\` object for products,
regions, customer groups, or other fields that your adapter understands.
Only declared expected fields are assertions; a passing example does not establish
application-wide coverage. Adapters are trusted code with your user or runner
permissions. JSON snapshots are supplied observations, not a live store connection.
Shopify, WooCommerce, hosted shops, and custom backends need an adapter or export
that supplies the outcomes you intend to check; no platform API is called for you.

The workflow example expects paths relative to your application's repository
root. If this folder was created outside the current working directory, it
assumes the folder sits at that repository's root; adjust the paths if needed.
It is not activated automatically. Install application dependencies before its
comparison step when required, and pin the SilentChange release to a reviewed
full commit SHA when adopting it in production.
`;
}

export function validateSetupDirectoryArgument(directory) {
  if (typeof directory !== 'string' || !directory.trim() || directory.startsWith('--')) {
    throw new Error('Provide a nonempty directory path. The default is .silentchange.');
  }
  if (/[\u0000-\u001f\u007f]/.test(directory) || directory.includes('${{')) {
    throw new Error('The setup directory must not contain control characters or GitHub expression syntax.');
  }
  return directory;
}

export async function initializeProject(directory, options = {}) {
  const target = resolve(validateSetupDirectoryArgument(directory));
  const setup = normalizeStoreSetup(options);
  const contract = createStoreContract(setup);
  const extension = setup.mode === 'snapshot' ? 'json' : 'mjs';
  const example = candidate => setup.mode === 'snapshot' ? `${JSON.stringify(starterSnapshot(contract, setup, candidate), null, 2)}\n` : starterAdapterSource(setup, candidate);
  const configuration = { schemaVersion: 1, baseline: `baseline.${extension}`, candidate: `candidate.${extension}`, contract: 'contract.json', timeout: 5000 };
  const files = new Map([
    [`baseline.${extension}`, example(false)],
    [`candidate.${extension}`, example(true)],
    ['contract.json', `${JSON.stringify(contract, null, 2)}\n`],
    ['silentchange.json', `${JSON.stringify(configuration, null, 2)}\n`],
    ['store.json', `${JSON.stringify(setup, null, 2)}\n`],
    ['README.md', starterReadme(target, setup, contract)],
    ['github-action.example.yml', workflowSource(target, setup)],
    ['.gitignore', '# Evidence may contain application data.\nreports/\n'],
  ]);
  try { await mkdir(target); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Setup directory already exists: ${target}. Choose a new directory; init never overwrites existing files.`);
    if (error.code === 'ENOENT') throw new Error('The parent directory does not exist. Run init inside your application, or choose a path with an existing parent.');
    throw error;
  }
  try {
    for (const [name, contents] of files) await writeFile(join(target, name), contents, { encoding: 'utf8', flag: 'wx', mode: 0o644 });
  } catch (error) {
    throw new Error(`Starter creation stopped in ${target}: ${error.message}. Inspect the newly created folder before retrying; existing files were not overwritten.`);
  }
  const shown = displayPath(target);
  return `Created ${shown} with ${files.size} starter files.\n\nControlled ${setup.preset} example: ${contract.rules.length} rules, ${contract.scenarios.length} scenarios; ${setup.currency}; ${setup.mode} mode.\nConnect real application outputs before treating this as application coverage.\n\nSee the deliberate regression (exit 1):\n${compareCommand(shown, setup)}\n\nRun the passing control (exit 0):\n${compareCommand(shown, setup, true)}\n\nReview ${join(shown, 'README.md')} for integration and CI steps.\n`;
}

export async function inspectProject(directory) {
  const target = resolve(validateSetupDirectoryArgument(directory));
  const checks = [];
  const check = async (label, inspect) => {
    try { checks.push({ label, passed: true, detail: await inspect() }); }
    catch (error) { checks.push({ label, passed: false, detail: error.message }); }
  };
  await check('Node.js', () => {
    const [major, minor] = process.versions.node.split('.').map(Number);
    if (major < 22 || (major === 22 && minor < 12)) throw new Error(`Found ${process.versions.node}; use Node.js 22.12 or later.`);
    return `${process.versions.node} (22.12 or later required)`;
  });
  let config;
  await check('Project configuration', async () => {
    config = await readProjectConfiguration(target);
    return config.configPath ? displayPath(config.configPath) : 'Legacy starter paths (no saved configuration)';
  });
  config ??= { baseline: join(target, 'baseline.mjs'), candidate: join(target, 'candidate.mjs'), contract: join(target, 'contract.json') };
  let contract;
  await check('Contract', async () => {
    contract = await readContract(config.contract);
    return `${contract.rules.length} ${contract.rules.length === 1 ? 'rule' : 'rules'}, ${contract.scenarios.length} scenarios; valid JSON contract`;
  });
  for (const [label, path] of [['Baseline file', config.baseline], ['Candidate file', config.candidate]]) {
    await check(label, async () => {
      if (!(await stat(path)).isFile()) throw new Error(`${basename(path)} must be a regular file.`);
      if (extname(path).toLowerCase() === '.json') {
        const snapshot = await readSnapshot(path);
        if (contract) for (const scenario of contract.scenarios) snapshot.evaluate(scenario.input);
        return `${displayPath(path)}; ${snapshot.count} unique observations`;
      }
      return displayPath(path);
    });
  }
  const valid = checks.every(item => item.passed);
  return {
    valid,
    output: `SilentChange setup check: ${displayPath(target)}\n\n${checks.map(item => `${item.passed ? 'PASS' : 'FAIL'} ${item.label}: ${item.detail}`).join('\n')}\n\n${valid ? 'Setup files are ready for a comparison.' : 'Fix the failed setup checks, then run doctor again.'}\nNo adapter code was executed. A comparison verifies imports, evaluate(input), and declared behavior.\n`,
  };
}

import { mkdir, stat, writeFile } from 'node:fs/promises';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONTRACT } from '../core/index.mjs';
import { readContract } from './contract-file.mjs';

function shellQuote(value) {
  return /^[a-zA-Z0-9_./:@+-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`;
}

function displayPath(path) {
  return relative(process.cwd(), path) || '.';
}

function compareCommand(directory, passing = false) {
  const cli = displayPath(fileURLToPath(new URL('./silentchange.mjs', import.meta.url)));
  return ['node', cli, '--baseline', join(directory, 'baseline.mjs'),
    '--candidate', join(directory, passing ? 'baseline.mjs' : 'candidate.mjs'),
    '--contract', join(directory, 'contract.json'), '--format', 'html',
    '--out', join(directory, 'reports', passing ? 'passing.html' : 'regression.html')]
    .map(shellQuote).join(' ');
}

function starterContract() {
  const contract = structuredClone(DEFAULT_CONTRACT);
  contract.id = 'shipping-starter';
  contract.name = 'Shipping boundary — starter example';
  contract.description = 'A controlled starter, not coverage of your application. Review the intended rule, then replace both adapters with calls to independently selected application versions.';
  contract.rules = contract.rules.filter(rule => rule.id === 'shipping-threshold');
  contract.scenarios = contract.scenarios.filter(scenario => scenario.ruleId === 'shipping-threshold');
  const above = contract.scenarios.find(scenario => scenario.id === 'ship-above');
  above.name = 'One cent above the threshold';
  above.description = 'A $250.01 order qualifies for free shipping.';
  above.input.subtotalCents = 25001;
  return contract;
}

function adapterSource(candidate = false) {
  return `/**
 * ${candidate ? 'Controlled negative example: the exact $250 threshold deliberately fails.' : 'Controlled baseline example: shipping is free at or above $250.'}
 * Replace this function with a call into your ${candidate ? 'candidate' : 'approved baseline'} application logic.
 * Do not calculate expected values by calling this adapter.
 */
export function evaluate(input) {
  if (input.kind !== 'cart') throw new Error('This starter supports cart inputs only.');
  const shippingCents = input.subtotalCents === 0 || input.subtotalCents ${candidate ? '>' : '>='} 25000 ? 0 : 1500;
  return { shippingCents };
}
`;
}

function workflowSource(directory) {
  let folder = relative(process.cwd(), directory);
  if (folder === '..' || folder.startsWith(`..${sep}`) || isAbsolute(folder)) folder = basename(directory);
  folder = folder.split(sep).join('/');
  const path = name => JSON.stringify(`${folder}/${name}`);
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
        uses: minal7/silentchange@v0.2.0
        with:
          baseline: ${path('baseline.mjs')}
          candidate: ${path('candidate.mjs')}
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

function starterReadme(directory) {
  return `# Your first SilentChange contract

This folder is a working **controlled example**, not coverage of your application.
It checks one promise at three boundaries: shipping costs $15 below $250 and is
free at or above $250. Amounts in the contract are integer cents.

- \`contract.json\`: independently written inputs and expected shipping amounts.
- \`baseline.mjs\`: a standalone example that meets the promise.
- \`candidate.mjs\`: a separate example with a deliberate \`>=\` to \`>\` mutation.
- \`github-action.example.yml\`: a workflow to review after connecting real code.
- \`.gitignore\`: keeps this folder's generated \`reports/\` out of version control.

## Run the controls

From the directory in which you ran \`init\`, run each command separately:

\`\`\`sh
${compareCommand(displayPath(directory))}
\`\`\`

This deliberately exits **1** with **3 scenarios, 2 passed, 1 regression** and
saves an HTML report. It proves that the example mutation is detected.

\`\`\`sh
${compareCommand(displayPath(directory), true)}
\`\`\`

This compares the baseline to itself and exits **0**, with all **3 passed**.
Existing reports are protected; choose another output filename for another run,
or deliberately add \`--force\` after reviewing what will be replaced.

## Connect your application

1. Review the intended promise with the business owner. Edit the contract's
   scenarios and expected fields independently of candidate output.
2. Replace each adapter with a call into the corresponding application version.
   Do not point both at the same live implementation for a before/after review.
3. Run the real comparison and inspect the input, expected value, and both outputs.
4. Confirm the integration can detect a small, reversible mutation before relying
   on it in CI. Restore the implementation after that check.

The current input schema supports carts and returns. Only declared expected
fields are assertions; a passing example does not establish application-wide
coverage. Adapters are trusted code with your user or runner permissions.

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

export async function initializeProject(directory) {
  const target = resolve(validateSetupDirectoryArgument(directory));
  const files = new Map([
    ['baseline.mjs', adapterSource()],
    ['candidate.mjs', adapterSource(true)],
    ['contract.json', `${JSON.stringify(starterContract(), null, 2)}\n`],
    ['README.md', starterReadme(target)],
    ['github-action.example.yml', workflowSource(target)],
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
  return `Created ${shown} with ${files.size} starter files.\n\nControlled example: 1 shipping rule, 3 boundary scenarios.\nConnect real application adapters before treating this as application coverage.\n\nSee the deliberate regression (exit 1):\n${compareCommand(shown)}\n\nRun the passing control (exit 0):\n${compareCommand(shown, true)}\n\nReview ${join(shown, 'README.md')} for integration and CI steps.\n`;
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
  await check('Contract', async () => {
    const contract = await readContract(join(target, 'contract.json'));
    return `${contract.rules.length} ${contract.rules.length === 1 ? 'rule' : 'rules'}, ${contract.scenarios.length} scenarios; valid JSON contract`;
  });
  for (const [label, file] of [['Baseline file', 'baseline.mjs'], ['Candidate file', 'candidate.mjs']]) {
    await check(label, async () => {
      const path = join(target, file);
      if (!(await stat(path)).isFile()) throw new Error(`${file} must be a regular file.`);
      return displayPath(path);
    });
  }
  const valid = checks.every(item => item.passed);
  return {
    valid,
    output: `SilentChange setup check: ${displayPath(target)}\n\n${checks.map(item => `${item.passed ? 'PASS' : 'FAIL'} ${item.label}: ${item.detail}`).join('\n')}\n\n${valid ? 'Setup files are ready for a comparison.' : 'Fix the failed setup checks, then run doctor again.'}\nNo adapter code was executed. A comparison verifies imports, evaluate(input), and declared behavior.\n`,
  };
}

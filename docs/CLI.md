# SilentChange CLI

The CLI runs the same deterministic comparison engine as the browser workspace.
It supports controlled fixtures, trusted local application adapters, and JSON
observations exported from any language or store platform. Saved project settings
make subsequent comparisons a single command. It does not infer business rules,
connect automatically to a live store, or require a model API key.

## Prerequisites

Use Node.js 22.12 or later. From a source checkout or extracted source archive:

```sh
node cli/silentchange.mjs --help
```

The engine and CLI have no runtime package dependencies or install step. The React app's
development and production builds require the installed dependencies.

JSON input files must use valid UTF-8. A single leading UTF-8 byte-order mark
(BOM), as emitted by some editors, is accepted. Malformed bytes are rejected
instead of silently becoming replacement characters in inputs, values, or paths.
Snapshot hashes still cover the exact original file bytes, including a BOM.

### Use the packaged executable

The executable is named `silentchange`. A source checkout can produce a local npm
tarball without publishing anything:

```sh
npm pack --ignore-scripts
npm exec --yes --package ./silentchange-0.3.0.tgz -- silentchange --version
npm exec --yes --package ./silentchange-0.3.0.tgz -- silentchange --fixture safe-refactor
```

Use the actual filename printed by `npm pack` if the package version has changed.
The equivalent `npx` form is `npx --yes --package ./silentchange-0.3.0.tgz silentchange --help`.
These examples use the local tarball and do not assume that a package has been
published under this name on npm. `npm run test:package` verifies a real offline
tarball install, the executable, exit codes, and ESM library imports.

### Downloadable source

The browser app's source download contains the runnable project, locked dependencies
manifest, tests, and documentation inside a `silentchange/` folder. Extract the ZIP,
open a terminal in that folder, and run `npm ci` followed by `npm run dev`.

Maintainers can refresh `public/downloads/silentchange-source.zip` with:

```sh
npm run package:source
```

The packaging script uses Node.js built-ins and an explicit file allowlist. It
excludes installed dependencies, build output, private workspace metadata,
environment files, reports, and the generated archive. Sorted entries and fixed
timestamps make repeat runs reproducible for unchanged inputs with the same
Node.js compression implementation. Packaging is a separate step from building.
Symbolic links in the output path are rejected; packaging failures preserve the
previous archive rather than writing through a link to another location.

## Choose a store starter

The initializer creates a runnable, explicitly synthetic example before you wire
real observations. The lowest-code route uses JSON snapshots:

```sh
node cli/silentchange.mjs init --preset retail --mode snapshot --currency USD --store-name "Example shop"
node cli/silentchange.mjs doctor
node cli/silentchange.mjs run
```

`init`, `doctor`, and `run` accept an optional directory, such as `init checks`
followed by `doctor checks` and `run checks`. The default is `.silentchange`.
When using a separate SilentChange checkout or vendored runtime, invoke that
checkout's CLI path while working in your application directory.

Choose the closest controlled example:

| Preset | Example coverage | Default control |
| --- | --- | --- |
| `retail` (default) | 8 rules, 16 scenarios: shipping, coupons, returns, restocking | Shipping changes at the exact threshold |
| `digital` | 5 rules, 10 scenarios: discounts and refunds; no physical shipping | The final refund day changes eligibility |
| `subscription` | 1 rule, 3 custom scenarios: active, cancelled, and trial subscriptions | A cancelled subscription is charged |
| `custom` | 1 rule, 3 custom scenarios: out of stock, exact stock, and surplus stock | Exact available stock is rejected |

Default presets produce one regression. Policy overrides can cause the deliberate
mutation to affect more than one scenario. The passing control must still pass.
Presets are examples to review, not a claim that a platform's real rules are covered.

`--mode adapter` is the default and creates self-contained ESM adapters;
`--mode snapshot` creates JSON observation files with no application-code execution.
The mode can later be changed by editing the saved input paths.

`init` writes eight files into a **new** folder:

| File | Purpose |
| --- | --- |
| `contract.json` | Independent expected outcomes for the selected preset |
| `baseline.json` or `baseline.mjs` | A controlled example that meets the promises |
| `candidate.json` or `candidate.mjs` | A deliberately changed example that violates a promise |
| `silentchange.json` | Saved baseline, candidate, contract paths, and timeout for `run` |
| `store.json` | The name, preset, currency, mode, and policy used to initialize the folder |
| `README.md` | Commands, expected outcomes, and steps for replacing the examples with real logic |
| `github-action.example.yml` | An inactive workflow example to review and copy after integration |
| `.gitignore` | Keeps the starter's generated `reports/` directory out of version control |

For the snapshot starter above, run its controls separately:

```sh
# Negative control: exits 1, with 15 passed and 1 regression for default retail.
node cli/silentchange.mjs run --format html --out .silentchange/reports/regression.html
```

```sh
# Positive control: exits 0, with all 16 default retail scenarios passed.
node cli/silentchange.mjs --baseline .silentchange/baseline.json --candidate .silentchange/baseline.json --contract .silentchange/contract.json --format html --out .silentchange/reports/passing.html
```

The generated commands use POSIX shell quoting so spaces and literal shell
characters in folder names remain part of the path. On Windows, invoke the same
options using your shell's quoting rules.

`init` never overwrites an existing directory, file, or symbolic link, including
an empty directory. It has no `--force` option. The parent directory must already
exist. If a write fails after creating the new folder, it reports the error and
leaves the partial folder for inspection; it does not delete files during cleanup.

`doctor` validates the Node.js version, saved configuration, JSON contract, and
both input files. For snapshots it validates the observation schema and that every
contract input has an observation. It exits **0** when these checks pass and **2**
when a check fails. It **does not execute or import adapters**: a comparison must
still verify their imports, `evaluate(input)` exports, and behavior. A passing
preflight or starter does not establish coverage of your application.

Replace the baseline and candidate implementations with calls to the actual
versions you intend to compare, review expected values independently, and verify
that a deliberate reversible mutation is detected. The generated GitHub workflow
uses `minal7/silentchange@v0.3.0`; review that release and pin its full commit SHA
when adopting it in production. The composite action sets up Node.js 24. Install
your application's dependencies before the action when required.

### Store settings and saved project paths

For store-specific terms, save a small JSON setup file:

```json
{
  "schemaVersion": 1,
  "storeName": "Example apparel shop",
  "preset": "retail",
  "currency": "EUR",
  "mode": "snapshot",
  "policy": {
    "freeShippingThresholdCents": 7500,
    "shippingFeeCents": 500,
    "returnWindowDays": 14,
    "restockingFeeBps": 0
  }
}
```

```sh
node cli/silentchange.mjs init checks --config store-settings.json
node cli/silentchange.mjs doctor checks
node cli/silentchange.mjs run checks
```

`--preset`, `--currency`, `--store-name`, and `--mode` override corresponding setup
file fields when supplied. Unknown fields and invalid policies fail before a new
folder is created. Omit a field to use its default; explicit `null` setup values
are errors. `policy` accepts partial overrides of the policy fields shown
in the generated contract; these govern the retail and digital examples. Custom
and subscription examples define their independent promises in scenario data.

Amounts use the currency's **integer minor units**: `7500` means EUR75.00,
JPY7500, or KWD7.500. Existing `*Cents` field names are retained for compatibility;
new custom monetary fields can use `*MinorUnits`. USD is used for old contracts
that omit `currency`. There is no exchange-rate conversion. One contract has one
currency; compare different currencies using separate contracts.

The generated `silentchange.json` contains runtime paths:

```json
{
  "schemaVersion": 1,
  "baseline": "baseline.json",
  "candidate": "candidate.json",
  "contract": "contract.json",
  "timeout": 5000
}
```

Those paths resolve relative to the configuration file, regardless of your
working directory. `run` writes JSON to stdout by default and accepts `--format`,
`--out`, `--title`, `--timeout`, and `--force`. Output paths resolve from your
current working directory. `store.json` records the initializer settings; editing
it **does not silently rewrite a contract or replace previous evidence**. Deliberate
contract changes should be reviewed and assigned a new contract version.

Old starter directories without `silentchange.json` still use `baseline.mjs`,
`candidate.mjs`, and `contract.json` by convention. This fallback applies only
when the configuration entry is absent. A present but unreadable configuration,
including a dangling symbolic link, fails before adapters execute; it cannot
silently select the legacy input paths.

## Controlled fixtures

```sh
npm run compare -- --list
npm run compare -- --fixture checkout-redesign --out checkout.json
npm run compare -- --fixture safe-refactor --out passing.json
```

The checkout-redesign fixture deliberately contains three regressions across a
16-scenario, 8-rule contract and exits **1**. The passing control exits **0**.
These are hand-authored, deterministic samples. They do not represent measured
performance of any AI system.

## Compare local modules

```sh
npm run compare -- \
  --baseline examples/baseline.mjs \
  --candidate examples/candidate.mjs \
  --contract examples/contract.json \
  --title "Shipping boundary review" \
  --out local-review.json
```

Each module exports `evaluate(input)` and returns a finite, plain JSON object:

```js
import { calculateCheckout } from './your-application.mjs';

export async function evaluate(input) {
  if (input.kind !== 'cart') throw new Error('This adapter supports cart scenarios only.');
  const checkout = await calculateCheckout({
    subtotalCents: input.subtotalCents,
    couponCount: input.couponCount ?? 0,
  });
  return {
    shippingCents: checkout.shippingCents,
    discountCents: checkout.discountCents,
    totalCents: checkout.totalCents,
  };
}
```

This is an integration example; supply your own application import and a contract
whose scenarios the adapter supports. The complete working examples are in
`examples/`.

The current input schema accepts:

| Kind | Required fields | Optional fields |
| --- | --- | --- |
| `cart` | `subtotalCents` | `couponCount` (defaults to 0), `context` JSON object |
| `return` | `orderTotalCents`, `daysSinceDelivery` | `context` JSON object |
| `custom` | `data` JSON object | None |

Built-in money values are integer minor units from 0 through 100,000,000. Coupon count is an
integer from 0 through 20, and `daysSinceDelivery` is an integer from 0 through
100,000. Put store-specific cart/return attributes in `context`; unknown top-level
fields are rejected. Custom inputs accept bounded plain JSON, so an adapter can
check inventory, subscription renewal, tax treatment, customer tiers, or other
observable outcomes. Rules can use shipping, returns, discounts, or custom
categories. The example policy evaluator handles cart/return only; custom inputs
need a real adapter or snapshot.

```json
{
  "kind": "custom",
  "data": {
    "sku": "SYNTHETIC-SKU",
    "availableQuantity": 1,
    "requestedQuantity": 1,
    "customerTier": "trade"
  }
}
```

### Use JSON observations from any platform or language

An input filename ending in `.json` selects snapshot mode automatically. Export
one observed output per unique exact input from your approved baseline and
candidate versions, using this format:

```json
{
  "schemaVersion": 1,
  "observations": [
    {
      "input": { "kind": "cart", "subtotalCents": 25000, "couponCount": 0 },
      "output": { "shippingCents": 0, "discountCents": 0, "totalCents": 25000 }
    }
  ]
}
```

```sh
node cli/silentchange.mjs --baseline before.json --candidate after.json --contract contract.json --format html --out review.html
```

The excerpt above illustrates one observation; include every input in your actual
contract. Several rules may refer to the same exact input and check different
output fields; record that input once with its complete output. Object key order
does not matter, but values and the presence of fields do. An omitted
`couponCount` differs from an explicit `couponCount: 0` when matching snapshots.

Duplicate inputs, malformed records, null or non-object outputs, invalid input
shapes, and oversized files fail validation with exit **2**. Missing observations
produce per-scenario error evidence and exit **2**; expected values are never
substituted. Limits are 1–1000 unique observations, 100 KB UTF-8 per output, and
5 MiB per snapshot file. Completed reports must also fit the browser's 5 MiB limit.

Snapshot files execute no application code. Their SHA-256 hashes identify the
supplied data, **not proof that a live store produced it**. Keep capture commands,
version/build identifiers, and relevant environment details alongside your files.
The contract remains independently approved. Do not copy expected fields into
the observations merely to make a check pass.

This route works with a PHP, Ruby, Python, Java, or hosted-store test harness as
long as it can export the input and observed result. Shopify, WooCommerce, and
other hosted platforms still need an appropriate test/export path that maps
their results to your contract fields. SilentChange does not install an app,
request platform credentials, or infer shipping, tax, or refund behavior from a
product catalog export. Use stable test contexts for before/after capture and
avoid irreversible actions such as placing real orders.

You can mix a `.json` snapshot on one side and an ESM adapter on the other. Pure
snapshot reports use `json-snapshot` provenance. Mixed reports retain
`local-adapter` provenance and identify each side in `provenance.inputModes`.

## Write an independent contract

Begin with `examples/contract.json`. Keep the contract outside the application
workspace that the coding agent can edit if you are using it to review agent work.
The runner does not create that filesystem boundary for you.

A scenario excerpt looks like this:

```json
{
  "id": "ship-exact",
  "ruleId": "shipping-threshold",
  "name": "Exactly at the threshold",
  "description": "A $250.00 order qualifies for free shipping.",
  "input": { "kind": "cart", "subtotalCents": 25000, "couponCount": 0 },
  "expected": { "shippingCents": 0 },
  "displayKey": "shippingCents"
}
```

The complete contract also contains its ID, name, positive integer version,
description, policy configuration, rule definitions, and a nonempty scenarios array.
IDs must be unique, scenarios must refer to existing rules, and every rule must
have scenario coverage.

Only the top-level fields named in `expected` are assertions. Their values are
compared exactly, independent of object-key order. Extra fields in an observed
output are retained but do not turn into assertions automatically. If an expected
field contains a nested object or array, that entire value must match.

Write expected values from the intended business promise. Avoid producing them
with the candidate function you are testing: that would allow the implementation
and its supposed specification to share the same error.

## Outcome classification

| Outcome | Meaning | Exit effect |
| --- | --- | --- |
| `pass` | Both versions meet the checked expectations | Does not fail |
| `regression` | Baseline meets them; candidate does not | Exit 1 |
| `fixed` | Candidate meets them; baseline did not | Does not fail |
| `baseline-drift` | Both versions violate the expectations | Exit 1 |
| `error` | Either execution failed or returned malformed output | Exit 2 |

Exit **2** takes precedence over **1** if a report contains both errors and
regressions. Invalid arguments, contract errors, and output-file failures also exit
2. Reports containing execution errors are still exported when possible so the
failure can be inspected.

## Export formats

```sh
npm run compare -- --fixture checkout-redesign --format json --out review.json
npm run compare -- --fixture checkout-redesign --format markdown --out review.md
npm run compare -- --fixture checkout-redesign --format html --out review.html
```

- **JSON:** complete machine-readable evidence, including contract snapshot and
  digest; import it into the browser app.
- **Markdown:** readable review text, scenario outputs, and frozen contract.
- **HTML:** a standalone styled report with expandable evidence. It loads no
  external scripts, fonts, images, or trackers and can be printed from a browser.

Browser imports validate timestamps and reject an imported ID that conflicts
with different saved evidence. The final report, including import metadata, must
fit the size limit before it is saved. Restored workspace reports have their
content fingerprints checked before duplicate filtering and history limits, so
invalid records cannot hide valid history. Markdown exports escape line breaks,
including bare carriage returns, in text used within report formatting.

Without `--out`, the report is written to stdout; status information goes to stderr.
For machine-readable redirection, invoke `node cli/silentchange.mjs` or the installed
`silentchange` executable directly, or use `npm run --silent compare -- ...` so npm
does not add its own script heading to stdout.
Existing output files are protected. Add `--force` to replace one deliberately:

```sh
npm run compare -- --fixture safe-refactor --out passing.json --force
```

## Options

| Option | Purpose |
| --- | --- |
| `--fixture ID` | Execute a controlled fixture |
| `--baseline FILE` | Trusted baseline ESM adapter or `.json` observations |
| `--candidate FILE` | Trusted candidate ESM adapter or `.json` observations |
| `--contract FILE` | Explicit JSON contract; required for adapter/snapshot comparisons |
| `--format json\|markdown\|html` | Output format; defaults to JSON |
| `--out FILE` | Save the report to a file |
| `--force` | Allow replacing an existing output |
| `--title TEXT` | Comparison title |
| `--timeout MILLISECONDS` | Per-scenario local adapter timeout, 50–60000; default 5000 |
| `--list` | List controlled fixtures |
| `--help` | Print usage |
| `--version` | Print the installed package version |

Use either a fixture or a baseline/candidate pair. Supplying a local pair also
requires an explicit contract. The browser sample contract is the default for
fixture runs.

## Execution and provenance

Each local adapter call runs in a fresh child process. Baseline and candidate
receive independent copies of the same scenario input. A timeout, early process
exit, exception, non-finite number, circular value, invalid object, or output above
100 KB UTF-8 is reported as an execution failure. Console output is bounded;
adapter logs are not inserted
into exported reports.

For each scenario, the engine captures and copies the baseline output before
starting the candidate. Programmatic `runAdapterComparison` calls follow the
same order, so a candidate that reuses or mutates a shared output object cannot
rewrite the recorded baseline. The two calls run sequentially; comparisons with
slow asynchronous adapters may take longer than concurrent execution. The CLI's
timeout still applies separately to each adapter call.

Accessor properties, sparse arrays, symbols, and non-enumerable properties are
rejected before JSON serialization can silently change their meaning. Report files
are published atomically, and a report path cannot replace its adapter or contract
input. On POSIX systems, worker process groups are terminated at the end of each
scenario; Windows terminates the direct worker process.

This is **not an untrusted-code sandbox**. Adapters execute with the permissions
and environment of the user running the CLI. They can access files, invoke other
processes, or make network requests. Use trusted code and controlled test services.
The hosted browser application accepts JSON evidence and never executes uploaded
source code.

The report records:

- Baseline and candidate entry filenames and whether each is an adapter or snapshot.
- SHA-256 hashes of those entry files before comparison, checked again afterward.
  Snapshot hashes are computed from the exact bytes that were parsed.
- Actual Git revision when available, plus whether the repository had uncommitted
  changes. A non-Git folder has no invented revision.
- Timeout and process-isolation scope.
- The frozen contract, its SHA-256 digest, scenario inputs, observed outputs,
  mismatched fields, classification, and summary.

Imported dependency trees and external service state are not snapshotted. Pin
dependencies, use stable worktrees, and keep services deterministic when you need
reproducible evidence. A hash identifies content; it does not authenticate the
author or prove that a particular machine ran the comparison.

## Use in CI

Run the CLI against your two trusted adapters and preserve the JSON report as a
build artifact using your CI system. A nonzero exit blocks the job by default.
Review baseline drift explicitly instead of automatically changing expectations.

The included GitHub workflow demonstrates the distinction between a passing
control and a fixture that is expected to fail. It does not publish the application,
open pull requests, or send messages.

For a reusable workflow step with validated paths, three report formats, output
counts, and an explicit failure policy, use [the composite GitHub Action](GITHUB_ACTION.md).

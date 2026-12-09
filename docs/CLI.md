# SilentChange CLI

The CLI runs the same deterministic comparison engine as the browser workspace.
It supports controlled fixtures and trusted local application adapters. It does
not launch a coding agent, automatically inspect a repository, or infer business
rules from source code.

## Prerequisites

Use Node.js 22.12 or later. From a source checkout or extracted source archive:

```sh
node cli/silentchange.mjs --help
```

The engine and CLI have no runtime package dependencies or install step. The React app's
development and production builds require the installed dependencies.

### Use the packaged executable

The executable is named `silentchange`. A source checkout can produce a local npm
tarball without publishing anything:

```sh
npm pack --ignore-scripts
npm exec --yes --package ./silentchange-0.2.0.tgz -- silentchange --version
npm exec --yes --package ./silentchange-0.2.0.tgz -- silentchange --fixture safe-refactor
```

Use the actual filename printed by `npm pack` if the package version has changed.
The equivalent `npx` form is `npx --yes --package ./silentchange-0.2.0.tgz silentchange --help`.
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

## Start with one rule

The initializer creates a small, runnable example that a person or coding agent
can inspect before wiring real application code. From a SilentChange checkout:

```sh
node cli/silentchange.mjs init
node cli/silentchange.mjs doctor
```

Both commands accept one optional directory, such as `init checks` followed by
`doctor checks`. The default is `.silentchange` in the current working directory.
When using a separate SilentChange checkout or vendored runtime, invoke that
checkout's CLI path while working in your application directory.

`init` writes six files into a **new** folder:

| File | Purpose |
| --- | --- |
| `contract.json` | One shipping rule with below, exact, and above-threshold inputs and independently written expected values |
| `baseline.mjs` | A standalone adapter that meets the example promise |
| `candidate.mjs` | A deliberately changed adapter that charges shipping at the exact threshold |
| `README.md` | Commands, expected outcomes, and steps for replacing the examples with real logic |
| `github-action.example.yml` | An inactive workflow example to review and copy after integration |
| `.gitignore` | Keeps the starter's generated `reports/` directory out of version control |

The starter checks three scenarios. Run its controls separately:

```sh
# Negative control: exits 1, saves a report with 2 passed and 1 regression.
node cli/silentchange.mjs --baseline .silentchange/baseline.mjs --candidate .silentchange/candidate.mjs --contract .silentchange/contract.json --format html --out .silentchange/reports/regression.html
```

```sh
# Positive control: exits 0, with all 3 scenarios passed.
node cli/silentchange.mjs --baseline .silentchange/baseline.mjs --candidate .silentchange/baseline.mjs --contract .silentchange/contract.json --format html --out .silentchange/reports/passing.html
```

The generated commands use POSIX shell quoting so spaces and literal shell
characters in folder names remain part of the path. On Windows, invoke the same
options using your shell's quoting rules.

`init` never overwrites an existing directory, file, or symbolic link, including
an empty directory. It has no `--force` option. The parent directory must already
exist. If a write fails after creating the new folder, it reports the error and
leaves the partial folder for inspection; it does not delete files during cleanup.

`doctor` validates the Node.js version, JSON contract, and the presence of both
adapter files. It exits **0** when those checks pass and **2** when a setup check
fails. It **does not execute or import adapters**: a comparison must still verify
their imports, `evaluate(input)` exports, and behavior. Passing preflight or
passing the starter is not evidence that your application's rules are covered.

Replace the baseline and candidate implementations with calls to the actual
versions you intend to compare, review expected values independently, and verify
that a deliberate reversible mutation is detected. The generated GitHub workflow
uses `minal7/silentchange@v0.2.0`; review that release and pin its full commit SHA
when adopting it in production. The composite action sets up Node.js 24. Install
your application's dependencies before the action when required.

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
| `cart` | `subtotalCents` | `couponCount` (defaults to 0) |
| `return` | `orderTotalCents`, `daysSinceDelivery` | None |

Money values are integer cents from 0 through 100,000,000. Coupon count is an
integer from 0 through 20, and `daysSinceDelivery` is an integer from 0 through
100,000. The contract's input validator rejects unknown fields. The v1 UI groups
rules under shipping, returns, or discounts.
Other domains require an explicit schema extension.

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
| `--baseline FILE` | Trusted baseline ESM adapter |
| `--candidate FILE` | Trusted candidate ESM adapter |
| `--contract FILE` | Explicit JSON contract; required for local adapters |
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
exit, exception, non-finite number, circular value, or invalid object is reported
as an execution failure. Console output is bounded; adapter logs are not inserted
into exported reports.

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

- Baseline and candidate entry filenames.
- SHA-256 hashes of those entry files before execution, checked again afterward.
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

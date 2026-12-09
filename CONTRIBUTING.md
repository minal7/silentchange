# Contributing to SilentChange

A contribution should make a behavior claim easier to inspect and reproduce. Small, well-explained improvements are especially useful during the public beta.

## Set up the project

Use **Node.js 22.12 or later**. The core and CLI have no runtime package dependencies, so you can check the examples immediately:

```sh
node cli/silentchange.mjs --fixture safe-refactor
```

That prints a JSON report and exits 0. The deliberately changed `checkout-redesign` fixture exits 1; an expected regression is a successful demonstration of detection.

Install dependencies when developing the browser application:

```sh
npm ci
npm run dev
```

The npm packages are development dependencies. The repository CI is configured for Node 22, 24, and 26; consult the actual runs for the revision you are reviewing.

### Work with a coding agent

Repository-specific implementation guidance is in [AGENTS.md](AGENTS.md). To try
SilentChange or connect it to another application, use the reviewed task prompts
in [the agent setup guide](docs/AGENT_SETUP.md). The browser Guide offers the same
prompts with preview, copy, and download actions.

The CLI's `init` command creates a new controlled starter folder; `doctor` checks
its runtime, contract, and adapter files without executing them. Demonstrate the
starter's failing and passing controls, then connect real application logic before
claiming application coverage. See [the CLI reference](docs/CLI.md#start-with-one-rule)
for exact commands and overwrite behavior.

For an existing finding, the evidence dialog can copy Markdown or an
outcome-specific agent prompt. Review the data before sharing it. A repair should
preserve the independent expectation, include a relevant passing control, and
produce a new comparison; it should not rewrite a historical report.

## Before submitting a change

Run the checks relevant to your change, then the release gates:

```sh
npm test
npm run check
npm run build
```

For distribution changes, build the source ZIP and exercise the locally packed CLI:

```sh
npm run package:source
npm run test:package
```

`package:source` creates the downloadable source ZIP. `test:package` tests an offline installation of the npm tarball; it does not publish a package or replace a fresh-source browser check.

Exercise a changed UI flow in a browser at desktop and mobile widths. Check keyboard access, dialog focus, readable evidence, empty/error states, and recovery where relevant. A build alone does not show that an interaction works.

Changes to setup or agent handoff text should keep the documented commands,
starter outputs, packaged prompt files, and browser copy/download content aligned.
Check both ordinary clipboard use and the selectable-text fallback when modifying
the copy flow. Findings, execution errors, preserved behavior, and fixes need
appropriate instructions rather than a single assumed regression narrative.

For Action changes, exercise the runner and its input/output paths, preserve the expected distinction between findings and execution errors, and follow [the Action guide](docs/GITHUB_ACTION.md). Do not add workflow permissions or publishing side effects without a concrete need.

## Useful contributions

- A small scenario demonstrating a meaningful business boundary.
- A reproducible bug in comparison correctness, report presentation, import, or recovery.
- An adapter with a documented application boundary and independent expected outputs.
- Clearer explanations of coverage and evidence provenance.
- Focused improvements to accessibility or portable reports.

Explain the user-visible problem, the resulting behavior, and the verification performed. Use synthetic or deliberately public data in fixtures, reports, screenshots, and test output. Open a focused issue before building a large new domain or integration so the input schema and product scope can be discussed.

### Share a business rule

Use the [business rule example template](https://github.com/minal7/silentchange/issues/new?template=business_rule.md) to contribute one synthetic input, the independently expected output, and the boundary that matters. Explain the intended policy in plain language; do not derive the expectation from the candidate's output. A complete contract or adapter is optional, and a nearby passing control is helpful. The template includes a small cart example you can replace.

## Evidence requirements

1. **Keep expectations independent.** Do not produce expected values by calling the candidate being tested.
2. **Include a passing control.** A regression check should also accept the corresponding legitimate behavior.
3. **Keep failures visible.** Exceptions, timeouts, malformed outputs, and incomplete evidence must not become passes.
4. **Preserve historical meaning.** Contract edits create new versions; they do not rewrite old report snapshots.
5. **State coverage.** Only named expected fields and supplied inputs are asserted. Explain important untested behavior.
6. **Label origin accurately.** Controlled fixtures, local adapter runs, and real observed agent runs are different sources. Do not invent model results, commit IDs, timing claims, or popularity metrics.
7. **Treat imports as untrusted data.** Verify structure, classifications, summaries, mismatch evidence, and contract hashes; escape exported content.
8. **Preserve recoverable data.** Corruption handling must not silently replace the original saved workspace.

## Add a scenario

A scenario needs a unique stable ID, an existing rule ID, an understandable name and description, a supported input, independently specified expected values, and a `displayKey` naming one expected field. Every rule needs scenario coverage.

The schema supports cart and return inputs with optional JSON context, plus custom JSON inputs. Extend schema, validation, documentation, and consumers together when proposing another domain. Do not bypass validation to make an adapter fit.

Money uses integer minor units in the contract currency (USD when omitted). Existing fields ending in `Cents` retain their names for compatibility; JPY uses zero decimals and KWD uses three. Rates use basis points, so 1000 means 10%. Useful examples include one cent below a threshold, exactly at it, and one cent above; final eligible days; empty orders; rounding; and interactions between discounts and shipping. Keep the human-readable scenario description true when policy settings change.

## Add a trusted local adapter

Export `evaluate(input)` from an ESM module and return a finite, plain JSON object. Async functions are supported. Each scenario uses a fresh process, so do not depend on state from earlier scenarios.

The adapter runs with the caller's permissions and environment. Timeouts and fresh processes are operational controls, not a security sandbox. Keep production credentials, real customer data, and irreversible side effects out of sample adapters. Pin dependencies and control test services when reproducibility matters.

## Report a problem

Include the command or UI steps, Node/browser version, operating system, expected behavior, actual behavior, and the smallest synthetic input/contract that reproduces it. Say whether the problem changes the classification, the evidence, or only its presentation.

Do not attach a raw customer report or browser recovery file before reviewing it for private information. For security-sensitive findings, use the route in [SECURITY.md](SECURITY.md); do not publish a sensitive reproduction in a public issue.

## Source and release documentation

Keep the README quickstart runnable from a fresh checkout. Avoid a dependency installation in examples that use only the built-in CLI. Update product and architecture docs when state, schemas, import limits, or trust boundaries change. Add user-visible changes to [CHANGELOG.md](CHANGELOG.md).

The source ZIP uses an explicit allowlist. New top-level release files and new source extensions may need to be added to `scripts/package-source.mjs`. Regenerate the ZIP after source and documentation are final, then verify the extracted package. Do not include private workspaces, credentials, generated customer reports, or installed dependencies.

Keep `AGENTS.md`, the agent setup guide, and the files in `docs/prompts/` available
in the relevant release artifacts. If a prompt names a release tag or commit,
verify that the revision exists and that its commands work before publishing the
prompt. A planned tag is not a runnable source reference until it has been created.

## License

Contributions are provided under the project's [MIT license](LICENSE). Preserve attribution and compatible licenses for third-party work.

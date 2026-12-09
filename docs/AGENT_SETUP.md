# Set up SilentChange with your coding agent

Give your agent a concrete task: run a comparison, prove it detects a broken rule,
and leave the evidence. These prompts are ordinary project requests for a coding
agent with repository and terminal access, including Codex, Claude Code, and
Cursor. No agent-specific integration or model API key is required.

## Choose your starting point

| You want to… | Start here | What you should receive |
| --- | --- | --- |
| Set up for a particular store | [Store setup](https://silentchange.fubg.chatgpt.site/#guide) | A tailored prompt and configuration for your store type, currency, and input route |
| See a working example first | [Try SilentChange](prompts/try-silentchange.md) | A local workspace, a failing example, a passing control, and two HTML reports |
| Protect a rule in an existing application | [Integrate one real rule](prompts/integrate-silentchange.md) | Real adapters or observations, independent expectations, demonstrated controls, and CI evidence |

The prompts target the **v0.3.0 source release**. They do not rely on an npm
registry package. Copy a prompt into your agent's task box with the relevant
project open, then review the resulting contract alongside the application
change.

## A first working comparison

From the SilentChange source folder, use **Node.js 22.12 or later**:

```sh
node cli/silentchange.mjs init --preset retail
node cli/silentchange.mjs doctor
```

`init` creates a new `.silentchange/` folder with an independently specified
contract, example adapters, a saved run configuration, setup notes, and an
inactive GitHub Action example. Existing files are preserved. `doctor` checks the
runtime, configuration, contract, and adapter or snapshot paths without executing
application code.

Run the example:

```sh
node cli/silentchange.mjs run --format html --out starter-review.html
```

The unchanged retail preset has **16 checks and one intentional regression**, so
the command writes the report and exits **1**. Run the passing control separately:

```sh
node cli/silentchange.mjs \
  --baseline .silentchange/baseline.mjs \
  --candidate .silentchange/baseline.mjs \
  --contract .silentchange/contract.json \
  --format html --out starter-passing.html
```

The control should exit **0**, with all 16 checks passing. These results verify the
starter, not your application. Use fresh output filenames when repeating a
command; existing reports are protected.

To explore the browser workspace, run `npm ci` and `npm run dev`. The CLI itself
has no runtime package dependencies. Save JSON evidence to import a comparison
into the workspace, or open an HTML report directly.

## Choose a store template and input route

Available presets cover physical goods (`retail`), digital products (`digital`),
renewals (`subscription`), and arbitrary JSON rules (`custom`). Configure your
currency and independently approved sample policy values. The browser's Store
setup section generates the configuration and agent prompt together.

For a hosted store, a non-JavaScript backend, or an existing test harness, use
snapshots:

```sh
node cli/silentchange.mjs init store-checks --preset digital --currency EUR --mode snapshot
node cli/silentchange.mjs doctor store-checks
node cli/silentchange.mjs run store-checks --out digital-evidence.json
```

That starter supplies `baseline.json` and `candidate.json` instead of executable
adapters. Replace their synthetic observations with actual normalized test
outcomes from your own store. Snapshot mode compares supplied evidence; it does
not execute or authenticate a live store. For Shopify and WooCommerce guidance,
configuration examples, and snapshot structure, read the [store guide](STORES.md).

## Connect one real rule

Start with a promise whose outcome can be observed and reviewed: a coupon's
shipping effect, the final refund day, a cancelled renewal, or stock exactly
matching a request. Expected results must come from the intended policy,
approved requirements, or an independent review.

| Piece | What makes it useful |
| --- | --- |
| Baseline | Calls a stable application revision or preserves observations from a known test build |
| Candidate | Calls or observes the version being reviewed |
| Contract | States the intended result independently of either version |
| Passing control | Shows the check accepts behavior that meets the promise |
| Controlled mutation | Shows a known violation creates a finding, then is removed from the real candidate |
| Evidence | Records the inputs, expected fields, actual outputs, and observed outcome |

Local adapters export `evaluate(input)` and return a finite JSON object. Inputs
can be carts, returns, or `{ "kind": "custom", "data": { ... } }`. Cart and return
inputs may include a `context` object for market, region, product, or other data
that affects the result. Use real adapters or complete snapshots for contextual
rules; the built-in demo evaluator cannot model that context.

A contract has one currency, defaulting to USD for older contracts. Monetary
values are integer minor units of that currency, including the legacy fields
ending in `Cents`. USD 12.34 is `1234`, JPY 1200 is `1200`, and KWD 12.345 is
`12345`. Never round extra precision away to make a comparison pass.

Preserve the baseline **before** changing the application. Copying an adapter is
insufficient if both copies import the same mutable module. Use separate source
revisions or stable builds with their dependencies and configuration, and record
how each was obtained. Entry-file hashes do not snapshot dependency trees or
external services. Snapshot hashes do not authenticate their capture process.

If both versions violate the intended policy, keep that result visible as
baseline drift. A green report covers only its declared scenarios and fields.

## Keep installation reproducible

For a small integration, obtain the v0.3.0 source release and place `cli/`, `core/`,
`package.json`, and `LICENSE` under `tools/silentchange/`. Preserve the directory
layout and record the resolved release commit SHA. Do not copy nested `.git`
metadata into the consuming repository or assume an unrelated registry package
is this project.

```sh
node tools/silentchange/cli/silentchange.mjs init .silentchange --preset retail
node tools/silentchange/cli/silentchange.mjs doctor .silentchange
node tools/silentchange/cli/silentchange.mjs run .silentchange
```

The generated files remain examples until the agent connects your actual code or
observations and reviews the expected outputs. `doctor` validates structure; it
does not prove application behavior.

## Add CI after the local controls work

Follow the [GitHub Action guide](GITHUB_ACTION.md) and the generated workflow
example. Pin the remote Action to the full release commit SHA. Adapter, snapshot,
and contract paths are relative to the consuming checkout. Keep required files
inside that checkout and install application dependencies when the adapters need
them.

Preserve JSON, HTML, and Markdown artifacts with an `always()` upload step so a
failed comparison retains its evidence. Exit **1** means business-rule findings;
exit **2** means invalid setup or execution errors. Adapters run trusted code with
the caller's permissions. Use synthetic data and controlled test services.

## What your agent should report

Ask for the exact runnable commands, source revision, changed files, baseline or
capture provenance, and actual control results. You should be able to open the
evidence and explain which rule was checked, which input triggered it, and what
remains untested. Copy a finding or repair prompt from the evidence dialog to
continue with that exact context.

[Store guide](STORES.md) · [CLI reference](CLI.md) · [GitHub Action](GITHUB_ACTION.md) · [Contributing](../CONTRIBUTING.md)

# SilentChange

**Catch business-rule regressions by comparing two versions of your code against an explicit contract.**

A checkout refresh can quietly add a shipping charge. A refactor can exclude the last day of a return window. SilentChange shows the input, expected result, and before/after outputs that explain what changed.

The public beta includes a browser workspace, a dependency-free Node CLI, local application adapters, a reusable GitHub Action, and portable evidence reports.

![SilentChange comparison workspace showing business-rule evidence](docs/silentchange-preview.jpg)

## Run the CLI without installing dependencies

Use **Node.js 22.12 or later**. Download or clone this repository and open a terminal in its project folder. The core and CLI use Node built-ins; they do not require `npm install`.

Run the deliberately failing example:

```sh
node cli/silentchange.mjs --fixture checkout-redesign --out checkout.json
```

Expected result: **16 scenarios, 3 regressions, 13 preserved; exit code 1.** The nonzero exit is intentional: the tool found the seeded policy changes and saved the evidence.

Then run the passing control separately:

```sh
node cli/silentchange.mjs --fixture safe-refactor --out passing.json
```

Expected result: **16 scenarios preserved, 0 regressions; exit code 0.** Both use the same eight-rule contract. List the other samples with `node cli/silentchange.mjs --list`.

For a readable report you can open without running the web app:

```sh
node cli/silentchange.mjs --fixture checkout-redesign --format html --out review.html
```

That example also exits 1. Open `review.html` in a browser. Existing output files are protected; choose another filename or add `--force` to replace one deliberately.

> The fixtures are hand-authored, controlled examples. Their checks execute real policy functions, but the changes are deliberately seeded. They are not recorded results or a benchmark of an AI coding agent.

## Open the browser workspace

Install the development dependencies and start the UI:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The app is ready with the checkout comparison and a short first-visit cue. Try this path:

1. Open a regression to inspect its rule, input, expected fields, and both outputs.
2. Run **Safe layout refresh** to see the passing control.
3. Visit **Playground** and change a basket, return, or candidate policy.
4. Export HTML for a readable review or JSON for later import.

The browser keeps the latest 30 reports, the active contract, and the selected history entry locally. It pauses autosaving if saved data needs recovery and lets you download the original payload before explicitly replacing it. Export important reports to keep an independent copy. There are no accounts, model API calls, or source-code uploads in this workflow.

React, Vite, and the other npm packages are development dependencies for the browser/build tooling. Your own adapters may need their application's dependencies; the SilentChange CLI itself has no runtime package dependencies.

## Compare your actual application logic

An adapter is a trusted local ESM module exporting `evaluate(input)`. It can call the business logic from one version of your application and return a finite JSON object. Supply a baseline adapter, a candidate adapter, and an independently written contract.

The included runnable example is:

```sh
node cli/silentchange.mjs \
  --baseline examples/baseline.mjs \
  --candidate examples/candidate.mjs \
  --contract examples/contract.json \
  --out local-evidence.json
```

The sample candidate deliberately changes the exact shipping threshold. Import `local-evidence.json` through **Import report** in the web app to review it. For your own code, replace the adapter paths and review the contract's expected values independently of the candidate.

The current schema accepts **cart and return inputs** and groups rules under shipping, returns, and discounts. It does not analyze arbitrary repositories or infer unstated business policies. See the [CLI reference](docs/CLI.md) and [adapter examples](examples/README.md) for the interface, bounds, and integration details.

Adapters execute with the local user's permissions. Fresh child processes and timeouts make failures explicit; they are not an untrusted-code sandbox. Run trusted code against controlled test services.

## Put the comparison in GitHub Actions

The reusable Action in [action.yml](action.yml) runs two checked-out local adapters against a contract. It installs Node 24, requires no npm installation for SilentChange, writes JSON/HTML/Markdown reports, and exposes their paths and outcome counts as outputs.

By default, regressions or unresolved baseline drift fail the step. Execution/configuration errors always fail it. A following artifact-upload step can preserve the evidence even when the comparison fails. The Action does not post comments, scan the repository automatically, or publish reports.

The [GitHub Action guide](docs/GITHUB_ACTION.md) includes a complete workflow, local/vendored setup, inputs, outputs, and the trusted-code boundary. Check out the consuming repository before using the Action. Use a reviewed commit pin when adopting a remote revision.

## What makes the evidence useful

| Feature | What it gives you |
| --- | --- |
| Explicit business contracts | Review intended behavior separately from observed candidate behavior |
| Boundary scenarios | Check exact thresholds, final eligible days, rounding, caps, and stacking |
| Expected / before / after values | Inspect the concrete observation behind every finding |
| Five outcomes | Separate new regressions, existing baseline drift, fixes, passes, and execution errors |
| Versioned contract snapshots | Keep old reports attached to the expectations they actually used |
| Live policy playground | Explore interactions such as a discount changing shipping eligibility |
| Local application adapters | Check actual functions with the same engine used by the browser |
| Portable evidence | Share standalone HTML or Markdown; preserve complete JSON for re-import |
| Verified imports | Check structure, classifications, totals, mismatch evidence, and the contract fingerprint |

### How a scenario is classified

Both implementations receive independently copied versions of the same input. Only the top-level fields named in `expected` are assertions. Additional output fields stay visible but do not become implicit checks; a nested expected value must match in full.

| Baseline matches | Candidate matches | Outcome |
| --- | --- | --- |
| Yes | Yes | Preserved |
| Yes | No | Regression |
| No | Yes | Fixed |
| No | No | Baseline drift |
| Either evaluation fails | — | Execution error |

The CLI exits **0** for passes/fixes only, **1** for regressions or baseline drift, and **2** for execution, configuration, or output errors. Exit 2 takes precedence. Money uses integer cents and rates use basis points, with explicit rounding.

### What a report does not prove

A passing report covers its declared scenarios and asserted fields. It does not establish complete application correctness or security. The SHA-256 fingerprint identifies contract content; it is not an execution signature. Imported evidence can be internally consistent without being authentic, and the app labels it as imported.

Reports may contain inputs, outputs, source paths, and business data. SilentChange does not automatically redact secrets. Review files before sharing. The browser accepts complete JSON reports up to 5 MiB; contract-only downloads and individual-finding excerpts are not full report imports.

## Development and verification

```sh
npm test
npm run check
npm run build
npm run preview
```

The source includes engine, CLI, import/export, adapter, and workspace-recovery tests. The CI workflow is configured for Node 22, 24, and 26; a configured matrix is not a claim of verified remote runs. Review the actual run results for the revision you use.

For a distributable source ZIP:

```sh
npm run package:source
```

The allowlisted archive excludes installed dependencies, build output, environment files, and generated reports. Refresh it after changing included source or documentation. Separately, `npm run test:package` packs and installs the CLI tarball locally, then checks its executable and exports without publishing or contacting a registry. The project can run from a checkout or archive; these instructions do not rely on a published npm package.

## Read more and contribute

- [60-second demo](docs/DEMO.md): a reproducible walkthrough and its exact claims.
- [Product specification](docs/PRODUCT_SPEC.md): features, interactions, and limits.
- [Architecture](docs/ARCHITECTURE.md): engine, evidence, persistence, and execution boundaries.
- [Contributing](CONTRIBUTING.md): setup and useful contributions.
- [Security policy](SECURITY.md): safe reporting and trust boundaries.
- [Changelog](CHANGELOG.md): release scope.

Useful contributions include a small reproducible business-rule example, an application adapter with an explicit contract, or a clearer way to inspect evidence.

## License

[MIT](LICENSE) · Copyright 2026 SilentChange contributors.
